import test from "node:test";
import assert from "node:assert/strict";
import {auditSeniorFlows} from "../scripts/audit-reel-senior-flows.js";
const generatedAt="2026-11-29T12:00:00Z";
const quality={status:"verified",analyticsEligible:true,eventScoreMatchesOfficial:true,durationMatchesExpected:true,expectedDurationSeconds:3600,eventDurationSeconds:3600};
const match=(id,changes={})=>({id,date:"2026-11-29",ownTeamId:"86805",ownTeam:{label:"HERREN 1",ageGroup:"senior"},home:{id:99,name:"Gegner"},away:{id:86805,name:"SG"},result:{home:1,away:2},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true,quality,analyticsAvailable:true,analyticsPath:"match-analytics/"+id+".json",...changes});
const youth=match(6,{ownTeamId:"87110",ownTeam:{label:"WJE 2",ageGroup:"youth"},away:{id:87110,name:"SG"}});
const detail=m=>({generatedAt:"2026-11-29T12:00:01Z",match:m,quality:m.quality,analytics:{duration:{analysisSeconds:3600},score:{final:{own:2,opponent:1}},matchFlow:[{seconds:60,score:{own:0,opponent:1},player:"not stored"},{seconds:120,score:{own:1,opponent:1}},{seconds:3500,score:{own:2,opponent:1}}]},players:[{name:"not stored"}]});
test("audit uses canonical flow validation and reads only eligible senior detail paths",async()=>{
 const matches=[match(1),match(2,{quality:{...quality,status:"warning"}}),match(3),match(4,{quality:{...quality,eventDurationSeconds:3599}}),match(5,{quality:{...quality,analyticsEligible:false,eventScoreMatchesOfficial:false,status:"invalid"}}),youth,match(7)];
 const read=[];
 const report=await auditSeniorFlows({generatedAt,matches},{readDetail:async id=>{read.push(id);if(id==="7")throw Error("transport contains sensitive text");const m=matches.find(x=>String(x.id)===id);const d=detail(m);if(id==="3")d.analytics.matchFlow[1].score.own=2;return d;}});
 assert.deepEqual(read.sort(),["1","2","3","7"]);assert.equal(report.senior,6);assert.equal(report.candidates,4);assert.equal(report.verified,2);assert.equal(report.warnings,1);assert.equal(report.rejected,1);assert.equal(report.unavailable,1);
 assert.deepEqual(report.excluded.map(x=>x.id),["4","5"]);
 assert.equal(report.rows.find(x=>x.id==="3").reason,"SCORE_OR_SEQUENCE");
 assert.equal(report.rows.find(x=>x.id==="7").reason,"DETAIL_READ_FAILED");
 assert.ok(!JSON.stringify(report).includes("not stored"));assert.ok(!JSON.stringify(report).includes("sensitive text"));
 assert.equal(report.rows.find(x=>x.id==="1").goals,3);
});
test("audit treats mismatched detail timestamps and metadata as rejected rather than verified",async()=>{
 const m=match(1);
 const r=await auditSeniorFlows({generatedAt,matches:[m]},{readDetail:async()=>({...detail(m),generatedAt:"2026-11-28T12:00:00Z"})});
 assert.equal(r.verified,0);assert.equal(r.rejected,1);assert.equal(r.unavailable,0);
});
