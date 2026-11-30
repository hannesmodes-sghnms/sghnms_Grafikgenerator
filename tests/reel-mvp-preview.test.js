import test from "node:test";
import assert from "node:assert/strict";
import {initialPreviewLevel,previewPolicy,PREVIEW_SIZES} from "../public/reels/engine/preview.js";
test("playback chooses bounded 9:16 resolution using device and display hints",()=>{
 assert.equal(initialPreviewLevel({cores:2,displayWidth:900,dpr:2}),0);
 assert.equal(initialPreviewLevel({cores:4,memory:4,displayWidth:900,dpr:2}),1);
 assert.equal(initialPreviewLevel({cores:8,memory:8,displayWidth:360,dpr:2}),2);
 assert.equal(initialPreviewLevel({cores:8,memory:8,displayWidth:800,dpr:2}),3);
 for(const [w,h] of PREVIEW_SIZES)assert.equal(w*16,h*9);
});
test("four consecutive expensive frames lower only playback resolution",()=>{
 const p=previewPolicy(3);
 for(const ms of [50,50,50,20,50,50,50])assert.equal(p.sample(ms),3);
 assert.equal(p.sample(50),2);for(let n=0;n<4;n++)p.sample(60);assert.equal(p.sample(1),1);
 for(let n=0;n<8;n++)p.sample(80);assert.equal(p.sample(1),0);
});
