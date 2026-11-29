import test from "node:test";
import assert from "node:assert/strict";
import {fileBrands,identifyFile,sampleTimes} from "../public/reel-poc/compat/compat-core.js";
function ftyp(major,...compatible){const b=Buffer.alloc(16+4*compatible.length);b.writeUInt32BE(b.length);b.write("ftyp",4);b.write(major,8);compatible.forEach((v,i)=>b.write(v,16+4*i));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}
test("HEIC and QuickTime file brands are distinct from filename",()=>{const h=fileBrands(ftyp("mif1","heic"));assert.equal(identifyFile(h,"jpg"),"HEIC/HEIF (HEVC)");assert.equal(identifyFile(fileBrands(ftyp("qt  ")),"mp4"),"QuickTime/MOV");assert.equal(identifyFile(fileBrands(ftyp("avif")),"heic"),"AVIF");});
test("bounded header rejects truncated and invalid boxes",()=>{assert.equal(fileBrands(ftyp("heic").slice(0,12)),null);assert.equal(fileBrands(new ArrayBuffer(8)),null);assert.equal(identifyFile(null,"heic"),"HEIC (Dateiendung, nicht verifiziert)");});
test("video probes use actual track range including negative starts",()=>{assert.deepEqual(sampleTimes(-1,9),[-1,4,8]);assert.throws(()=>sampleTimes(1,1));assert.throws(()=>sampleTimes(NaN,3));});
