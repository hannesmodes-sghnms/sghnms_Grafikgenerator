import test from "node:test";import assert from "node:assert/strict";
import {DEPTH_MODEL,depthDimensions,createDepthArtifact,validateDepth,depthHash} from "../public/reels/engine/depth-artifact.js";
const media={kind:"image",width:2,height:2};
test("bounded relative depth dimensions and unsupported extreme ratios",()=>{
 assert.deepEqual(depthDimensions({kind:"image",width:4032,height:3024}),{width:768,height:576});assert.deepEqual(depthDimensions(media),{width:2,height:2});
 assert.throws(()=>depthDimensions({kind:"image",width:400,height:100}),/3:1/);assert.throws(()=>depthDimensions({...media,kind:"video"}));
});
test("lossless frozen grayscale bytes, pinned provenance and corruption rejection",async()=>{
 const rgba=new Uint8ClampedArray([0,0,0,255,32,32,32,255,128,128,128,255,255,255,255,255]);
 const a=await createDepthArtifact(rgba,media);assert.equal(a.model,DEPTH_MODEL);assert.equal(a.blob.size,4);assert.deepEqual([...new Uint8Array(await a.blob.arrayBuffer())],[0,32,128,255]);assert.equal(a.sha256,await depthHash(a.blob));assert.equal((await validateDepth(a,media)).sha256,a.sha256);
 for(const bad of [{...a,model:"other"},{...a,width:3},{...a,blob:new Blob([new Uint8Array(4)],{type:"application/octet-stream"})}])await assert.rejects(validateDepth(bad,media));
 await assert.rejects(createDepthArtifact(new Uint8ClampedArray([0,0,0,255,0,0,0,255,0,0,0,255,0,0,0,255]),media),/Tiefenvariation/);
});
