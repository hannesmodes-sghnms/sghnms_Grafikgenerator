import test from "node:test";import assert from "node:assert/strict";
import {adaptQualityCatalog,normalizeQualityCatalog,qualityForSelection} from "../public/reels/engine/data-quality.js";
import {adaptCatalog,selectData,freezeData} from "../public/reels/engine/data-catalog.js";
import {refreshDataCatalog,loadDataCatalog} from "../public/reels/engine/data-client.js";
const generatedAt="2026-11-30T03:56:15.087Z";
const m={id:1,date:"2026-11-29",ownTeamId:"86805",ownTeam:{label:"HERREN 1"},home:{id:99,name:"Gegner"},away:{id:86805,name:"SG"},result:{home:1,away:2},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true};
const m2={...m,id:2,competitionScope:"nonLeague",statsRelevant:false,result:{home:3,away:2}};
const results=adaptCatalog("results",{generatedAt,matches:[m,m2]});
const quality=(m,valid)=>({id:m.id,date:m.date,ownTeamId:m.ownTeamId,quality:{status:valid?"verified":"invalid",officialScore:m.result,eventsAvailable:true,lineupsAvailable:true,analyticsEligible:valid,eventScoreMatchesOfficial:valid,durationMatchesExpected:true,warnings:valid?[]:[{code:"EVENT_SCORE_MISMATCH",severity:"critical",message:"private raw text"}],players:[{name:"discard"}]}});
const q={generatedAt,matches:[quality(m,true),quality(m2,false)]};
const c={generatedAt,finishedMatches:2,analysesAvailable:2,endpointCoverage:{eventsAvailable:2,lineupsAvailable:2,bothAvailable:2},verifiedAnalytics:{eligibleMatches:1,excludedMatches:1},verification:{eventScoreMatchesOfficial:1,durationMatchesExpected:2},teams:[{id:"86805",label:"HERREN 1",finishedMatches:1,eventsAvailable:1,lineupsAvailable:1,bothAvailable:1,analyticsEligible:1,analyticsExcluded:0}],warningSummary:[{code:"EVENT_SCORE_MISMATCH",severity:"critical",count:1}]};
test("coverage uses published scope; team subtotal need not equal overall total",()=>{
 const catalog=adaptQualityCatalog("coverage",c);
 assert.equal(catalog.totals.finished,2);assert.equal(catalog.teams[0].finished,1);assert.equal(catalog.totals.eligible,1);assert.deepEqual(normalizeQualityCatalog(catalog),catalog);
 for(const bad of [{...c,verifiedAnalytics:{eligibleMatches:2,excludedMatches:1}},{...c,endpointCoverage:{...c.endpointCoverage,bothAvailable:3}},{...c,teams:[c.teams[0],c.teams[0]]}])assert.throws(()=>adaptQualityCatalog("coverage",bad));
});
test("quality joins exact identity, dates, scores and compatible timestamps; unknown remains unknown",()=>{
 const catalog=adaptQualityCatalog("quality",q);assert.deepEqual(normalizeQualityCatalog(catalog),catalog);
 assert.ok(!JSON.stringify(catalog).includes("private raw text"));assert.ok(!JSON.stringify(catalog).includes("players"));
 const all=qualityForSelection(results,catalog,selectData(results,{scope:"all"}));assert.equal(all.matched,2);assert.equal(all.eligible,1);assert.equal(all.strict,1);assert.equal(all.warnings[0].count,1);
 const league=qualityForSelection(results,catalog,selectData(results));assert.equal(league.total,1);assert.equal(league.strict,1);assert.equal(league.warnings.length,0);
 const tournament=qualityForSelection(results,catalog,selectData(results,{scope:"tournament"}));assert.equal(tournament.eligible,0);assert.equal(tournament.unknown,0);assert.equal(tournament.records[0].status,"invalid");
 for(const bad of [{...catalog,generatedAt:"2026-11-29T03:56:15Z"},{...catalog,rows:catalog.rows.map(r=>({...r,home:99}))},{...catalog,rows:catalog.rows.map(r=>({...r,teamId:"123"}))},{...catalog,rows:catalog.rows.map(r=>({...r,date:"2026-11-28"}))},null]){const s=qualityForSelection(results,bad,results.rows);assert.equal(s.unknown,2);assert.equal(s.matched,0);}
 assert.throws(()=>adaptQualityCatalog("quality",{...q,matches:[q.matches[0],q.matches[0]]}));assert.throws(()=>adaptQualityCatalog("quality",{...q,matches:[{...q.matches[0],quality:{...q.matches[0].quality,eventsAvailable:false}}]}));
 assert.equal(freezeData(results).rows[0].own,2);
});
test("independent diagnostics retain last valid cache, no raw persistence or offline network",async()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},calls=[];
 const fetcher=p=>async(url,options)=>{calls.push({url,options});return {ok:true,text:async()=>JSON.stringify(p)};};
 const refresh=(kind,p,online=true)=>refreshDataCatalog(kind,{storage,online,fetcher:fetcher(p)});
 const x=await refresh("coverage",c),y=await refresh("quality",q);assert.equal(x.state,"fresh");assert.equal(y.state,"fresh");
 assert.deepEqual(calls.map(x=>x.url),["/sghnms_analytics/data/coverage.json","/sghnms_analytics/data/quality.json"]);assert.ok(calls.every(x=>x.options.cache==="no-store"&&x.options.credentials==="omit"));
 assert.equal((await refresh("quality",{...q,matches:[]})).state,"cached");assert.deepEqual(loadDataCatalog("quality",storage),y.catalog);assert.deepEqual(loadDataCatalog("coverage",storage),x.catalog);
 assert.equal((await refresh("coverage",{...c,generatedAt:"2026-11-29T00:00:00Z"})).state,"cached");
 const n=calls.length;assert.equal((await refresh("quality",q,false)).state,"cached");assert.equal(calls.length,n);assert.ok(![...map.values()].join("").includes("private raw text"));
});
