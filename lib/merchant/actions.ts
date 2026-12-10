"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
export type MerchantApplicationState={error?:string};
const schema=z.object({name:z.string().trim().min(2).max(120),description:z.string().trim().max(1000).optional(),address:z.string().trim().max(240).optional(),city:z.string().trim().max(100).optional(),contactPhone:z.string().trim().max(40).optional()});
export async function applyAsMerchant(_:MerchantApplicationState,formData:FormData):Promise<MerchantApplicationState>{
 const parsed=schema.safeParse({name:formData.get("name"),description:formData.get("description"),address:formData.get("address"),city:formData.get("city"),contactPhone:formData.get("contactPhone")});
 if(!parsed.success)return {error:"Enter a valid business name and check the other fields."};
 const session=await auth.api.getSession({headers:await headers()}); if(!session)redirect("/sign-in");
 const slug=parsed.data.name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80);
 if(!slug)return {error:"Please use a business name containing letters or numbers."};
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const org=await client.query("INSERT INTO organizations(name,slug,description,created_by,status) VALUES($1,$2,$3,$4,'submitted') RETURNING id",[parsed.data.name,slug,parsed.data.description||null,session.user.id]);
  const id=org.rows[0].id as string;
  await client.query("INSERT INTO organization_members(organization_id,user_id,role) VALUES($1,$2,'owner')",[id,session.user.id]);
  await client.query("INSERT INTO merchant_profiles(organization_id,business_address,city,contact_phone,contact_email) VALUES($1,$2,$3,$4,$5)",[id,parsed.data.address||null,parsed.data.city||null,parsed.data.contactPhone||null,session.user.email]);
  await client.query("COMMIT");
 }catch(error){await client.query("ROLLBACK");if((error as {code?:string}).code==="23505")return {error:"That business URL is already taken. Please adjust your business name."};return {error:"We could not submit your application. Please try again."};}
 finally{client.release();}
 redirect("/dashboard?merchantApplication=submitted");
}
