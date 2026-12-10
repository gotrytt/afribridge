import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { advanceOrder } from "./actions";
export const dynamic="force-dynamic";
type Order={id:string;order_number:string;status:string;currency:string;total_amount_minor:string;created_at:Date;buyer_name:string};
const nextStatus:Record<string,string>={confirmed:"processing",processing:"ready_for_dispatch",ready_for_dispatch:"dispatched",dispatched:"delivered",delivered:"completed"};
export default async function MerchantOrdersPage(){
 const session=await auth.api.getSession({headers:await headers()});if(!session)redirect("/sign-in");
 const member=await pool.query<{organization_id:string;role:string}>("SELECT organization_id,role FROM organization_members WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1",[session.user.id]);
 if(!member.rowCount)redirect("/merchant/apply");
 const orders=await pool.query<Order>(`SELECT o.id,o.order_number,o.status,o.currency,o.total_amount_minor::text,o.created_at,u.name AS buyer_name FROM orders o JOIN "user" u ON u.id=o.buyer_id WHERE o.organization_id=$1 ORDER BY o.created_at DESC`,[member.rows[0].organization_id]);
 const money=(v:string,c:string)=>new Intl.NumberFormat("en-GB",{style:"currency",currency:c}).format(Number(v)/100);
 return <main style={{minHeight:"100vh",background:"#f8f7f2"}}><header className="site-header"><div className="header-inner"><Link href="/merchant/dashboard" className="brand">← Merchant workspace</Link><Link href="/dashboard">Account</Link></div></header><section className="section"><p className="section-kicker">MERCHANT OPERATIONS</p><h1 style={{fontSize:38}}>Customer orders</h1><p style={{color:"#68756e"}}>Only confirmed, paid orders can advance through fulfilment. Update each order as it progresses.</p>{orders.rows.length===0?<div style={{marginTop:24,padding:26,background:"#fff",borderRadius:14}}>No customer orders yet.</div>:<div style={{display:"grid",gap:14,marginTop:24}}>{orders.rows.map(o=><article key={o.id} style={{padding:20,background:"#fff",border:"1px solid #e8e9e2",borderRadius:14,display:"flex",justifyContent:"space-between",gap:16,flexWrap:"wrap",alignItems:"center"}}><div><strong>{o.order_number}</strong><p style={{fontSize:13,color:"#68756e",marginTop:5}}>Buyer: {o.buyer_name} · {new Date(o.created_at).toLocaleDateString("en-GB")}</p><p style={{fontSize:13,marginTop:5}}>Status: {o.status.replaceAll("_"," ")}</p><strong style={{display:"block",marginTop:7}}>{money(o.total_amount_minor,o.currency)}</strong></div>{nextStatus[o.status]&&<form action={advanceOrder}><input type="hidden" name="orderId" value={o.id}/><input type="hidden" name="nextStatus" value={nextStatus[o.status]}/><button className="btn btn-primary">Mark {nextStatus[o.status].replaceAll("_"," ")}</button></form>}</article>)}</div>}</section></main>;
}
