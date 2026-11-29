import test from "node:test";
import assert from "node:assert/strict";
import {inputDimensions,normalizeDepth} from "../public/reel-poc/depth/depth-core.js";
test("bounded input preserves aspect ratio",()=>{assert.deepEqual(inputDimensions(6000,4000),{width:768,height:512});assert.deepEqual(inputDimensions(200,100),{width:200,height:100});assert.throws(()=>inputDimensions(4000,100));assert.throws(()=>inputDimensions(0,10));});
test("depth normalization preserves relative ordering and alpha",()=>{const r=normalizeDepth([1,2,3]);assert.equal(r.min,1);assert.equal(r.max,3);assert.deepEqual([...r.pixels],[0,0,0,255,128,128,128,255,255,255,255,255]);});
test("invalid or flat maps are rejected",()=>{for(const x of [[],[1,1],[1,NaN],[1,Infinity]])assert.throws(()=>normalizeDepth(x));});

import {modelDimensions,normalizeRGB} from "../public/reel-poc/depth/depth-core.js";
test("DPT input respects 14-pixel patches",()=>{assert.deepEqual(modelDimensions(518,518),{width:518,height:518});const d=modelDimensions(768,512);assert.equal(d.width%14,0);assert.equal(d.height%14,0);assert.ok(Math.abs(d.width/d.height-1.5)<.05);});
test("DPT channel-first rescale and normalize",()=>{const v=normalizeRGB(new Uint8ClampedArray([255,0,128,255]),1,1,{image_mean:[.5,.5,.5],image_std:[.5,.5,.5],rescale_factor:1/255});assert.equal(v[0],1);assert.equal(v[1],-1);assert.ok(Math.abs(v[2]-1/255)<1e-6);});
