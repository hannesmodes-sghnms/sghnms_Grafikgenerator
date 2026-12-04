import test from "node:test";import assert from "node:assert/strict";
import {createProject,createScene,normalizeProject,encodeProject,decodeProject} from "../public/reels/engine/project.js";
import {editScene,regenerateMotion} from "../public/reels/engine/edit.js";
import {SAFE_ZONES,exportBitrate,textPhase,wrapText,textLayout} from "../public/reels/engine/design.js";
const m={id:"p",storageKey:"x/p",kind:"image",mime:"image/png",bytes:100,width:1080,height:1920,sourceFrames:null,hasAudio:false};
const s=createScene({sceneId:"s",mediaId:"p",durationFrames:60}),p=normalizeProject({...createProject({projectId:"x"}),media:[m],scenes:[s],cover:{type:"frame",frame:0}});
const o={id:"t",text:"SG HANDBALL",font:"Edo",x:.5,y:.6,size:.08,fill:"#FFFFFF",stroke:"#000000",wrap:true,animation:"rise"};
test("text and cover design roundtrip; motion changes preserve both",()=>{
 const q=editScene({...p,branding:{logo:true,team:"HERREN 1"},cover:{type:"designed",frame:5,overlays:[o]}},"s",{type:"text",overlays:[o]});
 assert.deepEqual(decodeProject(encodeProject(q)),q);assert.ok(q.scenes[0].manualOverrides.includes("text"));assert.deepEqual(regenerateMotion(q).project.cover,q.cover);assert.deepEqual(regenerateMotion(q).project.scenes[0].textOverlays,[o]);assert.deepEqual(regenerateMotion(q).project.branding,q.branding);
 assert.throws(()=>normalizeProject({...q,cover:{type:"designed",frame:5,overlays:[{...o,fill:"#FF0000"}]}}));assert.throws(()=>editScene(p,"s",{type:"text",overlays:[{...o,animation:"unknown"}]}));assert.equal(normalizeProject({...p,branding:{logo:false,team:""}}).branding,undefined);
});
test("wrap respects word boundaries and explicit line breaks; long tokens split",()=>{
 assert.deepEqual(wrapText("AB CD EF\nGH",5,s=>s.length),["AB CD","EF","GH"]);assert.deepEqual(wrapText("ABCDEFG",3,s=>s.length),["ABC","DEF","G"]);assert.deepEqual(wrapText("AB ABCDE",3,s=>s.length),["AB","ABC","DE"]);
 const ctx={measureText:s=>({width:s.length*40})},safe={...o,y:.5};assert.equal(textLayout(ctx,safe).warnings.length,0);assert.ok(textLayout(ctx,{...safe,x:.98}).warnings.includes("reel-Safe-Zone"));assert.ok(textLayout(ctx,o).warnings.includes("reel-Safe-Zone"));assert.ok(textLayout(ctx,{...o,y:0}).warnings.includes("Textüberlauf"));
 assert.equal(SAFE_ZONES.feed.top,285);assert.equal(SAFE_ZONES.profile.top,240);
});
test("fade and rise timing and ordered fixed export targets",()=>{
 assert.equal(textPhase("static",0,30).alpha,1);assert.ok(textPhase("fade",0,30).alpha<1);assert.ok(textPhase("rise",0,30).dy>0);assert.deepEqual(textPhase("rise",9,30),{alpha:1,dy:0});
 for(const codec of ["avc","hevc"])assert.ok(exportBitrate("compact",codec)<exportBitrate("standard",codec)&&exportBitrate("standard",codec)<exportBitrate("high",codec));
 assert.equal(exportBitrate("standard","avc"),8000000);assert.equal(exportBitrate("standard","hevc"),5000000);assert.throws(()=>exportBitrate("invalid","avc"));
});

test("designed cover follows scene when reordered and resets when last enabled scene disappears",()=>{
 const q=normalizeProject({...p,cover:{type:"designed",frame:5,overlays:[o]}});
 const dup=editScene(q,"s",{type:"duplicate",newId:"b"}),moved=editScene(dup,"s",{type:"move",delta:1});
 assert.equal(moved.cover.frame,65);assert.deepEqual(moved.cover.overlays,[o]);
 assert.deepEqual(editScene(q,"s",{type:"remove"}).cover,{type:"frame",frame:null});
 assert.deepEqual(editScene(q,"s",{type:"toggle"}).cover,{type:"frame",frame:null});
});
