// Deterministic visualization registry. All values come from the frozen
// project projection, never a live catalog. No individual player data.
import {resultTotals,normalizeDataSnapshot} from "./data-catalog.js";
import {flowAt,flowFacts} from "./match-flow.js";
import {normalizeUpcomingView} from "./upcoming.js";
import {leagueTracks,normalizeLeagueArchive} from "./league-history.js";
import {animatedStandingAt,recommendedStandingSeconds} from "./standings-timeline.js";
export {recommendedStandingSeconds} from "./standings-timeline.js";

export const DATA_VIEWS=Object.freeze({
 "result-journey":"Ergebnisverlauf · Result Journey", "milestone-countup":"Meilenstein · CountUp", "streak-countup":"Siegesserie · Streak CountUp", "count-up":"Tore gesamt · Count-up","tiles":"Bilanz · Statistik-Kacheln","bars":"Tore · Mannschaftsvergleich","race":"Tor-Rangliste im Zeitverlauf","ring":"Sieg / Remis / Niederlage","form":"Tordifferenz · letzte Spiele","result":"Spiel-CountUp · nur Endstand","match-flow":"Spiel-CountUp · verifizierte Torfolge","opponent-check":"Direkte Gegnerbilanz","manual-count":"Manuelle Statistik","upcoming-opponent":"Gegnercheck · kommendes Spiel","standings-line":"Tabellenentwicklung","standings-table":"Tabellenhistorie","standings-current":"Aktuelle Tabelle"
});
const EDITORIAL_TITLES=Object.freeze({"result":"Ergebnis-CountUp","match-flow":"Spielverlauf","opponent-check":"Gegnerbilanz","upcoming-opponent":"Nächster Gegner"});
const sceneTitle=view=>view.headline??EDITORIAL_TITLES[view.type]??DATA_VIEWS[view.type];
// A streak is the consecutive winning suffix of a single team's frozen results.
export function winningStreaks(rows){
 const groups=new Map();
 for(const r of rows){const g=groups.get(r.teamId)??[];g.push(r);groups.set(r.teamId,g);}
 const out=[];
 for(const [teamId,group] of groups){
  group.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  if(new Set(group.map(r=>r.date)).size!==group.length)continue;
  let start=group.length;
  while(start>0&&group[start-1].own>group[start-1].other)start--;
  const wins=group.slice(start);
  if(wins.length>=2)out.push({key:teamId,team:group.at(-1).team,rows:wins});
 }
 return out;
}
export function recommendedStreakSeconds(count){return Math.min(90,Math.max(6,Math.ceil(3+count*1.1)));}
export function streakAt(rows,phase){
 const t=Math.max(0,Math.min(1,phase)),progress=Math.max(0,Math.min(1,(t-.08)/.72)),position=progress*rows.length;
 const count=Math.min(rows.length,Math.floor(position)+ (progress>0?1:0));
 const reveal=count?Math.min(1,Math.max(0,position-(count-1))*4):0;
 return {count,visible:rows.slice(0,count),reveal:reveal*reveal*(3-2*reveal),final:t>=.8};
}
// One result-journey renderer; the key selects the factual narrative.
export function resultJourneys(rows){
 const groups=new Map(),out=[];
 for(const r of rows){const g=groups.get(r.teamId)??[];g.push(r);groups.set(r.teamId,g);}
 for(const [teamId,g] of groups){
  g.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  if(new Set(g.map(r=>r.date)).size!==g.length)continue;
  const last=g.at(-1),win=r=>r.own>r.other,unbeaten=r=>r.own>=r.other;
  const suffix=(list,p)=>{let i=list.length;while(i&&p(list[i-1]))i--;return list.slice(i);};
  const add=(variant,selected,counter,headline,final)=>out.push({key:teamId+":"+variant,team:last.team,variant,rows:selected,counter,headline,final});
  const u=suffix(g,unbeaten);
  if(u.length>=2&&u.some(r=>r.own===r.other))add("unbeaten",u,"games","SPIELE UNGESCHLAGEN",u.filter(win).length+" SIEGE. "+u.filter(r=>r.own===r.other).length+" REMIS.");
  if(win(last)&&g.length>=2&&g.filter(win).length===1)add("first-win",g,"wins","ERSTER SIEG DER AUSWAHL","ERSTER SIEG DER AUSWAHL");
  if(last.scope==="league"&&g.length>=4&&last.own===last.other&&g.slice(0,-1).every(r=>r.scope==="league"&&r.own<r.other))add("first-points",g,"points","ERSTE PUNKTE","DER ERSTE PUNKT.");
  if(last.scope==="league"&&last.phaseId&&last.opponentId&&win(last)){
   const pair=g.filter(r=>r.scope==="league"&&r.phaseId===last.phaseId&&r.opponentId===last.opponentId);
   if(pair.length===2&&pair[0].own<pair[0].other&&pair[0].home!==last.home)add("revenge",pair,"none","REVANCHE GEGLÜCKT","REVANCHE GEGLÜCKT");
  }
  if(unbeaten(last)){
   const losses=suffix(g.slice(0,-1),r=>r.own<r.other);
   if(losses.length>=2)add("loss-end",[...losses,last],"games","NIEDERLAGENSERIE BEENDET",win(last)?"SERIE MIT SIEG BEENDET":"SERIE MIT REMIS BEENDET");
  }
  for(const [variant,home,headline] of [["home-wins",true,"HEIMSIEGE IN FOLGE"],["away-wins",false,"AUSWÄRTSSIEGE IN FOLGE"]]){
   const selected=suffix(g.filter(r=>r.home===home),win);
   if(selected.length>=2)add(variant,selected,"wins",headline,selected.length+" "+(home?"HEIMSIEGE":"AUSWÄRTSSIEGE")+".");
  }
 }
 return out;
}
const resultTypes=["count-up","tiles","ring","result","milestone-countup"],legacyResultTypes=["bars","race","form"],standingHistoryTypes=["standings-line","standings-table"],standingTypes=[...standingHistoryTypes,"standings-current"];
function opponentPairs(rows){
 const pairs=new Map();
 for(const r of [...rows].sort((a,b)=>a.date.localeCompare(b.date)||a.id.length-b.id.length||a.id.localeCompare(b.id))){
  if(!r.opponentId)continue;
  const key=r.teamId+":"+r.opponentId,p=pairs.get(key)??{key,team:r.team,opponent:r.opponent,rows:[]};
  p.team=r.team;p.opponent=r.opponent;p.rows.push(r);pairs.set(key,p);
 }
 return [...pairs.values()].sort((a,b)=>(a.team+" – "+a.opponent).localeCompare(b.team+" – "+b.opponent,"de")||a.key.localeCompare(b.key));
}
export function dataViewOptions(snapshot,{includeLegacy=false}={}){
 if(!snapshot)return [];
 const types=snapshot.kind==="results"
  ?[...resultTypes,...(includeLegacy?legacyResultTypes:[]),...(resultJourneys(snapshot.rows).length?["result-journey"]:[]),...(winningStreaks(snapshot.rows).length?["streak-countup"]:[]),...(includeLegacy&&snapshot.flow?["match-flow"]:[]),...(includeLegacy&&opponentPairs(snapshot.rows).length?["opponent-check"]:[])]
  :[...(snapshot.rows.some(r=>r.dateHistory?.length)?standingHistoryTypes:[]),...(snapshot.rows.some(r=>r.currentTable?.length&&r.currentTable.length<=18)?["standings-current"]:[])];
 return types.map(type=>({type,label:DATA_VIEWS[type]}));
}
export function dataViewKeys(snapshot,type){
 if(!snapshot)return [];
 if(type==="result-journey")return resultJourneys(snapshot.rows).map(j=>({key:j.key,label:j.team+" · "+j.headline}));
 if(type==="milestone-countup")return [{key:"",label:"Tore im gewählten Zeitraum"}];
 if(type==="streak-countup")return winningStreaks(snapshot.rows).map(s=>({key:s.key,label:s.team+" · "+s.rows.length+" Siege"}));
 if(type==="match-flow")return snapshot.flow?snapshot.rows.filter(r=>r.id===snapshot.flow.matchId).map(r=>({key:r.id,label:r.team+" – "+r.opponent+" · "+r.date})):[];
 if(type==="opponent-check")return opponentPairs(snapshot.rows).map(p=>({key:p.key,label:p.team+" – "+p.opponent+" · "+p.rows.length+" Spiele"}));
 if(type==="result")return snapshot.rows.map(r=>({key:r.id,label:r.date+" · "+r.team+" – "+r.opponent+" ("+r.own+":"+r.other+")"}));
 if(type==="standings-current")return snapshot.rows.filter(r=>r.currentTable?.length&&r.currentTable.length<=18).map(r=>({key:r.key,label:r.team+" · "+r.phaseName}));
 if(standingHistoryTypes.includes(type))return snapshot.rows.filter(r=>r.dateHistory?.length).map(r=>({key:r.key,label:r.team+" · "+r.phaseName}));
 return [{key:"",label:"Gesamter eingefrorener Filter"}];
}
export const MANUAL_METRICS=Object.freeze({games:"Spiele",wins:"Siege",draws:"Remis",losses:"Niederlagen",goalsFor:"Tore",goalsAgainst:"Gegentore",goalDifference:"Tordifferenz"});
const manualFail=()=>{throw Error("Ungültige manuelle Statistik oder nicht passender Originalwert.");};
const manualText=(v,max,optional=false)=>{if(typeof v!=="string"||v.length>max||!optional&&!v.trim()||/[\r\n\x00-\x1f]/.test(v))manualFail();return v.trim();};
const manualNumber=v=>{if(typeof v!=="number"||!Number.isFinite(v)||Math.abs(v)>1e9||Math.abs(v*1000-Math.round(v*1000))>0.0001)manualFail();return Object.is(v,-0)?0:v;};
export function manualOriginal(snapshot,metric){
 if(snapshot?.kind!=="results"||!Object.hasOwn(MANUAL_METRICS,metric))manualFail();
 return {metric,value:resultTotals(snapshot.rows)[metric],source:snapshot.source,generatedAt:snapshot.generatedAt,filter:snapshot.filter,calculationVersion:snapshot.calculationVersion};
}
export function createManualView(snapshot,{metric="",label="",unit="",value,source,reason="",recordedAt,headline}){
 const original=metric?manualOriginal(snapshot,metric):null;
 return normalizeManualView({type:"manual-count",key:"",...(headline?{headline}:{}),manual:{schema:1,label:original?MANUAL_METRICS[metric]:label,unit:original?"":unit,value,source,reason,recordedAt,original}},snapshot);
}
function normalizeManualView(raw,snapshot){
 if(!raw||Object.getPrototypeOf(raw)!==Object.prototype||Object.keys(raw).some(k=>!["type","key","headline","manual"].includes(k))||raw.type!=="manual-count"||raw.key!=="")manualFail();
 const m=raw.manual;if(!m||Object.getPrototypeOf(m)!==Object.prototype||Object.keys(m).some(k=>!["schema","label","unit","value","source","reason","recordedAt","original"].includes(k))||m.schema!==1)manualFail();
 const label=manualText(m.label,80),unit=manualText(m.unit,20,true),value=manualNumber(m.value),source=manualText(m.source,120),reason=manualText(m.reason,200,true);
 if(typeof m.recordedAt!=="string"||!/^\d{4}-\d{2}-\d{2}T.*Z$/.test(m.recordedAt)||!Number.isFinite(Date.parse(m.recordedAt)))manualFail();
 let original=null;
 if(m.original!==null){
  if(!m.original||Object.getPrototypeOf(m.original)!==Object.prototype)manualFail();
  original=manualOriginal(snapshot,m.original.metric);
  if(JSON.stringify(m.original)!==JSON.stringify(original)||label!==MANUAL_METRICS[original.metric]||unit!==""||!reason||!Number.isSafeInteger(value)||original.metric!=="goalDifference"&&value<0)manualFail();
 }
 const headline=raw.headline===undefined?"":manualText(raw.headline,100);
 return {type:"manual-count",key:"",...(headline?{headline}:{}),manual:{schema:1,label,unit,value,source,reason,recordedAt:new Date(m.recordedAt).toISOString(),original}};
}
const referencesOfficial=view=>!!view&&view.type!=="upcoming-opponent"&&(view.type!=="manual-count"||view.manual?.original!==null);
export const dataViewUsesSnapshot=view=>referencesOfficial(view)&&!Object.hasOwn(view,"snapshot");
export const dataViewSnapshot=(view,shared)=>referencesOfficial(view)?view.snapshot??shared:null;
// Existing shared scenes stay backward compatible. Detachment is explicit,
// and copies exact canonical evidence; no live refresh or calculation change.
export function detachDataViews(project){
 if(!project.dataSnapshot||!project.scenes.some(s=>dataViewUsesSnapshot(s.dataView)))throw Error("Keine Datenszenen mit gemeinsamem Datenstand.");
 return {...project,scenes:project.scenes.map(s=>dataViewUsesSnapshot(s.dataView)?{...s,dataView:normalizeDataView({...s.dataView,snapshot:project.dataSnapshot},null)}:s)};
}
export function assertPreservedDataViews(before,after){
 if(!before)return;
 const next=new Map(after.scenes.map(s=>[s.id,s]));
 for(const old of before.scenes){
  const n=next.get(old.id);
  if(!referencesOfficial(old.dataView)||!referencesOfficial(n?.dataView))continue;
  if(JSON.stringify(dataViewSnapshot(old.dataView,before.dataSnapshot))!==JSON.stringify(dataViewSnapshot(n.dataView,after.dataSnapshot)))throw Error("Vorhandene Datenszenen schützen den eingefrorenen Datenstand.");
 }
}
export function normalizeDataView(raw,snapshot){
 if(raw&&Object.hasOwn(raw,"snapshot")){
  const {snapshot:local,...view}=raw;
  if(!referencesOfficial(view)||local===null)throw Error("Ungültiger szeneneigener Datenstand.");
  const frozen=normalizeDataSnapshot(local);
  return {...normalizeDataView(view,frozen),snapshot:frozen};
 }
 if(raw?.type==="upcoming-opponent")return normalizeUpcomingView(raw);
 if(raw?.type==="manual-count")return normalizeManualView(raw,snapshot);
 if(!snapshot||!raw||Object.getPrototypeOf(raw)!==Object.prototype||Object.keys(raw).some(k=>!["type","key","headline","ranks"].includes(k))||!dataViewOptions(snapshot,{includeLegacy:true}).some(o=>o.type===raw.type)||typeof raw.key!=="string")throw Error("Ungültige Datenszene oder fehlender Projekt-Datenstand.");
 if(raw.type==="result-journey"?!resultJourneys(snapshot.rows).some(j=>j.key===raw.key):raw.type==="streak-countup"?!winningStreaks(snapshot.rows).some(s=>s.key===raw.key):raw.type==="opponent-check"?!opponentPairs(snapshot.rows).some(p=>p.key===raw.key):raw.type==="match-flow"?snapshot.flow?.matchId!==raw.key:raw.type==="result"?!snapshot.rows.some(r=>r.id===raw.key):raw.type==="standings-current"?!snapshot.rows.some(r=>r.key===raw.key&&r.currentTable?.length&&r.currentTable.length<=18):standingHistoryTypes.includes(raw.type)?!snapshot.rows.some(r=>r.key===raw.key&&r.dateHistory?.length):raw.key!=="")throw Error("Datenszene verweist nicht auf eingefrorene Daten.");
 if(raw.headline!==undefined&&(typeof raw.headline!=="string"||raw.headline.length>100||!raw.headline.trim()))throw Error("Ungültige Themenüberschrift.");
 let ranks;
 if(raw.ranks!==undefined){
  const r=raw.ranks,m=snapshot.rows.find(x=>x.id===raw.key);
  if(!["result","match-flow"].includes(raw.type)||!m||m.scope!=="league"||m.own<=m.other||!m.phaseId||r?.phaseId!==m.phaseId)throw Error("Ungültige Favoritenbelege.");
  const table=normalizeLeagueArchive({schema:1,phases:{[m.teamId+":"+m.phaseId]:[r.table]}}).phases[m.teamId+":"+m.phaseId][0],own=table.teams.find(t=>t[0]===m.teamId),other=table.teams.find(t=>t[0]===m.opponentId);
  if(table.date>=m.date||table.teams.length!==table.teamCount||table.teams.some(t=>!Number.isSafeInteger(t[5])||t[5]<3)||!own||!other||other[2]>Math.ceil(table.teamCount/3)||own[2]-other[2]<Math.max(3,Math.ceil(table.teamCount/3)))throw Error("Ungültige Favoritenbelege.");
  ranks={phaseId:m.phaseId,date:table.date,teamCount:table.teamCount,own:own[2],other:other[2],table};
 }
 return {type:raw.type,key:raw.key,...(raw.headline?{headline:raw.headline.trim()}:{}),...(ranks?{ranks}:{})};
}
export function defaultDataView(snapshot,variant=0){
 if(!snapshot)throw Error("Bitte zuerst einen Datenstand einfrieren.");
 if(!dataViewOptions(snapshot).length)throw Error("Keine datierte Tabellenhistorie verfügbar. Bitte Daten aktualisieren und neu einfrieren.");
 const types=snapshot.kind==="results"?["tiles","count-up","ring"]:dataViewOptions(snapshot).map(x=>x.type),type=types[(variant>>>0)%types.length];
 return {type,key:dataViewKeys(snapshot,type)[0].key};
}
const order=(a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id);
const rank=map=>[...map.values()].sort((a,b)=>b.value-a.value||a.label.localeCompare(b.label,"de")||a.id.localeCompare(b.id)).slice(0,6);
export function prepareDataView(snapshot,raw){
 const view=normalizeDataView(raw,snapshot);
 snapshot=dataViewSnapshot(view,snapshot);
 if(view.type==="upcoming-opponent"){const u=view.upcoming;return {view,title:sceneTitle(view),scope:"league",source:u.source,generatedAt:u.generatedAt,filter:{},upcoming:u.match};}
 if(view.type==="manual-count"){
  const m=view.manual,o=m.original;
  return {view,title:sceneTitle(view),scope:o?.filter.scope??"manual",source:m.source,generatedAt:m.recordedAt,filter:o?.filter??{},manual:m};
 }
 const rows=snapshot.rows,base={view,title:sceneTitle(view),scope:snapshot.filter.scope,source:snapshot.source,generatedAt:snapshot.generatedAt,filter:snapshot.filter};
 if(snapshot.kind==="standings"){
  const standing=rows.find(r=>r.key===view.key);
  if(view.type==="standings-current")return {...base,standing:{...standing,currentTable:standing.currentTable},table:standing.currentTable};
  const points=standing.dateHistory.map(p=>({...p,day:calendarDay(p.date)})),firstDay=points[0].day,lastDay=points.at(-1).day;
  const tracks=leagueTracks(standing.leagueSnapshots??[]).map(t=>({...t,points:t.points.filter(p=>p.day>=firstDay&&p.day<=lastDay)})).filter(t=>t.points.length);
  return {...base,standing:{...standing,points,tracks,firstDay,lastDay:points.at(-1).day,teamCount:Math.max(...points.map(p=>p.teamCount)),historyAvailable:tracks.length>=2&&(tracks.find(t=>t.teamId===standing.teamId)?.points.length??0)>=2}};
 }
 if(view.type==="result-journey"){const streak=resultJourneys(rows).find(j=>j.key===view.key);return {...base,streak};}
 if(view.type==="streak-countup"){const streak=winningStreaks(rows).find(s=>s.key===view.key);return {...base,streak};}
 if(view.type==="opponent-check"){
  const pair=opponentPairs(rows).find(p=>p.key===view.key);
  return {...base,pair,totals:resultTotals(pair.rows),bars:[]};
 }
 const totals=resultTotals(rows),chronological=[...rows].sort(order),groups=new Map();
 for(const r of chronological){let g=groups.get(r.teamId);if(!g){g={id:r.teamId,label:r.team,value:0};groups.set(r.teamId,g);}g.value+=r.own;}
 const bars=rank(groups);
 if(view.type==="race"){
  // One checkpoint per actual match date; no interpolation of fictitious
  // standings, no comparison of goal totals as league strength.
  const accum=new Map(),steps=[];let i=0;
  while(i<chronological.length){const date=chronological[i].date;while(i<chronological.length&&chronological[i].date===date){const r=chronological[i++],g=accum.get(r.teamId)??{id:r.teamId,label:r.team,value:0};accum.set(r.teamId,{...g,value:g.value+r.own});}steps.push({date,bars:rank(accum)});}
  return {...base,steps,max:Math.max(1,...bars.map(b=>b.value))};
 }
 if(view.type==="match-flow")return {...base,match:rows.find(r=>r.id===view.key),flow:snapshot.flow,facts:flowFacts(snapshot.flow)};
 if(view.type==="result")return {...base,match:rows.find(r=>r.id===view.key)};
 if(view.type==="form")return {...base,points:chronological.slice(-12).map(r=>({date:r.date,label:r.team,value:r.own-r.other,own:r.own,other:r.other}))};
 return {...base,totals,bars,max:Math.max(1,...bars.map(b=>b.value))};
}
// UTC arithmetic on ISO calendar days (not timestamp hours): DST cannot
// shorten or extend the displayed day. Only actual observations change rank.
export const calendarDay=date=>Math.floor(Date.parse(date+"T00:00:00Z")/86400000);
export const dayISO=day=>new Date(day*86400000).toISOString().slice(0,10);
export function datedStandingAt(standing,phase){
 const progress=Math.min(1,Math.max(0,phase)/.8),day=Math.min(standing.lastDay,standing.firstDay+Math.floor(progress*(standing.lastDay-standing.firstDay)));
 const visible=standing.points.filter(p=>p.day<=day),current=visible.at(-1),segments=[];
 for(let i=1;i<visible.length;i++){const a=visible[i-1],b=visible[i];segments.push([a,{day:b.day,position:a.position}],[{day:b.day,position:a.position},b]);}
 if(current.day<day)segments.push([current,{day,position:current.position}]);
 return {date:dayISO(day),day,current,visible,segments,observed:current.day===day,progress};
}
export function recommendedCurrentTableSeconds(count){const n=Math.max(1,Math.min(40,Number(count)||1));return Math.max(9,Math.min(18,Math.round((4+n*.65)*2)/2));}
export function currentTableAt(rows,phase){
 const t=Math.max(0,Math.min(1,phase)),progress=Math.max(0,Math.min(1,(t-.04)/.76)),position=progress*rows.length,count=progress<=0?0:Math.min(rows.length,Math.ceil(position)),part=count?Math.max(0,Math.min(1,position-(count-1))):0,reveal=part*part*(3-2*part);
 return {visible:rows.slice(0,count),reveal,progress,final:t>=.8};
}
export function dataViewAt(model,phase){
 const t=Math.max(0,Math.min(1,phase)),progress=Math.min(1,t/.75),ease=1-(1-progress)**3,rounded=n=>Math.round(n*ease),type=model.view.type;
 if(type==="streak-countup"||type==="result-journey"){const state=streakAt(model.streak.rows,t);return {...state,counter:model.streak.counter==="wins"?state.visible.filter(r=>r.own>r.other).length:model.streak.counter==="points"?state.visible.reduce((n,r)=>n+(r.own>r.other?2:r.own===r.other?1:0),0):state.count};}
 if(type==="milestone-countup")return {value:rounded(model.totals.goalsFor),progress:ease};
 if(type==="upcoming-opponent"){const s=model.upcoming.profile.season;return {wins:rounded(s.wins),draws:rounded(s.draws),losses:rounded(s.losses),goalsFor:rounded(s.goalsFor),goalsAgainst:rounded(s.goalsAgainst),progress:ease};}
 if(type==="manual-count")return {value:Math.round(model.manual.value*1000*ease)/1000||0,progress:ease};
 if(type==="standings-current")return currentTableAt(model.table,t);
 if(type==="standings-line")return animatedStandingAt(model.standing,t);
 if(type==="standings-table")return datedStandingAt(model.standing,t);
 if(type==="race"){const i=Math.min(model.steps.length-1,Math.floor(progress*model.steps.length));return {...model.steps[i],progress:1};}
 if(type==="form"){const n=Math.min(model.points.length,Math.max(1,Math.ceil(progress*model.points.length)));return {points:model.points.slice(0,n),progress};}
 if(type==="match-flow")return flowAt(model.flow,t);
 if(type==="result")return {own:rounded(model.match.own),other:rounded(model.match.other),progress:ease};
 const totals=Object.fromEntries(Object.entries(model.totals).map(([k,v])=>[k,rounded(v)]));totals.games=totals.wins+totals.draws+totals.losses;totals.goalDifference=totals.goalsFor-totals.goalsAgainst;
 return {totals,bars:model.bars.map(b=>({...b,value:rounded(b.value)})),progress:ease};
}
