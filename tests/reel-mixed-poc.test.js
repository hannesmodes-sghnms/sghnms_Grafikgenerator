import test from "node:test";
import assert from "node:assert/strict";
import {availableFrames,clipPlan,clipTimestamps,sceneAt} from "../public/reel-poc/mixed/mixed-core.js";
import {exportTiming} from "../public/reel-poc/encoding/deterministic-core.js";
test("non-zero first timestamp, trim, and timeline boundaries",()=>{
  const p=clipPlan(2,12,30,90);assert.equal(p.sourceStart,3);assert.equal(p.sourceEnd,6);assert.equal(p.frames,270);assert.equal(p.seconds,9);
  assert.deepEqual(sceneAt(0,p),{kind:"photo",index:0,progress:0});
  assert.equal(sceneAt(89,p).kind,"photo");assert.deepEqual(sceneAt(90,p),{kind:"video",index:0,timestamp:3});assert.equal(sceneAt(179,p).timestamp,3+89/30);
  assert.deepEqual(sceneAt(180,p),{kind:"photo",index:1,progress:0});assert.equal(sceneAt(269,p).progress,1);
  assert.throws(()=>sceneAt(270,p));
});
test("source timestamps remain inside selected range",()=>{
  const p=clipPlan(-.25,8,7,93),times=[...clipTimestamps(p)];assert.equal(times.length,93);assert.equal(times[0],p.sourceStart);assert.ok(times.at(-1)<p.sourceEnd);assert.equal(exportTiming(p.seconds).frames,p.frames);
});
test("bounds and duration validation",()=>{
  assert.equal(availableFrames(0,2.9999999999999996),90);assert.throws(()=>availableFrames(3,3));assert.throws(()=>clipPlan(0,2,31,30));assert.throws(()=>clipPlan(0,20,0,301));assert.throws(()=>clipPlan(0,1,0,29));assert.throws(()=>clipPlan(0,2,.5,30));
});
