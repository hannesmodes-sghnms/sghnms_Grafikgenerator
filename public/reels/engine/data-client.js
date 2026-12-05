import {DATA_FILES,adaptCatalog,normalizeCatalog} from "./data-catalog.js";
import {adaptQualityCatalog,normalizeQualityCatalog} from "./data-quality.js";
import {adaptUpcoming,normalizeUpcoming,UPCOMING_SOURCE} from "./upcoming.js";
import {adaptFlowCatalog,normalizeFlowCatalog} from "./flow-catalog.js";
const FILES=Object.freeze({...DATA_FILES,coverage:"coverage.json",quality:"quality.json",upcoming:UPCOMING_SOURCE,flows:"senior-match-flows.json"});
const diagnosticKind=kind=>kind==="coverage"||kind==="quality";
const KEY="sghnms-reel-catalog-v1:",ROOT="/sghnms_analytics/data/";
const MAX_RESPONSE=8*1024*1024,MAX_CACHE=3*1024*1024;
const LEAGUE_HISTORY_URL=new URL("../data/league-history.json",import.meta.url);
export function loadDataCatalog(kind,storage=localStorage){
 try{const parse=kind==="flows"?normalizeFlowCatalog:kind==="upcoming"?normalizeUpcoming:diagnosticKind(kind)?normalizeQualityCatalog:normalizeCatalog,c=parse(JSON.parse(storage.getItem(KEY+kind)||"null"));return c.kind===kind?c:null;}catch{return null;}
}
// A same-timestamp upgrade may add only previously absent opponent IDs.
function identityUpgrade(previous,next){
 if(previous.kind==="standings"&&next.kind==="standings"&&previous.rows.length===next.rows.length){
  const stable=rows=>rows.map(({leagueSnapshots,currentTable,...r})=>r);
  if(JSON.stringify(stable(previous.rows))!==JSON.stringify(stable(next.rows)))return false;
  const historiesOK=next.rows.every((r,i)=>{
   const a=previous.rows[i].leagueSnapshots??[],b=r.leagueSnapshots??[];
   return b.length>=a.length&&a.every(old=>b.some(now=>JSON.stringify(now)===JSON.stringify(old)));
  });
  const tablesOK=next.rows.every((r,i)=>{
   const before=previous.rows[i].currentTable,after=r.currentTable;
   return before===undefined||JSON.stringify(before)===JSON.stringify(after);
  });
  const improved=next.rows.some((r,i)=>(r.leagueSnapshots?.length??0)>(previous.rows[i].leagueSnapshots?.length??0)||(previous.rows[i].currentTable===undefined&&r.currentTable!==undefined));
  return historiesOK&&tablesOK&&improved;
 }

 if(previous.kind==="upcoming"&&next.kind==="upcoming"&&!previous.source&&next.source===UPCOMING_SOURCE){const {source,...rest}=next;return JSON.stringify(previous)===JSON.stringify(rest);}

 if(previous.kind!=="results"||next.kind!=="results"||previous.rows.length!==next.rows.length)return false;
 return previous.rows.every((r,i)=>{
  const {opponentId:old,...before}=r,{opponentId:fresh,...after}=next.rows[i];
  return JSON.stringify(before)===JSON.stringify(after)&&(old===undefined||old===fresh);
 })&&next.rows.some((r,i)=>r.opponentId!==undefined&&previous.rows[i].opponentId===undefined);
}
// Explicit same-origin public routes; no player exports, credentials, proxy,
// redirects, backend writes or raw-payload persistence.
export async function refreshDataCatalog(kind,{previous=null,storage=localStorage,online=navigator.onLine,fetcher=fetch}={}){
 if(!Object.hasOwn(FILES,kind))throw Error("Unbekannte Datenquelle.");
 const cached=loadDataCatalog(kind,storage),latest=[previous,cached].filter(c=>c?.kind===kind).sort((a,b)=>Date.parse(b.generatedAt)-Date.parse(a.generatedAt))[0]??null;
 if(!online)return {catalog:latest,state:latest?"cached":"unavailable",reason:"offline"};
 try{
  const response=await fetcher(ROOT+FILES[kind],{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error("HTTP "+response.status);
  const text=await response.text();if(text.length>MAX_RESPONSE)throw Error("Export zu groß");
  const payload=JSON.parse(text);
  // Optional, versioned same-origin public archive. No GitHub requests occur
  // in browsers. Missing archives leave the verified single-SG-line mode.
  let archive=null;
  if(kind==="standings"){
   try{
    const reply=await fetcher(LEAGUE_HISTORY_URL.href,{cache:"no-cache",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(15000)});
    if(reply.ok){const body=await reply.text();if(body.length<=3*1024*1024)archive=JSON.parse(body);}
   }catch{}
  }
  const next=kind==="flows"?adaptFlowCatalog(kind,payload):kind==="upcoming"?adaptUpcoming(kind,payload,UPCOMING_SOURCE):kind==="standings"?adaptCatalog(kind,payload,archive):(diagnosticKind(kind)?adaptQualityCatalog:adaptCatalog)(kind,payload),newest=loadDataCatalog(kind,storage);
  const baseline=[latest,newest].filter(Boolean).sort((a,b)=>Date.parse(b.generatedAt)-Date.parse(a.generatedAt))[0]??null;
  if(baseline&&(Date.parse(next.generatedAt)<Date.parse(baseline.generatedAt)||Date.parse(next.generatedAt)===Date.parse(baseline.generatedAt)&&JSON.stringify(next)!==JSON.stringify(baseline)&&!identityUpgrade(baseline,next)))return {catalog:baseline,state:"cached",reason:"Älterer oder widersprüchlicher gleicher Datenstand"};
  try{const serialized=JSON.stringify(next);if(serialized.length>MAX_CACHE)throw Error("Katalog zu groß");storage.setItem(KEY+kind,serialized);}catch{return {catalog:next,state:"volatile",reason:"Lokales Speichern nicht möglich"};}
  return {catalog:next,state:"fresh",reason:""};
 }catch(e){const newest=loadDataCatalog(kind,storage),fallback=[latest,newest].filter(Boolean).sort((a,b)=>Date.parse(b.generatedAt)-Date.parse(a.generatedAt))[0]??null;return {catalog:fallback,state:fallback?"cached":"unavailable",reason:String(e.message||e).slice(0,160)};}
}
