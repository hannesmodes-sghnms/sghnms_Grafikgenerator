import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {flowKeyMoments,flowStops,editorialFlowAt,recommendedFlowSeconds,minimumReadableFlowSeconds,flowCheckpoints,flowDeficitMoment} from "../public/reels/engine/match-flow.js";
import {adaptCatalog,freezeData} from "../public/reels/engine/data-catalog.js";
import {createProject,createDataScene,normalizeProject,encodeProject,decodeProject} from "../public/reels/engine/project.js";
import {editScene} from "../public/reels/engine/edit.js";

// The same verified, timestamp-only score model is used for youth and seniors.
const flow={seconds:2400,goals:[
 {seconds:60,own:0,other:1},{seconds:100,own:0,other:2},{seconds:150,own:0,other:3},
 {seconds:200,own:1,other:3},{seconds:230,own:2,other:3},{seconds:260,own:3,other:3},
 {seconds:330,own:4,other:3},{seconds:520,own:4,other:4},{seconds:840,own:5,other:4}
]};
test("default flow pauses only at fixed neutral clock markers, halftime and final",()=>{
 const key=flowKeyMoments(flow),all=flowCheckpoints(flow);
 assert.deepEqual(key,all);
 assert.deepEqual(key.map(x=>x.seconds),[600,1200,1800,2400]);
 assert.deepEqual(key.map(x=>x.kind),["time","halftime","time","final"]);
 assert.deepEqual(key.map(x=>x.label),["10. MINUTE","HALBZEIT","30. MINUTE","ENDSTAND"]);
 assert.deepEqual(flowStops(flow),key);
 assert.ok(key.every(x=>!["deficit","equalizer","lead-change"].includes(x.kind)));
 assert.equal(flowDeficitMoment(flow)?.label,"3 TORE RÜCKSTAND","editorial facts remain available outside the default layout");
});
test("score keeps counting between time markers and each neutral hold is legible",()=>{
 const key=flowKeyMoments(flow),duration=recommendedFlowSeconds(flow),minimum=minimumReadableFlowSeconds(flow),initial=editorialFlowAt(flow,0,duration);
 assert.ok(duration>=minimum);
 assert.ok(minimum>6,"six seconds cannot contain all fixed pauses plus running scores");
 assert.equal(initial.own,0);
 assert.equal(initial.other,0);
 assert.equal(initial.active,null);
 assert.equal(initial.stops.length,key.length);
 for(let i=0;i<key.length;i++){
  const stop=initial.stops[i];
  const traveling=editorialFlowAt(flow,(stop.start+stop.arrival)/2,duration);
  assert.equal(traveling.active,null,"normal scores do not show narrative banners");
  assert.ok(traveling.seconds>=stop.previous&&traveling.seconds<=stop.seconds);
  const holding=editorialFlowAt(flow,(stop.arrival+stop.end)/2,duration);
  assert.equal(holding.seconds,key[i].seconds);
  assert.equal(holding.own,key[i].own);
  assert.equal(holding.other,key[i].other);
  assert.equal(holding.active.kind,key[i].kind);
  assert.ok((stop.end-stop.arrival)*duration>=2,"fixed holds must not be squeezed in recommended duration");
 }
 const from=initial.stops[0],mid=editorialFlowAt(flow,from.start+(from.arrival-from.start)*.65,duration);
 assert.ok(mid.own>0&&mid.other>0,"travel uses real intermediate scores");
 const final=editorialFlowAt(flow,1,duration);
 assert.equal(final.active.kind,"final");
 assert.equal(final.seconds,flow.seconds);
 assert.equal(final.own,5);
 assert.equal(final.other,4);
});
test("goal density extends running time without adding editorial stops",()=>{
 let own=0,other=0;
 const goals=Array.from({length:92},(_,i)=>({seconds:Math.round((i+1)*3000/93),own:i%2===0?++own:own,other:i%2===1?++other:other}));
 const packed={seconds:3000,goals},sparse={seconds:3000,goals:goals.slice(0,8)};
 assert.ok(recommendedFlowSeconds(packed)>recommendedFlowSeconds(sparse),"high-scoring matches require more travel time");
 assert.deepEqual(flowStops(packed).map(s=>s.seconds),[600,1200,1500,1800,2400,3000]);
 assert.ok(minimumReadableFlowSeconds(packed)<recommendedFlowSeconds(packed));
 const minimum=minimumReadableFlowSeconds(packed),schedule=editorialFlowAt(packed,0,minimum).stops;
 for(const stop of schedule){
  const count=packed.goals.filter(g=>g.seconds>stop.previous&&g.seconds<=stop.seconds).length;
  const travel=(stop.arrival-stop.start)*minimum,hold=(stop.end-stop.arrival)*minimum;
  assert.ok(travel>=Math.max(.85,count*.12)-.02,"even at minimum duration, packed score count-up must remain visible");
  assert.ok(hold>=(stop.kind==="final"?3:stop.kind==="halftime"?2.2:2)-.02,"checkpoint holds retain individual reading floors");
 }
});
test("production uses untouched logo image and editable data captions",async()=>{
 const render=await fs.readFile(new URL("../public/reels/engine/render.js",import.meta.url),"utf8");
 const painter=await fs.readFile(new URL("../public/reels/engine/data-render.js",import.meta.url),"utf8");
 const app=await fs.readFile(new URL("../public/reels/app.js",import.meta.url),"utf8");
 const html=await fs.readFile(new URL("../public/reels/index.html",import.meta.url),"utf8");
 assert.match(render,/decodeLogo\(src\)/);
 assert.doesNotMatch(render,/decodeLogo\(src,\{cropAlpha:true/);
 assert.match(render,/textStyles:s\.dataTexts\?\?\{\}/);
 assert.match(painter,/textStyles=\{\}/);
 assert.match(painter,/"score"/);
 assert.match(painter,/"clock"/);
 assert.match(painter,/"moment"/);
 assert.match(app,/recommendedFlowSeconds\(snapshot\.flow\)/);
 assert.match(app,/minimumReadableFlowSeconds\(flow\)/);
 assert.match(app,/ZU KURZ FÜR EXPORT/);
 assert.doesNotMatch(app,/facts\.comeback\?\{headline:/);
 for(const id of ["data-text-form","data-text-select","data-text-font","data-text-size","data-text-value"])assert.match(html,new RegExp('id="'+id+'"'));
});

test("per-event caption text, font and font size persist through project storage and editing",()=>{
 const generatedAt="2026-11-29T12:00:00Z";
 const rawMatch={id:1,date:"2026-11-29",ownTeamId:"86805",ownTeam:{label:"MJC 2",ageGroup:"youth"},home:{id:99,name:"Opponent"},away:{id:86805,name:"SG"},result:{home:3,away:4},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true};
 const catalog=adaptCatalog("results",{generatedAt,matches:[rawMatch]}),snap=freezeData(catalog),row=snap.rows[0];
 const p=createProject({projectId:"caption-edit",templateId:"data-motion"});
 const scene={...createDataScene({sceneId:"s",durationFrames:180,dataView:{type:"result",key:row.id}}),dataTexts:{"score":{font:"Edo",size:205,text:"4 : 3"},"moment-600":{font:"Bebas Neue",size:58,text:"Ausgleich!"}}};
 const project=normalizeProject({...p,dataSnapshot:snap,scenes:[scene],cover:{type:"frame",frame:0}});
 assert.deepEqual(decodeProject(encodeProject(project)),project);
 assert.equal(project.scenes[0].dataTexts["moment-600"].text,"Ausgleich!");
 const modified=editScene(project,"s",{type:"data-text",key:"moment-600",value:{font:"Edo",size:62,text:"Spiel gedreht"}});
 assert.equal(modified.scenes[0].dataTexts["moment-600"].font,"Edo");
 assert.equal(modified.scenes[0].dataTexts["moment-600"].size,62);
 assert.ok(modified.scenes[0].manualOverrides.includes("text"));
 const reset=editScene(modified,"s",{type:"data-text",key:"moment-600",value:null});
 assert.ok(!Object.hasOwn(reset.scenes[0].dataTexts,"moment-600"));
 assert.throws(()=>normalizeProject({...project,scenes:[{...scene,dataTexts:{"moment-invalid":{font:"Edo",size:60}}}]}));
 assert.throws(()=>normalizeProject({...project,scenes:[{...scene,dataTexts:{clock:{font:"Edo",size:999}}}]}));
});
