"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState,type FormEvent } from "react";
export default function SignUpPage(){
 const router=useRouter();const [error,setError]=useState("");const [pending,setPending]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setPending(true);setError("");
  const data=new FormData(event.currentTarget);
  try{
   const response=await fetch("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:data.get("fullName"),email:data.get("email"),password:data.get("password")})});
   const body=await response.json();
   if(!response.ok){setError(body.error||"Could not create account.");setPending(false);return;}
   router.replace("/dashboard");router.refresh();
  }catch{setError("Could not create account. Please try again.");setPending(false);}
 }
 return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#f8f7f2"}}><section style={{width:"100%",maxWidth:460,background:"#fff",padding:32,borderRadius:22,border:"1px solid #e8e9e2"}}><Link href="/" className="brand"><span className="brand-mark">A</span>AfriBridge Commerce</Link><p className="section-kicker" style={{marginTop:32}}>JOIN THE NETWORK</p><h1 style={{fontSize:32,letterSpacing:-1.2,margin:"8px 0"}}>Create your account</h1><p style={{color:"#68756e",fontSize:14,lineHeight:1.7}}>Register with your name, email and password.</p><form onSubmit={submit} style={{display:"grid",gap:14,marginTop:22}}><label style={labelStyle}>Full name<input name="fullName" required minLength={2} maxLength={100} autoComplete="name" style={fieldStyle}/></label><label style={labelStyle}>Email address<input name="email" type="email" required autoComplete="email" style={fieldStyle}/></label><label style={labelStyle}>Password<input name="password" type="password" required minLength={6} maxLength={72} autoComplete="new-password" style={fieldStyle}/></label>{error&&<p role="alert" style={{color:"#b42318",fontSize:13}}>{error}</p>}<button className="btn btn-primary" disabled={pending}>{pending?"Creating account…":"Create account"}</button></form><p style={{fontSize:13,color:"#68756e",marginTop:22}}>Already registered? <Link href="/sign-in" style={{color:"#176b4b",fontWeight:700}}>Sign in</Link></p></section></main>;
}
const labelStyle:React.CSSProperties={fontSize:13,fontWeight:700};
const fieldStyle:React.CSSProperties={display:"block",width:"100%",padding:"13px 14px",marginTop:7,border:"1px solid #dfe4dc",borderRadius:10,fontSize:14};
