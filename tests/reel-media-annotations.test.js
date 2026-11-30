import test from "node:test";import assert from "node:assert/strict";
import {createProject,normalizeProject,setMediaAnnotation,mediaAnnotationText,encodeProject,decodeProject} from "../public/reels/engine/project.js";
import {generateDrafts} from "../public/reels/engine/drafts.js";
import {recordHistory,moveHistory} from "../public/reels/engine/history.js";
import {makePreset} from "../public/reels/engine/presets.js";
const img=id=>({id,storageKey:"p/"+id,kind:"image",mime:"image/png",bytes:100,width:1600,height:900,sourceFrames:null,hasAudio:false});
const base=()=>normalizeProject({...createProject({projectId:"p"}),media:["a","b"].map(img)});
test("optional medium annotations remain independent of original bytes, order, drafts and presets",()=>{
 const p=base(),q=setMediaAnnotation(p,"a",{team:" WJE 2 ",caption:" Spieltag "});assert.deepEqual(q.media,p.media);assert.equal(mediaAnnotationText(q,"a"),"WJE 2\nSpieltag");assert.equal(mediaAnnotationText(q,"b"),"");assert.deepEqual(decodeProject(encodeProject(q)),q);
 const d=generateDrafts(q,{targetFrames:60})[0].project;assert.deepEqual(d.mediaAnnotations,q.mediaAnnotations);assert.ok(d.scenes.every(s=>!s.textOverlays.length));assert.equal(makePreset(q,{id:"local",name:"Test",updatedAt:1}).config.mediaAnnotations,undefined);
 assert.throws(()=>setMediaAnnotation(p,"missing",{team:"",caption:"A"}));assert.throws(()=>setMediaAnnotation(p,"a",{team:"",caption:"a".repeat(301)}));assert.throws(()=>normalizeProject({...q,mediaAnnotations:[...q.mediaAnnotations,...q.mediaAnnotations]}));assert.throws(()=>normalizeProject({...q,media:[p.media[1]]}));
});
test("annotations undo and redo without changing originals; empty and explicit removal canonicalize",()=>{
 const p=base(),q=setMediaAnnotation(p,"a",{team:"WJE",caption:"Goal"}),h=recordHistory(p,q,null);assert.equal(h.past[0].label,"Medienbeschriftung");const undone=moveHistory(q,h,"undo");assert.deepEqual(undone.project,p);assert.deepEqual(moveHistory(p,undone.history,"redo").project,q);
 assert.deepEqual(setMediaAnnotation(q,"a",{team:" ",caption:" "}),p);assert.deepEqual(setMediaAnnotation(q,"a",null),p);const cleaned=setMediaAnnotation(q,"a",null);assert.doesNotThrow(()=>normalizeProject({...cleaned,media:[p.media[1]]}));
});
