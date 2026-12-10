import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getStripe } from "@/lib/payments/stripe";
export const runtime="nodejs";
const schema=z.object({orderId:z.string().uuid()});
export async function POST(request:Request){
 const session=await auth.api.getSession({headers:request.headers});
 if(!session)return NextResponse.json({error:"Authentication required."},{status:401});
 const parsed=schema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"A valid orderId is required."},{status:400});
 const result=await pool.query<{id:string;order_number:string;currency:string;total_amount_minor:string;status:string}>("SELECT id,order_number,currency,total_amount_minor::text,status FROM orders WHERE id=$1 AND buyer_id=$2 LIMIT 1",[parsed.data.orderId,session.user.id]);
 const order=result.rows[0];
 if(!order)return NextResponse.json({error:"Order not found."},{status:404});
 if(order.status!=="pending_payment")return NextResponse.json({error:"This order is not awaiting payment."},{status:409});
 const amount=Number(order.total_amount_minor);
 if(!Number.isSafeInteger(amount)||amount<=0)return NextResponse.json({error:"This order cannot be paid online. Contact the merchant."},{status:400});
 const existing=await pool.query("SELECT 1 FROM payment_transactions WHERE order_id=$1 AND status='succeeded' LIMIT 1",[order.id]);
 if(existing.rowCount)return NextResponse.json({error:"This order has already been paid."},{status:409});
 const stripe=getStripe();
 const appUrl=(process.env.NEXT_PUBLIC_APP_URL||"http://localhost:3000").replace(/\/$/,"");
 const checkout=await stripe.checkout.sessions.create({
  mode:"payment",client_reference_id:order.id,
  line_items:[{quantity:1,price_data:{currency:order.currency.toLowerCase(),unit_amount:amount,product_data:{name:`AfriBridge order ${order.order_number}`}}}],
  metadata:{orderId:order.id,orderNumber:order.order_number},
  payment_intent_data:{metadata:{orderId:order.id,orderNumber:order.order_number}},
  success_url:`${appUrl}/dashboard/orders?payment=return`,
  cancel_url:`${appUrl}/dashboard/orders?payment=cancelled`,
 },{idempotencyKey:`afribridge-order-${order.id}`});
 await pool.query("INSERT INTO payment_transactions(order_id,buyer_id,provider,provider_reference,status,amount_minor,currency) VALUES($1,$2,'stripe',$3,'pending',$4,$5) ON CONFLICT(provider_reference) DO NOTHING",[order.id,session.user.id,checkout.id,amount,order.currency]);
 if(!checkout.url)return NextResponse.json({error:"Stripe did not return a checkout URL."},{status:502});
 return NextResponse.json({url:checkout.url});
}
