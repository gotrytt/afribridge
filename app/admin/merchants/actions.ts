"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";

async function requireAdmin() {
 const session=await auth.api.getSession({headers:await headers()});
 if(!session)redirect("/sign-in");
 const role=await pool.query("SELECT 1 FROM user_roles WHERE user_id=$1 AND role='admin' LIMIT 1",[session.user.id]);
 if(!role.rowCount)redirect("/dashboard");
 return session;
}
export async function reviewMerchantApplication(formData:FormData) {
 const session=await requireAdmin();
 const organizationId=String(formData.get("organizationId")||"");
 const decision=String(formData.get("decision")||"");
 const note=String(formData.get("note")||"").trim().slice(0,1000);
 if(!/^[0-9a-f-]{36}$/i.test(organizationId)||!["approve","reject","needs_information"].includes(decision))return;
 const status=decision==="approve"?"approved":decision==="reject"?"rejected":"needs_information";
 const client=await pool.connect();
 try {
  await client.query("BEGIN");
  const updated=await client.query("UPDATE organizations SET status=$1,updated_at=now() WHERE id=$2 AND status IN ('submitted','under_review','needs_information') RETURNING id",[status,organizationId]);
  if(!updated.rowCount){await client.query("ROLLBACK");return;}
  await client.query("UPDATE merchant_profiles SET verification_notes=$1,verified_at=CASE WHEN $2='approved' THEN now() ELSE NULL END,updated_at=now() WHERE organization_id=$3",[note||null,status,organizationId]);
  await client.query("INSERT INTO audit_logs(actor_id,organization_id,action,entity_type,entity_id,metadata) VALUES($1,$2,$3,'organization',$2,$4)",[session.user.id,organizationId,`merchant_application_${decision}`,JSON.stringify({note})]);
  await client.query("COMMIT");
 } catch(error) { await client.query("ROLLBACK"); throw error; }
 finally { client.release(); }
 redirect("/admin/merchants");
}
