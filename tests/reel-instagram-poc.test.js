import test from "node:test";import assert from "node:assert/strict";
import {DURATIONS,ZONES,within,frameState,containerFlags} from "../public/reel-poc/instagram/reference-core.js";
test("reference lengths have exact integer frame endpoints",()=>{for(const s of DURATIONS){assert.equal(frameState(0,s).frames,s*30);assert.equal(frameState(s*30-1,s).frame,s*30-1);assert.throws(()=>frameState(s*30,s));}});
test("safe zone bounds and independent cover text reserve",()=>{for(const z of Object.values(ZONES)){assert.ok(within(z,{x:0,y:0,w:1080,h:1920}));assert.ok(within({x:100,y:480,w:880,h:730},z));}assert.equal(within({x:0,y:0,w:100,h:100},ZONES.reel),false);});
function box(t,...children){const data=Buffer.concat(children),h=Buffer.alloc(8);h.writeUInt32BE(8+data.length);h.write(t,4);return Buffer.concat([h,data]);}
const array=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
test("container warning flags moov ordering and nested edit list",()=>{assert.deepEqual(containerFlags(array(Buffer.concat([box("ftyp"),box("moov",box("trak",box("edts",box("elst")))),box("mdat")]))),{moovBeforeMdat:true,editList:true});assert.deepEqual(containerFlags(array(Buffer.concat([box("ftyp"),box("mdat"),box("moov")]))),{moovBeforeMdat:false,editList:false});assert.throws(()=>containerFlags(new ArrayBuffer(4)));});
