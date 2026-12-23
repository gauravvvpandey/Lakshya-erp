"use client";
import {useEffect,useState} from "react";
import {Download,Share2,MessageCircle} from "lucide-react";
import {W,H,drawReport} from "./report-art.js";

function image(src){
 return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error("Unable to load report artwork."));img.src=src;});
}
function download(blob,fileName){
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=fileName;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function fileNamePart(v){return String(v||"report").replace(/[^\p{L}\p{N}._-]+/gu,"-").slice(0,75)}
export default function ReportImage({type,data,student,brand="Lakshya",children}){
 const [file,F]=useState(null),[url,U]=useState(null),[error,E]=useState(""),[notice,N]=useState("");
 const event=data.event, period=data.log?.period;
 const base=type==="fee"?"Receipt-"+String(event.seq).padStart(6,"0"):type==="attendance"?"Attendance-"+period:"Test-"+event.date+"-"+String(event.seq||"");
 const filename=brand+"-"+base+"-"+fileNamePart(student?.id||event?.student)+".png";
 useEffect(()=>{
  let active=true, objectUrl;
  F(null);U(null);E("");N("");
  async function generate(){
   const [logo,signature]=await Promise.all([
     image("/brand/lockup-light.png"),
     brand==="Lakshya"&&!event?.voided?image("/api/signature").catch(()=>null):Promise.resolve(null),
     document.fonts?Promise.allSettled([400,700].map(w=>document.fonts.load(w+" 24px ReceiptManrope"))):Promise.resolve(),
   ]);
   if(!active)return;
   const word=document.createElement("canvas");word.width=logo.naturalWidth;word.height=logo.naturalHeight;
   const ctx=word.getContext("2d");ctx.drawImage(logo,0,0);ctx.globalCompositeOperation="source-in";ctx.fillStyle="#fdfbf8";ctx.fillRect(0,0,word.width,word.height);
   const canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;drawReport(canvas,{type,data,student:student||{id:event?.student,name:event?.name},brand,logo,word,signature});
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error("Unable to generate image.")),"image/png"));
   if(!active)return;const f=new File([blob],filename,{type:"image/png"});objectUrl=URL.createObjectURL(f);F(f);U(objectUrl);
  }
  generate().catch(err=>{if(active)E(err.message||"Unable to generate image. Please reopen the report.")});
  return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl)};
 },[type,event?.seq,event?.voided,event?.date,period,student?.id,brand]);
 async function share(){
  if(!file)return;
  N("");
  if(navigator.share&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file],title:brand+" "+base});N("Share menu completed. Confirm delivery in WhatsApp.");return;}
    catch(err){if(err.name==="AbortError")return;}
  }
  download(file,filename);N("Image downloaded. Open the parent's WhatsApp chat and attach the PNG.");
 }
 const phone=(!event?.voided&&student?.phone)?String(student.phone).replace(/\D/g,""):"";
 const recipient=/^[6-9]\d{9}$/.test(phone)?"91"+phone:/^91[6-9]\d{9}$/.test(phone)?phone:"";
 return <>
  {error&&<p role="alert" className="error">{error}</p>}
  {!url&&!error&&<p role="status">Generating image…</p>}
  {url&&<img className="receipt report-image" src={url} alt={brand+" "+type+" report for "+(student?.name||event?.name||"student")}/>}
  <div className="actions nop report-actions">
   <button type="button" className="primary" disabled={!file} onClick={()=>download(file,filename)}><Download/> Download image</button>
   {!event?.voided&&<button type="button" disabled={!file} onClick={share}><Share2/> Share image</button>}
   {recipient&&<a href={"https://wa.me/"+recipient} target="_blank" rel="noreferrer" aria-label="Open parent WhatsApp chat"><MessageCircle/> Parent chat</a>}
   {children}
  </div>
  {!event?.voided&&<small className="report-note">Choose WhatsApp in your device’s share menu. On desktop, download the PNG and attach it in the parent’s chat.</small>}
  {notice&&<p className="hint" role="status">{notice}</p>}
 </>;
}
