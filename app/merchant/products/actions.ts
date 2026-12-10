"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
async function requireMerchant(){
 const session=await auth.api.getSession({headers:await headers()});if(!session)redirect("/sign-in");
 const member=await pool.query<{organization_id:string;status:string;role:string}>("SELECT o.id AS organization_id,o.status,m.role FROM organization_members m JOIN organizations o ON o.id=m.organization_id WHERE m.user_id=$1 ORDER BY m.created_at DESC LIMIT 1",[session.user.id]);
 if(!member.rowCount)redirect("/merchant/apply");
 return {session,organization:member.rows[0]};
}
export type ProductFormState={error?:string};
const schema=z.object({name:z.string().trim().min(2).max(140),description:z.string().trim().min(10).max(5000),categorySlug:z.string().max(80).optional(),price:z.string().trim().optional(),currency:z.enum(["GBP","NGN","USD"]),stock:z.coerce.number().int().min(0).max(1000000).optional(),minimum:z.coerce.number().int().min(1).max(100000),leadTime:z.coerce.number().int().min(0).max(365).optional()});
export async function createProduct(_:ProductFormState,formData:FormData):Promise<ProductFormState>{
 const parsed=schema.safeParse({name:formData.get("name"),description:formData.get("description"),categorySlug:formData.get("categorySlug")||undefined,price:formData.get("price"),currency:formData.get("currency"),stock:formData.get("stock")||undefined,minimum:formData.get("minimum"),leadTime:formData.get("leadTime")||undefined});
 if(!parsed.success)return {error:"Check the product details and try again."};
 const {session,organization}=await requireMerchant();
 if(organization.status!=="approved")return {error:"Your business must be approved before you can publish products."};
 if(!["owner","manager","catalogue_editor"].includes(organization.role))return {error:"You do not have permission to manage this catalogue."};
 const slug=parsed.data.name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,100);
 if(!slug)return {error:"Use a product name containing letters or numbers."};
 const price=parsed.data.price?Math.round(Number(parsed.data.price)*100):null;
 if(price!==null&&(!Number.isFinite(price)||price<0))return {error:"Enter a valid non-negative price."};
 try{
  const category=parsed.data.categorySlug?await pool.query<{id:string}>("SELECT id FROM categories WHERE slug=$1 AND active=true",[parsed.data.categorySlug]):null;
  if(parsed.data.categorySlug&&!category?.rowCount)return {error:"Choose a valid product category."};
  await pool.query("INSERT INTO products(organization_id,category_id,name,slug,description,price_amount,currency,stock_quantity,minimum_order_quantity,lead_time_days,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'draft')",[organization.organization_id,category?.rows[0]?.id||null,parsed.data.name,slug,parsed.data.description,price,parsed.data.currency,parsed.data.stock??null,parsed.data.minimum,parsed.data.leadTime??null]);
  await pool.query("INSERT INTO audit_logs(actor_id,organization_id,action,entity_type,metadata) VALUES($1,$2,'product_created','product',$3)",[session.user.id,organization.organization_id,JSON.stringify({slug})]);
 }catch(error){if((error as {code?:string}).code==="23505")return {error:"A product with this name already exists in your store."};return {error:"Unable to save the product. Please try again."};}
 redirect("/merchant/dashboard?product=created");
}
export async function setProductVisibility(formData:FormData){
 const {session,organization}=await requireMerchant();
 if(organization.status!=="approved"||!["owner","manager","catalogue_editor"].includes(organization.role))redirect("/merchant/dashboard");
 const id=String(formData.get("productId")||"");const status=String(formData.get("status")||"");
 if(!/^[0-9a-f-]{36}$/i.test(id)||!["published","draft","archived"].includes(status))redirect("/merchant/dashboard");
 const result=await pool.query("UPDATE products SET status=$1,updated_at=now() WHERE id=$2 AND organization_id=$3 RETURNING id",[status,id,organization.organization_id]);
 if(result.rowCount)await pool.query("INSERT INTO audit_logs(actor_id,organization_id,action,entity_type,entity_id,metadata) VALUES($1,$2,$3,'product',$4,$5)",[session.user.id,organization.organization_id,`product_${status}`,id,JSON.stringify({status})]);
 redirect("/merchant/dashboard");
}
