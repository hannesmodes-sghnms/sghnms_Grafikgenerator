import test from "node:test";import assert from "node:assert/strict";
import {createProject,createScene,normalizeProject} from "../public/reels/engine/project.js";
import {cropEligible,recommendCrop,applyCrop} from "../public/reels/engine/smart-crop.js";
import {regenerateMotion,editScene} from "../public/reels/engine/edit.js";
const m={id:"p",storageKey:"x/p",kind:"image",mime:"image/png",bytes:100,width:1200,height:640,sourceFrames:null,hasAudio:false};
const box=(x,width=.12)=>({x,y:.2,width,height:.6,score:.9});
const base=()=>normalizeProject({...createProject({projectId:"x"}),media:[m],scenes:[createScene({sceneId:"s",mediaId:"p"})],cover:{type:"frame",frame:0}});
test("right subject crop and all-person group containment, no-person safe fallback",()=>{
 const r=recommendCrop(m,[box(.75)]);assert.equal(r.layout.type,"cover");assert.ok(r.layout.focusX>.7);assert.equal(r.layout.focusY,.5);assert.equal(r.motion.type,"none");
 assert.equal(recommendCrop(m,[box(.05),box(.82)]).layout.type,"contain");
 assert.equal(recommendCrop(m,[]).reason,"no-person");
 const y=recommendCrop({...m,width:400,height:1200},[{...box(.3),y:.7,height:.12}]);assert.ok(y.layout.focusY>.5);assert.equal(y.layout.focusX,.5);
});
test("crop persists only layout and motion, protects subsequent regeneration, no source changes",()=>{
 const p=base(),before=JSON.stringify(p),r=applyCrop(p,"s",[box(.75)]);
 assert.equal(JSON.stringify(p),before);assert.deepEqual(r.project.media,p.media);assert.equal(r.project.cover.frame,0);assert.equal(r.project.scenes[0].durationFrames,90);
 assert.deepEqual(r.project.scenes[0].manualOverrides,["layout","motion"]);assert.equal(regenerateMotion(r.project).changed,0);assert.equal(cropEligible(r.project,r.project.scenes[0]),false);assert.equal(cropEligible(r.project,r.project.scenes[0],{explicit:true}),true);
 assert.throws(()=>applyCrop(r.project,"s",[]));assert.doesNotThrow(()=>applyCrop(r.project,"s",[],{explicit:true}));
 const locked=editScene(p,"s",{type:"lock"});assert.throws(()=>applyCrop(locked,"s",[],{explicit:true}));
});
