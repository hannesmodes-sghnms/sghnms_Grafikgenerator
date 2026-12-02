import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {flowKeyMoments,flowStops,editorialFlowAt,recommendedFlowSeconds,flowCheckpoints} from "../public/reels/engine/match-flow.js";

// The same verified, timestamp-only score model is used for youth and seniors.
const flow={seconds:1200,goals:[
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
 assert.equal(key.at(-1).seconds,1200);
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
