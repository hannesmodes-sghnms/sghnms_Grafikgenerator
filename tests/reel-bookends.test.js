import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {createProject,createScene,normalizeProject,encodeProject,decodeProject,MAX_FRAMES,FPS} from "../public/reels/engine/project.js";
import {compileTimeline,frameAt} from "../public/reels/engine/timeline.js";
import {editScene} from "../public/reels/engine/edit.js";
import {audioPlan,SAMPLES_PER_FRAME} from "../public/reels/engine/audio-core.js";
import {assertRenderable} from "../public/reels/engine/render.js";
import {drawBookendScene} from "../public/reels/engine/design.js";
const photo={id:"photo",storageKey:"p/photo",kind:"image",mime:"image/jpeg",bytes:100,width:1200,height:800,sourceFrames:null,hasAudio:false};
const video={id:"clip",storageKey:"p/clip",kind:"video",mime:"video/mp4",bytes:200,width:1920,height:1080,sourceFrames:180,hasAudio:true};
const intro={text:"SPIELTAG",frames:60},outro={text:"SG HANDBALL NEUMÜNSTER",frames:75};
const base=()=>normalizeProject({...createProject({projectId:"p"}),media:[photo,video],scenes:[createScene({sceneId:"a",mediaId:"photo",durationFrames:90}),createScene({sceneId:"b",mediaId:"clip",durationFrames:60,trim:{startFrame:0,endFrameExclusive:60}})],bookends:{intro,outro},cover:{type:"frame",frame:100}});
test("intro and outro are separate full-frame entries, never counted inside first and last scene",()=>{
 const p=base(),t=compileTimeline(p);
 assert.deepEqual(t.entries.map(e=>[e.sceneId,e.startFrame,e.endFrameExclusive]),[
  ["__bookend:intro",0,60],["a",60,150],["b",150,210],["__bookend:outro",210,285]
 ]);
 assert.equal(t.totalFrames,285);assert.equal(t.durationSeconds,9.5);
 assert.equal(frameAt(t,0).bookend,"intro");assert.equal(frameAt(t,59).bookend,"intro");
 assert.equal(frameAt(t,60).sceneId,"a");assert.equal(frameAt(t,149).sceneId,"a");
 assert.equal(frameAt(t,150).sceneId,"b");assert.equal(frameAt(t,209).sceneId,"b");
 assert.equal(frameAt(t,210).bookend,"outro");assert.equal(frameAt(t,284).bookend,"outro");
 assert.equal(frameAt(t,150).sourceFrame,0);
 assert.deepEqual(decodeProject(encodeProject(p)),p);
 assert.equal(assertRenderable(p,{exporting:true}).timeline.totalFrames,285);
});
test("video audio starts after the separate intro and retains original content duration",()=>{
 const p=base(),scenes=p.scenes.map(s=>s.id==="b"?{...s,originalAudioEnabled:true}:s),audio=audioPlan({...p,scenes});
 assert.equal(audio.entries.length,1);
 assert.equal(audio.entries[0].offset,150*SAMPLES_PER_FRAME);
 assert.equal(audio.entries[0].length,60*SAMPLES_PER_FRAME);
 assert.equal(audio.length,285*SAMPLES_PER_FRAME);
});
test("cover stays on chosen photo when media scenes move between bookends",()=>{
 const p=base(),after=editScene(p,"a",{type:"move",delta:1}),t=compileTimeline(after);
 assert.deepEqual(t.entries.map(e=>e.sceneId),["__bookend:intro","b","a","__bookend:outro"]);
 assert.equal(after.cover.frame,160,"40th frame of photo remains cover after reorder");
 assert.equal(frameAt(t,after.cover.frame).sceneId,"a");
 assert.equal(frameAt(t,after.cover.frame).localFrame,40);
});
test("bookend intervals honor 90s total and preserve older stored short title cards",()=>{
 const p=base();
 assert.ok(normalizeProject({...p,bookends:{intro:{text:"Altes Intro",frames:6}}}).bookends.intro);
 const tooLong=createScene({sceneId:"large",mediaId:"photo",durationFrames:MAX_FRAMES-90});
 assert.throws(()=>normalizeProject({...p,scenes:[tooLong],bookends:{intro,outro},cover:{type:"frame",frame:60}}),/90 Sekunden/);
 assert.equal(compileTimeline(createProject({projectId:"blank"})).totalFrames,0);
 assert.equal(FPS,30);
});
test("Edo headline, SG logo and red title rail are aligned in both layouts",()=>{
 for(const kind of ["intro","outro"]){
  const calls=[],ctx={font:"",globalAlpha:1,save(){},restore(){},fillRect(...a){calls.push(["rect",...a]);},fillText(v,...a){calls.push(["fill",v,this.font,...a]);},strokeText(v,...a){calls.push(["stroke",v,this.font,...a]);},drawImage(){calls.push(["logo"])},measureText(v){return {width:v.length*(Number(this.font.match(/(\\d+)px/)?.[1])||60)*.55}}};
  drawBookendScene(ctx,{kind,text:kind==="intro"?"MJC 2 GEGEN DITHMARSCHEN SÜD":"DANKE FÜRS ZUSCHAUEN",phase:.5,logo:{naturalWidth:300,naturalHeight:300}});
  assert.ok(calls.some(v=>v[0]==="stroke"&&v[2].includes("SGHNMS Edo")),kind+" must use Edo");
  assert.ok(calls.some(v=>v[0]==="logo"),kind+" must retain the SG logo");
  assert.ok(calls.some(v=>v[0]==="rect"&&v[1]===120&&v[2]===640&&v[3]===13&&v[4]===600),"red rail must align with title panel");
  assert.ok(calls.some(v=>v[0]==="fill"&&v[1]==="SG HANDBALL NEUMÜNSTER"),"consistent header");
 }
});
test("UI expresses intro/outro durations in seconds rather than frames",async()=>{
 const html=await fs.readFile(new URL("../public/reels/index.html",import.meta.url),"utf8");
 const app=await fs.readFile(new URL("../public/reels/app.js",import.meta.url),"utf8");
 for(const id of ["intro-seconds","outro-seconds"])assert.ok(html.includes('id="'+id+'"'));
 for(const old of ["intro-frames","outro-frames"])assert.ok(!html.includes('id="'+old+'"'));
 assert.ok(html.includes('Intro-Dauer (Sekunden)')&&html.includes('Outro-Dauer (Sekunden)'));
 assert.ok(app.includes('secondsToFrames($(k+"-seconds").value'));
 assert.ok(app.includes('String((p.bookends?.[k]?.frames??(k==="intro"?60:75))/FPS)'),"new projects must display valid 2.0s/2.5s defaults, not NaN");
 assert.ok(!html.includes('id="intro-seconds" type="number" min="0.2" max="6" step="0.1" value="2" required'));
 assert.ok(!html.includes('id="outro-seconds" type="number" min="0.2" max="6" step="0.1" value="2.5" required'));
 assert.ok(html.includes('id="intro-enabled"')&&html.includes('id="outro-enabled"'),"both bookends remain independently optional");
 assert.ok(app.includes('if(p.bookends?.intro)item(')&&app.includes('if(p.bookends?.outro)item('));
});
