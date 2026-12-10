import { EnquiryForm } from "./form";
export default async function EnquirePage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 return <EnquiryForm slug={slug}/>;
}
