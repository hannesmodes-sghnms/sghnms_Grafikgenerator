// Read-only audit against a single immutable public analytics commit.
// Uses the production flow validator; never fetches youth details, raw events
// from handball.net, or writes/publishes any data. No player fields in output.
import {pathToFileURL} from "node:url";
import {adaptCatalog} from "../public/reels/engine/data-catalog.js";
import {readMatches} from "../public/reel-poc/data/data-core.js";
import {teamGroup} from "../public/reels/engine/data-periods.js";
import {fetchVerifiedFlow} from "../public/reels/engine/flow-client.js";
import {flowFacts} from "../public/reels/engine/match-flow.js";
const ROOT="/sghnms_analytics/data/";
const check=(q)=>q?.analyticsEligible===true&&q.eventScoreMatchesOfficial===true&&q.durationMatchesExpected===true&&Number.isSafeInteger(q.expectedDurationSeconds)&&q.expectedDurationSeconds>0&&q.expectedDurationSeconds===q.eventDurationSeconds&&["verified","warning"].includes(q.status);
export async function auditSeniorFlows(raw,{readDetail,concurrency=4}={}){
 if(typeof readDetail!=="function"||!Number.isSafeInteger(concurrency)||concurrency<1||concurrency>8)throw Error("Invalid audit configuration");
 const catalog=adaptCatalog("results",raw),allowed=new Map(readMatches(raw,"all").matches.map(r=>[r.id,r]));
 const selected=new Map(catalog.rows.map(r=>[r.id,r]));
 const senior=raw.matches.filter(m=>m.ownTeam?.ageGroup==="senior"&&m.status?.finished===true&&!m.status?.live);
 const seen=new Set(),candidates=[],excluded=[];
 for(const m of senior){
  const id=String(m.id),r=selected.get(id),reasons=[];
  if(seen.has(id)||!/^\d{1,20}$/.test(id))throw Error("Invalid/duplicate senior fixture identity");seen.add(id);
  if(!r||!teamGroup(r.team,"senior"))reasons.push("RESULT_IDENTITY");
  if(m.quality?.analyticsEligible!==true||m.quality?.eventScoreMatchesOfficial!==true)reasons.push("EVENT_SCORE_OR_ELIGIBILITY");
  if(!check(m.quality)&&!(reasons.includes("EVENT_SCORE_OR_ELIGIBILITY")))reasons.push("CLOCK_OR_STATUS");
  if(m.quality?.durationMatchesExpected!==true||m.quality?.expectedDurationSeconds!==m.quality?.eventDurationSeconds)if(!reasons.includes("CLOCK_OR_STATUS"))reasons.push("CLOCK_OR_STATUS");
  if(m.analyticsAvailable!==true||m.analyticsPath!=="match-analytics/"+id+".json")reasons.push("DETAIL_UNAVAILABLE");
  if(!allowed.get(id)?.flowAllowed&&!reasons.length)reasons.push("DETAIL_NOT_ALLOWED");
  if(reasons.length)excluded.push({id,team:r?.team??null,reasons});
  else candidates.push(r);
 }
 const rows=[],indexText=JSON.stringify(raw);
 for(let start=0;start<candidates.length;start+=concurrency){
  rows.push(...await Promise.all(candidates.slice(start,start+concurrency).map(async r=>{
   let transportFailed=false;
   try{
    const snapshot=await fetchVerifiedFlow(r,{online:true,fetcher:async url=>{
     if(url===ROOT+"matches.json")return {ok:true,text:async()=>indexText};
     if(url!==ROOT+"match-analytics/"+r.id+".json")throw Error("Unexpected detail route");
     try{const detail=await readDetail(r.id);return {ok:true,text:async()=>typeof detail==="string"?detail:JSON.stringify(detail)};}
     catch{transportFailed=true;throw Error("Detail read failed");}
    }});
    return {id:r.id,team:r.team,date:r.date,score:[r.own,r.other],status:"verified",quality:snapshot.flow.quality,goals:snapshot.flow.goals.length,...flowFacts(snapshot.flow)};
   }catch(e){
    // Avoid dumping untrusted JSON/parser errors or personal source fields.
    const msg=String(e?.message??"");
    const reason=transportFailed?"DETAIL_READ_FAILED":/Spieluhr|Ereigniszeit/.test(msg)?"CLOCK_OR_TIMING":/Endstand|Ergebnis|Torfolge|Spielverlauf/.test(msg)?"SCORE_OR_SEQUENCE":/freigegeben/.test(msg)?"ELIGIBILITY":"CONTRACT_OR_TIMESTAMP";
    return {id:r.id,team:r.team,date:r.date,status:transportFailed?"unavailable":"rejected",reason};
   }
  })));
 }
 const verified=rows.filter(r=>r.status==="verified");
 return {generatedAt:raw.generatedAt,senior:senior.length,candidates:candidates.length,excluded,verified:verified.length,warnings:verified.filter(r=>r.quality==="warning").length,rejected:rows.filter(r=>r.status==="rejected").length,unavailable:rows.filter(r=>r.status==="unavailable").length,comebacks:verified.filter(r=>r.comeback).length,drawRecoveries:verified.filter(r=>r.score[0]===r.score[1]&&r.maxDeficit>=3).length,leadChanges:verified.filter(r=>r.leadChanges>=2).length,rows};
}
async function main(){
 const sha=process.argv[2];if(!/^[a-f0-9]{40}$/.test(sha??""))throw Error("Provide an immutable 40-character analytics commit SHA");
 const base="https://raw.githubusercontent.com/hannesmodes-sghnms/sghnms_analytics/"+sha+"/data/";
 const read=async name=>{
  if(name!=="matches.json"&&!/^match-analytics\/\d{1,20}\.json$/.test(name))throw Error("Unexpected data route");
  const res=await fetch(base+name,{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw Error("Source unavailable");
  const value=await res.text();if(value.length>8*1024*1024)throw Error("Source too large");return value;
 };
 const report=await auditSeniorFlows(JSON.parse(await read("matches.json")),{readDetail:id=>read("match-analytics/"+id+".json")});
 console.log("SENIOR_FLOW_AUDIT_RESULT",JSON.stringify({sourceCommit:sha,...report}));
 // Actual invalid records are findings, not a harness failure. Incomplete
 // source acquisition is not a successful exhaustive audit.
 if(report.unavailable||report.verified+report.rejected!==report.candidates||report.senior!==report.candidates+report.excluded.length)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(()=>{console.error("Senior flow audit could not complete.");process.exitCode=1;});
