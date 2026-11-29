import test from "node:test";
import assert from "node:assert/strict";
import {SIZE,ROWS,COLUMNS,letterbox,bgrTensor,decodePersons,personPlan} from "../public/reel-poc/crop/person-core.js";
test("top-left letterbox and BGR raw pixel contract",()=>{assert.deepEqual(letterbox(1600,900),{width:416,height:234});const p=new Uint8ClampedArray(SIZE*SIZE*4);p.set([10,20,30,255]);const b=bgrTensor(p);assert.equal(b[0],30);assert.equal(b[SIZE*SIZE],20);assert.equal(b[2*SIZE*SIZE],10);});
test("decode grid, person class, threshold and NMS",()=>{const d=new Float32Array(ROWS*COLUMNS);const row=(x,y)=>y*52+x;for(const [x,y,dx] of [[20,20,.5],[21,20,-.5]]){const i=row(x,y)*COLUMNS;d.set([dx,.5,Math.log(10),Math.log(20),.9,.9],i);}const p=decodePersons(d,{width:416,height:416});assert.equal(p.length,1);assert.ok(Math.abs(p[0].x-(164-40)/416)<1e-6);assert.ok(p[0].score>.8);});
const person=(x,w)=>({x,y:.15,width:w,height:.7,score:.9});
test("off-center subject completely covered with margin",()=>{const p=personPlan([person(.72,.12)],"x",.32);assert.equal(p.recommendation,"cover");const start=p.position*.68;assert.ok(start<=.685&&start+.32>=.875);});
test("group and oversized single person default to full image",()=>{for(const boxes of [[person(.04,.1),person(.8,.14)],[person(.1,.8)]]){const p=personPlan(boxes,"x",.32);assert.equal(p.recommendation,"contain-or-pan");assert.ok(p.panEnd>p.panStart);}});
test("no confident person uses contain; vertical crop works",()=>{assert.equal(personPlan([],"x",.32).recommendation,"contain");const p=personPlan([{x:.2,y:.08,width:.4,height:.15,score:.9}],"y",.5);assert.equal(p.recommendation,"cover");assert.equal(p.position,0);});
