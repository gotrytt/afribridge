"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signInAction, type AuthState } from "@/lib/auth/actions";
const initialState: AuthState = {};
export default function SignInPage() {
 const [state, action, pending] = useActionState(signInAction, initialState);
 return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#f8f7f2"}}><section style={{width:"100%",maxWidth:440,background:"#fff",padding:32,borderRadius:22,border:"1px solid #e8e9e2"}}><Link href="/" className="brand"><span className="brand-mark">A</span>afri<span style={{color:"#176b4b"}}>bridge</span></Link><p className="section-kicker" style={{marginTop:32}}>WELCOME BACK</p><h1 style={{fontSize:32,letterSpacing:-1.2,margin:"8px 0"}}>Sign in to AfriBridge</h1><p style={{color:"#68756e",fontSize:14,lineHeight:1.7}}>Continue discovering businesses and managing your marketplace activity.</p><form action={action} style={{display:"grid",gap:14,marginTop:24}}><label style={{fontSize:13,fontWeight:700}}>Email address<input name="email" type="email" required autoComplete="email" style={fieldStyle}/></label><label style={{fontSize:13,fontWeight:700}}>Password<input name="password" type="password" required minLength={8} autoComplete="current-password" style={fieldStyle}/></label>{state.error&&<p role="alert" style={{color:"#b42318",fontSize:13}}>{state.error}</p>}<button className="btn btn-primary" disabled={pending} style={{width:"100%",marginTop:6}}>{pending?"Signing in…":"Sign in"}</button></form><p style={{fontSize:13,color:"#68756e",marginTop:22}}>New to AfriBridge? <Link href="/sign-up" style={{color:"#176b4b",fontWeight:700}}>Create an account</Link></p></section></main>;
}
const fieldStyle:React.CSSProperties={display:"block",width:"100%",padding:"13px 14px",marginTop:7,border:"1px solid #dfe4dc",borderRadius:10,fontSize:14};
