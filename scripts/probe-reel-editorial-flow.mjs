import assert from "node:assert/strict";
import {flowCheckpoints,flowLeadChanges,flowStops,editorialFlowAt} from "../public/reels/engine/match-flow.js";
const flow={seconds:3600,goals:[
 {seconds:300,own:1,other:0},
 {seconds:600,own:1,other:1},
 {seconds:800,own:1,other:2},
 {seconds:1200,own:2,other:2},
 {seconds:1500,own:3,other:2},
 {seconds:1800,own:4,other:2},
 {seconds:2400,own:4,other:3},
 {seconds:3000,own:4,other:4},
 {seconds:3300,own:4,other:5},
 {seconds:3599,own:5,other:5}
]};
const cp=flowCheckpoints(flow);
assert.deepEqual(cp.map(c=>c.seconds),[600,1200,1800,2400,3000,3600]);
assert.equal(cp[2].label,"HALBZEIT · 30. MINUTE");assert.deepEqual([cp[2].own,cp[2].other],[4,2]);
const changes=flowLeadChanges(flow);
assert.deepEqual(changes.map(c=>c.seconds),[800,1500,3300]);
const stops=flowStops(flow);
for(const second of [600,800,1200,1500,1800,2400,3000,3300,3600])assert.ok(stops.some(s=>s.seconds===second));
let prev=0,maxJump=0;const activeKinds=new Set(),activeSeconds=new Set();for(let i=0;i<=1800;i++){
 const f=editorialFlowAt(flow,i/1800);assert.ok(f.seconds>=prev);maxJump=Math.max(maxJump,f.seconds-prev);prev=f.seconds;
 if(f.active){activeSeconds.add(f.active.seconds);for(const k of f.active.kinds??[f.active.kind])activeKinds.add(k);}
 const last=flow.goals.filter(g=>g.seconds<=f.seconds).at(-1);assert.equal(f.own,last?.own??0);assert.equal(f.other,last?.other??0);
 assert.ok(f.pulse>=0&&f.pulse<=1);assert.ok([null,"own","other"].includes(f.scorer));
}
assert.ok(maxJump<12,"Clock should advance fluidly in the reference sample");
for(const second of stops.map(s=>s.seconds))assert.ok(activeSeconds.has(second),"Missing readable hold at "+second);
assert.ok(activeKinds.has("lead-change"));assert.ok(activeKinds.has("halftime"));assert.equal(editorialFlowAt(flow,1).active.label,"ENDSTAND");
assert.equal(flowCheckpoints({seconds:90,goals:[]}).length,1);console.log("EDITORIAL_FLOW_PASS");
