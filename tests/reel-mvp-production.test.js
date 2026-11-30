import test from "node:test";import assert from "node:assert/strict";
import {createProject,normalizeProject} from "../public/reels/engine/project.js";
import {generateDrafts} from "../public/reels/engine/drafts.js";
import {editScene,setTiming,appendScene,regenerateMotion,regenerateTransitions,regenerateStaging} from "../public/reels/engine/edit.js";
import {compileTimeline,frameAt} from "../public/reels/engine/timeline.js";
const image=id=>({id,storageKey:"p/"+id,kind:"image",mime:"image/png",bytes:100,width:1600,height:900,sourceFrames:null,hasAudio:false});
const video=id=>({...image(id),kind:"video",mime:"video/mp4",sourceFrames:60,hasAudio:true});
const base=(media=[image("a"),image("b"),video("v")])=>normalizeProject({...createProject({projectId:"p",seed:42}),media});
test("three deterministic drafts preserve inputs, order and frame targets",()=>{const p=base(),before=JSON.stringify(p),ds=generateDrafts(p);assert.equal(ds.length,3);assert.deepEqual(ds,generateDrafts(p));assert.equal(JSON.stringify(p),before);assert.equal(new Set(ds.map(d=>d.totalFrames)).size,3);for(const d of ds){assert.deepEqual(d.project.media,p.media);assert.deepEqual(d.project.scenes.flatMap(s=>s.mediaRefs),["a","b","v"]);assert.equal(compileTimeline(d.project).totalFrames,d.totalFrames);}for(const d of generateDrafts(p,{targetFrames:180}))assert.equal(d.totalFrames,180);assert.throws(()=>generateDrafts(ds[0].project));});
test("video-only fixed target discloses equivalent drafts",()=>{const ds=generateDrafts(base([video("v")]),{targetFrames:60});assert.equal(ds[0].equivalentTo,null);assert.equal(ds[1].equivalentTo,"balanced");assert.equal(ds[2].equivalentTo,"balanced");});
test("scene edit retains cover in same scene when reordered; duplicate has distinct ID",()=>{let p=generateDrafts(base())[0].project;const id=p.scenes[0].id;p=normalizeProject({...p,cover:{type:"frame",frame:5}});p=editScene(p,id,{type:"move",delta:1});assert.equal(frameAt(compileTimeline(p),p.cover.frame).sceneId,id);assert.equal(frameAt(compileTimeline(p),p.cover.frame).localFrame,5);const q=editScene(p,id,{type:"duplicate",newId:"copy"});assert.equal(q.scenes[2].id,"copy");assert.deepEqual(q.media,p.media);assert.throws(()=>editScene(p,id,{type:"duplicate",newId:id}));});
test("duration/layout/motion edits set overrides, invalid trim and fixed conflict rejected",()=>{const p=generateDrafts(base())[0].project,s=p.scenes[0],v=p.scenes.at(-1),q=editScene(p,s.id,{type:"settings",durationFrames:60,layout:"contain",motionType:"zoom",direction:"out",intensity:.4});assert.equal(q.scenes[0].durationFrames,60);assert.deepEqual(q.scenes[0].manualOverrides,["duration","layout","motion"]);assert.throws(()=>editScene(p,v.id,{type:"settings",durationFrames:61,layout:"contain",motionType:"none",direction:"none",intensity:0}));const fixed=normalizeProject({...p,scenes:p.scenes.map(x=>x.id===s.id?x:{...x,locked:true}),timingMode:"fixed",fixedFrames:compileTimeline(p).totalFrames});assert.throws(()=>editScene(fixed,s.id,{type:"toggle"}));});
test("disable, lock, remove preserve media and valid cover even if empty",()=>{let p=generateDrafts(base())[0].project;const id=p.scenes[0].id;p=editScene(p,id,{type:"lock"});assert.equal(p.scenes[0].locked,true);p=editScene(p,id,{type:"toggle"});assert.equal(p.scenes[0].enabled,false);for(const s of [...p.scenes])p=editScene(p,s.id,{type:"remove"});assert.equal(p.cover.frame,null);assert.equal(p.media.length,3);});

test("fixed length redistributes only unlocked automatic timings, exact integer total and trims",()=>{
 let p=generateDrafts(base(),{targetFrames:180})[0].project;const [a,b,v]=p.scenes;
 p=editScene(p,v.id,{type:"lock"});const fixed=setTiming(p,"fixed",210);
 assert.equal(compileTimeline(fixed).totalFrames,210);assert.deepEqual(fixed.scenes[2],p.scenes[2]);
 const q=editScene(fixed,a.id,{type:"settings",durationFrames:fixed.scenes[0].durationFrames+10,layout:a.layout.type,motionType:a.motion.type,direction:a.motion.direction,intensity:a.motion.intensity});
 assert.equal(compileTimeline(q).totalFrames,210);assert.equal(q.scenes[1].durationFrames,fixed.scenes[1].durationFrames-10);assert.ok(q.scenes[0].manualOverrides.includes("duration"));assert.deepEqual(q.scenes[2],fixed.scenes[2]);
 const r=setTiming(q,"flexible");assert.equal(r.fixedFrames,null);assert.equal(compileTimeline(r).totalFrames,210);
});
test("fixed duration conflicts atomic, append and drag order preserve refs and cover",()=>{
 const p=generateDrafts(base(),{targetFrames:180})[0].project,locked=normalizeProject({...p,scenes:p.scenes.map(s=>({...s,locked:true}))});
 assert.throws(()=>setTiming(locked,"fixed",181),/Feste Gesamtlänge/);
 const q=setTiming(p,"fixed",180),s=q.scenes[0],r=appendScene(q,{...s,id:"extra",durationFrames:20});
 assert.equal(compileTimeline(r).totalFrames,180);assert.equal(r.scenes.at(-1).durationFrames,20);
 const moved=editScene(r,s.id,{type:"move-to",targetId:"extra"});assert.equal(moved.scenes.at(-1).id,s.id);assert.equal(frameAt(compileTimeline(moved),moved.cover.frame).sceneId,s.id);
});
test("same-type medium exchange protects timing, audio and originals; motion regeneration protects overrides",()=>{
 const p=generateDrafts(base())[0].project,[a,b,v]=p.scenes;
 const swapped=editScene(p,a.id,{type:"replace",slot:0,mediaId:"b"});assert.deepEqual(swapped.media,p.media);assert.equal(swapped.scenes[0].mediaRefs[0],"b");assert.ok(swapped.scenes[0].manualOverrides.includes("media"));assert.equal(swapped.scenes[0].durationFrames,a.durationFrames);
 assert.throws(()=>editScene(p,a.id,{type:"replace",slot:0,mediaId:"v"}));
 const protectedProject=normalizeProject({...p,scenes:[{...a,locked:true},{...b,manualOverrides:["motion"]},v]});assert.equal(regenerateMotion(protectedProject).changed,0);
 const one=regenerateMotion(p,b.id);assert.equal(one.changed,1);assert.deepEqual(one.project.scenes[0],a);assert.deepEqual(one.project.scenes[2],v);assert.deepEqual({...one.project.scenes[1],motion:b.motion},b);assert.deepEqual(one,regenerateMotion(p,b.id));
});

test("transition regeneration preserves manual fields, media, cover, fixed timing and locked boundaries",()=>{
 const p=generateDrafts(base([image("a"),image("b"),image("c"),image("d"),video("v"),image("e")]),{targetFrames:300})[0].project;
 const [a,b,c,d,v,f]=p.scenes,q=normalizeProject({...p,timingMode:"fixed",fixedFrames:300,scenes:[a,{...b,manualOverrides:["transition"]},{...c,locked:true},d,v,f]});
 const result=regenerateTransitions(q);assert.equal(result.changed,1);assert.deepEqual(result.project.scenes.slice(1),q.scenes.slice(1));assert.notEqual(result.project.scenes[0].transitionOut.type,a.transitionOut.type);
 assert.deepEqual({...result.project.scenes[0],transitionOut:a.transitionOut},a);assert.deepEqual(result.project.cover,q.cover);assert.deepEqual(result.project.media,q.media);assert.equal(result.project.fixedFrames,300);
 assert.equal(regenerateTransitions(q,b.id).changed,0);assert.equal(regenerateTransitions(q,d.id).changed,0);
 const both=regenerateStaging(q,a.id);assert.equal(both.motions,1);assert.equal(both.transitions,1);assert.deepEqual(both.project.scenes.slice(1),q.scenes.slice(1));assert.deepEqual({...both.project.scenes[0],motion:a.motion,transitionOut:a.transitionOut},a);
});
test("disabled neighbors are skipped; locked incoming boundary and incompatible parallax are protected",()=>{
 const p=generateDrafts(base([image("a"),image("b"),image("c")]),{targetFrames:120})[0].project,[a,b,c]=p.scenes;
 const q=normalizeProject({...p,scenes:[a,{...b,enabled:false},{...c,locked:true}]});assert.equal(regenerateTransitions(q).changed,0);
 const cinema=normalizeProject({...p,template:{id:"cinematic-parallax",version:2},scenes:p.scenes.map(s=>({...s,layout:{type:"contain",focusX:.5,focusY:.5,zoom:1.5}}))});
 assert.equal(regenerateMotion(cinema).changed,0);
});

test("pre-draft source order and template selection preserve media IDs and reject existing scenes",async()=>{
 const {reorderDraftMedia,selectDraftTemplate}=await import("../public/reels/engine/edit.js");
 const p=base([image("a"),image("b"),image("c")]),q=reorderDraftMedia(p,"c","a");
 assert.deepEqual(q.media.map(m=>m.id),["c","a","b"]);assert.deepEqual(q.media[0],p.media[2]);assert.equal(q.seed,p.seed);
 const r=selectDraftTemplate(q,"documentary");assert.equal(r.template.id,"documentary");assert.deepEqual(r.media,q.media);
 const draft=generateDrafts(r,{targetFrames:90})[0].project;assert.deepEqual(draft.scenes.flatMap(s=>s.mediaRefs),["c","a","b"]);
 assert.throws(()=>reorderDraftMedia(draft,"a","b"));assert.throws(()=>selectDraftTemplate(draft,"dynamic-sports"));assert.throws(()=>reorderDraftMedia(q,"absent","a"));
});
