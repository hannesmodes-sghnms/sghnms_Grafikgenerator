import assert from "node:assert/strict";
import {flowCheckpoints,flowLeadChanges,flowStops,flowDeficitMoment,editorialFlowAt,recommendedFlowSeconds} from "../public/reels/engine/match-flow.js";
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
for(const second of [800,1500,1800,3300,3600])assert.ok(stops.some(s=>s.seconds===second),"Key moment missing: "+second);
for(const second of [600,1200,2400,3000])assert.ok(!stops.some(s=>s.seconds===second),"Routine marker must not pause: "+second);
const duration=recommendedFlowSeconds(flow),sampleFrames=duration*30;
let prev=0,maxJump=0;const activeKinds=new Set(),activeSeconds=new Set(),holdFrames=new Map();
let rollingFrames=0;
for(let i=0;i<=sampleFrames;i++){
 const f=editorialFlowAt(flow,i/sampleFrames,duration);
 assert.ok(f.seconds>=prev,"clock must never rewind");maxJump=Math.max(maxJump,f.seconds-prev);prev=f.seconds;
 if(f.active){activeSeconds.add(f.active.seconds);activeKinds.add(f.active.kind);holdFrames.set(f.active.kind,(holdFrames.get(f.active.kind)??0)+1);}
 else rollingFrames++;
 const last=flow.goals.filter(g=>g.seconds<=f.seconds).at(-1);assert.equal(f.own,last?.own??0);assert.equal(f.other,last?.other??0);
 assert.ok(f.pulse>=0&&f.pulse<=1);assert.ok([null,"own","other"].includes(f.scorer));
}
assert.ok(rollingFrames>0,"score counter must keep running between highlights");
assert.ok(maxJump<125,"Clock should advance in intermediate steps instead of instant key-moment jumps");
for(const second of [...changes.map(s=>s.seconds),1800,3600])assert.ok(activeSeconds.has(second),"Missing readable key-moment hold at "+second);
for(const ordinary of [600,1200,2400,3000])assert.ok(!activeSeconds.has(ordinary),"Ordinary ten-minute markers must not interrupt the editorial flow");
assert.ok((holdFrames.get("lead-change")??0)>=120,"Lead changes need multiple seconds of readable hold time");
assert.ok((holdFrames.get("halftime")??0)>=65,"Halftime needs a readable hold");
assert.ok((holdFrames.get("final")??0)>=85,"Final score needs a long hold");
assert.ok(activeKinds.has("lead-change"));assert.ok(activeKinds.has("halftime"));
assert.equal(editorialFlowAt(flow,1,duration).active.label,"ENDSTAND");
const comeback={seconds:3600,goals:[
 {seconds:120,own:0,other:1},{seconds:300,own:0,other:2},{seconds:520,own:1,other:2},{seconds:800,own:1,other:3},{seconds:1000,own:1,other:4},{seconds:1350,own:2,other:4},{seconds:1800,own:3,other:4},{seconds:2200,own:4,other:4},{seconds:2700,own:5,other:4},{seconds:3300,own:6,other:5}
]};
const deficit=flowDeficitMoment(comeback);assert.equal(deficit?.label,"3 TORE RÜCKSTAND");assert.equal(deficit?.seconds,1000);
let deficitFrames=0;for(let i=0;i<=300;i++)if(editorialFlowAt(comeback,i/300,recommendedFlowSeconds(comeback)).active?.kind==="deficit")deficitFrames++;
assert.ok(deficitFrames>=25,"Maximum deficit needs a readable key-moment hold");
const youthHalf=flowCheckpoints({seconds:3000,goals:[]}).find(x=>x.kind==="halftime");assert.equal(youthHalf?.seconds,1500);assert.equal(youthHalf?.label,"HALBZEIT · 25. MINUTE");
const short=flowCheckpoints({seconds:90,goals:[]});assert.equal(short.length,2);assert.equal(short[0].kind,"halftime");assert.equal(short[0].seconds,45);assert.equal(short[1].kind,"final");console.log("EDITORIAL_FLOW_PASS");
