import test from "node:test";
import assert from "node:assert/strict";
import {createProject,createScene,mediaStorageKey,normalizeProject} from "../public/reels/engine/project.js";
import {editScene} from "../public/reels/engine/edit.js";

function fixture(){
 const p=createProject({projectId:"phase5-spatial",title:"Phase 5 Spatial",templateId:"cinematic-parallax",seed:5});
 const media={id:"photo",storageKey:mediaStorageKey(p.projectId,"photo"),kind:"image",mime:"image/png",bytes:100,width:1080,height:1920,sourceFrames:null,hasAudio:false};
 const base=createScene({sceneId:"scene",mediaId:"photo",durationFrames:90});
 const scene={...base,layout:{...base.layout,type:"cover"},motion:{type:"parallax",direction:"combined",intensity:.8},transitionOut:{type:"cut"}};
 return normalizeProject({...p,media:[media],scenes:[scene],cover:{type:"frame",frame:0}});
}

test("legacy parallax scene keeps one-intensity semantics and omits redundant metadata",()=>{
 const p=fixture(),s=p.scenes[0];
 assert.equal(s.motion.intensity,.8);assert.equal(s.motion.depthIntensity,undefined);
 const explicit=normalizeProject({...p,scenes:[{...s,motion:{...s.motion,depthIntensity:.8}}]});
 assert.equal(explicit.scenes[0].motion.depthIntensity,undefined);
});

test("independent depth strength survives normalize and edit roundtrip",()=>{
 const p=fixture(),s=p.scenes[0];
 const explicit=normalizeProject({...p,scenes:[{...s,motion:{...s.motion,depthIntensity:.25}}]});
 assert.deepEqual(explicit.scenes[0].motion,{type:"parallax",direction:"combined",intensity:.8,depthIntensity:.25});
 const edited=editScene(explicit,"scene",{type:"settings",durationFrames:90,layout:"cover",motionType:"parallax",direction:"orbit-clockwise",intensity:.6,depthIntensity:.2,focusX:.4,focusY:.6,zoom:1,background:"sg",composition:"full",mask:"none",motionBlur:false,curve:"smooth",transition:"cut"});
 assert.deepEqual(edited.scenes[0].motion,{type:"parallax",direction:"orbit-clockwise",intensity:.6,depthIntensity:.2});
 assert.equal(edited.scenes[0].layout.focusX,.4);assert.equal(edited.scenes[0].layout.focusY,.6);assert.ok(edited.scenes[0].manualOverrides.includes("motion"));
});

test("older edit callers preserve explicit depth strength and non-parallax rejects it",()=>{
 const p=fixture(),s=p.scenes[0],explicit=normalizeProject({...p,scenes:[{...s,motion:{...s.motion,depthIntensity:.25}}]});
 const preserved=editScene(explicit,"scene",{type:"settings",durationFrames:90,layout:"cover",motionType:"parallax",direction:"slide",intensity:.7,focusX:.5,focusY:.5,zoom:1,background:"sg",composition:"full",mask:"none",motionBlur:false,curve:"smooth",transition:"cut"});
 assert.equal(preserved.scenes[0].motion.depthIntensity,.25);
 assert.throws(()=>normalizeProject({...p,scenes:[{...s,motion:{type:"zoom",direction:"in",intensity:.5,depthIntensity:.2}}]}));
});
