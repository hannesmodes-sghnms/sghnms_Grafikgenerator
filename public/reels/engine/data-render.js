// Shared logical 1080 x 1920 canvas; preview/export use the same frame clock.
import {dataViewAt,dayISO} from "./data-motion.js";
import {editorialFlowAt} from "./match-flow.js";
import {GROUPS} from "./data-periods.js";
import {drawEdo} from "../../reel-poc/shared/edo.js";
const NAVY="#001f44",RED="#bf0b0f",WHITE="#ffffff",MUTED="#c3ccda",GREEN="#52bb91",GRAY="#a6b1c1";
const shortDate=v=>v.slice(8,10)+"."+v.slice(5,7)+".";
const n=v=>String(v).replace(/\B(?=(\d{3})+(?!\d))/g,".");
const scopeLabel={league:"LIGA",all:"LIGA + TURNIERE",tournament:"TURNIERE"};
export function drawDataScene(ctx,model,phase,{backgrounds=[],backgroundPrepared=false,logos={},durationSeconds=6,textStyles={}}={}){
 const type=model.view.type,state=type==="match-flow"?editorialFlowAt(model.flow,phase,durationSeconds):dataViewAt(model,phase);
 ctx.save();ctx.globalAlpha=1;
 if(!backgroundPrepared){
  ctx.fillStyle=NAVY;ctx.fillRect(0,0,1080,1920);
  const cover=image=>{if(!image?.naturalWidth||!image?.naturalHeight)return;const z=Math.max(1080/image.naturalWidth,1920/image.naturalHeight),w=image.naturalWidth*z,h=image.naturalHeight*z;ctx.drawImage(image,(1080-w)/2,(1920-h)/2,w,h);};
  for(const image of backgrounds)cover(image);
  if(backgrounds.length){ctx.fillStyle="rgba(0,20,50,.14)";ctx.fillRect(0,0,1080,1920);}
 }
 let textIndex=0;
 function text(value,x,y,size=54,color=WHITE,width=936,align="left",key=null){
  const selectedKey=key??"text-"+(++textIndex),field=textStyles[selectedKey]??(selectedKey.startsWith("moment-")?textStyles.moment:null)??{},label=Object.hasOwn(field,"text")?field.text:String(value),font=field.font??"Bebas Neue",fontSize=field.size??size;
  if(font==="Edo"){
   ctx.font='400 '+fontSize+'px "SGHNMS Edo"';ctx.fillStyle=WHITE;ctx.strokeStyle="#000000";
   ctx.textAlign=align;ctx.textBaseline="middle";ctx.lineWidth=Math.max(2,fontSize*.065);ctx.lineJoin="round";
   ctx.strokeText(label,x,y,width);ctx.fillText(label,x,y,width);return;
  }
  ctx.font='700 '+fontSize+'px "SGHNMS Bebas"';ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle";ctx.fillText(label,x,y,width);
 }
 function rect(x,y,w,h,color){if(w<=0||h<=0)return;ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
 function line(x1,y1,x2,y2,color=WHITE,width=7){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
 function dot(x,y,color=RED){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,10,0,2*Math.PI);ctx.fill();}
 function transparentLogo(image,cx,cy,maxW=230,maxH=230){
  if(!image?.naturalWidth||!image?.naturalHeight)return false;
  const z=Math.min(maxW/image.naturalWidth,maxH/image.naturalHeight),w=image.naturalWidth*z,h=image.naturalHeight*z;
  ctx.drawImage(image,cx-w/2,cy-h/2,w,h);return true;
 }
 function logoPlate(image,cx,cy,size,fallback){
  const plate=size*.52,logo=size*.78;
  ctx.save();ctx.fillStyle="rgba(255,255,255,.96)";ctx.beginPath();ctx.arc(cx,cy,plate,0,2*Math.PI);ctx.fill();
  ctx.strokeStyle="rgba(0,31,68,.16)";ctx.lineWidth=3;ctx.stroke();
  const drawn=transparentLogo(image,cx,cy,logo,logo);
  if(!drawn)text(fallback,cx,cy,Math.max(34,size*.18),NAVY,size*.72,"center");
  ctx.restore();return drawn;
 }
 function matchupLogos(y=850,size=300){
  logoPlate(logos.sg,260,y,size,"SG");logoPlate(logos.opponent,820,y,size,"GEGNER");
 }
 function opponentContext(team,opponent,y=575){
  text(team+" gegen "+opponent,540,y,46,MUTED,930,"center","matchup");
 }
 function cleanHeadline(raw,team){
  let value=String(raw??"").toUpperCase().trim(),prefix=(String(team??"")+" · ").toUpperCase();
  if(prefix.trim()!=="·"&&value.startsWith(prefix))value=value.slice(prefix.length);
  return value;
 }
 function edoHeadline(value,compact=false){
  const field=textStyles.headline??{},valueText=Object.hasOwn(field,"text")?field.text:String(value);
  let size=field.size??(compact?84:100),lines=[];
  const wrap=()=>{ctx.save();ctx.font=(field.font==="Bebas Neue"?"700 ":"400 ")+size+'px "'+(field.font==="Bebas Neue"?"SGHNMS Bebas":"SGHNMS Edo")+'"';const out=[];let line="";for(const word of valueText.split(/\s+/)){const next=line?line+" "+word:word;if(ctx.measureText(next).width<=900||!line)line=next;else{out.push(line);line=word;}}if(line)out.push(line);ctx.restore();return out;};
  if(field.size){lines=wrap();}else for(;size>=72;size-=4){lines=wrap();if(lines.length<=2)break;}
  if(lines.length>2){lines=[lines.slice(0,-1).join(" "),lines.at(-1)];if(!field.size)size=72;}
  const start=compact?(lines.length===1?365:330):(lines.length===1?415:365),step=size*1.12;
  lines.forEach((line,i)=>{const y=start+i*step;if(field.font==="Bebas Neue"){ctx.save();ctx.font='700 '+size+'px "SGHNMS Bebas"';ctx.fillStyle=WHITE;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(line,540,y,920);ctx.restore();}else drawEdo(ctx,line,540,y,size,920);});
 }
 function scoreOverview(own,other,clock,status,{active=false}={}){
  rect(48,640,984,860,"rgba(0,31,68,.48)");
  matchupLogos(model.view.ranks?795:825,model.view.ranks?250:300);
  if(model.view.ranks){text("PLATZ "+model.view.ranks.own,260,970,50,WHITE,400,"center","own-rank");text("PLATZ "+model.view.ranks.other,820,970,50,WHITE,400,"center","opponent-rank");text("VOR DEM SPIEL · "+shortDate(model.view.ranks.date),540,1020,30,MUTED,936,"center","rank-date");}
  text(n(own)+" : "+n(other),540,1110,232,WHITE,650,"center","score");
  if(clock)text(clock,540,1260,74,MUTED,430,"center","clock");
  if(status){const y=clock?1360:1305;rect(110,y,860,132,active?RED:"rgba(255,255,255,.14)");text(status,540,y+66,active?60:54,WHITE,800,"center",type==="match-flow"&&state.active?"moment-"+state.active.seconds:"moment");}
 }
 const label=model.upcoming?.team??(model.manual?(model.manual.original?"REDAKTIONELLE ÜBERSCHREIBUNG":"MANUELLE ANGABE"):model.pair?.team??model.standing?.team??model.match?.team??(model.filter?.teamId?(model.bars?.[0]?.label??model.points?.[0]?.label??model.steps?.at(-1)?.bars?.[0]?.label??"MANNSCHAFT"):(GROUPS[model.filter?.group]??"GESAMTE SG"))),team=model.upcoming?.team??model.pair?.team??model.match?.team??model.standing?.team??label,opponent=model.upcoming?.opponent??model.pair?.opponent??model.match?.opponent??"",opponentRelated=["upcoming-opponent","match-flow","opponent-check","result"].includes(type)&&!!opponent;
 const standingsChart=type==="standings-line",standingsView=standingsChart||type==="standings-current";
 if(type==="streak-countup"||type==="result-journey"){
  const rows=model.streak.rows,total=rows.length,leftEdge=72,rightEdge=1008,width=rightEdge-leftEdge,center=(leftEdge+rightEdge)/2;
  text("SG HANDBALL NEUMÜNSTER",leftEdge,220,42,MUTED,width-110,"left","club");rect(leftEdge,266,width,10,RED);
  if(logos.sg?.naturalWidth){ctx.fillStyle=WHITE;ctx.beginPath();ctx.arc(rightEdge-47,214,47,0,Math.PI*2);ctx.fill();transparentLogo(logos.sg,rightEdge-47,214,86,86);}
  text(model.streak.team.toUpperCase(),leftEdge,338,82,WHITE,width,"left","streak-team");
  const custom=textStyles.headline?.text;
  drawEdo(ctx,custom??model.streak.headline??"SIEGE IN FOLGE",center,447,100,width);
  if(model.streak.counter!=="none")text(state.counter??state.count,center,650,320,WHITE,width,"center","streak-count");
  else text(rows[0].opponent,center,630,74,WHITE,width,"center","revenge-opponent");
  rect(leftEdge,815,width,9,RED);
  // Fill the vertical content area, not just the first 440 pixels.
  // Eight wins now have four generous rows; larger series still fit six.
  const pageSize=12,page=Math.max(0,Math.floor((state.count-1)/pageSize)),start=page*pageSize,pageRows=rows.slice(start,start+pageSize),cols=pageRows.length>6?2:1,gap=24,cellW=(width-gap*(cols-1))/cols,rowCount=Math.ceil(pageRows.length/cols),cellH=Math.min(170,Math.floor(650/rowCount));
  pageRows.forEach((row,i)=>{
   const index=start+i;if(index>=state.count)return;
   const x=leftEdge+(i%cols)*(cellW+gap),y=860+Math.floor(i/cols)*cellH;
   ctx.save();ctx.globalAlpha*=index===state.count-1&&!state.final?state.reveal:1;
   rect(x,y,cellW,cellH-10,"rgba(0,31,68,.76)");rect(x,y,6,cellH-10,row.own>row.other?GREEN:row.own===row.other?GRAY:RED);
   const cy=y+(cellH-10)/2,sz=Math.min(94,cellH-26);rect(x+14,cy-sz/2,sz,sz,WHITE);
   if(!transparentLogo(logos.streak?.get(row.id),x+14+sz/2,cy,sz-8,sz-8)){
    const initials=row.opponent.split(/[\s/-]+/).filter(Boolean).map(w=>w[0]).join("").slice(0,3)||"?";text(initials,x+14+sz/2,cy,Math.min(38,sz*.5),NAVY,sz-6,"center","streak-logo-"+row.id);
   }
   const left=x+sz+26,scoreW=cols===2?128:200,nameW=cellW-(left-x)-scoreW-12;
   text(model.streak.variant==="revenge"?(index===0?"HINSPIEL":"RÜCKSPIEL"):row.opponent,left,cy-19,cols===2?42:52,WHITE,nameW,"left","streak-opponent-"+row.id);
   text(shortDate(row.date),left,cy+24,33,MUTED,nameW,"left","streak-date-"+row.id);
   text(row.own+":"+row.other,x+cellW-12,cy,cols===2?62:78,WHITE,scoreW,"right","streak-score-"+row.id);
   ctx.restore();
  });
  const finaleY=Math.min(1555,860+rowCount*cellH+65);
  if(state.final)drawEdo(ctx,model.streak.final??(total+" SPIELE. "+total+" SIEGE."),center,finaleY,76,width);
  ctx.restore();return;
 }
 if(type==="milestone-countup"){
  text("SG HANDBALL NEUMÜNSTER",72,220,42,MUTED,816,"left","club");rect(72,266,936,10,RED);
  if(logos.sg?.naturalWidth){ctx.fillStyle=WHITE;ctx.beginPath();ctx.arc(961,214,47,0,Math.PI*2);ctx.fill();transparentLogo(logos.sg,961,214,86,86);}
  text(label,72,338,82,WHITE,936,"left","milestone-team");drawEdo(ctx,"TORE IM ZEITRAUM",540,470,94,936);
  text(n(state.value),540,875,320,WHITE,936,"center","milestone-count");rect(72,1060,936,10,RED);
  if(state.progress>=.999)drawEdo(ctx,model.view.headline?cleanHeadline(model.view.headline,label):"TORE ERZIELT",540,1250,80,936);
  ctx.restore();return;
 }
 text("SG HANDBALL NEUMÜNSTER",72,220,42,MUTED,816,"left","club");
 rect(72,266,816,10,RED);
 const proposed=cleanHeadline(model.title,team),oldPlacement=/^PLATZ\s+\d+\s*(?:→|->)\s*\d+$/i.test(proposed);
 edoHeadline(standingsChart&&(oldPlacement||!model.view.headline)?"TABELLENVERLAUF":proposed,standingsView);
 if(standingsView){
  text(team.toUpperCase(),72,477,48,WHITE,816,"left","standing-team");
  text(model.standing.phaseName,72,530,42,MUTED,900,"left","standing-league");
 }else if(opponentRelated)opponentContext(team,opponent,575);else text(label,72,575,48,MUTED,816);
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
 }else if(["upcoming-opponent","match-flow","result","opponent-check","standings-line","standings-current"].includes(type)){
  // Opponent templates deliberately omit footer metadata and dates.
 }else{
 text(scopeLabel[model.scope]+" · "+period,72,1510,32,MUTED,816);
 text("SG ANALYTICS · "+new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin"}).format(new Date(model.generatedAt)),72,1568,32,MUTED,816);
 }
 if(type==="manual-count"){
  // Already rendered above; never fall through to official-data visuals.
 }else if(type==="upcoming-opponent"){
  const m=model.upcoming,s=m.profile.season,recent=[...m.profile.recent].reverse(),format=v=>new Intl.NumberFormat("de-DE",{maximumFractionDigits:1}).format(v);
  matchupLogos(790,220);
  text(m.date+" · "+m.time+" UHR · "+(m.home?"HEIM":"AUSWÄRTS"),540,965,44,MUTED,900,"center");
  text("GEGNERBILANZ · "+s.games+" SPIELE",72,1070,50,MUTED);
  [["SIEGE",state.wins,GREEN],["REMIS",state.draws,GRAY],["NIEDERLAGEN",state.losses,RED]].forEach(([l,v,c],i)=>{const x=72+i*318;rect(x,1100,300,188,"#2b466c");rect(x,1100,300,8,c);text(l,x+150,1145,38,MUTED,270,"center");text(v,x+150,1225,92,WHITE,270,"center");});
  text(state.goalsFor+" : "+state.goalsAgainst,540,1380,102,WHITE,936,"center");
  text(format(s.goalsFor/s.games)+" : "+format(s.goalsAgainst/s.games)+" TORE PRO SPIEL",540,1470,44,MUTED,936,"center");
 }else if(type==="match-flow"){
  const clock=s=>String(Math.floor(s/60)).padStart(2,"0")+":"+String(Math.floor(s%60)).padStart(2,"0"),pulse=(side)=>state.scorer===side?1+.1*(1-(1-state.pulse)*(1-state.pulse)):1;
  const summary=state.active?.label??null; // No extra banners for ordinary in-between scores.
  scoreOverview(state.own,state.other,clock(state.seconds)+" MIN",summary,{active:!!state.active});
 }else if(type==="opponent-check"){
  const t=state.totals;
  matchupLogos(790,220);
  text(n(t.games)+" DIREKTE DUELLE",540,990,62,WHITE,936,"center");
  [["SIEGE",t.wins,GREEN],["REMIS",t.draws,GRAY],["NIEDERLAGEN",t.losses,RED]].forEach(([label,value,color],i)=>{
   const x=72+i*318;rect(x,1045,300,210,"#2b466c");rect(x,1045,300,8,color);text(label,x+150,1095,40,MUTED,270,"center");text(n(value),x+150,1185,100,WHITE,270,"center");
  });
  text(n(t.goalsFor)+" : "+n(t.goalsAgainst),540,1390,148,WHITE,936,"center");
  text("TORE IN DER AUSWAHL",540,1490,44,MUTED,936,"center");
 }else if(type==="count-up"||type==="result"){
  const own=type==="result"?state.own:state.totals.goalsFor,other=type==="result"?state.other:state.totals.goalsAgainst;
  if(type==="result"){
   scoreOverview(own,other,null,state.progress>=.999?"ENDSTAND":null,{active:state.progress>=.999});
  }else{
   text("TORE",540,690,62,WHITE,936,"center");
   text(n(own)+" : "+n(other),540,900,230,WHITE,936,"center");
   rect(180,1040,720,12,RED);text("GEGENTORE",540,1130,66,MUTED,936,"center");
  }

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
 }else if(type==="standings-current"){
  const rows=model.table,rowH=Math.min(78,Math.floor(950/Math.max(1,rows.length))),headerY=625,startY=690,nameX=166;
  text("#",82,headerY,28,MUTED,50,"left","table-head-position");
  text("MANNSCHAFT",nameX,headerY,28,MUTED,350,"left","table-head-team");
  text("SPIELE",610,headerY,28,MUTED,90,"right","table-head-games");
  text("PUNKTE",748,headerY,28,MUTED,120,"right","table-head-points");
  text("TORVERH.",905,headerY,28,MUTED,145,"right","table-head-goals");
  text("DIFF.",1008,headerY,28,MUTED,85,"right","table-head-diff");
  line(72,654,1008,654,"rgba(255,255,255,.42)",3);
  state.visible.forEach((row,i)=>{
   const y=startY+i*rowH,highlight=row.teamId===model.standing.teamId,last=i===state.visible.length-1&&!state.final;
   ctx.save();if(last){ctx.globalAlpha*=Math.max(.04,state.reveal);ctx.translate((1-state.reveal)*54,0);}
   rect(72,y-rowH/2,936,rowH-4,highlight?"rgba(191,11,15,.34)":i%2?"rgba(43,70,108,.78)":"rgba(41,66,99,.78)");
   if(highlight)rect(72,y-rowH/2,7,rowH-4,RED);
   const font=Math.max(26,Math.min(38,rowH*.52)),logoSize=Math.max(28,Math.min(44,rowH-12)),cx=132;
   text(row.position+".",84,y,font,highlight?WHITE:MUTED,48,"left","table-position-"+row.teamId);
   ctx.fillStyle="rgba(255,255,255,.96)";ctx.beginPath();ctx.arc(cx,y,logoSize/2+2,0,Math.PI*2);ctx.fill();
   const image=logos.teams?.get(row.teamId)??(highlight?logos.sg:null);
   if(!transparentLogo(image,cx,y,logoSize-5,logoSize-5)){
    const letters=row.name.split(/[\s/-]+/).filter(Boolean).map(w=>w[0]).join("").slice(0,3)||"?";
    text(letters,cx,y,Math.max(13,logoSize*.36),NAVY,logoSize-4,"center","table-logo-"+row.teamId);
   }
   text(row.name,nameX,y,font,WHITE,350,"left","table-team-"+row.teamId);
   text(row.played,610,y,font,WHITE,90,"right","table-games-"+row.teamId);
   text(row.points+":"+row.pointsAgainst,748,y,font,highlight?WHITE:MUTED,120,"right","table-points-"+row.teamId);
   text(row.goalsFor+":"+row.goalsAgainst,905,y,font,WHITE,145,"right","table-goals-"+row.teamId);
   text((row.goalDifference>0?"+":"")+row.goalDifference,1008,y,font,row.goalDifference>0?GREEN:row.goalDifference<0?RED:WHITE,85,"right","table-diff-"+row.teamId);
   ctx.restore();
  });
  if(state.final)text("AKTUELLER TABELLENSTAND",72,1690,38,MUTED,936,"left","table-final");
 }else if(type==="standings-line"){
  const s=model.standing,left=144,right=930,top=790,bottom=1470,final=!!state.final,span=Math.max(1,s.lastDay-s.firstDay);
  const x=day=>left+(day-s.firstDay)/span*(right-left);
  const y=rank=>top+(rank-1)*(bottom-top)/Math.max(1,s.teamCount-1);
  const current=state.current,own=String(s.teamId),first=s.points[0]?.position??current.position,change=first-current.position;
  text("AKTUELL PLATZ",72,605,38,MUTED,220,"left","standing-rank-label");
  text(current.position,286,608,124,WHITE,135,"left","standing-rank");
  text(current.points+" PUNKTE",970,608,66,WHITE,420,"right","standing-points");
  if(first!==current.position){
   const movement=Math.abs(change)+" "+(Math.abs(change)===1?"PLATZ":"PLÄTZE")+" "+(change>0?"GUTGEMACHT":"VERLOREN");
   text("START PLATZ "+first,72,670,34,MUTED,310,"left","standing-start");
   text(movement,72,732,50,change>0?GREEN:RED,880,"left","standing-change");
  }else text("START UND AKTUELL · PLATZ "+current.position,72,700,40,MUTED,860,"left","standing-change");
  // Actual published positions are discrete states: horizontal holds and
  // vertical rank changes, never Bézier interpolation or invented rounds.
  for(let rank=1;rank<=s.teamCount;rank++){
   if(s.teamCount>16&&rank!==1&&rank!==s.teamCount&&rank!==current.position&&rank%2)continue;
   line(left,y(rank),right,y(rank),"rgba(255,255,255,.16)",2);
   text(rank,99,y(rank),36,rank===current.position?WHITE:MUTED,48,"center");
  }
  const tracks=state.tracks?.some(t=>t.teamId===own)?state.tracks:[{teamId:own,name:s.team,clubId:"",visible:state.visible,current:state.current,displayPosition:state.displayPosition}];
  function drawPath(track,highlight){
   const points=track.visible;if(!points.length)return;
   const close=track.current&&Math.abs(track.current.position-current.position)<=2;
   ctx.save();ctx.globalAlpha*=highlight?1:(close?0.6:0.3);
   ctx.strokeStyle=highlight?RED:WHITE;ctx.lineWidth=highlight?10:4;
   ctx.lineJoin="miter";ctx.lineCap="round";
   ctx.beginPath();ctx.moveTo(x(points[0].day),y(points[0].position));
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    ctx.lineTo(x(b.day),y(a.position));ctx.lineTo(x(b.day),y(b.position));
   }
   const last=points.at(-1);
   if(last.day<state.day)ctx.lineTo(x(state.day),y(last.position));
   ctx.stroke();ctx.restore();
  }
  ctx.save();ctx.beginPath();ctx.rect(left-5,top-12,right-left+9,bottom-top+24);ctx.clip();
  for(const track of tracks)if(track.teamId!==own)drawPath(track,false);
  for(const track of tracks)if(track.teamId===own)drawPath(track,true);
  ctx.restore();
  line(x(state.day),top,x(state.day),bottom,"rgba(207,61,72,.72)",4);
  // Mini-logos ease to each observed endpoint. Missing local assets use
  // initials; no remote image requests during the video export.
  const logoSize=Math.max(16,Math.min(42,Math.floor((bottom-top)/Math.max(1,s.teamCount-1)*.66)));
  for(const track of [...tracks.filter(t=>t.teamId!==own),...tracks.filter(t=>t.teamId===own)]){
   if(!track.current)continue;
   const highlight=track.teamId===own,cx=Math.min(972,x(state.day)+34),cy=y(track.displayPosition??track.current.position),size=highlight?logoSize*1.3:logoSize,r=size/2+4;
   ctx.fillStyle=highlight?"#ffffff":"rgba(11,35,67,.94)";ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
   if(!highlight){ctx.strokeStyle="rgba(255,255,255,.48)";ctx.lineWidth=1.5;ctx.stroke();}
   const image=logos.teams?.get(track.teamId)??(highlight?logos.sg:null);
   if(image?.naturalWidth&&image?.naturalHeight){
    const z=Math.min(size/image.naturalWidth,size/image.naturalHeight);
    ctx.drawImage(image,cx-image.naturalWidth*z/2,cy-image.naturalHeight*z/2,image.naturalWidth*z,image.naturalHeight*z);
   }else{
    const letters=(track.name??"").split(/[\s/-]+/).filter(Boolean).map(w=>w[0]).join("").slice(0,3)||"?";
    text(letters,cx,cy,Math.max(12,size*.48),highlight?NAVY:WHITE,size,"center");
   }
  }
  const ticks=[s.firstDay,s.firstDay+Math.round(span/2),s.lastDay];
  for(const d of [...new Set(ticks)])text(shortDate(dayISO(d)),x(d),1525,35,MUTED,130,"center");
  if(final){
   const last=s.points.at(-1)?.position??current.position,delta=first-last;
   const summary=delta>0?(Math.abs(delta)+" "+(Math.abs(delta)===1?"PLATZ":"PLÄTZE")+" GUTGEMACHT"):delta<0?(Math.abs(delta)+" "+(Math.abs(delta)===1?"PLATZ":"PLÄTZE")+" VERLOREN"):"PLATZ "+last+" BESTÄTIGT";
   text(first===last?"PLATZ "+last:"VON "+first+" AUF "+last,72,1600,78,WHITE,500,"left","standing-final-ranks");
   text(summary,72,1675,54,delta>0?GREEN:delta<0?RED:WHITE,900,"left","standing-final");
  }
 }else if(type==="standings-table"){
  text(model.standing.phaseName,72,520,48,MUTED);text("DATUM",90,625,40,MUTED);text("PLATZ",460,625,40,MUTED);text("PUNKTE",990,625,40,MUTED,180,"right");
  state.visible.slice(-6).forEach((p,i)=>{const y=705+i*110;rect(72,y-43,936,92,i%2?"#2b466c":"#294263");text(shortDate(p.date),90,y,56);text(p.position,460,y,56);text(p.points,990,y,56,WHITE,200,"right");});
  text(shortDate(state.date)+" · PLATZ "+state.current.position,72,1390,48,WHITE);
  text(state.observed?"VERÖFFENTLICHTER STAND":"LETZTER BEKANNTER STAND VOM "+shortDate(state.current.date),72,1450,34,MUTED);
 }
 ctx.restore();
}
