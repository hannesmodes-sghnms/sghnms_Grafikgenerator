import test from "node:test";import assert from "node:assert/strict";
import {createProject,normalizeProject,decodeProject,encodeProject} from "../public/reels/engine/project.js";
import {generateDrafts} from "../public/reels/engine/drafts.js";
import {editScene,regenerateTransitions,regenerateMotion,cropEligible} from "../public/reels/engine/edit.js";
import {creativeRect,revealFraction,titleCardState,textPhase} from "../public/reels/engine/design.js";
import {compileTimeline} from "../public/reels/engine/timeline.js";
const img=id=>({id,storageKey:"p/"+id,kind:"image",mime:"image/png",bytes:100,width:1600,height:900,sourceFrames:null,hasAudio:false});
const base=id=>normalizeProject({...createProject({projectId:"p",templateId:id,seed:42}),media:["a","b","c"].map(img)});
test("two creative templates have deterministic distinct compositions, effects and source order",()=>{
 for(const id of ["editorial","product-showcase"]){
  const p=base(id),drafts=generateDrafts(p,{targetFrames:90});assert.deepEqual(drafts,generateDrafts(p,{targetFrames:90}));assert.equal(drafts.length,3);
  for(const d of drafts){assert.deepEqual(d.project.scenes.flatMap(s=>s.mediaRefs),["a","b","c"]);assert.equal(d.totalFrames,90);assert.equal(d.project.scenes[0].layout.composition,id==="editorial"?"editorial":"product");assert.equal(d.project.scenes[0].layout.mask,id==="editorial"?"reveal":"rounded");assert.equal(d.project.scenes[0].transitionOut.type,id==="editorial"?"crossfade":"motion-blur");assert.equal(!!d.project.scenes[0].layout.motionBlur,id==="product-showcase");assert.deepEqual(decodeProject(encodeProject(d.project)),d.project);}
 }
 assert.notDeepEqual(creativeRect("editorial"),creativeRect("product"));assert.equal(revealFraction(1),1);assert.ok(revealFraction(0)<revealFraction(.1));
});
test("creative scene edits are protected, legacy optional fields absent, invalid combinations rejected",()=>{
 const p=generateDrafts(base("product-showcase"))[0].project,s=p.scenes[0];
 const q=editScene(p,s.id,{type:"settings",durationFrames:s.durationFrames,layout:s.layout.type,motionType:s.motion.type,direction:s.motion.direction,intensity:s.motion.intensity,mask:"ellipse",motionBlur:false});
 assert.equal(q.scenes[0].layout.mask,"ellipse");assert.equal(q.scenes[0].layout.motionBlur,undefined);assert.ok(q.scenes[0].manualOverrides.includes("layout"));
 assert.equal(cropEligible(q,q.scenes[0],{explicit:true}),false);
 assert.equal(regenerateMotion(q).project.scenes[0].layout.mask,"ellipse");assert.doesNotThrow(()=>regenerateTransitions(q));
 assert.throws(()=>normalizeProject({...p,scenes:[{...s,motion:{type:"parallax",direction:"dolly",intensity:.5}},...p.scenes.slice(1)]}));
 assert.throws(()=>normalizeProject({...p,scenes:[{...s,layout:{...s.layout,mask:"unknown"}},...p.scenes.slice(1)]}));
 const legacy=generateDrafts(base("dynamic-sports"))[0].project;assert.equal(legacy.scenes[0].layout.composition,undefined);assert.equal(legacy.bookends,undefined);
});
test("title cards optional and clipped to timeline without changing duration or overlap",()=>{
 const p=generateDrafts(base("editorial"),{targetFrames:90})[0].project,bookends={intro:{text:"SG",frames:12},outro:{text:"DANKE",frames:12}},q=normalizeProject({...p,bookends});
 assert.equal(compileTimeline(q).totalFrames,90);assert.deepEqual(q.scenes,p.scenes);assert.deepEqual(decodeProject(encodeProject(q)),q);
 assert.deepEqual(titleCardState(bookends,0,90),{text:"SG",alpha:1});assert.equal(titleCardState(bookends,12,90),null);assert.deepEqual(titleCardState(bookends,89,90),{text:"DANKE",alpha:1});
 assert.equal(titleCardState(bookends,0,2).text,"SG");assert.equal(titleCardState(bookends,1,2).text,"DANKE");assert.equal(titleCardState(null,0,90),null);
 assert.equal(normalizeProject({...p,bookends:{}}).bookends,undefined);assert.throws(()=>normalizeProject({...p,bookends:{intro:{text:"",frames:12}}}));assert.throws(()=>normalizeProject({...p,bookends:{outro:{text:"SG",frames:100}}}));
 assert.ok(textPhase("scale",0,30).alpha<1);
});

import {directionalBlurPixels} from "../public/reels/engine/photo.js";
test("opaque directional motion trail preserves uniform colors and mixes only horizontal neighboring pixels",()=>{
 const source=new Uint8ClampedArray([224,32,32,255,224,32,32,255,32,32,224,255,32,32,224,255,10,20,30,255,10,20,30,255,10,20,30,255,10,20,30,255]),copy=source.slice();
 const result=directionalBlurPixels(source,4,2,1);assert.deepEqual(source,copy);assert.deepEqual([...result.slice(0,4)],[224,32,32,255]);assert.ok(result[4]<224&&result[6]>32);assert.ok(result[8]>32&&result[10]<224);assert.deepEqual([...result.slice(16)],[...source.slice(16)]);assert.ok(result.every((v,i)=>i%4!==3||v===255));assert.deepEqual(directionalBlurPixels(source,4,2,0),source);
});

import {creativeBackground,compositeCreative} from "../public/reels/engine/photo.js";
test("detached creative raster preserves exact background and opaque mask pixels across reuse",()=>{
 const width=108,height=192,source={width:2,height:2,data:new Uint8ClampedArray([224,32,32,255,224,32,32,255,224,32,32,255,224,32,32,255])},background=creativeBackground(width,height,"product"),out=new Uint8ClampedArray(background.length),box=creativeRect("product"),f={x:0,y:0,w:box.w,h:box.h};
 const sample=(x,y)=>[...out.slice((y*width+x)*4,(y*width+x)*4+4)];
 for(const mask of ["rounded","ellipse","reveal","none","rounded"]){
  compositeCreative(out,background,width,height,source,box,f,{mask,reveal:.1});
  assert.deepEqual(sample(2,2),[237,241,245,255]);assert.ok(out.every((v,i)=>i%4!==3||v===255));
  assert.deepEqual(sample(54,96),mask==="reveal"?[255,255,255,255]:[224,32,32,255]);
  if(mask==="ellipse")assert.deepEqual(sample(12,40),[255,255,255,255]);
 }
 const original=background.slice();compositeCreative(out,background,width,height,source,box,f,{mask:"ellipse",angle:.05});assert.deepEqual(background,original);
 assert.deepEqual(sample(54,96),[224,32,32,255]);
});
