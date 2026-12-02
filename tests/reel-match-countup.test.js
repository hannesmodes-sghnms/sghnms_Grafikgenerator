import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {adaptCatalog,freezeData,normalizeDataSnapshot} from "../public/reels/engine/data-catalog.js";
import {planMatchCountup} from "../public/reels/engine/match-countup.js";
import {minimumReadableFlowSeconds,recommendedFlowSeconds} from "../public/reels/engine/match-flow.js";
import {dataViewOptions,normalizeDataView,prepareDataView} from "../public/reels/engine/data-motion.js";
import {createDataScene,createProject,normalizeProject,encodeProject,decodeProject} from "../public/reels/engine/project.js";
const generatedAt="2026-11-29T12:00:00Z";
const match={id:1,date:"2026-11-29",ownTeamId:"86805",ownTeam:{label:"MJC 2",ageGroup:"youth"},home:{id:99,name:"Gegner"},away:{id:86805,name:"SG"},result:{home:46,away:46},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true};
const catalog=adaptCatalog("results",{generatedAt,matches:[match]}),official=freezeData(catalog,{scope:"league"});
let own=0,other=0;
const goals=Array.from({length:92},(_,i)=>{if(i%2===0)own++;else other++;return {seconds:Math.round((i+1)*3000/93),own,other};});
const verified=normalizeDataSnapshot({...official,flow:{schema:1,matchId:"1",source:"match-analytics/1.json",generatedAt:"2026-11-29T12:00:01Z",quality:"verified",seconds:3000,goals}});
test("one CountUp entry prioritizes real goal chronology and inherits safe duration",()=>{
 const plan=planMatchCountup(official,verified,{seconds:6,headline:"Torreiches Remis"});
 assert.equal(plan.source,"verified");assert.equal(plan.view.type,"match-flow");assert.equal(plan.view.key,"1");
 assert.equal(plan.durationSeconds,recommendedFlowSeconds(verified.flow));assert.ok(plan.minimumSeconds>=minimumReadableFlowSeconds(verified.flow));
 assert.equal(plan.view.snapshot.flow.goals.length,92);assert.equal(plan.view.headline,"Torreiches Remis");
 assert.equal(prepareDataView(null,plan.view).flow.goals.length,92);
 const project=normalizeProject({...createProject({projectId:"unified",templateId:"data-motion"}),scenes:[createDataScene({sceneId:"verified",dataView:plan.view,durationFrames:Math.round(plan.durationSeconds*30)})],cover:{type:"frame",frame:0}});
 assert.deepEqual(decodeProject(encodeProject(project)),project,"verified evidence remains frozen in a scene");
});
test("official-only fallback animates a result without inventing timestamps",()=>{
 const plan=planMatchCountup(official,null,{seconds:6});
 assert.equal(plan.source,"score-only");assert.equal(plan.durationSeconds,6);assert.equal(plan.minimumSeconds,null);
 assert.equal(plan.view.type,"result");assert.equal(plan.view.snapshot.flow,undefined);assert.equal(prepareDataView(null,plan.view).flow,undefined);
 assert.equal(prepareDataView(null,plan.view).title,"Ergebnis-CountUp");
});
test("verified and official identities must match; score-only is never silently promoted",()=>{
 const other={...match,id:2,date:"2026-11-30"};
 const officialOther=freezeData(adaptCatalog("results",{generatedAt,matches:[other]}),{scope:"league"});
 assert.throws(()=>planMatchCountup(officialOther,verified),/Quelle passt nicht/);
 assert.throws(()=>planMatchCountup(official,{...verified,flow:{...verified.flow,goals:goals.slice(1)}}));
 assert.throws(()=>planMatchCountup(official,null,{seconds:0}),/CountUp-Dauer/);
 assert.equal(planMatchCountup(official,null).view.type,"result");
});
test("new projects show one CountUp option and keep old project types valid",()=>{
 assert.equal(dataViewOptions(verified).filter(x=>["result","match-flow"].includes(x.type)).length,1);
 assert.ok(dataViewOptions(verified).some(x=>x.type==="result"));
 assert.ok(!dataViewOptions(verified).some(x=>x.type==="match-flow"));
 assert.deepEqual(normalizeDataView({type:"match-flow",key:"1"},verified),{type:"match-flow",key:"1"});
});
test("UI offers one selection, describes evidence fallback and retains editable legacy scenes",async()=>{
 const html=await fs.readFile(new URL("../public/reels/index.html",import.meta.url),"utf8");
 const app=await fs.readFile(new URL("../public/reels/app.js",import.meta.url),"utf8");
 assert.match(html,/id="result-countup-source"/);assert.match(html,/Spiel-CountUp hinzufügen/);
 for(const id of ["flow-match","flow-add","result-countup-view"])assert.doesNotMatch(html,new RegExp('id="'+id+'"'));
 assert.match(app,/planMatchCountup\(official,verified/);
 assert.match(app,/verified=await fetchVerifiedFlow\(row\)/);
 assert.match(app,/view\.type="match-flow"/);
 assert.match(app,/view\?\.type==="match-flow"&&item\.type==="result"/);
});
