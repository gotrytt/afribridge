"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
export async function acceptQuotation(formData:FormData){
 const session=await auth.api.getSession({headers:await headers()});if(!session)redirect("/sign-in");
 const quoteId=String(formData.get("quoteId")||"");const address=String(formData.get("shippingAddress")||"").trim().slice(0,1000);
 if(!/^[0-9a-f-]{36}$/i.test(quoteId)||address.length<8)redirect("/dashboard/quotes?error=address");
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const quote=await client.query<{id:string;organization_id:string;currency:string;total_minor:string;quote_number:string}>("UPDATE quotations SET status='accepted',updated_at=now() WHERE id=$1 AND buyer_id=$2 AND status='sent' AND (valid_until IS NULL OR valid_until>now()) RETURNING id,organization_id,currency,total_minor::text,quote_number",[quoteId,session.user.id]);
  if(!quote.rowCount){await client.query("ROLLBACK");redirect("/dashboard/quotes?error=expired");}
  const q=quote.rows[0];const orderNumber=`AFB-${Date.now()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`;
  const order=await client.query<{id:string}>("INSERT INTO orders(order_number,quotation_id,buyer_id,organization_id,status,currency,total_amount_minor,shipping_address) VALUES($1,$2,$3,$4,'pending_payment',$5,$6,$7::jsonb) RETURNING id",[orderNumber,q.id,session.user.id,q.organization_id,q.currency,q.total_minor,JSON.stringify({address})]);
  await client.query("INSERT INTO order_items(order_id,product_id,product_name,quantity,unit_amount_minor,currency) SELECT $1,product_id,description,quantity,unit_amount_minor,currency FROM quotation_items WHERE quotation_id=$2",[order.rows[0].id,q.id]);
  await client.query("INSERT INTO audit_logs(actor_id,organization_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'order_created','order',$3,$4)",[session.user.id,q.organization_id,order.rows[0].id,JSON.stringify({orderNumber,quoteNumber:q.quote_number})]);
  await client.query("COMMIT");
 }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 redirect("/dashboard?order=created");
}
