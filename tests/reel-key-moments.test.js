import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {flowKeyMoments,flowStops,editorialFlowAt,recommendedFlowSeconds,flowCheckpoints} from "../public/reels/engine/match-flow.js";
import {adaptCatalog,freezeData} from "../public/reels/engine/data-catalog.js";
import {createProject,createDataScene,normalizeProject,encodeProject,decodeProject} from "../public/reels/engine/project.js";
import {editScene} from "../public/reels/engine/edit.js";

// The same verified, timestamp-only score model is used for youth and seniors.
const flow={seconds:2400,goals:[
 {seconds:60,own:0,other:1},{seconds:100,own:0,other:2},{seconds:150,own:0,other:3},
 {seconds:200,own:1,other:3},{seconds:230,own:2,other:3},{seconds:260,own:3,other:3},
 {seconds:330,own:4,other:3},{seconds:520,own:4,other:4},{seconds:840,own:5,other:4}
]};
test("key moments exclude all ordinary periodic score markers",()=>{
 const key=flowKeyMoments(flow),all=flowCheckpoints(flow);
 assert.ok(all.some(x=>x.kind==="time"));
 assert.ok(key.length>=4);
 assert.ok(key.every(x=>x.kind!=="time"));
 assert.equal(key.at(-1).kind,"final");
 assert.equal(key.at(-1).seconds,2400);
 assert.ok(key.some(x=>x.kind==="deficit"));
 assert.ok(key.some(x=>x.kind==="equalizer"));
 assert.ok(key.some(x=>x.kind==="halftime"));
 assert.deepEqual(flowStops(flow),key);
});
test("score continues through all real goals and pauses with text only on key moments",()=>{
 const key=flowKeyMoments(flow),duration=recommendedFlowSeconds(flow),initial=editorialFlowAt(flow,0,duration);
 assert.ok(duration>=key.length*3,"travel time is added to readable holds");
 assert.equal(initial.own,0);
 assert.equal(initial.other,0);
 assert.equal(initial.active,null,"counter starts without key-moment text");
 assert.equal(initial.stops.length,key.length);
 for(let i=0;i<key.length;i++){
  const stop=initial.stops[i];
  const traveling=editorialFlowAt(flow,(stop.start+stop.arrival)/2,duration);
  assert.equal(traveling.active,null,"ordinary scores must not show a caption");
  assert.ok(traveling.seconds>=stop.previous&&traveling.seconds<=stop.seconds);
  const holding=editorialFlowAt(flow,(stop.arrival+stop.end)/2,duration);
  assert.equal(holding.seconds,key[i].seconds);
  assert.equal(holding.own,key[i].own);
  assert.equal(holding.other,key[i].other);
  assert.equal(holding.active.kind,key[i].kind);
  assert.ok((stop.end-stop.arrival)*duration>=2.7,"default hold must be readable");
 }
 const from=initial.stops[0],mid=editorialFlowAt(flow,from.start+(from.arrival-from.start)*.65,duration);
 assert.equal(mid.own,0);
 assert.ok(mid.other>=1&&mid.other<=3,"travel shows real intermediate score rather than a jump cut");
 const final=editorialFlowAt(flow,1,duration);
 assert.equal(final.active.kind,"final");
 assert.equal(final.seconds,flow.seconds);
 assert.equal(final.own,5);
 assert.equal(final.other,4);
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
