import test from "node:test";
import assert from "node:assert/strict";
import {adjustPixels,blurPixels,NEUTRAL_PHOTO,photoSettings,setPhotoSettings} from "../public/reels/engine/photo.js";
import {createProject,normalizeProject,createScene,mediaStorageKey} from "../public/reels/engine/project.js";
import {sceneTransform} from "../public/reels/engine/render.js";
test("photo controls deterministic, neutral no-op, alpha unchanged",()=>{
 const a=new Uint8ClampedArray([100,50,0,255,255,50,25,123]),b=a.slice();
 adjustPixels(a,2,1,NEUTRAL_PHOTO);assert.deepEqual(a,b);
 adjustPixels(a,2,1,{...NEUTRAL_PHOTO,saturation:-1,brightness:.2});assert.equal(a[0],a[1]);assert.equal(a[1],a[2]);assert.equal(a[7],123);assert.notDeepEqual(a,b);
 const edge=new Uint8ClampedArray(3*3*4).fill(100);edge[16]=150;const sharp=edge.slice();adjustPixels(sharp,3,3,{...NEUTRAL_PHOTO,sharpness:1});assert.ok(sharp[16]>150);blurPixels(edge,3,3,1);assert.ok(edge[16]<150);
});
test("photo metadata defaults and overrides are independent of immutable originals",()=>{
 const p=createProject({projectId:"photo"}),m={id:"a",storageKey:mediaStorageKey("photo","a"),kind:"image",mime:"image/png",bytes:1,width:100,height:100,sourceFrames:null,hasAudio:false};
 const original=normalizeProject({...p,media:[m]});
 const adjusted=normalizeProject(setPhotoSettings(original,null,{...NEUTRAL_PHOTO,brightness:.5}));assert.deepEqual(adjusted.media,original.media);
 const override=normalizeProject(setPhotoSettings(adjusted,"a",NEUTRAL_PHOTO));assert.equal(photoSettings(override,"a").brightness,0);
 assert.equal(photoSettings(normalizeProject(setPhotoSettings(override,"a",null)),"a").brightness,.5);
 assert.throws(()=>normalizeProject(setPhotoSettings(original,"a",{...NEUTRAL_PHOTO,contrast:2})));
 const s=createScene({sceneId:"s",mediaId:"a"}),withScene=normalizeProject({...original,scenes:[{...s,layout:{...s.layout,zoom:1.5,background:"blur"}}],cover:{type:"frame",frame:0}});
 assert.equal(sceneTransform(withScene.scenes[0],0,1).zoom,1.5);
 assert.throws(()=>normalizeProject({...withScene,scenes:[{...withScene.scenes[0],layout:{...s.layout,type:"cover",zoom:2},motion:{type:"parallax",direction:"slide",intensity:.5}}]}));
});
