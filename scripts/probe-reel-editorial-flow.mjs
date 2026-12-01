import assert from "node:assert/strict";
import {flowCheckpoints,editorialFlowAt} from "../public/reels/engine/match-flow.js";
const flow={seconds:3600,goals:[{seconds:600,own:1,other:0},{seconds:600,own:1,other:1},{seconds:1800,own:2,other:1},{seconds:3599,own:2,other:2}]};
const cp=flowCheckpoints(flow);
assert.deepEqual(cp.map(c=>c.seconds),[600,1200,1800,2400,3000,3600]);
assert.equal(cp[2].label,"HALBZEIT");assert.equal(cp[0].other,1);
let prev=0;const seen=new Set();for(let i=0;i<=900;i++){const f=editorialFlowAt(flow,i/900);assert.ok(f.seconds>=prev);prev=f.seconds;if(f.active)seen.add(f.active.seconds);const last=flow.goals.filter(g=>g.seconds<=f.seconds).at(-1);assert.equal(f.own,last?.own??0);assert.equal(f.other,last?.other??0);}
assert.equal(seen.size,6);assert.equal(editorialFlowAt(flow,1).active.label,"ENDSTAND");
assert.equal(flowCheckpoints({seconds:90,goals:[]}).length,1);console.log("EDITORIAL_FLOW_PASS");
