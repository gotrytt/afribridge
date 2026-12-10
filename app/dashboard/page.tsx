import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { SignOutButton } from "@/components/sign-out-button";
export default async function DashboardPage(){
 const session=await auth.api.getSession({headers:await headers()});if(!session)redirect("/sign-in");
 const admin=await pool.query("SELECT 1 FROM user_roles WHERE user_id=$1 AND role='admin' LIMIT 1",[session.user.id]);
 const name=session.user.name||session.user.email;
 return <main style={{minHeight:"100vh",background:"#f8f7f2"}}><header className="site-header"><div className="header-inner"><Link href="/" className="brand"><span className="brand-mark">A</span>afri<span style={{color:"#176b4b"}}>bridge</span></Link><SignOutButton/></div></header><section className="section"><p className="section-kicker">YOUR WORKSPACE</p><h1 style={{fontSize:38,letterSpacing:-1.6,margin:"10px 0"}}>Welcome, {name}</h1><p style={{color:"#68756e"}}>Your AfriBridge account is active. Choose where you want to continue.</p><div className="story-points" style={{marginTop:30,maxWidth:760}}><div className="story-point"><strong>Buyer marketplace</strong><span>Discover Nigerian products, compare suppliers and request quotations.</span><Link href="/marketplace" style={{color:"#176b4b",fontWeight:700}}>Browse marketplace →</Link><Link href="/concierge" style={{color:"#176b4b",fontWeight:700}}>Ask the AI Concierge →</Link><Link href="/dashboard/quotes" style={{color:"#176b4b",fontWeight:700}}>View quotations →</Link><Link href="/dashboard/orders" style={{color:"#176b4b",fontWeight:700}}>Track orders →</Link></div><div className="story-point"><strong>Merchant workspace</strong><span>Manage your business profile and product catalogue after applying.</span><Link href="/merchant/dashboard" style={{color:"#176b4b",fontWeight:700}}>Open merchant workspace →</Link><Link href="/merchant/apply" style={{color:"#176b4b",fontWeight:700}}>Apply as a merchant →</Link></div>{admin.rows.length>0&&<div className="story-point"><strong>Platform administration</strong><span>Review merchant applications and manage marketplace trust.</span><Link href="/admin/merchants" style={{color:"#176b4b",fontWeight:700}}>Review applications →</Link></div>}</div></section></main>;
}
