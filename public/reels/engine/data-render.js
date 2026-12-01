// Shared logical 1080 x 1920 canvas; preview/export use the same frame clock.
import {dataViewAt,dayISO} from "./data-motion.js";
import {editorialFlowAt} from "./match-flow.js";
import {GROUPS} from "./data-periods.js";
const NAVY="#001f44",RED="#bf0b0f",WHITE="#ffffff",MUTED="#c3ccda",GREEN="#52bb91",GRAY="#a6b1c1";
const shortDate=v=>v.slice(8,10)+"."+v.slice(5,7)+".";
const n=v=>String(v).replace(/\B(?=(\d{3})+(?!\d))/g,".");
const scopeLabel={league:"LIGA",all:"LIGA + TURNIERE",tournament:"TURNIERE"};
export function drawDataScene(ctx,model,phase,{backgrounds=[],backgroundPrepared=false,logos={},durationSeconds=6}={}){
 const type=model.view.type,state=type==="match-flow"?editorialFlowAt(model.flow,phase,durationSeconds):dataViewAt(model,phase);
 ctx.save();ctx.globalAlpha=1;
 if(!backgroundPrepared){
  ctx.fillStyle=NAVY;ctx.fillRect(0,0,1080,1920);
  const cover=image=>{if(!image?.naturalWidth||!image?.naturalHeight)return;const z=Math.max(1080/image.naturalWidth,1920/image.naturalHeight),w=image.naturalWidth*z,h=image.naturalHeight*z;ctx.drawImage(image,(1080-w)/2,(1920-h)/2,w,h);};
  for(const image of backgrounds)cover(image);
  if(backgrounds.length){ctx.fillStyle="rgba(0,20,50,.14)";ctx.fillRect(0,0,1080,1920);}
 }
 function text(value,x,y,size=54,color=WHITE,width=936,align="left"){ctx.font='700 '+size+'px "SGHNMS Bebas"';ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle";ctx.fillText(String(value),x,y,width);}
 function rect(x,y,w,h,color){if(w<=0||h<=0)return;ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
 function line(x1,y1,x2,y2,color=WHITE,width=7){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
 function dot(x,y,color=RED){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,10,0,2*Math.PI);ctx.fill();}
 function logoCard(image,x,y,size=112){
  if(!image?.naturalWidth||!image?.naturalHeight)return false;
  rect(x,y,size,size,"rgba(255,255,255,.96)");
  const pad=10,z=Math.min((size-pad*2)/image.naturalWidth,(size-pad*2)/image.naturalHeight),w=image.naturalWidth*z,h=image.naturalHeight*z;
  ctx.drawImage(image,x+(size-w)/2,y+(size-h)/2,w,h);return true;
 }
 function matchup(team,opponent,y=505){
  const own=logoCard(logos.sg,72,y),other=logoCard(logos.opponent,896,y);
  text(team,own?208:72,y+56,44,WHITE,own?250:390);
  text("VS",540,y+56,42,MUTED,92,"center");
  text(opponent,other?850:1008,y+56,44,WHITE,other?250:390,"right");
 }
 const label=model.upcoming?.team??(model.manual?(model.manual.original?"REDAKTIONELLE ÜBERSCHREIBUNG":"MANUELLE ANGABE"):model.pair?.team??model.standing?.team??model.match?.team??(model.filter.teamId?(model.bars?.[0]?.label??model.points?.[0]?.label??model.steps?.at(-1)?.bars?.[0]?.label??"MANNSCHAFT"):(GROUPS[model.filter.group]??"GESAMTE SG")));
 text("SG HANDBALL NEUMÜNSTER",72,250,42,MUTED,816);rect(72,296,816,12,RED);
 text(model.title.toUpperCase(),72,375,76,WHITE,816);text(label,72,445,50,MUTED,816);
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
 text(model.upcoming.date+" · "+model.upcoming.time+" UHR · LIGA",72,1535,34,MUTED,816);
 }else if(type==="match-flow"||type==="result"){
 text(model.match.date+" · "+scopeLabel[model.scope],72,1535,32,MUTED,816);
 }else if(type==="opponent-check"){
 text(scopeLabel[model.scope]+" · "+period,72,1535,32,MUTED,816);
 }else{
 text(scopeLabel[model.scope]+" · "+period,72,1510,32,MUTED,816);
 text("SG ANALYTICS · "+new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin"}).format(new Date(model.generatedAt)),72,1568,32,MUTED,816);
 }
 if(type==="manual-count"){
  // Already rendered above; never fall through to official-data visuals.
 }else if(type==="upcoming-opponent"){
  const m=model.upcoming,s=m.profile.season,recent=[...m.profile.recent].reverse(),format=v=>new Intl.NumberFormat("de-DE",{maximumFractionDigits:1}).format(v);
  matchup(m.team,m.opponent,500);
  text(m.date+" · "+m.time+" UHR · "+(m.home?"HEIM":"AUSWÄRTS"),72,650,44,MUTED);
  text("GEGNERBILANZ · "+s.games+" SPIELE",72,750,52,MUTED);
  [["SIEGE",state.wins,GREEN],["REMIS",state.draws,GRAY],["NIEDERLAGEN",state.losses,RED]].forEach(([l,v,c],i)=>{const x=72+i*318;rect(x,775,300,188,"#2b466c");rect(x,775,300,8,c);text(l,x+150,820,38,MUTED,270,"center");text(v,x+150,900,92,WHITE,270,"center");});
  text(state.goalsFor+" : "+state.goalsAgainst,540,1050,102,WHITE,936,"center");
  text(format(s.goalsFor/s.games)+" : "+format(s.goalsAgainst/s.games)+" TORE PRO SPIEL",540,1140,46,MUTED,936,"center");
  text(recent.length?"LETZTE "+recent.length+" GEMELDETE ERGEBNISSE":"KEINE EINZELERGEBNISSE GEMELDET",72,1265,40,MUTED);
  recent.forEach((r,i)=>{const x=72+i*188,c=r.result==="W"?GREEN:r.result==="D"?GRAY:RED;rect(x,1310,174,90,c);text(r.own+":"+r.other,x+87,1355,46,NAVY,164,"center");text(shortDate(r.date),x+87,1430,32,MUTED,164,"center");});
 }else if(type==="match-flow"){
  const clock=s=>String(Math.floor(s/60)).padStart(2,"0")+":"+String(Math.floor(s%60)).padStart(2,"0"),pulse=(side)=>state.scorer===side?1+.1*(1-(1-state.pulse)*(1-state.pulse)):1;
  matchup(model.match.team,model.match.opponent,500);
  // Broadcast-like score count-up: one glance reveals both scores and game clock.
  const cardY=700,cardH=410;rect(72,cardY,816,cardH,"rgba(0,31,68,.78)");rect(72,cardY,8,cardH,RED);
  text("TORE SG",210,770,38,MUTED,240,"center");text("SPIELZEIT",480,770,38,MUTED,250,"center");text("TORE GEGNER",750,770,38,MUTED,250,"center");
  const score=(value,x,side)=>{ctx.save();ctx.translate(x,930);const z=pulse(side);ctx.scale(z,z);text(value,0,0,196,WHITE,230,"center");ctx.restore();};
  score(state.own,210,"own");score(state.other,750,"other");
  text(clock(state.seconds),480,915,104,WHITE,260,"center");text("MIN",480,1000,36,MUTED,220,"center");
  const delta=state.own-state.other,summary=state.active?.label??(delta===0?"GLEICHSTAND":delta>0?"SG FÜHRT MIT "+delta:"SG LIEGT "+Math.abs(delta)+" ZURÜCK");
  rect(126,1175,708,116,state.active?RED:"rgba(255,255,255,.13)");text(summary,480,1233,state.active?48:42,WHITE,650,"center");
  if(state.active?.kind==="deficit")text("AUFHOLJAGD",480,1335,42,WHITE,650,"center");
 }else if(type==="opponent-check"){
  const t=state.totals;
  matchup(model.pair.team,model.pair.opponent,500);
  text(n(t.games)+" DIREKTE DUELLE",540,680,68,WHITE,936,"center");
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
  if(type==="result"){matchup(model.match.team,model.match.opponent,500);text("ENDSTAND",540,680,46,MUTED,936,"center");}else text("TORE",540,655,62,WHITE,936,"center");
  text(n(own)+" : "+n(other),540,825,230,WHITE,936,"center");
  rect(180,965,720,12,RED);text(type==="result"?model.match.opponent:"GEGENTORE",540,1050,66,MUTED,936,"center");
  text(type==="result"?model.match.date:"OFFIZIELLE ERGEBNISSE",540,1240,42,MUTED,936,"center");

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
 }else if(type==="standings-line"){
  const s=model.standing,span=Math.max(14,Math.min(70,Math.ceil((s.lastDay-s.firstDay)/2))),left=132,right=824,top=760,bottom=1290;
  // Stable rank scale; a calendar window moves below the current-position marker.
  // The curve connects observed points only. Dots remain visible to distinguish observations.
  const cursor=s.firstDay+Math.min(1,Math.max(0,phase)/.8)*(s.lastDay-s.firstDay),start=cursor-span,end=cursor;
  const x=d=>right+(d-cursor)*(right-left)/span,y=p=>top+(p-1)*(bottom-top)/Math.max(1,s.teamCount-1);
  text(s.phaseName,72,515,43,MUTED,816);text("PLATZ",72,610,42,MUTED);text(state.current.position,245,620,126,WHITE,200);text(state.current.points+" PUNKTE",880,620,56,WHITE,360,"right");
  for(let rank=1;rank<=s.teamCount;rank++){if(rank!==1&&rank!==s.teamCount&&rank!==state.current.position&&s.teamCount>10&&rank%2!==0)continue;line(left,y(rank),right,y(rank),"rgba(255,255,255,.18)",2);text(rank,88,y(rank),34,rank===state.current.position?WHITE:MUTED,44,"center");}
  ctx.save();ctx.beginPath();ctx.rect(left,top-12,right-left+12,bottom-top+24);ctx.clip();
  const interval=span<=21?7:14;for(let day=Math.ceil(start/interval)*interval;day<=end;day+=interval)line(x(day),top,x(day),bottom,"rgba(255,255,255,.11)",2);
  const observed=state.visible.filter(p=>p.day>=start-span*.08);
  if(observed.length){
   ctx.strokeStyle=WHITE;ctx.lineWidth=9;ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(x(observed[0].day),y(observed[0].position));
   for(let i=1;i<observed.length;i++){const a=observed[i-1],b=observed[i],ax=x(a.day),bx=x(b.day),mid=(ax+bx)/2;ctx.bezierCurveTo(mid,y(a.position),mid,y(b.position),bx,y(b.position));}
   const last=observed.at(-1);if(last.day<state.day){const mid=(x(last.day)+right)/2;ctx.bezierCurveTo(mid,y(last.position),mid,y(state.current.position),right,y(state.current.position));}
   ctx.stroke();
  }
  for(const p of state.visible)if(p.day>=start)dot(x(p.day),y(p.position),MUTED);
  ctx.restore();line(right,top,right,bottom,RED,4);dot(right,y(state.current.position),RED);
  for(let day=Math.ceil(start/interval)*interval;day<=end-interval*.35;day+=interval)if(day>=s.firstDay)text(shortDate(dayISO(day)),x(day),1330,30,MUTED,100,"center");
  text(shortDate(state.date),right,1330,36,WHITE,115,"center");text(state.observed?"VERÖFFENTLICHTER STAND":"STAND VOM "+shortDate(state.current.date),72,1430,36,MUTED,816);
 }else if(type==="standings-table"){
  text(model.standing.phaseName,72,520,48,MUTED);text("DATUM",90,625,40,MUTED);text("PLATZ",460,625,40,MUTED);text("PUNKTE",990,625,40,MUTED,180,"right");
  state.visible.slice(-6).forEach((p,i)=>{const y=705+i*110;rect(72,y-43,936,92,i%2?"#2b466c":"#294263");text(shortDate(p.date),90,y,56);text(p.position,460,y,56);text(p.points,990,y,56,WHITE,200,"right");});
  text(shortDate(state.date)+" · PLATZ "+state.current.position,72,1390,48,WHITE);
  text(state.observed?"VERÖFFENTLICHTER STAND":"LETZTER BEKANNTER STAND VOM "+shortDate(state.current.date),72,1450,34,MUTED);
 }
 ctx.restore();
}
