import {addMonth,cycle} from './cycles.js';
export const allocations = f => Array.isArray(f.allocations) ? f.allocations : [{period:f.period,amount:Number(f.amount)}];
export function periodPaid(s,fees,m){
  if(s.openingThrough && m<=s.openingThrough && m>=s.join.slice(0,7)) return Number(s.fee);
  return fees.filter(f=>!f.voided&&f.student===s.id).flatMap(allocations).filter(a=>a.period===m).reduce((n,a)=>n+Number(a.amount),0);
}
export function plan(s,fees,start,count,amount){
 if(!s?.join||!/^\d{4}-(0[1-9]|1[012])$/.test(start)||start<s.join.slice(0,7)||!Number.isSafeInteger(count)||count<1||count>12||!(Number(s.fee)>0))return null;
 const rows=[];let expected=0;
 for(let i=0;i<count;i++){const period=addMonth(start,i);if(s.end&&cycle(s,period).start>=s.end)return null;const balance=Math.max(0,Number(s.fee)-periodPaid(s,fees,period)); rows.push({period,balance});expected+=balance;}
 const received=amount==null?expected:Number(amount);
 if(!Number.isSafeInteger(received)||received<=0||received>10000000)return {rows,expected,received,allocations:[],remaining:expected,valid:false};
 let left=received;const applied=[];
 for(let i=0;left>0&&i<120;i++){
   const period=addMonth(start,i);if(s.end&&cycle(s,period).start>=s.end)break;
   const balance=Math.max(0,Number(s.fee)-periodPaid(s,fees,period));const pay=Math.min(left,balance);
   if(pay>0){applied.push({period,amount:pay});left-=pay;}
 }
 const last=applied.at(-1)?.period||start;const rangeEnd=addMonth(start,count-1);
 const end=last>rangeEnd?last:rangeEnd;
 const rest=rows.reduce((n,r)=>n+Math.max(0,r.balance-(applied.find(a=>a.period===r.period)?.amount||0)),0);
 return {rows,expected,received,allocations:applied,remaining:rest,valid:left===0&&applied.length>0,extra:left,info:{...cycle(s,start),end:cycle(s,end).end,dueDate:cycle(s,end).dueDate,coverage:(count===1?'1 month':count+' months')+(last>rangeEnd?' + advance':''),balance:rest}};
}
export function paidThrough(s,fees){
 if(!s.join)return '';
 let last='';for(let i=0;i<1200;i++){let m=addMonth(s.join.slice(0,7),i);if(periodPaid(s,fees,m)<Number(s.fee)||!(Number(s.fee)>0))break;last=cycle(s,m).end;}return last;
}
