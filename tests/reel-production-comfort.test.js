import test from "node:test";import assert from "node:assert/strict";
import {createProject,normalizeProject,createScene} from "../public/reels/engine/project.js";
import {makePreset,applyPreset,normalizePreset} from "../public/reels/engine/presets.js";
import {regenerateArrangement,editScene} from "../public/reels/engine/edit.js";
import {audioPlan,mixSoundEffects,needsAudio} from "../public/reels/engine/audio-core.js";
const img=id=>({id,storageKey:"p/"+id,kind:"image",mime:"image/png",bytes:100,width:1600,height:900,sourceFrames:null,hasAudio:false});
const base=()=>normalizeProject({...createProject({projectId:"p",templateId:"editorial"}),media:["a","b","c"].map(img),scenes:["a","b","c"].map(id=>createScene({sceneId:"s"+id,mediaId:id,durationFrames:60})),cover:{type:"frame",frame:0}});
test("presets contain reusable settings only, apply before draft, retain target identity and original media",()=>{
 const p=normalizeProject({...base(),branding:{logo:true,team:"WJE",claim:"SG",sponsor:"Partner",opponent:"Gast",x:.2,y:.3,scale:.8,background:"#112233",accent:"#ffffff"},bookends:{intro:{text:"SPIELTAG",frames:12}}}),preset=makePreset(p,{id:"a",name:"Matchday",updatedAt:1});
 assert.deepEqual(normalizePreset(preset),preset);assert.equal(preset.config.branding.accent,"#FFFFFF");for(const k of ["projectId","media","scenes","cover","photoOverrides"])assert.equal(preset.config[k],undefined);
 const empty={...base(),scenes:[],cover:{type:"frame",frame:null}},applied=applyPreset(empty,preset);assert.deepEqual(applied.media,empty.media);assert.equal(applied.projectId,empty.projectId);assert.deepEqual(applied.branding,p.branding);assert.deepEqual(applied.bookends,p.bookends);assert.throws(()=>applyPreset(p,preset),/Szenenerstellung/);
 assert.throws(()=>normalizePreset({...preset,config:{...preset.config,media:[]}}));
});
test("full and single regeneration keep locks, manual fields, timing and cover references",()=>{
 const p=normalizeProject({...base(),scenes:base().scenes.map((s,i)=>i===1?{...s,locked:true}:i===2?{...s,manualOverrides:["layout","motion","transition","duration"]}:s)}),q=regenerateArrangement(p).project;
 assert.deepEqual(q.scenes.slice(1),p.scenes.slice(1));assert.notDeepEqual(q.scenes[0],p.scenes[0]);assert.deepEqual(q.media,p.media);assert.deepEqual(q.cover,p.cover);
 assert.deepEqual(regenerateArrangement(p,"sb").project,p);
 const fixed=normalizeProject({...p,timingMode:"fixed",fixedFrames:180});assert.equal(regenerateArrangement(fixed).project.fixedFrames,180);assert.deepEqual(regenerateArrangement(fixed).project.scenes.map(s=>s.durationFrames),[60,60,60]);
});
test("synthetic effects are opt-in, deterministic, bounded, and duck only the cue window",()=>{
 const p=base();assert.equal(needsAudio(p),false);const q=editScene(p,"sa",{type:"sound",effect:{type:"swoosh",volume:.5,duck:.6}}),plan=audioPlan(q);assert.equal(needsAudio(q),true);assert.equal(plan.entries.length,0);assert.equal(plan.effects[0].length,14400);assert.equal(plan.effects[0].offset,0);assert.ok(q.scenes[0].manualOverrides.includes("audio"));
 const a=[new Float32Array(plan.length).fill(.5),new Float32Array(plan.length).fill(.5)],b=a.map(p=>p.slice());mixSoundEffects(a,plan.effects);mixSoundEffects(b,plan.effects);assert.deepEqual(a,b);assert.equal(a[0][14400],.5);assert.ok(a[0].slice(0,14400).some(x=>x<.3));assert.ok(a[0].every(x=>Number.isFinite(x)&&Math.abs(x)<=1));assert.deepEqual(a[0],a[1]);
 assert.equal(needsAudio(editScene(q,"sa",{type:"sound",effect:null})),false);assert.equal(needsAudio(editScene(q,"sa",{type:"toggle"})),false);
});
