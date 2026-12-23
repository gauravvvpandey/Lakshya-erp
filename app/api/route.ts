export const dynamic = "force-dynamic";
import { events, access } from "../../db/schema";
import { getDb } from "../../db";
import { and, eq, asc, lt, or, sql } from "drizzle-orm";
import { session, config, matches } from "../access";
import { recordsFor, blobIO } from "../../lib/record-storage";
import {createHash} from "node:crypto";
import {after} from "next/server";
const env=process.env;
export const maxDuration=120;
import {
  audience,
  notice,
  results,
  boards,
  grades,
  groupName,
  cycle,
} from "../cycles";
import { derive, today, operationalHistory, studentVisibilityEvent } from "../data";
import {plan,paidThrough,allocations,periodPaid} from "../payment-plan";
// Enable explicitly after a secured, linked open-wa Easy API is set up.
const ready = () => {
  if (env.LAKSHYA_OPENWA_ENABLED !== "true" || !env.OPENWA_API_KEY || !env.OPENWA_BASE_URL) return false;
  try {const url=new URL(env.OPENWA_BASE_URL);return url.protocol==="https:"&&!url.username&&!url.password&&!url.search&&!url.hash;} catch {return false;}
};
const statusPath=(owner:string,seq:number)=>"lakshya-wa-status-v1/"+createHash("sha256").update(owner).digest("hex")+"/"+seq+".json";
async function historyFor(owner:string) {
  const history=(await recordsFor(owner).latest()) || [];
  // Preserve the journal's reservation, even if the provider's result is unknown.
  return Promise.all(history.map(async(e:any,i:number)=>{
    if(e.kind!=="Attendance"||!Object.values(e.delivery||{}).includes("Unconfirmed"))return e;
    const statuses=await blobIO.read(statusPath(owner,i+1)).catch(()=>null);
    return statuses?{...e,delivery:{...e.delivery,...statuses}}:e;
  }));
}
async function getRegister(req:Request) {
  const admin=await session(req);
  const owner=admin?.owner;
  if(!owner)return new Response(null,{status:401});
  const history=await historyFor(owner);
  return Response.json(admin.slot === 0 ? history : operationalHistory(history), {
    headers: {
      "Cache-Control": "private, no-store",
      "X-Messaging": ready() ? "ready" : "offline",
    },
  });
}
function parentNumber(value:any){
  const phone=String(value||"").replace(/\D/g,"");
  return /^[6-9]\d{9}$/.test(phone)?"91"+phone:/^91[6-9]\d{9}$/.test(phone)?phone:"";
}
async function send(student:any,event:any) {
  const phone=parentNumber(student.phone);
  if(!phone||!student.optIn||!ready())return "Not sent";
  try {
    const url=new URL(env.OPENWA_BASE_URL!);
    url.pathname=url.pathname.replace(/\/$/,"")+"/api/messages/sendText";
    const response=await fetch(url,{
      method:"POST",redirect:"error",
      headers:{"X-API-Key":env.OPENWA_API_KEY!,"Content-Type":"application/json"},
      body:JSON.stringify({to:phone+"@c.us",content:"Dear Parent, "+student.name+" was marked absent from Lakshya Educational Hub on "+event.date+". Please let us know the reason for the absence. Thank you. — Lakshya Educational Hub"}),
      signal:AbortSignal.timeout(8000),
    });
    const answer=await response.json().catch(()=>null);
    if(response.ok&&answer?.success===true&&typeof answer.data==="string"&&answer.data.length>0)return "Accepted";
    // Only explicit rejection is safe to label failed. Never automatically retry.
    return answer?.outcome==="not_sent"||answer?.error?.outcome==="not_sent"?"Failed":"Unconfirmed";
  }catch{return "Unconfirmed";}
}
async function saveRegister(req: Request) {
  const admin = await session(req);
  const owner = admin?.owner;
  if (!owner || req.headers.get("x-lakshya") !== "1" || req.headers.get("sec-fetch-site") === "cross-site")
    return new Response(null, { status: 403 });
  const payload = await req.json().catch(() => null) as any;
  if (!payload) return new Response(null, { status: 400 });
  let { seq, event } = payload;
  const mutationId=typeof payload.mutationId==="string"&&/^[a-f0-9-]{36}$/.test(payload.mutationId)?payload.mutationId:null;
  if(payload.mutationId!==undefined&&!mutationId)return Response.json({error:"Invalid save identifier. Reload and try again."},{status:400});
  const password = payload.password;
  const invalid = (error="Check the record details before saving.") => Response.json({error},{status:400});
  if (
    !event ||
    !Number.isSafeInteger(seq) ||
    seq < 1 ||
    ![
      "Student",
      "Batch",
      "Attendance",
      "Payment",
      "Expense",
      "Exam",
      "Homework",
      "Void",
      "Delete",
      "Edit",
    ].includes(event.kind) ||
    JSON.stringify(event).length > 100000
  )
    return invalid();
  const history = await historyFor(owner);
  const mutationHash=mutationId?createHash("sha256").update(JSON.stringify(event)).digest("hex"):null;
  const responseFor=(saved:any,index:number,full:any[],duplicate=false)=>{
    const visible=admin.slot===0?full:operationalHistory(full);
    const record=admin.slot===0?saved:visible[index]||{kind:"Hidden"};
    return Response.json({saved:true,seq:index+1,event:record,...(duplicate||admin.slot!==0?{history:visible}:{} )},{headers:{"Cache-Control":"private, no-store"}});
  };
  if(mutationId){
    const index=history.findIndex((e:any)=>e.mutationId===mutationId);
    if(index>=0){
      const prior:any=history[index];
      if(prior.mutationHash!==mutationHash||prior.mutationSlot!==admin.slot)return Response.json({error:"Save identifier already used. Refresh before retrying."},{status:409});
      return responseFor(prior,index,history,true);
    }
  }
  if (seq !== history.length + 1) return Response.json({error:"Records changed in another session. Refresh and try again."},{status:409});
  const { students, deletedStudents, batches, fees, expenses, sessions, tests, hw } = derive(history) as any;
  const oldStudent = [...students, ...deletedStudents].find((s:any) => s.id === event.id);
  const visibilityChange = event.kind === "Student" && (
    event.deleted === true || oldStudent?.deleted === true || /Deleted student|Restored student/i.test(String(event.recordAction || ""))
  );
  const destructive = visibilityChange || ["Delete","Void"].includes(event.kind);
  if (destructive) {
    if (admin.slot !== 0) return Response.json({error:"Only the owner can delete or restore records."},{status:403});
    if (typeof password !== "string" || !password) return Response.json({error:"Enter your owner password."},{status:403});
    const state = await config();
    if (!state) return invalid();
    const now = Date.now();
    const allowed = await (await getDb()).update(access).set({
      attempts:sql`case when "reset" <= ${now} then 1 else "attempts"+1 end`,
      reset:sql`case when "reset" <= ${now} then ${now+600000} else "reset" end`
    }).where(and(eq(access.id,1),or(lt(access.attempts,8),lt(access.reset,now)))).returning({id:access.id});
    if (!allowed.length) return Response.json({error:"Too many attempts. Try again in 10 minutes."},{status:429});
    if (!await matches(JSON.parse(state.accounts)[0],password)) return Response.json({error:"Incorrect owner password."},{status:403});
    await (await getDb()).update(access).set({attempts:0}).where(eq(access.id,1));
  }
  // Never accept a caller-provided audit identity or action label.
  delete event.recordedBy; delete event.stamp; delete event.seq; delete event.password; delete event.recordAction; delete event.mutationId; delete event.mutationHash; delete event.mutationSlot;
  if (event.kind === "Student") {
    if (visibilityChange) {
      if (!oldStudent || typeof event.deleted !== "boolean" || !!oldStudent.deleted === event.deleted) return invalid();
      event = {...studentVisibilityEvent(oldStudent,event.deleted), reason:typeof event.reason==="string"?event.reason.slice(0,500):""};
    } else {
      if (!/^SB\d+$/.test(event.id) || typeof event.name !== "string" || !event.name.trim()) return invalid();
      if(oldStudent){
        const linked=fees.filter((f:any)=>f.student===event.id&&!f.voided);
        if(linked.length && oldStudent.join!==event.join)return invalid("Joining date cannot change while fee records exist.");
        if(event.fee!==undefined && (!Number.isSafeInteger(+event.fee)||+event.fee<0||linked.some((f:any)=>allocations(f).some((a:any)=>periodPaid({...oldStudent,openingThrough:""},linked,a.period)>+event.fee))))return invalid("Monthly fee cannot be lower than a recorded cycle payment.");
      }
      if(oldStudent?.rosterFrom)event.rosterFrom=oldStudent.rosterFrom;
      if(oldStudent?.reference){
        event.reference=true;
        event.reviewed=event.reviewed===true;
        if(event.reviewed && (!event.join||!(Number(event.fee)>0))) return invalid("Confirm joining date and monthly fee before marking reviewed.");
        if(event.openingThrough && (!/^\d{4}-(0[1-9]|1[012])$/.test(event.openingThrough)||event.openingThrough<event.join.slice(0,7)||event.openingThrough>today().slice(0,7)))return invalid("Check the confirmed opening paid-through month.");
      }
      event.deleted = false;
      event.recordAction = oldStudent ? "Edited student" : "Added student";
    }
  }
  if (event.kind === "Batch" && (typeof event.name !== "string" || !event.name.trim() || ["__proto__","constructor","prototype"].includes(event.name) || batches.some((b:any)=>b.name.toLowerCase()===event.name.toLowerCase()))) return invalid();
  if (event.kind === "Delete") {
    const {entity,target,student:studentId} = event;
    let item:any;
    if (entity === "Batch") item = batches.find((x:any)=>x.name===target);
    if (entity === "Attendance") item = Object.hasOwn(sessions,target) ? sessions[target] : null;
    if (entity === "Payment") item = fees.find((x:any)=>x.seq===target && !x.voided);
    if (entity === "Expense") item = expenses.find((x:any)=>x.seq===target);
    if (entity === "Exam") item = tests.find((x:any)=>x.seq===target);
    if (entity === "Homework") item = hw.find((x:any)=>x.seq===target);
    if (!item || (studentId && !((entity==="Attendance" && item.marks?.[studentId]) || (entity==="Exam" && Object.hasOwn(item.scores,studentId))))) return invalid();
    const label = {Batch:"batch",Attendance:studentId?"attendance mark":"attendance register",Payment:"fee record",Expense:"expense",Exam:studentId?"test result":"test",Homework:"homework"}[entity as string] || entity;
    event = {kind:"Delete",entity,target,...(studentId?{student:studentId}:{}),recordAction:"Deleted "+label,
      name: [item.name || item.note || item.date, studentId].filter(Boolean).join(" · "),
      reason: typeof event.reason==="string" ? event.reason.slice(0,500) : ""};
  }
  if (event.kind === "Edit") {
    const {entity,target,patch:p} = event;
    if (!p || typeof p !== "object") return invalid();
    const str = (v:any) => typeof v === "string" && v.trim().length>0 && v.length<=500;
    const day = (v:any) => typeof v==="string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
    const amount = (v:any) => Number.isSafeInteger(+v) && +v>0;
    const mode = (v:any) => ["Cash","UPI","Bank"].includes(v);
    let item:any, patch:any;
    if(entity==="Batch"){
      item=batches.find((b:any)=>b.name===target);
      if(!item || !str(p.name) || ["__proto__","constructor","prototype"].includes(p.name) || !str(p.subject) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time) || batches.some((b:any)=>b.name!==target && b.name.toLowerCase()===p.name.toLowerCase())) return invalid("Enter a unique batch name, subject and start time.");
      patch={name:p.name.trim(),subject:p.subject.trim(),time:p.time};
    }
    if(entity==="Payment"){
      item=fees.find((f:any)=>f.seq===target&&!f.voided);
      const s=students.find((x:any)=>x.id===p.student);
      const previous=fees.filter((f:any)=>f.seq!==target&&!f.voided);
      const computed=plan(s,previous,p.period,Number(p.count||1),Number(p.amount));
      if(!item||!s||!computed?.valid||!day(p.date)||p.date>today()||!mode(p.mode))return invalid("Check the student, first fee cycle, months, amount, date and payment mode.");
      const info={...computed.info,till:s.reference&&!s.reviewed?"":paidThrough(s,[...previous,{student:s.id,allocations:computed.allocations}])};
      patch={student:s.id,name:s.name,group:groupName(s),period:p.period,count:Number(p.count||1),amount:+p.amount,date:p.date,mode:p.mode,brand:"Lakshya",allocations:computed.allocations,info};

    }
    if(entity==="Expense"){
      item=expenses.find((x:any)=>x.seq===target);
      if(!item||!str(p.category)||!str(p.note)||!amount(p.amount)||!mode(p.mode)||!day(p.date)||p.date>today())return invalid("Check the expense details.");
      patch={category:p.category,note:p.note,amount:+p.amount,mode:p.mode,date:p.date};
    }
    if(entity==="Attendance"){
      item=Object.hasOwn(sessions,target)?sessions[target]:null;
      const marks=p.marks;
      if(!item||!marks||typeof marks!=="object"||!Object.keys(marks).length||Object.entries(marks).some(([id,v])=>!Object.hasOwn(item.marks,id)||!["P","A"].includes(String(v))))return invalid("Only existing attendance marks can be edited here.");
      patch={marks};
    }
    if(entity==="Homework"){
      item=hw.find((x:any)=>x.seq===target);
      if(!item||!str(p.name)||!str(p.note)||!day(p.date))return invalid("Enter the homework title, assignment and due date.");
      patch={name:p.name,note:p.note,date:p.date};
    }
    if(entity==="Exam"){
      item=tests.find((x:any)=>x.seq===target);
      const scores=p.scores;
      if(!item||!str(p.name)||!day(p.date)||p.date>today()||!amount(p.max)||+p.max>10000||!scores||typeof scores!=="object"||!Object.keys(scores).length||Object.keys(scores).some(id=>!Object.hasOwn(item.scores,id))||Object.values({...item.scores,...scores}).some(v=>v!=="A"&&(v===""||v==null||!Number.isFinite(+v)||+v<0||+v>+p.max)))return invalid("Check the test name, maximum marks and student scores.");
      patch={name:p.name,date:p.date,max:+p.max,scores,summary:results({...item.scores,...scores},+p.max)};
    }
    if(!item||!patch)return invalid("This record is no longer available.");
    event={kind:"Edit",entity,target,patch,name:item.name||item.note||item.date,recordAction:"Edited "+(entity==="Payment"?"fee record":entity==="Exam"?"test":entity.toLowerCase())};
  }
  if (event.kind==="Void") event.recordAction="Voided transaction";
  const student = students.find((s: any) => s.id === event.student);
  if (event.kind === "Payment") {
    const count=Number(event.count||1);
    const computed=plan(student,fees,event.period,count,Number(event.amount));
    if(!computed?.valid||!["Cash","UPI","Bank"].includes(event.mode)||!/^\d{4}-\d{2}-\d{2}$/.test(event.date)||event.date>today()||!Number.isFinite(Date.parse(event.date)))return invalid("Check the payment amount, selected fee cycles and date.");
    event={kind:"Payment",student:student.id,name:student.name,group:groupName(student),period:event.period,count,amount:computed.received,mode:event.mode,date:event.date,brand:"Lakshya",allocations:computed.allocations,info:{...computed.info,till:student.reference&&!student.reviewed?"":paidThrough(student,[...fees,{student:student.id,allocations:computed.allocations}])}};

  }
  if (
    event.kind === "Void" &&
    ![...fees, ...expenses].some((f) => f.seq === event.target && !f.voided)
  )
    return invalid();
  let recipients: any[] = [];
  if (event.kind === "Attendance") {
    const list = students.filter(
      (s: any) => (s.join || s.rosterFrom || "") <= event.date && (!s.end || s.end > event.date),
    );
    if (
      !list.length ||
      !/^\d{4}-\d{2}-\d{2}$/.test(event.date) ||
      event.date > today() ||
      list.some((s: any) => !["P", "A"].includes(event.marks?.[s.id])) || Object.keys(event.marks || {}).length !== list.length
    )
      return invalid();
    event.delivery = {};
    const sent = history.filter(
      (e) => e.kind === "Attendance" && e.date === event.date,
    );
    for (const s of list) {
      if (event.marks[s.id] !== "A") continue;
      const prev = sent.find((e) =>
        ["Accepted", "Unconfirmed"].includes(e.delivery?.[s.id]),
      );
      if (prev) {
        event.delivery[s.id] = prev.delivery[s.id];
        continue;
      }
      const notify =
        event.send === true &&
        event.date === today() &&
        ready() &&
        s.optIn === true &&
        Boolean(parentNumber(s.phone)) &&
        sessions[event.date]?.marks?.[s.id] !== "A";
      if (notify) recipients.push(s);
      event.delivery[s.id] = notify ? "Unconfirmed" : "Not sent";
    }
  }
  if (["Exam", "Homework"].includes(event.kind)) {
    if (
      !grades.includes(event.grade) ||
      !boards.includes(event.board) ||
      !event.name.trim()
    )
      return invalid();
    const list = audience(
      students,
      event.grade,
      event.board,
      event.kind === "Exam" ? event.date : today(),
    );
    if (
      !list.length ||
      JSON.stringify(event.ids) !== JSON.stringify(list.map((s: any) => s.id))
    )
      return invalid();
    event.batch = groupName(event);
    if (event.kind === "Exam") {
      if (
        !(event.max > 0) ||
        Object.keys(event.scores).length !== list.length ||
        list.some((s: any) => {
          let v = event.scores[s.id];
          return (
            v !== "A" && !(v !== "" && v != null && +v >= 0 && +v <= +event.max)
          );
        })
      )
        return invalid();
      event.summary = results(event.scores, event.max);
    } else if (!event.note.trim()) return invalid();
    event.delivery = {};
    for (const s of list) {
      event.delivery[s.id] = "Draft";
    }
  }
  event.recordedBy = admin?.id;
  if(mutationId)Object.assign(event,{mutationId,mutationHash,mutationSlot:admin.slot});
  const stamp=new Date().toISOString();
  try {
    const saved=await recordsFor(owner).append(history,{...event,stamp});
    if(!saved){
      const refreshed=await historyFor(owner);
      const index=mutationId?refreshed.findIndex((e:any)=>e.mutationId===mutationId&&e.mutationHash===mutationHash&&e.mutationSlot===admin.slot):-1;
      if(index>=0)return responseFor(refreshed[index],index,refreshed,true);
      return Response.json({error:"Another administrator saved at the same time. Refresh and check your entry before retrying."},{status:409});
    }
    after(()=>recordsFor(owner).prune());
  }catch(err:any){console.error("Lakshya storage write failed",err?.name||"Error");return Response.json({error:"Storage is temporarily unavailable. Refresh and try again."},{status:503});}
  // Send only after the immutable attendance save confirms. Unconfirmed is
  // reserved before provider calls, preventing duplicate alerts on retries.
  if(event.kind==="Attendance" && recipients.length){
    const statuses:Record<string,string>={};
    for(let i=0;i<recipients.length;i+=5){
      await Promise.all(recipients.slice(i,i+5).map(async s=>{statuses[s.id]=await send(s,event);}));
    }
    try {await blobIO.create(statusPath(owner,seq),statuses);event.delivery={...event.delivery,...statuses};}
    catch { /* saved reservation remains Unconfirmed — no automatic retry */ }
  }
  const final={...event,stamp};
  // Preserve the legacy response for an already-open older client.
  if(!mutationId)return Response.json(admin.slot===0?final:{ok:true},{headers:{"Cache-Control":"private, no-store"}});
  return responseFor(final,seq-1,[...history,final]);
}

export async function GET(req:Request){
 try{return await getRegister(req)}catch(err:any){console.error("Lakshya register read failed",err?.name||"Error");return Response.json({error:"Register temporarily unavailable. Reconnect and refresh."},{status:503,headers:{"Cache-Control":"private, no-store"}})}
}
export async function POST(req:Request){
 try{return await saveRegister(req)}catch(err:any){console.error("Lakshya save request failed",err?.name||"Error");return Response.json({error:"Save could not be confirmed. Retry the same entry to check for an existing save."},{status:503,headers:{"Cache-Control":"private, no-store"}})}
}
