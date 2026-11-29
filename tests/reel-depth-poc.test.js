import test from "node:test";
import assert from "node:assert/strict";
import {inputDimensions,normalizeDepth} from "../public/reel-poc/depth/depth-core.js";
test("bounded input preserves aspect ratio",()=>{assert.deepEqual(inputDimensions(6000,4000),{width:768,height:512});assert.deepEqual(inputDimensions(200,100),{width:200,height:100});assert.throws(()=>inputDimensions(4000,100));assert.throws(()=>inputDimensions(0,10));});
test("depth normalization preserves relative ordering and alpha",()=>{const r=normalizeDepth([1,2,3]);assert.equal(r.min,1);assert.equal(r.max,3);assert.deepEqual([...r.pixels],[0,0,0,255,128,128,128,255,255,255,255,255]);});
test("invalid or flat maps are rejected",()=>{for(const x of [[],[1,1],[1,NaN],[1,Infinity]])assert.throws(()=>normalizeDepth(x));});
