"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
const schema=z.object({inquiryId:z.string().uuid(),subtotal:z.string(),shipping:z.string(),tax:z.string(),currency:z.enum(["GBP","NGN","USD"]),terms:z.string().max(2000).optional(),validDays:z.coerce.number().int().min(1).max(90)});
export async function sendQuotation(formData:FormData){
 const session=await auth.api.getSession({headers:await headers()});if(!session)redirect("/sign-in");
 const parsed=schema.safeParse({inquiryId:formData.get("inquiryId"),subtotal:formData.get("subtotal"),shipping:formData.get("shipping")||"0",tax:formData.get("tax")||"0",currency:formData.get("currency"),terms:formData.get("terms"),validDays:formData.get("validDays")||"14"});
 if(!parsed.success)redirect("/merchant/inquiries?error=invalid");
 const membership=await pool.query<{organization_id:string;role:string;status:string}>("SELECT o.id AS organization_id,m.role,o.status FROM organization_members m JOIN organizations o ON o.id=m.organization_id WHERE m.user_id=$1 ORDER BY m.created_at DESC LIMIT 1",[session.user.id]);
 if(!membership.rowCount||membership.rows[0].status!=="approved"||!["owner","manager"].includes(membership.rows[0].role))redirect("/merchant/inquiries");
 const toMinor=(v:string)=>Math.round(Number(v)*100);
 const subtotal=toMinor(parsed.data.subtotal),shipping=toMinor(parsed.data.shipping),tax=toMinor(parsed.data.tax);
 if([subtotal,shipping,tax].some(v=>!Number.isSafeInteger(v)||v<0))redirect("/merchant/inquiries?error=amount");
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const inquiry=await client.query<{buyer_id:string;subject:string;quantity:number|null;product_id:string|null}>("SELECT buyer_id,subject,quantity,product_id FROM inquiries WHERE id=$1 AND organization_id=$2 AND status IN ('open','quoted') FOR UPDATE",[parsed.data.inquiryId,membership.rows[0].organization_id]);
  if(!inquiry.rowCount){await client.query("ROLLBACK");redirect("/merchant/inquiries");}
  const quoteNumber=`AFQ-${Date.now()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`;
  const quote=await client.query<{id:string}>("INSERT INTO quotations(inquiry_id,buyer_id,organization_id,quote_number,status,currency,subtotal_minor,shipping_minor,tax_minor,valid_until,terms) VALUES($1,$2,$3,$4,'sent',$5,$6,$7,$8,now()+($9::text||' days')::interval,$10) RETURNING id",[parsed.data.inquiryId,inquiry.rows[0].buyer_id,membership.rows[0].organization_id,quoteNumber,parsed.data.currency,subtotal,shipping,tax,parsed.data.validDays,parsed.data.terms||null]);
  await client.query("INSERT INTO quotation_items(quotation_id,product_id,description,quantity,unit_amount_minor,currency) VALUES($1,$2,$3,$4,$5,$6)",[quote.rows[0].id,inquiry.rows[0].product_id,inquiry.rows[0].subject,inquiry.rows[0].quantity||1,Math.floor(subtotal/(inquiry.rows[0].quantity||1)),parsed.data.currency]);
  await client.query("UPDATE inquiries SET status='quoted',updated_at=now() WHERE id=$1",[parsed.data.inquiryId]);
  await client.query("INSERT INTO audit_logs(actor_id,organization_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'quotation_sent','inquiry',$3,$4)",[session.user.id,membership.rows[0].organization_id,parsed.data.inquiryId,JSON.stringify({quoteNumber})]);
  await client.query("COMMIT");
 }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
 redirect("/merchant/inquiries?quote=sent");
}
