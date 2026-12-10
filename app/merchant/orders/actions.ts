"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
const transitions:Record<string,string[]>={confirmed:["processing"],processing:["ready_for_dispatch"],ready_for_dispatch:["dispatched"],dispatched:["delivered"],delivered:["completed"]};
export async function advanceOrder(formData:FormData){
 const session=await auth.api.getSession({headers:await headers()});if(!session)redirect("/sign-in");
 const orderId=String(formData.get("orderId")||"");const next=String(formData.get("nextStatus")||"");
 if(!/^[0-9a-f-]{36}$/i.test(orderId))redirect("/merchant/orders");
 const member=await pool.query<{organization_id:string;role:string}>("SELECT organization_id,role FROM organization_members WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1",[session.user.id]);
 if(!member.rowCount||!["owner","manager"].includes(member.rows[0].role))redirect("/merchant/orders");
 const current=await pool.query<{status:string}>("SELECT status FROM orders WHERE id=$1 AND organization_id=$2",[orderId,member.rows[0].organization_id]);
 if(!current.rowCount||!transitions[current.rows[0].status]?.includes(next))redirect("/merchant/orders?error=transition");
 const updated=await pool.query("UPDATE orders SET status=$1,updated_at=now() WHERE id=$2 AND organization_id=$3 AND status=$4 RETURNING id",[next,orderId,member.rows[0].organization_id,current.rows[0].status]);
 if(updated.rowCount)await pool.query("INSERT INTO audit_logs(actor_id,organization_id,action,entity_type,entity_id,metadata) VALUES($1,$2,$3,'order',$4,$5)",[session.user.id,member.rows[0].organization_id,`order_${next}`,orderId,JSON.stringify({from:current.rows[0].status,to:next})]);
 redirect("/merchant/orders");
}
