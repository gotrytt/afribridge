import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOutAction } from "@/lib/auth/actions";
export default async function DashboardPage() {
 const supabase = await createSupabaseServerClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) redirect("/sign-in");
 const name = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : user.email;
 return <main style={{minHeight:"100vh",background:"#f8f7f2"}}><header className="site-header"><div className="header-inner"><Link href="/" className="brand"><span className="brand-mark">A</span>afri<span style={{color:"#176b4b"}}>bridge</span></Link><form action={signOutAction}><button className="btn btn-light">Sign out</button></form></div></header><section className="section"><p className="section-kicker">YOUR WORKSPACE</p><h1 style={{fontSize:38,letterSpacing:-1.6,margin:"10px 0"}}>Welcome, {name}</h1><p style={{color:"#68756e"}}>Your AfriBridge account is ready. The marketplace workspace modules are being connected in the next delivery milestone.</p><div className="story-points" style={{marginTop:30,maxWidth:760}}><div className="story-point"><strong>Buyer account</strong><span>Discover products, contact merchants and manage purchase activity.</span></div><div className="story-point"><strong>Merchant application</strong><span>Merchant onboarding and verification are the next workflow to be enabled.</span></div></div><p style={{marginTop:28}}><Link className="btn btn-primary" href="/#discover">Explore marketplace</Link></p></section></main>;
}
