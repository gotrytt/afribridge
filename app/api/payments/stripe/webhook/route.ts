import { NextResponse } from "next/server";
import Stripe from "stripe";
import { pool } from "@/lib/db";
import { getStripe } from "@/lib/payments/stripe";
export const runtime="nodejs";
export async function POST(request:Request){
 const signature=request.headers.get("stripe-signature");
 const secret=process.env.STRIPE_WEBHOOK_SECRET;
 if(!signature||!secret)return NextResponse.json({error:"Webhook signature configuration is missing."},{status:400});
 let event:Stripe.Event;
 try{event=getStripe().webhooks.constructEvent(await request.text(),signature,secret);}
 catch{return NextResponse.json({error:"Invalid webhook signature."},{status:400});}
 if(!["checkout.session.completed","checkout.session.async_payment_failed","checkout.session.expired"].includes(event.type))return NextResponse.json({received:true});
 const checkout=event.data.object as Stripe.Checkout.Session;
 const orderId=checkout.metadata?.orderId;
 if(!orderId)return NextResponse.json({received:true});
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const order=await client.query<{id:string;buyer_id:string;organization_id:string;currency:string;total_amount_minor:string;status:string}>("SELECT id,buyer_id,organization_id,currency,total_amount_minor::text,status FROM orders WHERE id=$1 FOR UPDATE",[orderId]);
  if(!order.rowCount){await client.query("ROLLBACK");return NextResponse.json({received:true});}
  const row=order.rows[0];
  const status=event.type==="checkout.session.completed"?"succeeded":event.type==="checkout.session.expired"?"cancelled":"failed";
  const amountMatches=checkout.amount_total===Number(row.total_amount_minor)&&String(checkout.currency||"").toUpperCase()===row.currency.trim().toUpperCase();
  const verifiedPaid=event.type==="checkout.session.completed"&&checkout.payment_status==="paid"&&amountMatches;
  const paymentStatus=event.type==="checkout.session.completed"&&!amountMatches?"disputed":status;
  const payment=await client.query("UPDATE payment_transactions SET provider_event_id=$1,status=$2,paid_at=CASE WHEN $2='succeeded' THEN now() ELSE paid_at END,raw_event=$3::jsonb WHERE provider='stripe' AND provider_reference=$4 AND provider_event_id IS NULL RETURNING id",[event.id,paymentStatus,JSON.stringify(event),checkout.id]);
  if(!payment.rowCount){await client.query("COMMIT");return NextResponse.json({received:true});}
  if(verifiedPaid){
   await client.query("UPDATE orders SET status='confirmed',updated_at=now() WHERE id=$1 AND status='pending_payment'",[row.id]);
   await client.query("INSERT INTO audit_logs(actor_id,organization_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'payment_confirmed','order',$3,$4)",[row.buyer_id,row.organization_id,row.id,JSON.stringify({provider:"stripe",eventId:event.id,checkoutSessionId:checkout.id})]);
  }
  await client.query("COMMIT");
 }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 return NextResponse.json({received:true});
}
