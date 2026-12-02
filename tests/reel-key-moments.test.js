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
test("recommended duration gives each selected key moment three seconds",()=>{
 const key=flowKeyMoments(flow),duration=recommendedFlowSeconds(flow);
 assert.equal(duration,key.length*3);
 for(let i=0;i<key.length;i++){
  const phase=(i+.5)/key.length,shown=editorialFlowAt(flow,phase,duration);
  assert.equal(shown.seconds,key[i].seconds);
  assert.equal(shown.own,key[i].own);
  assert.equal(shown.other,key[i].other);
  assert.equal(shown.active.kind,key[i].kind);
 }
 assert.equal(editorialFlowAt(flow,1,duration).active.kind,"final");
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
