import { money, fmt } from "./data.js";
export const W=1080,H=1500;
const ink='#fbf6f0', muted='#e6ddd1', subtle='#cec4b7', gold='#f6dba1', green='#a8f0d5', red='#ffc5d1';
const p={bg:'#302b27',light:'#fdf9f4',violet:'#debf94'};
function art(c,height=H){
 const lin=(x,y,X,Y,stops)=>{const g=c.createLinearGradient(x,y,X,Y);stops.forEach(([n,s])=>g.addColorStop(n,s));return g};
 const radial=(x,y,r,stops)=>{const g=c.createRadialGradient(x,y,0,x,y,r);stops.forEach(([n,s])=>g.addColorStop(n,s));return g};
 const box=(x,y,w,h,r,fill,stroke=null,sw=1.5)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke()}};
 const txt=(s,x,y,size=30,col=ink,weight=700,align='left',max=950)=>{c.save();c.font=weight+' '+size+'px ReceiptManrope';c.textAlign=align;c.fillStyle=col;c.fillText(String(s),x,y,max);c.restore()};
 const tag=(s,x,y,col=subtle,align='left',max=480)=>txt(String(s).toUpperCase(),x,y,19,col,700,align,max);
 const line=(x,y,X,Y,color='#ffffff35',w=1.4)=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=w;c.stroke()};
 const disc=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()};
 const glass=(x,y,w,h,r=34,kind='normal')=>{
   c.save();c.shadowColor='#110d0955';c.shadowBlur=35;c.shadowOffsetY=13;
   const fill=lin(x,y,x+w,y+h,[[0,kind==='hero'?'#c6b8a540':'#d5c8b632'],[.44,'#48423d82'],[1,kind==='hero'?'#342d289e':'#39332e90']]);
   box(x,y,w,h,r,fill);c.restore();
   box(x,y,w,h,r,lin(x,y,x+w,y+h,[[0,'#ffffff14'],[.48,'#ffffff00'],[1,'#d1b79315']]),lin(x,y,x+w,y+h,[[0,'#f9f3eb98'],[.42,'#efe5d82a'],[1,'#dcc9ae6d']]),1.8);
   c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip();c.fillStyle=radial(x+55,y+10,Math.min(w,390),[[0,'#f4e5d124'],[1,'#f4e5d100']]);c.fillRect(x,y,w,h);c.restore();
 };
 function bg(){
   c.fillStyle=lin(0,0,W,height,[[0,'#5b493b'],[.42,'#574d46'],[1,'#312c28']]);c.fillRect(0,0,W,height);
   for(const [x,y,r,a] of [[1030,140,660,'#baaf9f99'],[90,1430,750,'#997e59c9'],[670,1530,720,'#6b5849a1']]){
     c.fillStyle=radial(x,y,r,[[0,a],[1,a.slice(0,7)+'00']]);c.fillRect(0,0,W,height);
   }
   const shapes=[
     [[-70,120],[300,1040],[750,90],[1160,420], '#d1c0a759','#c0ae9514'],
     [[-80,640],[330,1450],[820,1280],[1160,5], '#eed8b83f','#b0987609'],
     [[-90,1330],[330,630],[790,1530],[1140,1080], '#e8d5bb55','#b8986b14']
   ];
   for(const [a,b,d,e,one,two] of shapes){
     c.beginPath();c.moveTo(...a);c.bezierCurveTo(...b,...d,...e);c.lineTo(1200,height+80);c.lineTo(-100,height+80);c.closePath();
     c.fillStyle=lin(0,0,W,height,[[0,one],[.62,two],[1,'#75421b1f']]);c.fill();
     c.beginPath();c.moveTo(...a);c.bezierCurveTo(...b,...d,...e);c.strokeStyle='#f7ecdd58';c.lineWidth=1.4;c.stroke();
   }
   for(let i=0;i<26;i++){
      c.beginPath();c.moveTo(427,650+i*3.4);c.bezierCurveTo(742,400+i*2.7,864,680-i*3.0,1100,230+i*6.4);c.strokeStyle=i%6===0?'#eedca13c':'#f5e8d527';c.lineWidth=.8;c.stroke();
   }
 }
 function ring(x,y,r,percent){
   c.lineWidth=13;c.strokeStyle='#ffffff26';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
   c.lineCap='round';c.strokeStyle=lin(x-r,y-r,x+r,y+r,[[0,'#d9ad65'],[.46,'#fff0c9'],[1,'#dfb56d']]);c.beginPath();c.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*percent/100);c.stroke();c.lineCap='butt';
   txt(percent+'%',x,y+12,38,gold,700,'center',125);
 }
 function seal(x,y){
   c.save();c.translate(x,y);c.beginPath();for(let i=0;i<=720;i++){let a=i*Math.PI/360,r=69+2.8*Math.cos(a*24);let X=Math.cos(a)*r,Y=Math.sin(a)*r;i===0?c.moveTo(X,Y):c.lineTo(X,Y)}c.closePath();
   c.shadowColor='#1b151099';c.shadowBlur=25;c.shadowOffsetY=9;c.fillStyle=lin(-70,-60,70,75,[[0,'#b68749'],[.36,'#ffe6ab'],[.62,'#fff7dc'],[1,'#c99652']]);c.fill();c.shadowColor='transparent';c.beginPath();c.arc(0,0,57,0,Math.PI*2);c.strokeStyle='#54463c';c.lineWidth=3;c.stroke();
   c.beginPath();c.moveTo(-23,-1);c.lineTo(-7,15);c.lineTo(27,-19);c.lineWidth=9;c.lineCap='round';c.lineJoin='round';c.strokeStyle='#39332e';c.stroke();c.restore();
 }
 return {lin,radial,box,txt,tag,line,disc,glass,bg,ring,seal};
}
export function drawReport(canvas,{type,data,student,logo,word,signature,brand="Lakshya"}) {
 const c=canvas.getContext('2d'),{lin,box,txt,tag,line,disc,glass,bg,ring,seal}=art(c);
 const isFee=type==="fee",isAtt=type==="attendance",isTest=type==="test";
 const e=data.event||{},info=data.info||{},log=data.log||{},summary=data.summary||{};
 const score=isTest&&e.scores?.[student.id]!==undefined?e.scores[student.id]:null;
 const graded=isTest&&score!==null&&score!==""&&score!=="A"&&Number.isFinite(Number(score))&&Number(e.max)>0;
 const pct=graded?Math.round(Number(score)*100/Number(e.max)):null;
 const rate=isAtt&&log.count?Math.round(log.present*100/log.count):null;
 const subject=isTest?String(e.name||"Test").split(" · ")[0]:"";
 const topic=isTest?String(e.name||"").split(" · ").slice(1).join(" · "):"";
 const reportDate=isFee?(e.number||"REC-"+String(e.seq).padStart(6,"0")):isAtt?log.month:fmt(e.date);
 const partial=isFee&&Number(info.balance)>0,voided=isFee&&Boolean(e.voided);
 const longDate=d=>d?new Date(d+"T12:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Kolkata"}):"—";
 const safeMoney=x=>x==null||!Number.isFinite(Number(x))?"—":money(x);
 bg();
 if(logo && brand==="StudyBox"){
  const w=logo.naturalWidth||logo.width,h=logo.naturalHeight||logo.height,cut=Math.round(.304*w),lw=338,lh=lw*h/w;
  c.drawImage(logo,0,0,cut,h,36,25,lw*cut/w,lh);
  c.drawImage(word||logo,cut,0,w-cut,h,36+lw*cut/w,25,lw*(1-cut/w),lh);
 }else if(logo){let w=logo.naturalWidth||logo.width,h=logo.naturalHeight||logo.height,scale=Math.min(320/w,115/h);c.drawImage(logo,54,25,w*scale,h*scale)}else txt(brand,54,92,48);
 tag(isFee?"Fee receipt":isAtt?"Attendance report":"Test report",1025,60,gold,'right',520);
 txt(reportDate,1025,96,27,ink,700,'right',500);
 line(54,145,1026,145,'#ffffff28');
 tag(isFee?(voided?"Voided receipt":"Payment record"):isAtt?"Monthly student record":"Individual assessment",54,175,subtle);
 glass(42,200,996,323,38,'hero');
 if(isFee){
  tag(voided?'Voided payment':'Amount received',82,253);
  txt(safeMoney(e.amount),77,365,103,ink,700,'left',670);
  if(voided||partial||info.balance==null){
   disc(885,320,71,voided?'#ffc5d1':'#f6dba1');disc(885,320,60,'#4d4640');
   txt(voided?'×':partial?'½':'✓',885,344,62,voided?red:gold,700,'center');
  }else seal(885,320);
  tag(voided?'Void':partial?'Partial payment':info.balance==null?'Received':'Period paid',885,420,voided?red:gold,'center',230);
  line(82,435,998,435);tag('Payment date',82,468);txt(longDate(e.date),82,496,26,ink,700,'left',640);
  tag('Payment mode',885,468,subtle,'center');txt(e.mode||'—',885,496,26,ink,700,'center',195);
 }else if(isAtt){
  tag('Days present',82,253);txt(log.present??0,79,365,106);
  txt(' / '+(log.count??0)+' days',245,357,43,muted,700,'left',490);
  if(rate===null){disc(885,326,72,'#ffffff18');txt('—',885,343,43,gold,700,'center')}else ring(885,326,72,rate);
  tag('Attendance rate',885,430,gold,'center',215);
  line(82,435,998,435);tag('Present',82,468,green);txt((log.present??0)+' days',82,496,26);
  tag('Absent',885,468,red,'center');txt(((log.count??0)-(log.present??0))+' days',885,496,26,ink,700,'center');
 }else{
  tag(subject,82,253,subtle,'left',660);
  txt(graded?score:score==="A"?'Absent':'Not graded',79,365,graded?106:56,ink,700,'left',650);
  if(graded)txt(' / '+e.max,Math.max(245,String(score).length*64+103),357,48,muted,700,'left',500);
  if(pct===null){disc(885,326,72,'#ffffff18');txt('—',885,343,43,gold,700,'center')}else ring(885,326,72,Math.max(0,Math.min(100,pct)));
  tag('Score',885,430,gold,'center');line(82,435,998,435);
  tag('Test topic',82,468);txt(topic||subject,82,496,26,ink,700,'left',660);
  tag('Result',885,468,subtle,'center');txt(graded?'Graded':score==="A"?'Absent':'Unmarked',885,496,26,ink,700,'center',210);
 }
 glass(42,538,996,836,38);tag('Student',82,589);
 txt(isFee?e.name||student.name:student.name,80,653,48,ink,700,'left',860);
 const studentGroup=student.grade?['Class '+student.grade,student.board].filter(Boolean).join(' · '):student.batch;
 txt([isFee?(e.group||studentGroup):studentGroup,student.id||e.student].filter(Boolean).join('  ·  '),82,699,28,muted,400,'left',916);
 line(82,729,998,729,'#f8efe338');
 if(isFee){
  const rows=[['Coverage period',info.coverage||'1 month'],['Tuition dates',info.start&&info.end?fmt(info.start)+' – '+fmt(info.end):e.period||'—'],['Payment due date',info.dueDate?fmt(info.dueDate):'—'],['Period balance',voided?'Voided':safeMoney(info.balance)]];
  rows.forEach(([k,v],i)=>{let y=787+i*79;txt(k,82,y,29,muted,400,'left',357);txt(v,998,y,30,ink,700,'right',530);if(i<rows.length-1)line(82,y+24,998,y+24,'#ffffff22')});
  box(80,1065,920,87,22,lin(80,1065,1000,1152,[[0,'#c5a57858'],[1,'#f0dbbd21']]),'#ebdac26b');
  tag('Tuition paid through',106,1100,muted);txt(voided?'Voided':info.till?longDate(info.till):info.unverified?'Opening balance unverified':info.balance==null?'Not recorded':'No fully paid cycle',974,1120,36,ink,700,'right',490);
  tag('Terms & conditions',82,1210,muted);txt('Fees are non-refundable',82,1250,25,ink,400);txt('and non-transferable.',82,1284,25,ink,400);
 }else if(isAtt){
  txt('Daily register',82,781,32);
  for(let [x,col,label] of [[522,green,'Present'],[696,red,'Absent'],[850,'#cfc9c1','Unmarked']]){disc(x,768,7,col);txt(label,x+15,777,20,muted,400,'left',145)}
  const y0=850,x0=82,cell=132.14,gap=9,w=cell-gap;
  ['SUN','MON','TUE','WED','THU','FRI','SAT'].forEach((day,i)=>tag(day,x0+i*cell+w/2,830,subtle,'center'));
  const [year,month]=log.period.split('-').map(Number),start=new Date(Date.UTC(year,month-1,1)).getUTCDay(),last=new Date(Date.UTC(year,month,0)).getUTCDate(),rowCount=Math.ceil((start+last)/7),step=rowCount===6?53:64,h=step-10;
  const statusByDay=new Map(log.days.map(d=>[Number(d.date.slice(-2)),d.status]));
  for(let n=1;n<=last;n++){let i=start+n-1,x=x0+(i%7)*cell,y=y0+Math.floor(i/7)*step,st=statusByDay.get(n),fill=st==='A'?'#aa53625a':st==='P'?'#6baca155':'#ffffff10',stroke=st==='A'?'#ffc5d148':st==='P'?'#b8f2d148':'#ffffff25';box(x,y,w,h,13,fill,stroke);txt(n,x+w/2,y+h/2+9,25,st==='A'?red:st==='P'?green:subtle,700,'center')}
  line(82,1184,998,1184,'#ffffff35');
  tag('Absent dates',82,1218,red);
  const missed=log.days.filter(d=>d.status==='A').map(d=>d.date.slice(-2)), chunks=[];
  for(let i=0;i<missed.length;i+=15)chunks.push(missed.slice(i,i+15).join(' · '));
  if(chunks.length)chunks.slice(0,3).forEach((v,i)=>txt(v,82,1248+i*28,22,ink,700,'left',610));else txt('None recorded',82,1251,25,ink);
  txt('Only marked days count toward attendance.',82,1350,21,muted,400,'left',610);
 }else{
  txt('Performance overview',82,781,32);
  tag('Your marks',82,843,muted);txt(graded?score+' / '+e.max:score==="A"?'Absent':'Not graded',998,843,31,ink,700,'right');
  box(82,862,916,21,11,'#ffffff20');if(graded&&pct>0)box(82,862,916*Math.min(1,pct/100),21,11,lin(82,862,998,883,[[0,'#d0ba9c'],[1,'#f5e7d3']]));
  const avg=summary.avg==null?null:Number(summary.avg);
  tag('Group average',82,943,muted);txt(avg==null?'—':avg+'%',998,943,31,ink,700,'right');
  box(82,962,916,21,11,'#ffffff20');if(avg>0)box(82,962,916*Math.min(1,avg/100),21,11,lin(82,962,998,983,[[0,'#928676'],[1,'#ccbeaa']]));
  box(82,1024,442,98,20,'#ffffff09','#ffffff32');box(544,1024,454,98,20,'#ffffff09','#ffffff32');
  tag('Marks missed',103,1060,muted);txt(graded?Number(e.max)-Number(score)+' marks':'—',103,1103,32);
  const diff=graded&&avg!==null?Math.round((pct-avg)*10)/10:null;
  tag(diff!==null&&diff>0?'Above group average':diff!==null&&diff<0?'Below group average':'Group comparison',566,1060,muted);
  txt(diff===null?'—':(diff>0?'+':'')+diff+' percentage points',566,1103,27,diff===null?muted:diff>=0?green:red,700,'left',408);
  line(82,1184,998,1184,'#ffffff35');tag('Assessment',82,1228,muted);txt(e.name||'Test',82,1265,24,ink,700,'left',605);
  txt(graded?'Review errors and revise the test topic.':score==="A"?'Student was absent for this assessment.':'Result is not yet recorded.',82,1303,22,muted,400,'left',610);
 }
 const sigX=748,sigY=1199,sw=250,sh=140;
 if(signature&&!voided){
  box(sigX,sigY,sw,sh,20,lin(sigX,sigY,sigX+sw,sigY+sh,[[0,'#fdf9f4eb'],[1,'#f0e6d7d9']]),'#fcf7f1b0');
  let iw=142,ih=iw*(signature.naturalHeight||signature.height)/(signature.naturalWidth||signature.width);c.drawImage(signature,sigX+(sw-iw)/2,sigY+6,iw,ih);line(sigX+17,sigY+100,sigX+sw-17,sigY+100,'#a9967b88');
  txt('Authorized signatory',sigX+sw/2,sigY+126,18,'#5a483a',700,'center',226);
 }
 if(voided){c.save();c.translate(540,830);c.rotate(-.35);txt('VOID',0,40,180,'#ffc5d1a8',700,'center',850);c.restore()}
 line(54,1410,1026,1410,'#ffffff29');txt('A Legacy to Excellence',54,1453,25,ink,700);txt(brand+'  ·  Kim',1026,1453,23,muted,400,'right');
}

// One complete class-wide register, with room for every marked student.
export function dailyReportSize(rows){
 const groups=["P","A"].map(mark=>rows.filter(s=>s.mark===mark).length);
 // Use two columns per status for long registers; section heights stay independent.
 return {width:W,height:Math.max(970,420+groups.reduce((sum,n)=>sum+116+Math.max(1,Math.ceil(n/2))*54,0)+100)};
}
export function drawDailyReport(canvas,{date,rows,logo}){
 const {height}=dailyReportSize(rows);
 canvas.width=W;canvas.height=height;
 const c=canvas.getContext("2d"),{bg,glass,tag,txt,line,disc}=art(c,height);
 const present=rows.filter(s=>s.mark==="P"),absent=rows.filter(s=>s.mark==="A");
 bg();
 if(logo){const w=logo.naturalWidth,h=logo.naturalHeight,scale=Math.min(340/w,110/h);c.drawImage(logo,54,26,w*scale,h*scale);}
 tag("DAILY ATTENDANCE",1026,62,gold,"right");
 txt(fmt(date),1026,99,28,ink,700,"right");
 line(54,144,1026,144);
 txt("Daily attendance register",54,216,51,ink,700);
 tag("All recorded students",56,253,muted);
 const stats=[["Total",rows.length,ink],["Present",present.length,green],["Absent",absent.length,red]];
 stats.forEach(([label,n,color],i)=>{const x=54+i*329;glass(x,280,314,125,26,"hero");tag(label,x+24,314,color);txt(n,x+24,376,49,color,700);});
 let y=430;
 for(const [label,list,color] of [["Present students",present,green],["Absent students",absent,red]]){
  const h=116+Math.max(1,Math.ceil(list.length/2))*54;
  glass(54,y,972,h,28);
  disc(84,y+39,7,color);txt(label,102,y+49,31,color,700);txt(list.length,991,y+49,29,color,700,"right");
  line(80,y+70,1000,y+70);
  if(!list.length)txt("None",84,y+110,26,muted,400);
  list.forEach((s,i)=>{
    const x=84+(i%2)*465, yy=y+107+Math.floor(i/2)*54;
    txt(s.name,x,yy,27,ink,700,"left",438);
    txt(s.group||"Class not assigned",x,yy+23,18,muted,400,"left",438);
  });
  y+=h;
 }
 line(54,height-72,1026,height-72);
 txt("A Legacy to Excellence",54,height-31,24,ink,700);
 txt("Lakshya  ·  Kim",1026,height-31,23,muted,400,"right");
}
