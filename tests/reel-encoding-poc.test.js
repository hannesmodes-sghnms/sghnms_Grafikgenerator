import test from "node:test";
import assert from "node:assert/strict";
import {flagEnabled,frameTime,inspectMp4,FRAMES} from "../public/reel-poc/encoding/core.js";
test("strict opt-in",()=>{for(const s of ["","?reel=false","?reel=1","?reel=true&reel=false","?reel=TRUE"])assert.equal(flagEnabled(s),false);assert.equal(flagEnabled("?reel=true"),true);});
test("450 frames span 15 seconds",()=>{assert.equal(FRAMES,450);assert.equal(frameTime(FRAMES),15000000);for(let i=0;i<FRAMES;i++)assert.ok(frameTime(i+1)>frameTime(i));});
const box=(type,...parts)=>{const p=Buffer.concat(parts),b=Buffer.alloc(8);b.writeUInt32BE(p.length+8);b.write(type,4,"ascii");return Buffer.concat([b,p]);};
function mp4(codec){const h=Buffer.alloc(8);h.writeUInt32BE(1,4);return Buffer.concat([box("ftyp",Buffer.from("isom")),box("moov",box("trak",box("mdia",box("minf",box("stbl",box("stsd",h,box(codec))))))),box("mdat",Buffer.from([1]))]);}
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
test("sample entries distinguish actual codecs",()=>{assert.deepEqual(inspectMp4(ab(mp4("hvc1"))).videoCodecs,["hvc1"]);assert.deepEqual(inspectMp4(ab(mp4("avc1"))).videoCodecs,["avc1"]);});
test("reject non MP4 and truncated boxes",()=>{assert.throws(()=>inspectMp4(ab(Buffer.from("not an mp4"))));assert.throws(()=>inspectMp4(ab(mp4("avc1").subarray(0,-1))));});

import {expectedFramesMatch,assessTrack} from "../public/reel-poc/encoding/deterministic-core.js";
test("deterministic timestamps detect gaps and duplicates",()=>{
  const times=Array.from({length:450},(_,i)=>i/30);
  assert.equal(expectedFramesMatch(times,30,450),true);
  assert.equal(expectedFramesMatch([...times].reverse(),30,450),true);
  assert.equal(expectedFramesMatch(times.slice(1),30,450),false);
  const bad=[...times];bad[10]=bad[9];
  assert.equal(expectedFramesMatch(bad,30,450),false);
});
test("track validation requires actual codec, size, duration, count and timing",()=>{
  const target={width:1080,height:1920,fps:30,seconds:15};
  const track={codec:"hevc",width:1080,height:1920,duration:15,packetCount:450,averagePacketRate:30,timestampsMatch:true};
  assert.equal(assessTrack(track,"hevc",target),true);
  for(const patch of [{codec:"avc"},{width:720},{duration:14.5},{packetCount:449},{averagePacketRate:29},{timestampsMatch:false}])assert.equal(assessTrack({...track,...patch},"hevc",target),false);
});

import {fitRect,photoScene,reducedDimensions} from "../public/reel-poc/encoding/photo-core.js";
test("photo contain keeps the whole landscape image",()=>{
  assert.deepEqual(fitRect(1920,1080,1080,1920,"contain"),{x:0,y:656.25,w:1080,h:607.5});
});
test("photo pan covers frame from left to right",()=>{
  const left=fitRect(1920,1080,1080,1920,"cover",0),right=fitRect(1920,1080,1080,1920,"cover",1);
  assert.equal(left.x,0);assert.ok(right.x<0);assert.ok(Math.abs(right.x+right.w-1080)<1e-8);
});
test("five 90-frame scenes and bounded image size",()=>{
  assert.deepEqual(photoScene(0),{scene:0,progress:0});
  assert.deepEqual(photoScene(89),{scene:0,progress:1});
  assert.deepEqual(photoScene(90),{scene:1,progress:0});
  assert.deepEqual(photoScene(449),{scene:4,progress:1});
  assert.throws(()=>photoScene(450));
  assert.deepEqual(reducedDimensions(6000,4000),{width:2400,height:1600});
  assert.deepEqual(reducedDimensions(800,600),{width:800,height:600});
});

import {exportTiming} from "../public/reel-poc/encoding/deterministic-core.js";
test("duration controls exact deterministic frame counts",()=>{for(const seconds of [2,3,5,8,15,90]){const {frames}=exportTiming(seconds,30);assert.equal(frames,seconds*30);assert.equal(expectedFramesMatch(Array.from({length:frames},(_,i)=>i/30),30,frames),true);assert.equal(assessTrack({codec:"hevc",width:1080,height:1920,duration:seconds,packetCount:frames,averagePacketRate:30,timestampsMatch:true},"hevc",{width:1080,height:1920,fps:30,seconds}),true);}assert.equal(exportTiming().frames,450);for(const seconds of [0,91,NaN,1.01])assert.throws(()=>exportTiming(seconds,30));});
