import test from "node:test";import assert from "node:assert/strict";
import {adaptCatalog,normalizeDataSnapshot,freezeData} from "../public/reels/engine/data-catalog.js";
import {fetchVerifiedFlow} from "../public/reels/engine/flow-client.js";
import {flowAt,flowFacts,recommendedFlowSeconds} from "../public/reels/engine/match-flow.js";
import {assertRenderable} from "../public/reels/engine/render.js";
import {dataViewOptions,prepareDataView,dataViewAt,normalizeDataView} from "../public/reels/engine/data-motion.js";
import {createProject,createDataScene,normalizeProject,encodeProject,decodeProject} from "../public/reels/engine/project.js";
const generatedAt="2026-11-29T12:00:00Z",detailAt="2026-11-29T12:00:01Z",quality={status:"verified",analyticsEligible:true,eventScoreMatchesOfficial:true,durationMatchesExpected:true,expectedDurationSeconds:3600,eventDurationSeconds:3600};
const m={id:1,date:"2026-11-29",ownTeamId:"86805",ownTeam:{label:"HERREN 1",ageGroup:"senior"},home:{id:99,name:"Gegner"},away:{id:86805,name:"SG"},result:{home:3,away:4},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true,quality,analyticsAvailable:true,analyticsPath:"match-analytics/1.json"};
const raw={generatedAt,matches:[m]},row=adaptCatalog("results",raw).rows[0];
const goals=[{seconds:30,score:{own:0,opponent:1}},{seconds:60,score:{own:0,opponent:2}},{seconds:90,score:{own:0,opponent:3}},{seconds:120,score:{own:1,opponent:3}},{seconds:180,score:{own:2,opponent:3}},{seconds:300,score:{own:3,opponent:3}},{seconds:3500,score:{own:4,opponent:3}}];
const detail={generatedAt:detailAt,match:m,quality,analytics:{duration:{analysisSeconds:3600},score:{final:{own:4,opponent:3}},matchFlow:goals.map(g=>({...g,player:"must not survive",playerId:"secret-id",playerName:"Must Not Survive"})),players:[{name:"discard"}]}};
function reader(index=raw,body=detail){const requests=[];return {requests,fetcher:async(url,options)=>{requests.push({url,options});return {ok:true,text:async()=>JSON.stringify(url.endsWith("/matches.json")?index:body)};}};}
test("explicit flow verifies fresh result, clock and eligibility, freezes only aggregate events",async()=>{
 const r=reader(),snap=await fetchVerifiedFlow(row,{online:true,fetcher:r.fetcher});assert.equal(r.requests.length,2);
 assert.deepEqual(r.requests.map(x=>x.url),["/sghnms_analytics/data/matches.json","/sghnms_analytics/data/match-analytics/1.json"]);assert.ok(r.requests.every(x=>x.options.credentials==="omit"&&x.options.cache==="no-store"&&x.options.redirect==="error"));
 assert.equal(snap.rows.length,1);assert.equal(snap.flow.generatedAt,detailAt);assert.equal(snap.flow.goals.length,7);assert.ok(!JSON.stringify(snap).includes("player"));assert.ok(!JSON.stringify(snap).includes("secret-id"));assert.ok(!JSON.stringify(snap).includes("Must Not Survive"));assert.ok(!JSON.stringify(snap).includes("secret-id"));assert.ok(!JSON.stringify(snap).includes("Must Not Survive"));assert.deepEqual(normalizeDataSnapshot(snap),snap);
 assert.deepEqual(flowFacts(snap.flow),{maxDeficit:3,leadChanges:1,comeback:true});assert.deepEqual(flowAt(snap.flow,0),{seconds:0,own:0,other:0,goals:[],progress:0});
 assert.equal(flowAt(snap.flow,.05).other,3);assert.equal(flowAt(snap.flow,1).own,4);
 const p=normalizeProject({...createProject({projectId:"p",templateId:"data-motion"}),dataSnapshot:snap,scenes:[createDataScene({sceneId:"s",durationFrames:30,dataView:{type:"match-flow",key:"1"}})],cover:{type:"frame",frame:29}});
 assert.deepEqual(decodeProject(encodeProject(p)),p);
 assert.throws(()=>assertRenderable(p,{exporting:true}),/Spielverlauf-Szene ist zu kurz/);
 const readable=normalizeProject({...p,scenes:[{...p.scenes[0],durationFrames:Math.round(recommendedFlowSeconds(snap.flow)*30)}]});
 assert.doesNotThrow(()=>assertRenderable(readable,{exporting:true}));
 const model=prepareDataView(snap,p.scenes[0].dataView);assert.equal(dataViewAt(model,1).own,4);assert.equal(dataViewAt(model,1).other,3);
 assert.ok(dataViewOptions(snap).some(o=>o.type==="result"));assert.ok(!dataViewOptions(snap).some(o=>o.type==="match-flow"),"one CountUp entry in the new scene menu");assert.ok(dataViewOptions(snap,{includeLegacy:true}).some(o=>o.type==="match-flow"));assert.deepEqual(normalizeDataView({type:"match-flow",key:"1"},snap),{type:"match-flow",key:"1"},"previous verified scenes remain valid");assert.throws(()=>normalizeDataView({type:"match-flow",key:"1"},freezeData(adaptCatalog("results",raw))));
});
test("youth and adult teams share the same verified aggregate flow path",async()=>{
 const youth={...m,ownTeam:{label:"MJC 2",ageGroup:"youth"}},yraw={generatedAt,matches:[youth]},yrow=adaptCatalog("results",yraw).rows[0],ydetail={...detail,match:youth};
 const r=reader(yraw,ydetail),snap=await fetchVerifiedFlow(yrow,{online:true,fetcher:r.fetcher});assert.equal(r.requests.length,2);assert.equal(snap.rows[0].team,"MJC 2");assert.equal(snap.flow.goals.length,7);assert.ok(!JSON.stringify(snap).includes("player"));
});
test("no detail request for changed results, unverified flags or duration discrepancy",async()=>{
 for(const bad of [{...m,result:{home:3,away:5}},{...m,quality:{...quality,analyticsEligible:false}},{...m,quality:{...quality,eventScoreMatchesOfficial:false}},{...m,quality:{...quality,durationMatchesExpected:false,eventDurationSeconds:4200}},{...m,analyticsPath:"match-analytics/2.json"}]){
  const r=reader({...raw,matches:[bad]});await assert.rejects(fetchVerifiedFlow(row,{online:true,fetcher:r.fetcher}));assert.equal(r.requests.length,1);
 }
 const r=reader();await assert.rejects(fetchVerifiedFlow({...row,id:"bad"},{online:true,fetcher:r.fetcher}));await assert.rejects(fetchVerifiedFlow(row,{online:false,fetcher:r.fetcher}));assert.equal(r.requests.length,0);
});
test("detail mismatch and malformed frozen events fail closed; original official scores stay valid",async()=>{
 const invalid=[{...detail,generatedAt:"2026-11-28T12:00:00Z"},{...detail,match:{...m,date:"2026-11-28"}},{...detail,quality:{...quality,durationMatchesExpected:false}},{...detail,analytics:{...detail.analytics,matchFlow:goals.slice(1)}},{...detail,analytics:{...detail.analytics,score:{final:{own:3,opponent:3}}}}];
 for(const d of invalid){const r=reader(raw,d);await assert.rejects(fetchVerifiedFlow(row,{online:true,fetcher:r.fetcher}));assert.equal(r.requests.length,2);}
 const snap=await fetchVerifiedFlow(row,{online:true,fetcher:reader().fetcher});
 for(const flow of [{...snap.flow,source:"players.json"},{...snap.flow,goals:snap.flow.goals.slice(1)},{...snap.flow,goals:snap.flow.goals.map(g=>({...g,player:"bad"}))}])assert.throws(()=>normalizeDataSnapshot({...snap,flow}));
 assert.deepEqual(freezeData(adaptCatalog("results",raw)).rows,[row]);
});
