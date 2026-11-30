import test from "node:test";import assert from "node:assert/strict";
import {createProject,createScene,normalizeProject,DEFAULT_AUDIO} from "../public/reels/engine/project.js";
import {editScene,setTiming} from "../public/reels/engine/edit.js";
import {audioPlan,audioGain,copyResampled} from "../public/reels/engine/audio-core.js";
const image={id:"p",storageKey:"x/p",kind:"image",mime:"image/png",bytes:100,width:640,height:480,sourceFrames:null,hasAudio:false};
const video={...image,id:"v",storageKey:"x/v",kind:"video",mime:"video/mp4",sourceFrames:120,hasAudio:true};
const s=createScene({sceneId:"s",mediaId:"p",durationFrames:30}),v=createScene({sceneId:"v1",mediaId:"v",durationFrames:60,trim:{startFrame:0,endFrameExclusive:60}});
const base=()=>normalizeProject({...createProject({projectId:"x"}),media:[image,video],scenes:[s,v,{...s,id:"s2"},{...v,id:"v2"}],cover:{type:"frame",frame:0}});
const edit=(p,id,settings)=>editScene(p,id,{type:"settings",durationFrames:60,layout:"contain",motionType:"none",direction:"none",intensity:1,...settings});
test("trim endpoints, default muted, additive canonical audio settings and override protection",()=>{
 const p=base();assert.equal(audioPlan(p).entries.length,0);
 const q=edit(p,"v1",{trimStart:30,originalAudioEnabled:true,audioSettings:{volume:.5,fadeInFrames:2,fadeOutFrames:4}});
 assert.deepEqual(q.scenes[1].trim,{startFrame:30,endFrameExclusive:90});assert.equal(q.scenes[1].originalAudioEnabled,true);assert.deepEqual(q.scenes[1].manualOverrides,["trim","audio"]);assert.deepEqual(q.media,p.media);
 assert.throws(()=>edit(p,"v1",{trimStart:61}));assert.throws(()=>edit(p,"v1",{trimStart:-1}));
 assert.throws(()=>edit(p,"v1",{audioSettings:{...DEFAULT_AUDIO,volume:2}}));
 assert.throws(()=>normalizeProject({...p,scenes:[{...s,originalAudioEnabled:true}]}));
 const defaults=edit(p,"v1",{originalAudioEnabled:true,audioSettings:DEFAULT_AUDIO});assert.equal(defaults.scenes[1].audioSettings,undefined);
});
test("exact audio timeline skips disabled and muted scenes; fixed timing protects trim",()=>{
 let p=edit(base(),"v1",{trimStart:30,originalAudioEnabled:true});p=edit(p,"v2",{trimStart:15,originalAudioEnabled:true});
 let a=audioPlan(p);assert.equal(a.length,288000);assert.deepEqual(a.entries.map(e=>[e.sourceStartFrame,e.sourceEndFrameExclusive,e.offset,e.length]),[[30,90,48000,96000],[15,75,192000,96000]]);
 p=editScene(p,"v2",{type:"toggle"});a=audioPlan(p);assert.equal(a.length,192000);assert.equal(a.entries.length,1);
 const fixed=setTiming(p,"fixed",150);assert.deepEqual(fixed.scenes[1].trim,{startFrame:30,endFrameExclusive:90});assert.equal(audioPlan(fixed).length,240000);
});
test("PCM resampling has exact clip boundaries, silence, stereo mapping and independent fades",()=>{
 const e={offset:1600,length:48000,volume:.5,fadeInFrames:0,fadeOutFrames:0},planes=[new Float32Array(51200),new Float32Array(51200)];
 const mono=new Float32Array(44100).fill(.8);assert.equal(copyResampled(planes,[mono],44100,1,1,e),48000);
 assert.equal(planes[0][1599],0);assert.ok(Math.abs(planes[0][1600]-.4)<1e-6);assert.equal(planes[0][49599],planes[1][49599]);assert.equal(planes[1][49600],0);
 const f={offset:0,length:3200,volume:1,fadeInFrames:1,fadeOutFrames:1};assert.equal(audioGain(0,f),0);assert.equal(audioGain(800,f),.5);assert.equal(audioGain(3199,f),0);
 const out=[new Float32Array(3200),new Float32Array(3200)],l=new Float32Array(2400).fill(.5),r=new Float32Array(2400).fill(-.25);
 assert.equal(copyResampled(out,[l,r],48000,0,1/30,{...f,fadeInFrames:0,fadeOutFrames:0}),800);assert.equal(out[0][0],.5);assert.equal(out[1][799],-.25);assert.equal(out[1][800],0);
});
