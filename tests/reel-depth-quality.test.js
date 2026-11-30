import test from "node:test";
import assert from "node:assert/strict";
import {DEPTH_QUALITY_PROFILES,selectDepthQuality,normalizeDepthQuality,depthQualityLabel} from "../public/reels/engine/depth-quality.js";
import {DEPTH_MODEL,depthDimensions,createDepthArtifact,validateDepth} from "../public/reels/engine/depth-artifact.js";
import {modelDimensions} from "../public/reel-poc/depth/depth-core.js";

test("device depth quality is conservative and deterministic",()=>{
 assert.equal(selectDepthQuality({deviceMemory:4,hardwareConcurrency:16,maxTextureSize:16384}),"economy");
 assert.equal(selectDepthQuality({deviceMemory:16,hardwareConcurrency:4,maxTextureSize:16384}),"economy");
 assert.equal(selectDepthQuality({deviceMemory:16,hardwareConcurrency:16,maxTextureSize:2048}),"economy");
 assert.equal(selectDepthQuality({deviceMemory:8,hardwareConcurrency:8,maxTextureSize:8192}),"high");
 assert.equal(selectDepthQuality({deviceMemory:16,hardwareConcurrency:12,maxTextureSize:16384}),"high");
 assert.equal(selectDepthQuality({}),"balanced");
 assert.equal(selectDepthQuality({deviceMemory:8,hardwareConcurrency:8,maxTextureSize:4096}),"balanced");
 assert.equal(depthQualityLabel("economy"),"sparsam");assert.equal(depthQualityLabel("balanced"),"ausgewogen");assert.equal(depthQualityLabel("high"),"hoch");
 assert.throws(()=>normalizeDepthQuality("ultra"));
});

test("artifact and model dimensions shrink monotonically by quality without changing aspect contract",()=>{
 const media={kind:"image",width:6000,height:4000};
 assert.deepEqual(depthDimensions(media,"economy"),{width:384,height:256});
 assert.deepEqual(depthDimensions(media,"balanced"),{width:512,height:341});
 assert.deepEqual(depthDimensions(media,"high"),{width:768,height:512});
 const low=modelDimensions(768,512,DEPTH_QUALITY_PROFILES.economy.modelTarget),mid=modelDimensions(768,512,DEPTH_QUALITY_PROFILES.balanced.modelTarget),high=modelDimensions(768,512,DEPTH_QUALITY_PROFILES.high.modelTarget);
 for(const d of [low,mid,high]){assert.equal(d.width%14,0);assert.equal(d.height%14,0);}
 assert.ok(low.width*low.height<mid.width*mid.height&&mid.width*mid.height<high.width*high.height);
 assert.throws(()=>modelDimensions(768,512,400));
});

const pixels=(width,height)=>{const a=new Uint8ClampedArray(width*height*4);for(let i=0;i<width*height;i++){const n=i%256;a[i*4]=a[i*4+1]=a[i*4+2]=n;a[i*4+3]=255;}return a;};
test("new artifacts freeze quality and legacy artifacts without quality remain valid high",async()=>{
 const media={kind:"image",width:600,height:400};
 const e=depthDimensions(media,"economy"),economy=await createDepthArtifact(pixels(e.width,e.height),media,"economy");
 assert.equal(economy.model,DEPTH_MODEL);assert.equal(economy.quality,"economy");assert.equal(economy.blob.size,e.width*e.height);
 assert.equal((await validateDepth(economy,media)).quality,"economy");
 await assert.rejects(validateDepth({...economy,quality:"high"},media));
 const h=depthDimensions(media,"high"),high=await createDepthArtifact(pixels(h.width,h.height),media,"high"),{quality,...legacy}=high;
 assert.equal(quality,"high");const migrated=await validateDepth(legacy,media);assert.equal(migrated.quality,"high");assert.equal(migrated.width,h.width);assert.equal(migrated.height,h.height);
 await assert.rejects(validateDepth({...legacy,width:e.width,height:e.height,blob:economy.blob,sha256:economy.sha256},media),"legacy low-resolution artifact must not masquerade as high");
});
