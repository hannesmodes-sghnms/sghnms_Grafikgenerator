import assert from "node:assert/strict";
import {flowCheckpoints,flowLeadChanges,flowStops,flowDeficitMoment,editorialFlowAt,recommendedFlowSeconds,minimumReadableFlowSeconds} from "../public/reels/engine/match-flow.js";
const flow={seconds:3600,goals:[
 {seconds:300,own:1,other:0},{seconds:600,own:1,other:1},
 {seconds:800,own:1,other:2},{seconds:1200,own:2,other:2},
 {seconds:1500,own:3,other:2},{seconds:1800,own:4,other:2},
 {seconds:2400,own:4,other:3},{seconds:3000,own:4,other:4},
 {seconds:3300,own:4,other:5},{seconds:3599,own:5,other:5}
]};
const checkpoints=flowCheckpoints(flow);
assert.deepEqual(checkpoints.map(p=>p.seconds),[600,1200,1800,2400,3000,3600]);
assert.deepEqual(checkpoints.map(p=>p.kind),["time","time","halftime","time","time","final"]);
assert.equal(checkpoints[2].label,"HALBZEIT");
assert.deepEqual([checkpoints[2].own,checkpoints[2].other],[4,2]);
assert.deepEqual(flowStops(flow),checkpoints,"only neutral timed markers pause the default scene");
assert.deepEqual(flowLeadChanges(flow).map(p=>p.seconds),[800,1500,3300],"editorial facts remain available outside the standard reel");
const duration=recommendedFlowSeconds(flow),minimum=minimumReadableFlowSeconds(flow);
assert.ok(duration>=minimum&&minimum>=18,"timing must leave space for every marker and the running counter");
const frames=Math.round(duration*30);
let previous=0,maxJump=0,rollingFrames=0;
const heldSeconds=new Set(),holdFrames=new Map();
for(let i=0;i<=frames;i++){
 const state=editorialFlowAt(flow,i/frames,duration);
 assert.ok(state.seconds>=previous,"game clock must not rewind");
 maxJump=Math.max(maxJump,state.seconds-previous);previous=state.seconds;
 if(state.active){heldSeconds.add(state.active.seconds);holdFrames.set(state.active.seconds,(holdFrames.get(state.active.seconds)??0)+1);}
 else rollingFrames++;
 const goal=flow.goals.filter(g=>g.seconds<=state.seconds).at(-1);
 assert.equal(state.own,goal?.own??0);
 assert.equal(state.other,goal?.other??0);
}
assert.ok(rollingFrames>0,"counter must run between marker holds");
assert.ok(maxJump<125,"running clock must not jump instantly to a checkpoint");
assert.deepEqual([...heldSeconds].sort((a,b)=>a-b),checkpoints.map(p=>p.seconds));
for(const t of [600,1200,2400,3000])assert.ok(holdFrames.get(t)>=58,"time marker needs approximately two seconds");
assert.ok(holdFrames.get(1800)>=65,"halftime needs a readable hold");
assert.ok(holdFrames.get(3600)>=95,"the final result must remain clearly visible");
for(const second of [800,1500,3300])assert.ok(!heldSeconds.has(second),"no narrative holds in the standard count-up");
assert.equal(editorialFlowAt(flow,1,duration).active.label,"ENDSTAND");
const comeback={seconds:3600,goals:[
 {seconds:120,own:0,other:1},{seconds:300,own:0,other:2},
 {seconds:520,own:1,other:2},{seconds:800,own:1,other:3},
 {seconds:1000,own:1,other:4},{seconds:1350,own:2,other:4},
 {seconds:1800,own:3,other:4},{seconds:2200,own:4,other:4},
 {seconds:2700,own:5,other:4},{seconds:3300,own:6,other:5}
]};
const deficit=flowDeficitMoment(comeback);
assert.equal(deficit?.label,"3 TORE RÜCKSTAND");
assert.equal(deficit?.seconds,1000);
assert.ok(!flowStops(comeback).some(p=>p.seconds===1000),"editorial recommendation must not affect the neutral standard");
const youth=flowCheckpoints({seconds:3000,goals:[]});
assert.deepEqual(youth.map(p=>p.seconds),[600,1200,1500,1800,2400,3000]);
assert.equal(youth[2].label,"HALBZEIT");
assert.equal(youth[5].label,"ENDSTAND");
const overlap=flowCheckpoints({seconds:2400,goals:[]});
assert.deepEqual(overlap.map(p=>p.seconds),[600,1200,1800,2400]);
assert.equal(overlap[1].kind,"halftime","20-minute halftime must merge with the scheduled 20-minute pause");
assert.equal(overlap[3].kind,"final","final wins if game duration equals a scheduled checkpoint");
const short=flowCheckpoints({seconds:90,goals:[]});
assert.deepEqual(short.map(p=>p.kind),["halftime","final"]);
assert.equal(short[0].seconds,45);
console.log("NEUTRAL_TIMED_FLOW_PASS");
