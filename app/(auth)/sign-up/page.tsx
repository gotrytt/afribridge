"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState, type FormEvent } from "react";
import { GoogleSignInButton } from "@/components/google-sign-in-button";

export default function SignUpPage() {
 const router=useRouter(); const [error,setError]=useState(""); const [pending,setPending]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError("");setPending(true);
  const data=new FormData(event.currentTarget);
  const payload={name:String(data.get("fullName")||"").trim(),email:String(data.get("email")||"").trim().toLowerCase(),password:String(data.get("password")||"")};
  try {
   const response=await fetch("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   const body=await response.json().catch(()=>({}));
   if(!response.ok){setError(body.error||"We could not create your account.");setPending(false);return;}
   const result=await signIn("credentials",{email:payload.email,password:payload.password,redirect:false,callbackUrl:"/dashboard"});
   if(!result||result.error){setError("Your account was created, but automatic sign-in failed. Please sign in.");setPending(false);router.push("/sign-in");return;}
   router.replace(result.url||"/dashboard");router.refresh();
  } catch {setError("Account creation is temporarily unavailable. Please try again.");setPending(false);}
 }
 return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#f8f7f2"}}><section style={{width:"100%",maxWidth:460,background:"#fff",padding:32,borderRadius:22,border:"1px solid #e8e9e2"}}><Link href="/" className="brand"><span className="brand-mark">A</span>AfriBridge Commerce</Link><p className="section-kicker" style={{marginTop:32}}>JOIN THE NETWORK</p><h1 style={{fontSize:32,letterSpacing:-1.2,margin:"8px 0"}}>Create your account</h1><p style={{color:"#68756e",fontSize:14,lineHeight:1.7}}>Start as a buyer, then apply to become a merchant. Your account is active immediately; email confirmation is not yet required.</p><GoogleSignInButton /><div style={{display:"flex",alignItems:"center",gap:12,margin:"20px 0",color:"#89938d",fontSize:12}}><span style={{height:1,background:"#e8e9e2",flex:1}}/>OR SIGN UP WITH EMAIL<span style={{height:1,background:"#e8e9e2",flex:1}}/></div><form onSubmit={submit} style={{display:"grid",gap:14,marginTop:12}}><label style={labelStyle}>Full name<input name="fullName" required minLength={2} maxLength={100} autoComplete="name" style={fieldStyle}/></label><label style={labelStyle}>Email address<input name="email" type="email" required autoComplete="email" style={fieldStyle}/></label><label style={labelStyle}>Password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" style={fieldStyle}/></label>{error&&<p role="alert" style={{color:"#b42318",fontSize:13}}>{error}</p>}<button className="btn btn-primary" disabled={pending}>{pending?"Creating account…":"Create account"}</button></form><p style={{fontSize:13,color:"#68756e",marginTop:22}}>Already registered? <Link href="/sign-in" style={{color:"#176b4b",fontWeight:700}}>Sign in</Link></p></section></main>;
}
const labelStyle:React.CSSProperties={fontSize:13,fontWeight:700};
const fieldStyle:React.CSSProperties={display:"block",width:"100%",padding:"13px 14px",marginTop:7,border:"1px solid #dfe4dc",borderRadius:10,fontSize:14};
