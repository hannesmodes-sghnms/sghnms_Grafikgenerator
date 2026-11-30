// Aggregate-only published senior score sequences. Never trust a story flag
// without recomputing it against the exact official result and frozen flow.
import {freezeData,normalizeDataSnapshot} from "./data-catalog.js";
import {normalizeFrozenFlow,flowFacts} from "./match-flow.js";
const fail=()=>{throw Error("Ungültiger Senior-Torverlaufsexport.");};
const id=v=>typeof v==="string"&&/^\d{1,20}$/.test(v);
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
const stamp=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&Number.isFinite(Date.parse(v));
const int=v=>Number.isSafeInteger(v)&&v>=0;
const plain=(v,keys)=>v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).every(k=>keys.includes(k));
const reasons=new Set(["EVENT_SCORE_OR_ELIGIBILITY","CLOCK_OR_TIMING","DETAIL_UNAVAILABLE"]);
const rejected=new Set(["TIMESTAMP","IDENTITY","EVENT_SCORE_OR_ELIGIBILITY","CLOCK_OR_TIMING","SCORE_OR_SEQUENCE"]);
function base(r){
 if(!plain(r,["id","date","teamId","opponentId","home","own","other","scope","status","reasons","reason","flow","facts"])||!id(r.id)||!date(r.date)||!id(r.teamId)||!id(r.opponentId)||r.teamId===r.opponentId||typeof r.home!=="boolean"||!int(r.own)||!int(r.other)||!["league","tournament"].includes(r.scope)||!["verified","excluded","rejected"].includes(r.status))fail();
 return {id:r.id,date:r.date,teamId:r.teamId,opponentId:r.opponentId,home:r.home,own:r.own,other:r.other,scope:r.scope};
}
function row(r,generatedAt){
 const b=base(r);
 if(r.status==="excluded"){
  if(!Array.isArray(r.reasons)||!r.reasons.length||r.reasons.length>3||new Set(r.reasons).size!==r.reasons.length||r.reasons.some(x=>!reasons.has(x))||r.reason!==undefined||r.flow!==undefined||r.facts!==undefined)fail();
  return {...b,status:"excluded",reasons:[...r.reasons]};
 }
 if(r.status==="rejected"){
  if(!rejected.has(r.reason)||r.reasons!==undefined||r.flow!==undefined||r.facts!==undefined)fail();
  return {...b,status:"rejected",reason:r.reason};
 }
 if(r.reasons!==undefined||r.reason!==undefined||!r.flow||!r.facts)fail();
 // Structural flow validation is completed later against the exact result row.
 const f=r.flow;
 if(!plain(f,["schema","matchId","source","generatedAt","quality","seconds","goals"])||f.schema!==1||f.matchId!==b.id||f.source!=="match-analytics/"+b.id+".json"||!stamp(f.generatedAt)||Date.parse(f.generatedAt)<Date.parse(generatedAt)||Date.parse(f.generatedAt)-Date.parse(generatedAt)>900000||!["verified","warning"].includes(f.quality)||!int(f.seconds)||f.seconds<=0||f.seconds>7200||!Array.isArray(f.goals)||f.goals.length>500)fail();
 let own=0,other=0,last=0;
 const goals=f.goals.map(g=>{
  if(!plain(g,["seconds","own","other"])||!Number.isFinite(g.seconds)||g.seconds<last||g.seconds>f.seconds||!int(g.own)||!int(g.other)||!((g.own===own+1&&g.other===other)||(g.own===own&&g.other===other+1)))fail();
  own=g.own;other=g.other;last=g.seconds;return {seconds:last,own,other};
 });
 if(own!==b.own||other!==b.other)fail();
 const flow={schema:1,matchId:b.id,source:f.source,generatedAt:new Date(f.generatedAt).toISOString(),quality:f.quality,seconds:f.seconds,goals};
 const facts=flowFacts(flow);
 if(!plain(r.facts,["maxDeficit","leadChanges","comeback","drawRecovery"])||JSON.stringify(r.facts)!==JSON.stringify({...facts,drawRecovery:facts.maxDeficit>=3&&b.own===b.other}))fail();
 return {...b,status:"verified",flow,facts:{...facts,drawRecovery:facts.maxDeficit>=3&&b.own===b.other}};
}
export function normalizeFlowCatalog(raw){
 if(!plain(raw,["schema","kind","generatedAt","totals","rows"])||raw.schema!==1||raw.kind!=="flows"||!stamp(raw.generatedAt)||!Array.isArray(raw.rows)||!raw.rows.length||raw.rows.length>1000)fail();
 const rows=raw.rows.map(r=>row(r,raw.generatedAt));
 if(new Set(rows.map(r=>r.id)).size!==rows.length)fail();
 const verified=rows.filter(r=>r.status==="verified");
 const totals={senior:rows.length,verified:verified.length,excluded:rows.filter(r=>r.status==="excluded").length,rejected:rows.filter(r=>r.status==="rejected").length,warnings:verified.filter(r=>r.flow.quality==="warning").length,comebacks:verified.filter(r=>r.facts.comeback).length,drawRecoveries:verified.filter(r=>r.facts.drawRecovery).length,leadChanges:verified.filter(r=>r.facts.leadChanges>=2).length};
 if(!plain(raw.totals,Object.keys(totals))||JSON.stringify(raw.totals)!==JSON.stringify(totals))fail();
 return {schema:1,kind:"flows",generatedAt:raw.generatedAt,totals,rows:rows.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))};
}
export function adaptFlowCatalog(kind,p){
 if(kind!=="flows"||p?.schema!==1||!Array.isArray(p.matches))fail();
 return normalizeFlowCatalog({schema:1,kind,generatedAt:p.generatedAt,totals:p.totals,rows:p.matches});
}
function exactResult(r,f){
 return r.id===f.id&&r.date===f.date&&r.teamId===f.teamId&&r.opponentId===f.opponentId&&r.home===f.home&&r.own===f.own&&r.other===f.other&&r.scope===f.scope;
}
export function flowSnapshot(results,flows,idValue){
 if(results?.kind!=="results"||flows?.kind!=="flows"||results.generatedAt!==flows.generatedAt||!id(idValue))throw Error("Torverlauf und Ergebnisstand gehören nicht zum selben veröffentlichten Datenstand.");
 const r=results.rows.find(x=>x.id===idValue),f=flows.rows.find(x=>x.id===idValue&&x.status==="verified");
 if(!r||!f||!exactResult(r,f))throw Error("Kein verifizierter Torverlauf für dieses offizielle Ergebnis.");
 const flow=normalizeFrozenFlow(f.flow,r,results.generatedAt),facts=flowFacts(flow);
 if(JSON.stringify(f.facts)!==JSON.stringify({...facts,drawRecovery:facts.maxDeficit>=3&&r.own===r.other}))fail();
 const snapshot=freezeData({...results,rows:[r]},{scope:r.scope,teamId:r.teamId,from:r.date,to:r.date});
 return normalizeDataSnapshot({...snapshot,flow});
}
export function flowSnapshotsForSelection(results,flows,rows){
 if(!results||!flows||results.generatedAt!==flows.generatedAt)return [];
 const selected=new Set(rows.map(r=>r.id)),out=[];
 for(const f of flows.rows)if(f.status==="verified"&&selected.has(f.id))try{out.push(flowSnapshot(results,flows,f.id));}catch{}
 return out;
}
