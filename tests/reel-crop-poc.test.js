import test from "node:test";
import assert from "node:assert/strict";
import {cropGeometry,cropPlan,activityProfile,panAt} from "../public/reel-poc/crop/crop-core.js";
test("cover crop stays in image on horizontal and vertical axes",()=>{const r=cropGeometry(1600,900,1);assert.equal(r.axis,"x");assert.equal(r.x+r.width,1600);assert.equal(r.height,900);const t=cropGeometry(500,1200,1);assert.equal(t.axis,"y");assert.equal(t.y+t.height,1200);});
test("off-center activity selects off-center crop",()=>{const p=cropPlan(Float64Array.from([0,0,0,0,0,0,10,10,10,0]),.3);assert.ok(p.position>.5);assert.ok(p.smartMass>p.centerMass);});
test("multiple dispersed anonymous face regions suggest contain or pan",()=>{const p=cropPlan(new Float64Array(100).fill(1),.3,[{start:.05,end:.15},{start:.82,end:.92}]);assert.equal(p.recommendation,"contain-or-pan");assert.ok(p.panEnd>p.panStart);assert.equal(panAt(p.panStart,p.panEnd,0),p.panStart);assert.equal(panAt(p.panStart,p.panEnd,1),p.panEnd);});
test("uniform blank profile stays centered",()=>{const p=cropPlan(new Float64Array(100),.4);assert.equal(p.position,.5);assert.equal(p.smartMass,0);});
test("activity profile is bounded and nonnegative",()=>{const d=new Uint8ClampedArray(4*4*4);d.fill(255,32);const p=activityProfile(d,4,4,"y");assert.equal(p.length,4);assert.ok(p.every(x=>Number.isFinite(x)&&x>=0));assert.ok(p.some(x=>x>0));});
