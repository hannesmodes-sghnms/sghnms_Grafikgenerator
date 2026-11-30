import test from "node:test";
import assert from "node:assert/strict";
import {assessDepthData,recommendDepthFrames,recommend2DMotion,guidanceText} from "../public/reels/engine/depth-guidance.js";

const gradient=(lo,hi,n=1000)=>Uint8Array.from({length:n},(_,i)=>Math.round(lo+(hi-lo)*(i/(n-1))));
test("depth guidance uses robust percentile spread and ignores isolated outliers",()=>{
 const good=assessDepthData(gradient(0,255),40,25),cautious=assessDepthData(gradient(80,125),40,25),weak=assessDepthData(gradient(100,118),40,25);
 assert.equal(good.rating,"good");assert.ok(good.spread>=190&&good.coreSpread>=120);
 assert.equal(cautious.rating,"cautious");assert.ok(cautious.spread>=30&&cautious.spread<48);
 assert.equal(weak.rating,"unsuitable");
 const outliers=new Uint8Array(1000).fill(128);for(let i=0;i<5;i++)outliers[i]=0;for(let i=995;i<1000;i++)outliers[i]=255;
 const flat=assessDepthData(outliers,40,25);assert.equal(flat.rating,"unsuitable");assert.equal(flat.spread,0);assert.equal(flat.coreSpread,0);
 assert.throws(()=>assessDepthData(new Uint8Array(3),2,2));
});

test("3D duration recommendation is deterministic, bounded and slower for cautious depth",()=>{
 assert.equal(recommendDepthFrames({rating:"good",direction:"dolly-in",intensity:.5,depthIntensity:.5}),135);
 assert.equal(recommendDepthFrames({rating:"good",direction:"combined",intensity:.5,depthIntensity:.5}),180);
 const good=recommendDepthFrames({rating:"good",direction:"orbit-clockwise",intensity:.8,depthIntensity:.25});
 const cautious=recommendDepthFrames({rating:"cautious",direction:"orbit-clockwise",intensity:.8,depthIntensity:.25});
 assert.ok(cautious>good);assert.ok(good>=90&&cautious<=210);assert.equal(good%15,0);assert.equal(cautious%15,0);
 assert.equal(recommendDepthFrames({rating:"unsuitable",direction:"combined",intensity:1,depthIntensity:1}),null);
 assert.throws(()=>recommendDepthFrames({rating:"unknown",direction:"slide",intensity:.5}));
});

test("2D fallback is deterministic and guidance text never claims semantic recognition",()=>{
 assert.deepEqual(recommend2DMotion({kind:"image",width:1600,height:900}),{type:"pan",direction:"left-to-right",intensity:.35});
 assert.deepEqual(recommend2DMotion({kind:"image",width:900,height:1600}),{type:"zoom",direction:"in",intensity:.3});
 assert.throws(()=>recommend2DMotion({kind:"video",width:1600,height:900}));
 for(const rating of ["good","cautious","unsuitable"]){const text=guidanceText({rating});assert.ok(!/person|spieler|gesicht/i.test(text));assert.ok(text.length>20);}
});
