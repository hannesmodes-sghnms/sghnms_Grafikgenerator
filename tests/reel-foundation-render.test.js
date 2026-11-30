import test from "node:test";import assert from "node:assert/strict";
import {createProject,createScene,normalizeProject} from "../public/reels/engine/project.js";
import {fit,sceneTransform,collageRects,assertRenderable,animatedCollageRects,motionPhase,transitionPhase} from "../public/reels/engine/render.js";
const asset={id:"p",storageKey:"x/p",kind:"image",mime:"image/png",bytes:100,width:400,height:300,sourceFrames:null,hasAudio:false};
const scene=createScene({sceneId:"s",mediaId:"p",durationFrames:90});
const project=()=>({...createProject({projectId:"x"}),media:[asset],scenes:[scene],cover:{type:"frame",frame:0}});
test("contain, cover, normalized crop and collage geometry",()=>{assert.deepEqual(fit(400,200,100,100,{mode:"contain"}),{x:0,y:25,w:100,h:50});assert.deepEqual(fit(400,200,100,100,{focusX:1}),{x:-100,y:0,w:200,h:100});for(const n of [2,3,4]){const r=collageRects(n);assert.equal(r.length,n);assert.ok(Math.abs(r.at(-1).y+r.at(-1).h-1896)<1e-8);}});
test("motion phases deterministic and strength zero leaves focus unchanged",()=>{const s={...scene,motion:{type:"pan",direction:"left-to-right",intensity:1}};assert.equal(sceneTransform(s,0,1).focusX,0);assert.equal(sceneTransform(s,1,1).focusX,1);assert.equal(sceneTransform(s,.8,0).focusX,.5);});
test("unsupported effects, profile and short/empty exports fail closed",()=>{assert.throws(()=>assertRenderable(createProject({projectId:"x"})));assert.throws(()=>assertRenderable({...project(),scenes:[{...scene,motion:{type:"parallax",direction:"dolly",intensity:1}}]}));for(const quality of ["compact","standard","high"])assert.doesNotThrow(()=>assertRenderable({...project(),output:{...project().output,quality}},{exporting:true}));assert.throws(()=>assertRenderable({...project(),scenes:[{...scene,durationFrames:29}]},{exporting:true}));assert.equal(assertRenderable(project(),{exporting:true}).timeline.totalFrames,90);});

test("motion curves, bounded rotation and split geometry",()=>{
 assert.equal(motionPhase(.5,"linear"),.5);assert.equal(motionPhase(.5,"accelerate"),.25);assert.equal(motionPhase(.5,"decelerate"),.75);
 const rotation={...scene,motion:{type:"rotate",direction:"clockwise",intensity:1,curve:"linear"}};
 assert.ok(sceneTransform(rotation,0,1).angle<0);assert.ok(sceneTransform(rotation,1,1).angle>0);assert.equal(sceneTransform(rotation,1,0).angle,0);
 for(const count of [2,3,4]){
  const split={...scene,motion:{type:"split",direction:"open",intensity:1}};
  assert.ok(animatedCollageRects(count,split,0,1).every((r,i)=>Math.abs(r.h-collageRects(count)[i].h)<1e-8&&Math.abs(r.y-collageRects(count)[i].y)<1e-8));
  const rects=animatedCollageRects(count,split,1,1);assert.ok(rects[0].h>collageRects(count)[0].h);assert.ok(rects.every(r=>r.h>0));
  for(let i=1;i<count;i++)assert.ok(Math.abs(rects[i].y-rects[i-1].y-rects[i-1].h-12)<1e-8);
  assert.ok(Math.abs(rects.at(-1).y+rects.at(-1).h-1896)<1e-8);
 }
});
test("transitions preserve timeline, skip last and very short scenes; strict compatible motion",()=>{
 const a={...scene,durationFrames:30,transitionOut:{type:"crossfade"}},b={...scene,id:"b",durationFrames:30};
 assert.equal(transitionPhase(a,b,19),0);assert.equal(transitionPhase(a,b,24),.5);assert.equal(transitionPhase(a,b,29),1);assert.equal(transitionPhase(a,null,29),0);assert.equal(transitionPhase({...a,durationFrames:5},b,4),0);
 for(const type of ["cut","crossfade","slide","zoom","wipe"]){const p=normalizeProject({...project(),scenes:[{...a,transitionOut:{type}},b]});assert.equal(assertRenderable(p).timeline.totalFrames,60);assert.equal(p.scenes[0].transitionOut.type,type);}
 assert.throws(()=>normalizeProject({...project(),scenes:[{...a,transitionOut:{type:"unknown"}}]}));
 assert.throws(()=>normalizeProject({...project(),scenes:[{...a,motion:{type:"split",direction:"open",intensity:1}}]}));
 assert.throws(()=>normalizeProject({...project(),scenes:[{...a,motion:{type:"rotate",direction:"clockwise",intensity:1,curve:"bad"}}]}));
});
