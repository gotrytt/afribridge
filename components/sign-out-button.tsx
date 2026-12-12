"use client";
import { useRouter } from "next/navigation";
export function SignOutButton(){
 const router=useRouter();
 async function logout(){await fetch("/api/auth/logout",{method:"POST"});router.replace("/");router.refresh();}
 return <button className="btn btn-light" onClick={logout}>Sign out</button>;
}
