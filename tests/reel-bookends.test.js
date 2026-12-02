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
function bookendCanvasProbe(calls){
 return {font:"",globalAlpha:1,save(){},restore(){},
  fillRect(...a){calls.push(["rect",...a]);},
  fillText(v,...a){calls.push(["fill",v,this.font,...a]);},
  strokeText(v,...a){calls.push(["stroke",v,this.font,...a]);},
  drawImage(){calls.push(["logo"]);},
  measureText(v){return {width:v.length*(Number(this.font.match(/(\\d+)px/)?.[1])||60)*.55};}
 };
}
test("intro draws only the editable Edo headline over the original SG background, without a blue panel or fixed captions",()=>{
 const calls=[],ctx=bookendCanvasProbe(calls),customTitle="TORFESTIVAL IN DER PESTALOZZISCHULE";
 drawBookendScene(ctx,{kind:"intro",text:customTitle,phase:.5,logo:{naturalWidth:300,naturalHeight:300}});
 const rects=calls.filter(v=>v[0]==="rect"),copy=calls.filter(v=>v[0]==="fill").map(v=>v[1]);
 assert.deepEqual(rects,[["rect",120,433,650,9]],"intro keeps the existing red brand line but never paints a title panel or rail");
 assert.ok(calls.some(v=>v[0]==="logo"),"SG logo remains visible");
 assert.ok(copy.includes("SG HANDBALL NEUMÜNSTER"),"existing SG header remains visible");
 assert.ok(!copy.some(v=>["SPIELTAG · SGHNMS","HANDBALL AUS NEUMÜNSTER","HANDBALL · SGHNMS"].includes(v)),"intro has no uneditable secondary captions");
 const headline=calls.filter(v=>v[0]==="stroke"&&v[2].includes("SGHNMS Edo"));
 assert.ok(headline.length,"headline must use the Edo font");
 assert.equal(headline.map(v=>v[1]).join(" "),customTitle,"intro must render the user-selected headline");
 assert.ok(headline.every(v=>v[3]===120),"headline aligns to the SG grid directly on the existing background");
});
test("outro keeps its previous title panel, rail and existing editorial captions",()=>{
 const calls=[],ctx=bookendCanvasProbe(calls);
 drawBookendScene(ctx,{kind:"outro",text:"DANKE FÜRS ZUSCHAUEN",phase:.5,logo:{naturalWidth:300,naturalHeight:300}});
 assert.ok(calls.some(v=>v[0]==="rect"&&v[1]===120&&v[2]===640&&v[3]===840&&v[4]===600),"outro retains the panel");
 assert.ok(calls.some(v=>v[0]==="rect"&&v[1]===120&&v[2]===640&&v[3]===13&&v[4]===600),"outro retains the red panel rail");
 assert.ok(calls.some(v=>v[0]==="logo"),"outro retains SG logo");
 assert.ok(calls.some(v=>v[0]==="fill"&&v[1]==="HANDBALL · SGHNMS"),"outro label stays unchanged");
 assert.ok(calls.some(v=>v[0]==="fill"&&v[1]==="HANDBALL AUS NEUMÜNSTER"),"outro footer stays unchanged");
 assert.ok(calls.some(v=>v[0]==="stroke"&&v[2].includes("SGHNMS Edo")),"outro still uses Edo");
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
