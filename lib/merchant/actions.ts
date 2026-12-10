"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export type MerchantApplicationState = { error?: string };
const schema=z.object({name:z.string().trim().min(2).max(120),description:z.string().trim().max(1000).optional()});
export async function applyAsMerchant(_:MerchantApplicationState,formData:FormData):Promise<MerchantApplicationState>{
 const parsed=schema.safeParse({name:formData.get("name"),description:formData.get("description")});
 if(!parsed.success)return {error:"Enter a business name between 2 and 120 characters."};
 const slug=parsed.data.name.toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80);
 if(!slug)return {error:"Please use a business name containing letters or numbers."};
 const supabase=await createSupabaseServerClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/sign-in");
 const {error}=await supabase.rpc("create_merchant_application",{org_name:parsed.data.name,org_slug:slug,org_description:parsed.data.description||null});
 if(error)return {error:error.code==="23505"?"That business URL is already taken. Please adjust your business name.":"We could not submit your application. Please check that the database migration has been applied and try again."};
 redirect("/dashboard?merchantApplication=submitted");
}
