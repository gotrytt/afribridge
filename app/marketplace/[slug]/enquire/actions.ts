"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
export type InquiryState={error?:string};
const schema=z.object({slug:z.string().min(1),message:z.string().trim().min(10).max(3000),quantity:z.coerce.number().int().min(1).max(100000),destination:z.enum(["GB","NG","US","CA","IE","OTHER"])});
export async function submitInquiry(_:InquiryState,formData:FormData):Promise<InquiryState>{
 const parsed=schema.safeParse({slug:formData.get("slug"),message:formData.get("message"),quantity:formData.get("quantity"),destination:formData.get("destination")});
 if(!parsed.success)return {error:"Enter a message of at least 10 characters and a valid quantity."};
 const session=await auth.api.getSession({headers:await headers()});if(!session)redirect("/sign-in");
 const product=await pool.query<{id:string;organization_id:string;name:string}>(`SELECT p.id,p.organization_id,p.name FROM products p JOIN organizations o ON o.id=p.organization_id WHERE p.slug=$1 AND p.status='published' AND o.status='approved' LIMIT 1`,[parsed.data.slug]);
 if(!product.rowCount)return {error:"This product is no longer available."};
 await pool.query("INSERT INTO inquiries(buyer_id,organization_id,product_id,subject,message,quantity,destination_country) VALUES($1,$2,$3,$4,$5,$6,$7)",[session.user.id,product.rows[0].organization_id,product.rows[0].id,`Enquiry: ${product.rows[0].name}`,parsed.data.message,parsed.data.quantity,parsed.data.destination==="OTHER"?"GB":parsed.data.destination]);
 redirect("/dashboard?inquiry=submitted");
}
