"use client";
import {useEffect,useState} from "react";
import {Download,Share2,MessageCircle} from "lucide-react";
import {drawDailyReport} from "./report-art";
import {fmt} from "./data";
import {groupName} from "./cycles";

export function parentNumber(value){
 const phone=String(value||"").replace(/\D/g,"");
 return /^[6-9]\d{9}$/.test(phone)?"91"+phone:/^91[6-9]\d{9}$/.test(phone)?phone:"";
}
export function AbsenceMessages({event,students,connected}){
 const absent=students.filter(s=>event.marks?.[s.id]==="A");
 return <div className="daily-parent-list">
  <h3>Individual absence messages</h3>
  <small className="hint">{connected?"Only opted-in parents with valid numbers receive automatic alerts for new absences today.":"WhatsApp is not connected for automatic delivery. Open each parent's prepared message and tap Send in WhatsApp."}</small>
  {!absent.length&&<p>No absent students to notify.</p>}
  {absent.map(s=>{
   const phone=parentNumber(s.phone),status=event.delivery?.[s.id]||"Not sent";
   return <div className="line" key={s.id}>
    <div><b>{s.name}</b><br/><small>{status==="Accepted"?"Accepted by WhatsApp":status==="Unconfirmed"?"Delivery unconfirmed — check before resending":status==="Failed"?"Automatic send failed":!phone?"Parent number missing or invalid":!s.optIn?"Parent permission not recorded":"Not sent"}</small></div>
    {phone&&s.optIn&&status!=="Accepted"&&status!=="Unconfirmed"&&<a target="_blank" rel="noreferrer" href={"https://wa.me/"+phone+"?text="+encodeURIComponent("Dear Parent, "+s.name+" was marked absent from Lakshya Educational Hub on "+fmt(event.date)+". Please let us know the reason for the absence. Thank you. — Lakshya Educational Hub")}><MessageCircle/> Open WhatsApp</a>}
   </div>
  })}
 </div>;
}
export default function DailyAttendanceReport({event,students,connected}){
 const [file,setFile]=useState(null),[url,setUrl]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const rows=students.filter(s=>["P","A"].includes(event.marks?.[s.id])).map(s=>({name:s.name,group:groupName(s),mark:event.marks[s.id]})).sort((a,b)=>a.group.localeCompare(b.group,undefined,{numeric:true})||a.name.localeCompare(b.name));
 const filename="Lakshya-Daily-Attendance-"+event.date+".png";
 useEffect(()=>{
  let cancelled=false,objectUrl;
  const logo=new Image();logo.src="/brand/lockup-light.png";
  const generate=async()=>{
   await logo.decode();
   await Promise.allSettled([400,700].map(w=>document.fonts?.load(w+" 24px ReceiptManrope")));
   if(cancelled)return;
   const canvas=document.createElement("canvas");
   drawDailyReport(canvas,{date:event.date,rows,logo});
   const blob=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error("Could not make PNG")),"image/png"));
   if(cancelled)return;
   const f=new File([blob],filename,{type:"image/png"});
   objectUrl=URL.createObjectURL(f);setFile(f);setUrl(objectUrl);
  };
  generate().catch(()=>{if(!cancelled)setError("Could not generate the image. Close and reopen the report.");});
  return()=>{cancelled=true;if(objectUrl)URL.revokeObjectURL(objectUrl)};
 },[event,students]);
 function download(){
  if(!file||!url)return;
  const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
 }
 async function share(){
  if(!file)return;
  if(navigator.share&&navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file],title:"Lakshya daily attendance"});setNotice("Confirm the selected group in WhatsApp.");return;}catch(err){if(err.name==="AbortError")return;}
  }
  download();setNotice("PNG downloaded. Attach it to your class WhatsApp group.");
 }
 return <>
  {error?<p role="alert">{error}</p>:url?<img className="daily-report-preview" src={url} alt={"Daily attendance, "+fmt(event.date)}/>:<p role="status">Generating daily attendance PNG…</p>}
  <div className="actions report-actions"><button type="button" className="primary" disabled={!file} onClick={download}><Download/> Download PNG</button><button type="button" disabled={!file} onClick={share}><Share2/> Share to WhatsApp group</button></div>
  <small className="hint">This image includes student names, classes and attendance status, but no contact details. Share only with your authorized class group.</small>
  {notice&&<p role="status">{notice}</p>}
  <AbsenceMessages {...{event,students,connected}}/>
 </>;
}
