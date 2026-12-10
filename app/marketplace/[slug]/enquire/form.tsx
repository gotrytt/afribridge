"use client";
import Link from "next/link";
import { useActionState } from "react";
import { submitInquiry,type InquiryState } from "./actions";
const initial:InquiryState={};
export function EnquiryForm({slug}:{slug:string}){
 const [state,action,pending]=useActionState(submitInquiry,initial);
 return <main style={{minHeight:"100vh",background:"#f8f7f2",padding:24,display:"grid",placeItems:"center"}}><section style={{width:"100%",maxWidth:580,background:"#fff",padding:32,borderRadius:20,border:"1px solid #e8e9e2"}}><Link href={`/marketplace/${slug}`} style={{color:"#176b4b",fontWeight:700}}>← Product details</Link><p className="section-kicker" style={{marginTop:28}}>CONTACT THE MERCHANT</p><h1 style={{fontSize:32,margin:"8px 0"}}>Request a quotation</h1><p style={{fontSize:14,color:"#68756e",lineHeight:1.7}}>Tell the merchant what you need. They will respond with a quotation for your review.</p><form action={action} style={{display:"grid",gap:14,marginTop:22}}><input type="hidden" name="slug" value={slug}/><label style={labelStyle}>Quantity<input name="quantity" type="number" min="1" defaultValue="1" required style={fieldStyle}/></label><label style={labelStyle}>Delivery destination<select name="destination" defaultValue="GB" style={fieldStyle}><option value="GB">United Kingdom</option><option value="NG">Nigeria</option><option value="US">United States</option><option value="CA">Canada</option><option value="IE">Ireland</option><option value="OTHER">Other</option></select></label><label style={labelStyle}>Message<textarea name="message" minLength={10} maxLength={3000} required rows={5} placeholder="Describe sizes, colours, customisation, delivery expectations or other requirements." style={fieldStyle}/></label>{state.error&&<p role="alert" style={{color:"#b42318",fontSize:13}}>{state.error}</p>}<button className="btn btn-primary" disabled={pending}>{pending?"Sending…":"Send quotation request"}</button></form></section></main>;
}
const labelStyle:React.CSSProperties={fontSize:13,fontWeight:700};
const fieldStyle:React.CSSProperties={display:"block",width:"100%",padding:12,marginTop:6,border:"1px solid #dfe4dc",borderRadius:9,fontSize:14,background:"#fff"};
