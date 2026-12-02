import test from "node:test";
import assert from "node:assert/strict";
import {adaptCatalog,selectData} from "../public/reels/engine/data-catalog.js";
import {adaptFlowCatalog,normalizeFlowCatalog,flowSnapshot,flowSnapshotsForSelection} from "../public/reels/engine/flow-catalog.js";
import {storySuggestions,adoptStory} from "../public/reels/engine/story.js";
import {refreshDataCatalog,loadDataCatalog} from "../public/reels/engine/data-client.js";
const generatedAt="2026-11-30T12:00:00Z";
const match={id:1,date:"2026-11-29",ownTeamId:"86805",ownTeam:{label:"HERREN 1",ageGroup:"senior"},home:{id:99,name:"Gegner"},away:{id:86805,name:"SG"},result:{home:3,away:4},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true};
const results=adaptCatalog("results",{generatedAt,matches:[match]});
const verified={id:"1",date:"2026-11-29",teamId:"86805",opponentId:"99",home:false,own:4,other:3,scope:"league",status:"verified",flow:{schema:1,matchId:"1",source:"match-analytics/1.json",generatedAt:"2026-11-30T12:00:01Z",quality:"verified",seconds:3600,goals:[{seconds:60,own:0,other:1},{seconds:120,own:0,other:2},{seconds:180,own:0,other:3},{seconds:240,own:1,other:3},{seconds:300,own:2,other:3},{seconds:360,own:3,other:3},{seconds:420,own:4,other:3}]},facts:{maxDeficit:3,leadChanges:1,comeback:true,drawRecovery:false}};
const source={schema:1,generatedAt,totals:{senior:3,verified:1,excluded:1,rejected:1,warnings:0,comebacks:1,drawRecoveries:0,leadChanges:0},matches:[verified,{id:"2",date:"2026-11-20",teamId:"86805",opponentId:"98",home:true,own:20,other:20,scope:"league",status:"excluded",reasons:["CLOCK_OR_TIMING"]},{id:"3",date:"2026-11-15",teamId:"86805",opponentId:"97",home:true,own:21,other:20,scope:"league",status:"rejected",reason:"SCORE_OR_SEQUENCE"}]};
test("published flow catalog validates exact totals, sequence and derived facts",()=>{
 const c=adaptFlowCatalog("flows",source);assert.deepEqual(normalizeFlowCatalog(c),c);assert.equal(c.rows.length,3);assert.equal(c.totals.verified,1);
 for(const bad of [{...source,totals:{...source.totals,verified:2}},{...source,matches:[{...verified,facts:{...verified.facts,maxDeficit:2}},...source.matches.slice(1)]},{...source,matches:[{...verified,flow:{...verified.flow,goals:verified.flow.goals.slice(0,-1)}},...source.matches.slice(1)]},{...source,matches:[{...verified,opponentId:"86805"},...source.matches.slice(1)]}])assert.throws(()=>adaptFlowCatalog("flows",bad));
});
test("flow snapshot requires the identical official result and enables evidence-based story adoption",()=>{
 const c=adaptFlowCatalog("flows",source),snap=flowSnapshot(results,c,"1");
 assert.equal(snap.rows.length,1);assert.equal(snap.rows[0].own,4);assert.equal(snap.flow.goals.length,7);
 const selection=selectData(results,{scope:"league"}),evidence=flowSnapshotsForSelection(results,c,selection);assert.equal(evidence.length,1);
 const stories=storySuggestions(results,{scope:"league"},[],evidence),story=stories.find(s=>s.rule==="comeback");assert.ok(story);assert.match(story.headline,/Aufholjagd nach 3 Toren Rückstand/);
 assert.deepEqual(adoptStory(results,{scope:"league"},[],story.id,evidence).snapshot,snap);
 assert.throws(()=>flowSnapshot({...results,generatedAt:"2026-11-30T12:01:00Z"},c,"1"));
 const changed=adaptCatalog("results",{generatedAt,matches:[{...match,result:{home:3,away:5}}]});assert.throws(()=>flowSnapshot(changed,c,"1"));
});
test("flow catalog uses only aggregate route, retains last good on stale/bad/offline source",async()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},calls=[];
 const refresh=(payload,online=true,ok=true)=>refreshDataCatalog("flows",{storage,online,fetcher:async(url,options)=>{calls.push({url,options});return {ok,status:ok?200:404,text:async()=>JSON.stringify(payload)};}});
 const x=await refresh(source);assert.equal(x.state,"fresh");assert.equal(calls[0].url,"/sghnms_analytics/data/senior-match-flows.json");assert.equal(calls[0].options.cache,"no-store");assert.equal(calls[0].options.credentials,"omit");assert.deepEqual(loadDataCatalog("flows",storage),x.catalog);
 assert.equal((await refresh({...source,generatedAt:"2026-11-29T12:00:00Z"})).state,"cached");
 assert.equal((await refresh({...source,totals:{...source.totals,verified:2}})).state,"cached");
 const n=calls.length;assert.equal((await refresh(source,false)).state,"cached");assert.equal(calls.length,n);
 assert.equal((await refresh(source,true,false)).state,"cached");
});


test("empty aggregate flow catalog is valid and grants no flow permission",()=>{
 const empty=adaptFlowCatalog("flows",{schema:1,generatedAt,totals:{senior:0,verified:0,excluded:0,rejected:0,warnings:0,comebacks:0,drawRecoveries:0,leadChanges:0},matches:[]});
 assert.equal(empty.rows.length,0);assert.equal(flowSnapshotsForSelection(results,empty,results.rows).length,0);
 assert.throws(()=>flowSnapshot(results,empty,"1"));
});
