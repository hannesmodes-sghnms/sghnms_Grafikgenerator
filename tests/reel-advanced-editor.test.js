import test from "node:test";import assert from "node:assert/strict";
import {createProject,createScene,normalizeProject} from "../public/reels/engine/project.js";
import {recordHistory,moveHistory,HISTORY_LIMIT,readHistory} from "../public/reels/engine/history.js";
import {clearScenes,editScenes,setTiming} from "../public/reels/engine/edit.js";
import {photoSettings} from "../public/reels/engine/photo.js";
const image=id=>({id,storageKey:"p/"+id,kind:"image",mime:"image/png",bytes:100,width:1600,height:900,sourceFrames:null,hasAudio:false});
const base=()=>normalizeProject({...createProject({projectId:"p"}),media:["a","b","c"].map(image),scenes:["a","b","c"].map(id=>createScene({sceneId:"s"+id,mediaId:id,durationFrames:60})),cover:{type:"frame",frame:0}});
test("metadata undo/redo restores exact project and supports multi-step jump",()=>{
 const a=base(),b=normalizeProject({...a,title:"B"}),c=editScenes(b,["sa","sb"],{type:"duration",frames:50});
 const h=recordHistory(b,c,recordHistory(a,b,null));assert.equal(h.past.length,2);
 const undo=moveHistory(c,h,"undo",2);assert.deepEqual(undo.project,a);assert.equal(undo.history.future.length,2);
 const redo=moveHistory(undo.project,undo.history,"redo",2);assert.deepEqual(redo.project,c);assert.deepEqual(redo.history,h);
 const branch=recordHistory(a,{...a,title:"New"},undo.history);assert.equal(branch.future.length,0);assert.equal(branch.past.length,1);
 assert.deepEqual(recordHistory(c,c,h),h);assert.throws(()=>moveHistory(a,h,"redo"));
});
test("history bounded, immutable, resets on binary membership changes and rejects cross-project snapshots",()=>{
 let p=base(),h=null;for(let i=0;i<35;i++){const q={...p,title:"Edit "+i};h=recordHistory(p,q,h);p=q;}
 assert.equal(h.past.length,HISTORY_LIMIT);assert.equal(h.future.length,0);assert.deepEqual(readHistory(h),h);
 const added={...p,media:[...p.media,image("d")]};assert.deepEqual(recordHistory(p,added,h),{past:[],future:[]});
 const fake={past:[{label:"wrong",project:JSON.stringify(createProject({projectId:"other"}))}],future:[]};assert.throws(()=>moveHistory(p,fake,"undo"),/Originalmedien/);
 const copy=JSON.stringify(h);moveHistory(p,h,"undo");assert.equal(JSON.stringify(h),copy);
});
test("atomic duration rebalance protects selection, locked scenes and fixed length",()=>{
 const p=setTiming(base(),"fixed",180),q=editScenes(p,["sa","sb"],{type:"duration",frames:50});
 assert.deepEqual(q.scenes.map(s=>s.durationFrames),[50,50,80]);assert.equal(q.fixedFrames,180);assert.ok(q.scenes[0].manualOverrides.includes("duration"));
 const locked=normalizeProject({...p,scenes:p.scenes.map(s=>s.id==="sc"?{...s,locked:true}:s)}),before=JSON.stringify(locked);
 assert.throws(()=>editScenes(locked,["sa","sb"],{type:"duration",frames:50}),/Feste Gesamtlänge/);assert.throws(()=>editScenes(locked,["sc"],{type:"transition",transition:"slide"}),/Gesperrte/);assert.equal(JSON.stringify(locked),before);
});
test("batch motion, transition and photo corrections preserve nonselected media and prevent shared-photo side effects",()=>{
 const p=base(),q=editScenes(p,["sa","sb"],{type:"motion",motion:{type:"zoom",direction:"in",intensity:.5}});
 assert.equal(q.scenes[0].motion.type,"zoom");assert.deepEqual(q.scenes[2],p.scenes[2]);assert.ok(q.scenes[1].manualOverrides.includes("motion"));
 const r=editScenes(q,["sa","sb"],{type:"transition",transition:"slide"});assert.equal(r.scenes[1].transitionOut.type,"slide");
 const settings={brightness:.3,contrast:0,saturation:0,sharpness:0},s=editScenes(r,["sa","sb"],{type:"photo",settings});assert.deepEqual(photoSettings(s,"a"),settings);assert.equal(photoSettings(s,"c").brightness,0);
 const shared=normalizeProject({...p,scenes:[...p.scenes,createScene({sceneId:"repeat",mediaId:"a",durationFrames:10})]});assert.throws(()=>editScenes(shared,["sa"],{type:"photo",settings}),/nicht ausgewählten/);
 assert.equal(photoSettings(editScenes(shared,["sa","repeat"],{type:"photo",settings}),"a").brightness,.3);
});

test("clear entire timeline atomically and retain media, with exact undo and redo",()=>{
 const p=normalizeProject({...setTiming(base(),"fixed",180),bookends:{intro:{text:"INTRO",frames:60},outro:{text:"OUTRO",frames:75}},scenes:base().scenes.map((s,i)=>i===0?{...s,locked:true}:s),cover:{type:"designed",frame:60,overlays:[{id:"cover-title",text:"Titel",font:"Edo",x:.5,y:.5,size:.12,fill:"#FFFFFF",stroke:"#000000",wrap:true}]}});
 const q=clearScenes(p);assert.deepEqual(q.media,p.media);assert.equal(q.dataSnapshot,p.dataSnapshot);assert.equal(q.scenes.length,0);assert.equal(q.bookends,undefined);assert.equal(q.timingMode,"flexible");assert.equal(q.fixedFrames,null);assert.deepEqual(q.cover,{type:"frame",frame:null});
 const h=recordHistory(p,q,null),undo=moveHistory(q,h,"undo");assert.deepEqual(undo.project,p);assert.deepEqual(moveHistory(undo.project,undo.history,"redo").project,q);
});
