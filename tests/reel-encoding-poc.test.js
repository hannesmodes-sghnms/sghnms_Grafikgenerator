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
