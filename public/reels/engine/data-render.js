// Shared logical 1080 x 1920 canvas; preview/export use the same frame clock.
import {dataViewAt,dayISO} from "./data-motion.js";
import {GROUPS} from "./data-periods.js";
import {flowStoryAt} from "./match-flow.js";
const NAVY="#20385b",RED="#cf3d48",WHITE="#ffffff",MUTED="#b6c4d6",GREEN="#52bb91",GRAY="#a6b1c1";
const shortDate=v=>v.slice(8,10)+"."+v.slice(5,7)+".";
const n=v=>String(v).replace(/\B(?=(\d{3})+(?!\d))/g,".");
const scopeLabel={league:"LIGA",all:"LIGA + TURNIERE",tournament:"TURNIERE"};
export function drawDataScene(ctx,model,phase,brand=null){
 if(["match-flow","standings-line","standings-table"].includes(model.view.type)){drawEditorialStory(ctx,model,phase,brand);return;}
 const state=dataViewAt(model,phase),type=model.view.type;
 ctx.save();ctx.globalAlpha=1;ctx.fillStyle=NAVY;ctx.fillRect(0,0,1080,1920);
 function text(value,x,y,size=54,color=WHITE,width=936,align="left"){ctx.font='700 '+size+'px "SGHNMS Bebas"';ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle";ctx.fillText(String(value),x,y,width);}
 function rect(x,y,w,h,color){if(w<=0||h<=0)return;ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
 function line(x1,y1,x2,y2,color=WHITE,width=7){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
 function dot(x,y,color=RED){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,10,0,2*Math.PI);ctx.fill();}
 const label=model.upcoming?.team??(model.manual?(model.manual.original?"REDAKTIONELLE ÜBERSCHREIBUNG":"MANUELLE ANGABE"):model.pair?.team??model.standing?.team??model.match?.team??(model.filter.teamId?(model.bars?.[0]?.label??model.points?.[0]?.label??model.steps?.at(-1)?.bars?.[0]?.label??"MANNSCHAFT"):(GROUPS[model.filter.group]??"GESAMTE SG")));
 text("SG HANDBALL NEUMÜNSTER",72,250,42,MUTED);rect(72,296,936,12,RED);
 text(model.title.toUpperCase(),72,375,76);text(label,72,445,50,MUTED);
 const period=(model.filter.from||model.filter.to?(model.filter.from||"…")+" – "+(model.filter.to||"…"):"Verfügbarer Datenstand")+(model.filter.last?" · MAX. "+model.filter.last+" SPIELE":"");
 if(type==="manual-count"){
  const m=model.manual,o=m.original,format=v=>new Intl.NumberFormat("de-DE",{maximumFractionDigits:3}).format(v);
  text(m.label.toUpperCase(),540,620,72,WHITE,936,"center");
  text(format(state.value),540,875,210,WHITE,936,"center");
  rect(180,1030,720,12,RED);
  if(m.unit)text(m.unit,540,1120,66,MUTED,936,"center");
  if(o){
   text("ORIGINALWERT: "+format(o.value)+" · SG ANALYTICS",72,1280,48,MUTED);
   text("MANUELL ÜBERSCHRIEBEN",72,1380,48,WHITE);
   text(scopeLabel[model.scope]+" · "+period,72,1450,34,MUTED);
  }else text("REDAKTIONELL ERFASSTER WERT",72,1380,48,MUTED);
  text("QUELLE: "+m.source,72,1510,36,MUTED);
  text("ERFASST: "+new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin"}).format(new Date(m.recordedAt)),72,1568,34,MUTED);
 }else if(type==="upcoming-opponent"){
 text("LIGA · "+model.upcoming.phase,72,1510,36,MUTED);
 text("QUELLE: SG ANALYTICS · "+new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin"}).format(new Date(model.generatedAt)),72,1568,34,MUTED);
 }else{
 text(scopeLabel[model.scope]+" · "+period,72,1510,36,MUTED);
 text("QUELLE: SG ANALYTICS · "+new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin"}).format(new Date(model.generatedAt)),72,1568,34,MUTED);
 }
 if(type==="manual-count"){
  // Already rendered above; never fall through to official-data visuals.
 }else if(type==="upcoming-opponent"){
  const m=model.upcoming,s=m.profile.season,recent=[...m.profile.recent].reverse(),format=v=>new Intl.NumberFormat("de-DE",{maximumFractionDigits:1}).format(v);
  text("GEGEN "+m.opponent,72,535,60,WHITE);
  text(m.date+" · "+m.time+" UHR · "+(m.home?"HEIM":"AUSWÄRTS"),72,610,44,MUTED);
  text("GEGNERBILANZ · "+s.games+" SPIELE",72,720,52,MUTED);
  [["SIEGE",state.wins,GREEN],["REMIS",state.draws,GRAY],["NIEDERLAGEN",state.losses,RED]].forEach(([l,v,c],i)=>{const x=72+i*318;rect(x,775,300,188,"#2b466c");rect(x,775,300,8,c);text(l,x+150,820,38,MUTED,270,"center");text(v,x+150,900,92,WHITE,270,"center");});
  text(state.goalsFor+" : "+state.goalsAgainst,540,1050,102,WHITE,936,"center");
  text(format(s.goalsFor/s.games)+" : "+format(s.goalsAgainst/s.games)+" TORE PRO SPIEL",540,1140,46,MUTED,936,"center");
  text(recent.length?"LETZTE "+recent.length+" GEMELDETE ERGEBNISSE":"KEINE EINZELERGEBNISSE GEMELDET",72,1265,40,MUTED);
  recent.forEach((r,i)=>{const x=72+i*188,c=r.result==="W"?GREEN:r.result==="D"?GRAY:RED;rect(x,1310,174,90,c);text(r.own+":"+r.other,x+87,1355,46,NAVY,164,"center");text(shortDate(r.date),x+87,1430,32,MUTED,164,"center");});
 }else if(type==="opponent-check"){
  const t=state.totals;
  text("GEGEN "+model.pair.opponent,72,540,58,MUTED);
  text(n(t.games)+" DIREKTE DUELLE",540,655,68,WHITE,936,"center");
  [["SIEGE",t.wins,GREEN],["REMIS",t.draws,GRAY],["NIEDERLAGEN",t.losses,RED]].forEach(([label,value,color],i)=>{
   const x=72+i*318;rect(x,735,300,210,"#2b466c");rect(x,735,300,8,color);text(label,x+150,785,40,MUTED,270,"center");text(n(value),x+150,875,100,WHITE,270,"center");
  });
  text(n(t.goalsFor)+" : "+n(t.goalsAgainst),540,1080,150,WHITE,936,"center");
  text("TORE IN DER AUSWAHL",540,1180,46,MUTED,936,"center");
  const latest=model.pair.rows.at(-1),sameDay=model.pair.rows.filter(r=>r.date===latest.date);
  text(sameDay.length===1?"LETZTES DUELL IN DER AUSWAHL":"MEHRERE DUELLE AM LETZTEN DATUM",72,1330,36,MUTED);
  text(latest.date+" · "+(sameDay.length===1?latest.own+":"+latest.other:sameDay.length+" Spiele"),72,1395,54,WHITE);
  text("NUR BELEGTE SPIELE MIT MANNSCHAFTS-ID",72,1450,32,MUTED);
 }else if(type==="count-up"||type==="result"){
  const own=type==="result"?state.own:state.totals.goalsFor,other=type==="result"?state.other:state.totals.goalsAgainst;
  text(type==="result"?model.match.team:"TORE",540,655,62,WHITE,936,"center");
  text(n(own)+" : "+n(other),540,825,230,WHITE,936,"center");
  rect(180,965,720,12,RED);text(type==="result"?model.match.opponent:"GEGENTORE",540,1050,66,MUTED,936,"center");
  text(type==="result"?model.match.date:"OFFIZIELLE ERGEBNISSE",540,1240,42,MUTED,936,"center");
  if(type==="result")text("ERGEBNIS-COUNT-UP · KEIN TORVERLAUF",540,1355,36,MUTED,936,"center");
 }else if(type==="tiles"){
  const t=state.totals,tiles=[["SPIELE",t.games],["SIEGE",t.wins],["REMIS",t.draws],["NIEDERLAGEN",t.losses],["TORE",t.goalsFor],["GEGENTORE",t.goalsAgainst]];
  tiles.forEach(([label,v],i)=>{const x=72+i%2*476,y=530+Math.floor(i/2)*278;rect(x,y,460,250,"#2b466c");rect(x,y,8,250,i===1?GREEN:i===3?RED:MUTED);text(label,x+32,y+52,46,MUTED,400);text(n(v),x+32,y+146,112,WHITE,400);});
 }else if(type==="bars"||type==="race"){
  const bars=state.bars,max=model.max;
  text(type==="race"?state.date:"TORE IM GEWÄHLTEN DATENUMFANG",72,520,42,MUTED);
  bars.forEach((b,i)=>{const y=605+i*133;text(b.label,72,y,45,WHITE,735);text(n(b.value),1008,y,52,WHITE,185,"right");rect(72,y+36,936,42,"#2b466c");rect(72,y+36,936*b.value/max,42,i===0?RED:WHITE);});
  text("ABSOLUTE TORZAHL · KEINE LIGATABELLE",72,1425,35,MUTED);
 }else if(type==="ring"){
  const t=model.totals,total=t.games,parts=[[t.wins,GREEN,"SIEGE"],[t.draws,GRAY,"REMIS"],[t.losses,RED,"NIEDERLAGEN"]];
  let start=-Math.PI/2;ctx.lineWidth=92;ctx.strokeStyle="#2b466c";ctx.beginPath();ctx.arc(540,845,258,0,2*Math.PI);ctx.stroke();
  for(const [value,color] of parts){const sweep=2*Math.PI*value/total*state.progress;if(sweep>0){ctx.strokeStyle=color;ctx.beginPath();ctx.arc(540,845,258,start,start+sweep);ctx.stroke();}start+=sweep;}
  text(n(state.totals.games),540,830,125,WHITE,430,"center");text("SPIELE",540,920,52,MUTED,430,"center");
  parts.forEach(([value,color,label],i)=>{const x=72+i*318;rect(x,1200,22,22,color);text(label,x+36,1212,38,MUTED,265);text(n(Math.round(value*state.progress)),x,1300,78,WHITE,290);});
 }else if(type==="form"){
  const max=Math.max(1,...model.points.map(p=>Math.abs(p.value))),zero=940,x=i=>100+i*880/Math.max(1,model.points.length-1),y=v=>zero-v/max*300;
  line(72,zero,1008,zero,MUTED,3);text("+"+max,72,570,40,MUTED);text("-"+max,72,1320,40,MUTED);
  state.points.forEach((p,i)=>{if(i)line(x(i-1),y(state.points[i-1].value),x(i),y(p.value),WHITE);dot(x(i),y(p.value),p.value>=0?GREEN:RED);});
  const last=state.points.at(-1);text(last.date+" · "+last.label,72,1390,40,MUTED);text((last.value>0?"+":"")+last.value,1008,1390,60,WHITE,170,"right");
 }
 ctx.restore();
}

// Sports-broadcast-inspired composition; the essential story fits within the
// existing conservative Reel guides (x 72..900, y 240..1520). Use the actual
// graphics generator's slide-base.css palette, not a generic dashboard theme.
// Motion is data-bound: no tweened fractional scores or imagined observations.
const STORY_BLUE="#001f44",STORY_RED="#bf0b0f",STORY_COPY="#0d2f69",STORY_MUTE="#b7c8e2";
export function standingCamera(standing,phase){
 const state=dataViewAt({view:{type:"standings-line"},standing},phase);
 const span=standing.lastDay-standing.firstDay,day=standing.firstDay+span*state.progress;
 const windowDays=Math.min(56,Math.max(14,Math.ceil(span/3)));
 const anchor=744,left=146,right=894,unit=(anchor-left)/windowDays;
 return {...state,cameraDay:day,windowDays,anchor,left,right,firstVisibleDay:day-windowDays,x:d=>anchor+(d-day)*unit};
}
function drawEditorialStory(ctx,model,phase,brand){
 const type=model.view.type,isFlow=type==="match-flow",state=isFlow?flowStoryAt(model.flow,phase):standingCamera(model.standing,phase);
 const style=brand?.settings,accent=style?.accent??STORY_RED;
 const left=84,right=888,center=(left+right)/2,width=right-left;
 ctx.save();ctx.globalAlpha=1;
 const bg=ctx.createLinearGradient(0,0,1080,1920);bg.addColorStop(0,STORY_BLUE);bg.addColorStop(.58,"#102d61");bg.addColorStop(1,"#06142d");ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1920);
 const box=(x,y,w,h,fill)=>{if(w>0&&h>0){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);}};
 const text=(v,x,y,size=48,color=WHITE,max=width,align="left",font="display")=>{
  ctx.font=(font==="display"?'700 '+size+'px "SGHNMS Bebas"':'600 '+size+'px Arial, sans-serif');ctx.fillStyle=color;ctx.textBaseline="middle";ctx.textAlign=align;ctx.fillText(String(v),x,y,max);
 };
 const line=(x,y,X,Y,color,w=3)=>{ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap="round";ctx.lineJoin="round";ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();};
 const dot=(x,y,r,color)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();};
 const fitLogo=(image,x,y,size)=>{if(!image)return;const z=Math.min(size/image.naturalWidth,size/image.naturalHeight);ctx.drawImage(image,x+(size-image.naturalWidth*z)/2,y+(size-image.naturalHeight*z)/2,image.naturalWidth*z,image.naturalHeight*z);};
 // Subtle full-bleed motion is separate from the information-carrying marks.
 ctx.save();ctx.globalAlpha=.12;ctx.translate(720+Math.sin(phase*Math.PI)*64,0);ctx.rotate(-.16);box(0,-300,26,2500,"#4876ba");box(42,-300,9,2500,"#fff");ctx.restore();
 let headerX=left;
 if(brand?.logo){fitLogo(brand.logo,left,242,68);headerX+=82;}
 text("SG HANDBALL NEUMÜNSTER",headerX,278,36,STORY_MUTE,right-headerX);
 box(left,325,72,8,accent);line(left+86,329,right,329,"#476084",2);
 const head=model.view.headline??(isFlow?"SPIELVERLAUF":"TABELLENENTWICKLUNG");
 text(head.toUpperCase(),left,394,80,WHITE);
 if(isFlow){
  const f=model.flow,own=model.match.team,other=model.match.opponent,clock=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
  const current=state.milestone,diff=state.own-state.other,highlight=!!current,lead=diff===0?"GLEICHSTAND":diff>0?"SG FÜHRT MIT "+diff:"SG LIEGT "+(-diff)+" ZURÜCK";
  text(own.toUpperCase(),left,490,49,WHITE,350);
  text(other.toUpperCase(),right,490,49,STORY_MUTE,350,"right");
  if(brand?.opponentLogo)fitLogo(brand.opponentLogo,right-48,416,46);
  box(left,550,width,highlight?290:264,highlight?STORY_COPY:"#102952");
  if(highlight){box(left,550,10,290,accent);box(right-10,550,10,290,accent);}
  text(state.own,left+172,670,212,WHITE,305,"center");text(":",center,670,116,STORY_MUTE,80,"center");text(state.other,right-172,670,212,WHITE,305,"center");
  const chip=current?current.label:clock(state.seconds)+" MIN";
  const chipW=highlight?Math.min(width-64,Math.max(230,chip.length*21)):252;
  box(center-chipW/2,748,chipW,68,highlight?accent:STORY_BLUE);text(chip,center,782,46,WHITE,chipW-24,"center");
  text(current?.kind==="final"?(diff>0?"SG SIEGT":diff<0?"SG UNTERLIEGT":"UNENTSCHIEDEN"):lead,center,874,50,WHITE,width,"center");
  // Goal difference is a true stepped function. The zero line stays fixed.
  const plot={l:left+2,r:right-2,t:958,b:1194},zero=(plot.t+plot.b)/2,max=Math.max(1,...f.goals.map(g=>Math.abs(g.own-g.other))),x=s=>plot.l+(plot.r-plot.l)*s/f.seconds,y=v=>zero-v/max*102;
  line(plot.l,zero,plot.r,zero,"#6e83a5",2);
  for(const m of state.milestones){const xx=x(m.seconds);line(xx,plot.t,xx,plot.b,"#314e77",2);}
  let prev={seconds:0,own:0,other:0};
  for(const g of state.goals){const old=prev.own-prev.other,next=g.own-g.other;line(x(prev.seconds),y(old),x(g.seconds),y(old),old>=0?WHITE:"#96accd",6);line(x(g.seconds),y(old),x(g.seconds),y(next),WHITE,6);prev=g;}
  line(x(prev.seconds),y(prev.own-prev.other),x(state.seconds),y(prev.own-prev.other),WHITE,6);
  dot(x(state.seconds),y(diff),highlight?16:10,highlight?accent:WHITE);
  text("SG VORN",left,936,31,STORY_MUTE,200);text("TOR-DIFFERENZ",right,936,31,STORY_MUTE,290,"right");
  // Each reached checkpoint remains in the recap rail, with a precise score.
  // Show at most six most recent checkpoints so extended matches stay readable.
  const reached=state.milestones.filter(m=>m.seconds<=state.seconds).slice(-6);
  text("ZWISCHENSTÄNDE",left,1240,37,STORY_MUTE);
  const gap=8,w=(width-gap*5)/6;
  for(let i=0;i<6;i++){
   const m=reached[i],xx=left+i*(w+gap);box(xx,1273,w,128,m&&current?.seconds===m.seconds?accent:"#142e55");
   if(m){text(m.kind==="half"?"HZ":m.kind==="final"?"ENDE":m.seconds/60+"'",xx+w/2,1305,34,WHITE,w-10,"center");text(m.own+":"+m.other,xx+w/2,1364,49,WHITE,w-10,"center");}
   else line(xx+20,1340,xx+w-20,1340,"#466084",3);
  }
  text("VERIFIZIERTE TORFOLGE"+(f.quality==="warning"?" · DATENWARNUNG":""),left,1442,31,STORY_MUTE);
  // 30:00 includes all events at that timestamp; it is a clock checkpoint,
  // not a separately supplied official half-time event.
  text("QUELLE: SG ANALYTICS · "+shortDate(model.match.date),left,1486,28,STORY_MUTE);
 }else{
  const s=model.standing,p=state.current,first=s.points[0],change=first.position-p.position;
  text(s.team.toUpperCase(),left,486,55,WHITE,480);
  text(s.phaseName,right,486,38,STORY_MUTE,308,"right");
  text("PLATZ",left,582,44,STORY_MUTE,230);text(p.position,left,699,218,WHITE,330);
  text(shortDate(state.date),right,598,73,WHITE,335,"right");
  text(p.points+" PUNKTE · "+p.played+" SPIELE",right,690,46,STORY_MUTE,415,"right");
  const result=change===0?"POSITION GEHALTEN":Math.abs(change)+" PLÄTZE "+(change>0?"GEWONNEN":"VERLOREN");
  box(left,813,width,64,"#102952");box(left,813,8,64,accent);text(result,left+24,845,42,WHITE,width-48);
  const top=932,bottom=1240,y=pos=>top+(pos-1)*(bottom-top)/Math.max(1,s.teamCount-1);
  if(type==="standings-line"){
   // Fixed rank scale, moving calendar axis. The current rank marker stays
   // at x=744, and the historical step line scrolls under it. No future data.
   const ranks=[...new Set([1,Math.ceil(s.teamCount/2),s.teamCount])].sort((a,b)=>a-b);
   for(const rank of ranks){line(state.left,y(rank),state.right,y(rank),"#426087",2);text(rank,left,y(rank),36,STORY_MUTE,46);}
   ctx.save();ctx.beginPath();ctx.rect(state.left,top-16,state.right-state.left,bottom-top+32);ctx.clip();
   for(const [a,b] of state.segments)line(state.x(a.day),y(a.position),state.x(b.day),y(b.position),WHITE,8);
   line(state.x(state.day),y(p.position),state.anchor,y(p.position),WHITE,8);
   for(const point of state.visible)if(point.day>=state.firstVisibleDay)dot(state.x(point.day),y(point.position),8,"#9cb6df");
   line(state.anchor,top-12,state.anchor,bottom+12,"#8aa3c8",3);dot(state.anchor,y(p.position),18,WHITE);dot(state.anchor,y(p.position),11,accent);ctx.restore();
   const tick=state.windowDays>28?14:7,start=Math.ceil(state.firstVisibleDay/tick)*tick;
   for(let d=start;d<=state.cameraDay;d+=tick){if(d<s.firstDay||state.x(d)<state.left+20||state.x(d)>state.anchor-65)continue;text(shortDate(dayISO(d)),state.x(d),1290,34,STORY_MUTE,104,"center");}
   text(shortDate(state.date),state.anchor,1290,38,WHITE,126,"center");
  }else{
   // A compact rank ladder rather than a static spreadsheet. Only observed
   // current rank is highlighted; no fictional ranks of other teams.
   const min=Math.max(1,Math.min(p.position-2,s.teamCount-4)),max=Math.min(s.teamCount,min+4);
   for(let rank=min;rank<=max;rank++){
    const yy=918+(rank-min)*73,active=rank===p.position;box(left,yy,width,64,active?accent:"#17335c");
    text(rank,left+20,yy+32,50,WHITE,100);if(active)text(s.team,left+118,yy+32,48,WHITE,width-145);
   }
   text("LIGARANG · "+s.teamCount+" MANNSCHAFTEN",left,1290,35,STORY_MUTE);
  }
  text(state.observed?"VERÖFFENTLICHTER STAND":"STAND VOM "+shortDate(p.date)+" · FORTGEFÜHRT",left,1380,36,WHITE);
  text("QUELLE: SG ANALYTICS · "+shortDate(s.points.at(-1).date),left,1440,32,STORY_MUTE);
 }
 if(style?.claim)text(style.claim,left,1510,27,STORY_MUTE,width);
 // Branding labels/logos remain explicit opt-ins. Sponsor strip stays
 // compact and does not become an obligatory static advertising slide.
 if(brand?.sponsorLogo||style?.sponsor){fitLogo(brand?.sponsorLogo,left,1538,70);text(style?.sponsor??"PARTNER",left+(brand?.sponsorLogo?82:0),1573,31,STORY_MUTE,width-(brand?.sponsorLogo?82:0));}
 ctx.restore();
}
