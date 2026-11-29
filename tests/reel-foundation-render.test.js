import test from "node:test";import assert from "node:assert/strict";
import {createProject,createScene} from "../public/reels/engine/project.js";
import {fit,sceneTransform,collageRects,assertRenderable} from "../public/reels/engine/render.js";
const asset={id:"p",storageKey:"x/p",kind:"image",mime:"image/png",bytes:100,width:400,height:300,sourceFrames:null,hasAudio:false};
const scene=createScene({sceneId:"s",mediaId:"p",durationFrames:90});
const project=()=>({...createProject({projectId:"x"}),media:[asset],scenes:[scene],cover:{type:"frame",frame:0}});
test("contain, cover, normalized crop and collage geometry",()=>{assert.deepEqual(fit(400,200,100,100,{mode:"contain"}),{x:0,y:25,w:100,h:50});assert.deepEqual(fit(400,200,100,100,{focusX:1}),{x:-100,y:0,w:200,h:100});for(const n of [2,3,4]){const r=collageRects(n);assert.equal(r.length,n);assert.ok(Math.abs(r.at(-1).y+r.at(-1).h-1896)<1e-8);}});
test("motion phases deterministic and strength zero leaves focus unchanged",()=>{const s={...scene,motion:{type:"pan",direction:"left-to-right",intensity:1}};assert.equal(sceneTransform(s,0,1).focusX,0);assert.equal(sceneTransform(s,1,1).focusX,1);assert.equal(sceneTransform(s,.8,0).focusX,.5);});
test("unsupported effects, profile and short/empty exports fail closed",()=>{assert.throws(()=>assertRenderable(createProject({projectId:"x"})));assert.throws(()=>assertRenderable({...project(),scenes:[{...scene,motion:{type:"parallax",direction:"dolly",intensity:1}}]}));assert.throws(()=>assertRenderable({...project(),output:{...project().output,quality:"high"}},{exporting:true}));assert.throws(()=>assertRenderable({...project(),scenes:[{...scene,durationFrames:29}]},{exporting:true}));assert.equal(assertRenderable(project(),{exporting:true}).timeline.totalFrames,90);});
