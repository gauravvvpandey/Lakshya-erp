"use client";
import {useState} from "react";
import {money,fmt} from "./data";
import {cycle,groupName,addMonth,bills} from "./cycles";
import {plan,periodPaid,paidThrough} from "./payment-plan";
import ReportImage from "./ReportImage";
export function Receipt({e,s,fees,show,del}){
 const student=s||{id:e.student,name:e.name,batch:e.group};
 let info=e.info||{}; if(s?.reference&&!s.reviewed)info={...info,till:"",unverified:true};
 if(s?.join && !e.allocations){info={...cycle(s,e.period),balance:Math.max(0,s.fee-periodPaid(s,fees.filter(f=>f.seq<=e.seq),e.period))};info.till=paidThrough(s,fees.filter(f=>f.seq<=e.seq));}
 return <ReportImage type="fee" data={{event:e,info}} student={student} brand="Lakshya">{!e.voided&&del("Payment",e)}</ReportImage>;
}
export function Payment({students,initial,valid,now,save,busy}){
 const [id,I]=useState(initial.id),[pick,M]=useState(initial.cycleMonth||""),[count,C]=useState(1),[custom,U]=useState(""),[received,D]=useState(now);
 const s=students.find(v=>v.id===id);
 const eligible=s?.join&&Number(s.fee)>0;
 let first=s?.join?.slice(0,7), start=now.slice(0,7);
 if(eligible){if(!s.reference||s.reviewed)start=bills(s,now.slice(0,7),valid,now).find(v=>v.balance>0)?.period||start;
 if(start<first)start=first;for(let i=0;i<120&&periodPaid(s,valid,start)>=Number(s.fee);i++)start=addMonth(start);}
 const m=pick||start,p=eligible?plan(s,valid,m,count,custom===""?null:custom):null;
 function submit(e){e.preventDefault();if(!p?.valid)return;const data=Object.fromEntries(new FormData(e.currentTarget));save({kind:"Payment",student:id,period:m,count,amount:p.received,mode:data.mode,date:received,brand:"Lakshya"});}
 return <form onSubmit={submit}>
 <label>Student<select value={id} onChange={e=>{I(e.target.value);M("");C(1);U("");}}>{students.filter(x=>!x.end||x.id===id).map(x=><option key={x.id} value={x.id}>{x.name} · {x.id}</option>)}</select></label>
 {s?.reference&&!s.reviewed&&<div className="hint">Imported reference — previous dues are unverified. Confirm the selected starting month before collecting. {s.referencePaidTill&&<>Sheet paid till: {fmt(s.referencePaidTill)}.</>} {s.referenceNextDue&&<>Sheet next due: {fmt(s.referenceNextDue)}.</>}</div>}
 {!eligible?<div className="hint">Add the student's joining date and monthly fee in Students → Edit before collecting payment.</div>:<>
 <label>First fee cycle<input type="month" min={first} max="2100-12" value={m} required onChange={e=>{if(e.target.value){M(e.target.value);U("");}}}/></label>
 <div className="fee-slider"><div className="row"><b>Number of months</b><strong>{count} {count===1?"month":"months"}</strong></div><div className="range-row"><button type="button" onClick={()=>{C(Math.max(1,count-1));U("");}} disabled={count===1}>−</button><input aria-label="Number of fee months" type="range" min="1" max="12" step="1" value={count} onChange={e=>{C(+e.target.value);U("");}}/><button type="button" onClick={()=>{C(Math.min(12,count+1));U("");}} disabled={count===12}>+</button></div><div className="row"><small>1 month</small><small>12 months</small></div></div>
 {p&&<div className="hint"><b>{fmt(cycle(s,m).start)} – {fmt(cycle(s,addMonth(m,count-1)).end)}</b><br/>Monthly fee: {money(s.fee)} · Selected balance: {money(p.expected)}</div>}
 <label>Custom amount received (₹)<input type="number" min="1" max="10000000" step="1" value={custom===""?(p?.expected||""):custom} onChange={e=>U(e.target.value)} required/><small>Enter the actual amount paid, even if it differs from the selected balance.</small></label>
 {p&&<button type="button" onClick={()=>U("")}>Reset to calculated amount · {money(p.expected)}</button>}
 {p?.allocations.length>0&&<div className="fee-allocation"><b>Payment allocation</b>{p.allocations.map(a=><div className="row" key={a.period}><small>{fmt(cycle(s,a.period).start)} – {fmt(cycle(s,a.period).end)}</small><b>{money(a.amount)}</b></div>)}<div className="row"><span>Selected balance remaining</span><b>{money(p.remaining)}</b></div>{p.received>p.expected&&<small>Extra amount will be applied to future unpaid cycles.</small>}</div>}
 {p&&!p.valid&&<p className="hint">Choose a valid fee period and positive amount that can be allocated.</p>}
 <div className="pair"><label>Payment method<select name="mode"><option>Cash</option><option>UPI</option><option>Bank</option></select></label><label>Received on<input required type="date" max={now} value={received} onChange={e=>D(e.target.value)}/></label></div>
 <button className="primary" disabled={!p?.valid||busy}>{busy?"Saving…":"Record "+money(p?.received||0)+" & create receipt"}</button></>}
 </form>;
}
