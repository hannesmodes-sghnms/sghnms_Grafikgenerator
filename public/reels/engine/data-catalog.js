// Production adapter reuses the established result and standings PoC contracts.
// Only public team-level aggregate fields are retained. No player/detail requests.
import {resultCatalog,cacheCatalog,restoreCatalog} from "../../reel-poc/data/data-core.js";
import {normalizeFrozenFlow} from "./match-flow.js";
import {GROUPS,teamGroup} from "./data-periods.js";
import {readStandings} from "../../reel-poc/data/standings-core.js";
import {leagueArchiveFromPayload,mergeLeagueArchive,normalizeLeagueArchive} from "./league-history.js";
export const DATA_VERSION=1,DATA_LIMIT=500000;
export const DATA_FILES=Object.freeze({results:"matches.json",standings:"standings.json"});
const fail=m=>{throw Error(m);};
const timestamp=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&Number.isFinite(Date.parse(v));
const id=v=>typeof v==="string"&&/^\d{1,20}$/.test(v);
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
const kindOK=k=>Object.hasOwn(DATA_FILES,k);
const dayFormat=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"});
export function berlinDataDay(timestamp){const p=Object.fromEntries(dayFormat.formatToParts(new Date(timestamp)).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function readDateHistory(raw,phase,generatedAt){
 if(raw===undefined)return undefined;
 if(!Array.isArray(raw)||!raw.length||raw.length>730)fail("Ungültige datierte Tabellenhistorie.");
 const integer=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
 const points=raw.map(p=>{
  if(!plain(p,["date","observedAt","position","played","points","teamCount"])||!date(p.date)||!timestamp(p.observedAt)||berlinDataDay(p.observedAt)!==p.date||Date.parse(p.observedAt)>Date.parse(generatedAt)||!integer(p.teamCount,1)||p.teamCount>40||!integer(p.position,1)||p.position>p.teamCount||!integer(p.played)||!integer(p.points))fail("Ungültige datierte Tabellenbeobachtung.");
  return {date:p.date,observedAt:new Date(p.observedAt).toISOString(),position:p.position,played:p.played,points:p.points,teamCount:p.teamCount};
 });
 if(points.some((p,i)=>i>0&&p.date<=points[i-1].date))fail("Doppelte oder unsortierte Tabellenbeobachtung.");
 const last=points.at(-1),current=phase.current;
 if(last.date!==berlinDataDay(generatedAt)||last.position!==current.position||last.played!==current.played||last.points!==current.points||last.teamCount!==phase.teamCount)fail("Datierte Historie widerspricht aktuellem Tabellenstand.");
 return points;
}
function withDateHistories(normalized,rows,generatedAt){
 const sources=new Map(rows.map(p=>[p.key,p.dateHistory]));
 return normalized.map(p=>{const points=readDateHistory(sources.get(p.key),p,generatedAt);return points?{...p,dateHistory:points}:p;});
}
function withLeagueSnapshots(normalized,rows,generatedAt){
 const sources=new Map(rows.map(p=>[p.key,p.leagueSnapshots]));
 return normalized.map(p=>{
  const raw=sources.get(p.key);
  if(raw===undefined)return p; // older frozen projects remain valid
  const samples=normalizeLeagueArchive({schema:1,phases:{[p.key]:raw}}).phases[p.key],last=samples.at(-1);
  if(samples.some(s=>Date.parse(s.observedAt)>Date.parse(generatedAt)))fail("Tabellenbeobachtung liegt nach eingefrorenem Datenstand.");
  // A full current league table must agree with the official SG table rank.
  const current=last?.date===berlinDataDay(generatedAt)?last.teams.find(t=>t[0]===p.teamId):null;
  if(current&&(current[2]!==p.current.position||current[3]!==p.current.points))fail("Konflikt zwischen Ligaarchiv und aktuellem Tabellenstand.");
  return {...p,leagueSnapshots:samples};
 });
}
function normalizeCurrentTable(raw,phase){
 if(raw===undefined)return undefined;
 if(!Array.isArray(raw)||raw.length!==phase.teamCount||raw.length<1||raw.length>40)fail("Ungültige aktuelle Ligatabelle.");
 const ids=new Set(),positions=new Set(),integer=(v,min=0,max=10000)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 const rows=raw.map(r=>{
  if(!r||Object.getPrototypeOf(r)!==Object.prototype||Object.keys(r).some(k=>!["teamId","clubId","name","position","played","points","pointsAgainst","goalsFor","goalsAgainst","goalDifference"].includes(k)))fail("Ungültige aktuelle Ligatabelle.");
  const teamId=String(r.teamId??""),clubId=String(r.clubId??""),name=String(r.name??"").trim();
  if(!id(teamId)||clubId.length>64||!/^[A-Za-z0-9_-]*$/.test(clubId)||!name||name.length>150||ids.has(teamId)||
     !integer(r.position,1,phase.teamCount)||positions.has(r.position)||!integer(r.played,0,100)||!integer(r.points,0,500)||!integer(r.pointsAgainst,0,500)||
     !integer(r.goalsFor)||!integer(r.goalsAgainst)||!Number.isSafeInteger(r.goalDifference)||Math.abs(r.goalDifference)>10000||
     r.goalDifference!==r.goalsFor-r.goalsAgainst)fail("Ungültige aktuelle Ligatabelle.");
  ids.add(teamId);positions.add(r.position);
  return {teamId,clubId,name,position:r.position,played:r.played,points:r.points,pointsAgainst:r.pointsAgainst,goalsFor:r.goalsFor,goalsAgainst:r.goalsAgainst,goalDifference:r.goalDifference};
 }).sort((a,b)=>a.position-b.position);
 if(rows.some((r,i)=>r.position!==i+1))fail("Ungültige aktuelle Ligatabelle.");
 const own=rows.find(r=>r.teamId===phase.teamId);
 if(!own||own.position!==phase.current.position||own.played!==phase.current.played||own.points!==phase.current.points)fail("Aktuelle Ligatabelle widerspricht SG-Tabellenstand.");
 return rows;
}
function currentTableFromPayload(raw,phase){
 if(!Array.isArray(raw))return undefined;
 try{
  const projected=raw.map(e=>{
   const won=e?.won,drawn=e?.drawn,lost=e?.lost;
   if(!Number.isSafeInteger(won)||won<0||!Number.isSafeInteger(drawn)||drawn<0||!Number.isSafeInteger(lost)||lost<0||e?.points!==won*2+drawn)fail("Ungültiges Punkteschema.");
   return {teamId:String(e?.team?.id??""),clubId:String(e?.team?.club?.id??""),name:String(e?.team?.name??""),position:e?.position,played:e?.played,points:e?.points,pointsAgainst:lost*2+drawn,goalsFor:e?.goalsFor,goalsAgainst:e?.goalsAgainst,goalDifference:e?.goalDifference};
  });
  return normalizeCurrentTable(projected,phase);
 }catch{return undefined;}
}
function withCurrentTables(normalized,rows){
 const sources=new Map(rows.map(p=>[p.key,p.currentTable]));
 return normalized.map(p=>{
  const table=normalizeCurrentTable(sources.get(p.key),p);
  return table?{...p,currentTable:table}:p;
 });
}
const plain=(v,keys)=>v&&typeof v==="object"&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).every(k=>keys.includes(k));
function checkRows(kind,generatedAt,rows){
 if(!kindOK(kind)||!timestamp(generatedAt)||!Array.isArray(rows)||!rows.length)fail("Ungültiger oder leerer Datenstand.");
 if(kind==="results"){
  const restored=restoreCatalog({schema:1,generatedAt,matches:rows});
  if(restored.matches.some(m=>!id(m.teamId)||!date(m.date)))fail("Ungültige Ergebnis-Metadaten.");
  const byId=new Map(rows.map(r=>[r.id,r]));
  return cacheCatalog(restored).matches.map(r=>{
   const opponentId=byId.get(r.id).opponentId;
   const phaseId=byId.get(r.id).phaseId;
   if(phaseId!==undefined&&!id(phaseId))fail("Ungültige Ligaphase.");
   if(opponentId!==undefined&&(!id(opponentId)||opponentId===r.teamId))fail("Ungültige Gegner-ID.");
   return {...r,...(opponentId!==undefined?{opponentId}:{}),...(phaseId!==undefined?{phaseId}:{})};
  });
 }
 if(rows.length>500)fail("Zu viele Ligaphasen.");
 // Revalidate the cached projection through the existing contract. No raw
 // tables or individual fields survive; current/history must still agree.
 const payload={generatedAt,teams:rows.map(p=>({teamId:p.teamId,team:{label:p.team},phases:[{phaseId:p.phaseId,phaseName:p.phaseName,competition:p.competition,competitionScope:"league",statsRelevant:true,teamCount:p.teamCount,currentRound:p.current?.round,current:p.current,history:p.points}]}))};
 const normalized=readStandings(payload);
 if(normalized.rejected||normalized.phases.length!==rows.length)fail("Ungültige lokale Tabellenhistorie.");
 return withCurrentTables(withLeagueSnapshots(withDateHistories(normalized.phases,rows,generatedAt),rows,generatedAt),rows);
}
export function normalizeCatalog(raw){
 if(!plain(raw,["schema","kind","generatedAt","rows"])||raw.schema!==DATA_VERSION)fail("Ungültige Katalogversion.");
 return {schema:DATA_VERSION,kind:raw.kind,generatedAt:raw.generatedAt,rows:checkRows(raw.kind,raw.generatedAt,raw.rows)};
}
export function adaptCatalog(kind,payload,archive=null){
 if(!kindOK(kind)||!timestamp(payload?.generatedAt))fail("Ungültiger Datenstand.");
 if(kind==="results"){
  if(!Array.isArray(payload.matches)||payload.matches.length>20000)fail("Ungültiger Ergebnisexport.");
  const eligible=payload.matches.filter(m=>m?.status?.finished===true&&m.status.live!==true);
  if(eligible.some(m=>!date(m.date)||!((m.competitionScope==="league"&&m.statsRelevant===true)||(["nonLeague","tournament"].includes(m.competitionScope)&&m.statsRelevant===false))))fail("Unbekannte Wettbewerbszuordnung.");
  const c=resultCatalog(payload);
  // A malformed completed result or duplicate ID must not silently reduce a total.
  if(c.matches.length!==eligible.length)fail("Unvollständige oder widersprüchliche Ergebnisse.");
  const identities=new Map(eligible.map(m=>[String(m.id),String(String(m.home?.id)===String(m.ownTeamId)?m.away?.id:m.home?.id)]));
  const phases=new Map(eligible.map(m=>[String(m.id),String(m.phase?.id??"")]));
  const rows=cacheCatalog(c).matches.map(r=>{const opponentId=identities.get(r.id),phaseId=phases.get(r.id);return {...r,...(id(opponentId)&&opponentId!==r.teamId?{opponentId}:{}),...(id(phaseId)?{phaseId}:{})};});
  return normalizeCatalog({schema:DATA_VERSION,kind,generatedAt:c.generatedAt,rows});
 }
 const c=readStandings(payload);
 if(c.rejected)fail("Widersprüchliche Ligaphasen.");
 const projected=payload.teams.flatMap(t=>(t.phases??[]).map(p=>{
  const key=String(t.teamId)+":"+String(p.phaseId),base=c.phases.find(x=>x.key===key);
  return {key,dateHistory:p.dateHistory,currentTable:base?currentTableFromPayload(p.table,base):undefined};
 }));
 let withDated=withCurrentTables(withDateHistories(c.phases,projected,c.generatedAt),projected);
 // The complete table at the current published timestamp is an actual
 // observation; older dates come only from the public revision archive.
 let source;
 try{source=mergeLeagueArchive(archive??{schema:1,phases:{}},[leagueArchiveFromPayload(payload)]);}catch{source=null;}
 if(source)withDated=withDated.map(row=>({...row,leagueSnapshots:(source.phases[row.key]??[]).filter(s=>Date.parse(s.observedAt)<=Date.parse(c.generatedAt))}));
 return normalizeCatalog({schema:DATA_VERSION,kind,generatedAt:c.generatedAt,rows:withDated});
}
export function normalizeFilter(kind,raw={}){
 if(!plain(raw,["scope","teamId","from","to","group","last"]))fail("Ungültiger Datenfilter.");
 const {scope="league",teamId="",from="",to="",group="",last=0}=raw;
 if(group!==""&&!Object.hasOwn(GROUPS,group)||!Number.isSafeInteger(last)||last<0||last>500)fail("Ungültige Mannschaftsgruppe oder Spielanzahl.");
 if(!["league","all","tournament"].includes(scope)||teamId!==""&&!id(teamId)||from!==""&&!date(from)||to!==""&&!date(to)||from&&to&&from>to)fail("Ungültiger Wettbewerbs-/Zeitraumfilter.");
 if(kind==="standings"&&(scope!=="league"||from||to||last))fail("Tabellenhistorien bleiben ligabezogen; Zeitraum hier nicht anwendbar.");
 return {scope,teamId,from,to,...(group?{group}:{}),...(last?{last}:{})};
}
export function selectData(catalog,raw={}){
 const f=normalizeFilter(catalog.kind,raw);
 const rows=catalog.rows.filter(r=>(!f.teamId||r.teamId===f.teamId)&&teamGroup(r.team,f.group)&&(catalog.kind==="standings"||(f.scope==="all"||r.scope===f.scope)&&(!f.from||r.date>=f.from)&&(!f.to||r.date<=f.to)));
 return f.last?[...rows].sort((a,b)=>b.date.localeCompare(a.date)||b.id.length-a.id.length||b.id.localeCompare(a.id)).slice(0,f.last):rows;
}
export function resultTotals(rows){
 const out={games:0,wins:0,draws:0,losses:0,goalsFor:0,goalsAgainst:0,goalDifference:0};
 for(const r of rows){out.games++;out[r.own>r.other?"wins":r.own===r.other?"draws":"losses"]++;out.goalsFor+=r.own;out.goalsAgainst+=r.other;}
 out.goalDifference=out.goalsFor-out.goalsAgainst;return out;
}
export function freezeData(catalog,raw={}){
 const c=normalizeCatalog(catalog),filter=normalizeFilter(c.kind,raw),rows=selectData(c,filter);
 if(!rows.length)fail("Keine Daten im gewählten Filter.");
 return normalizeDataSnapshot({schema:DATA_VERSION,calculationVersion:1,kind:c.kind,source:DATA_FILES[c.kind],generatedAt:c.generatedAt,filter,quality:c.kind==="results"?"official-results":"league-standings",rows});
}
export function normalizeDataSnapshot(raw){
 if(raw===null)return null;
 if(!plain(raw,["schema","calculationVersion","kind","source","generatedAt","filter","quality","rows","flow"])||raw.schema!==DATA_VERSION||raw.calculationVersion!==1||!kindOK(raw.kind)||raw.source!==DATA_FILES[raw.kind]||raw.quality!==(raw.kind==="results"?"official-results":"league-standings"))fail("Ungültiger eingefrorener Datenstand.");
 const filter=normalizeFilter(raw.kind,raw.filter),rows=checkRows(raw.kind,raw.generatedAt,raw.rows);
 if(selectData({kind:raw.kind,rows},filter).length!==rows.length)fail("Datenstand widerspricht Filter.");
 const flow=raw.flow===undefined?null:normalizeFrozenFlow(raw.flow,raw.kind==="results"&&rows.length===1?rows[0]:null,raw.generatedAt);
 const out={schema:DATA_VERSION,calculationVersion:1,kind:raw.kind,source:raw.source,generatedAt:raw.generatedAt,filter,quality:raw.quality,rows,...(flow?{flow}:{})};
 if(JSON.stringify(out).length>DATA_LIMIT)fail("Datenstand zu groß. Bitte Zeitraum oder Mannschaft einschränken.");
 return out;
}
