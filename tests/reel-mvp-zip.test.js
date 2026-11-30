import test from "node:test";
import assert from "node:assert/strict";
import {makeZip,readZip,crc32,isZip} from "../public/reels/media/zip.js";
import {deflateRawSync} from "node:zlib";
test("ZIP stored roundtrip, order, bytes and CRC",async()=>{
 const entries=[{name:"sub/ä.png",blob:new Blob(["abc"])},{name:"reel.mp4",blob:new Blob(["12345"])}];
 const z=await makeZip(entries);assert.equal(await isZip(z),true);assert.equal(crc32(new TextEncoder().encode("123456789")),0xcbf43926);
 const r=await readZip(z);assert.deepEqual(r.map(e=>e.name),entries.map(e=>e.name));assert.equal(await (await r[0].extract()).text(),"abc");assert.equal(await (await r[1].extract()).text(),"12345");
 const bytes=new Uint8Array(await z.arrayBuffer());bytes[30+new TextEncoder().encode(entries[0].name).length]^=1;await assert.rejects(async()=> (await readZip(new Blob([bytes])))[0].extract(),/CRC/);
 await assert.rejects(()=>readZip(new Blob([bytes.slice(0,-1)])),/Endverzeichnis/);
 await assert.rejects(()=>makeZip([{name:"../unsafe",blob:new Blob(["x"])}]),/Ungültig/);
});
test("ZIP reads external raw deflate and bounds output",async()=>{
 const original=new TextEncoder().encode("deflate ".repeat(100)),compressed=deflateRawSync(original),name=new TextEncoder().encode("a.txt");
 const h=new Uint8Array(30+name.length),c=new Uint8Array(46+name.length),e=new Uint8Array(22),a=new DataView(h.buffer),b=new DataView(c.buffer),d=new DataView(e.buffer);
 a.setUint32(0,0x04034b50,true);a.setUint16(8,8,true);a.setUint32(14,crc32(original),true);a.setUint32(18,compressed.length,true);a.setUint32(22,original.length,true);a.setUint16(26,name.length,true);h.set(name,30);
 b.setUint32(0,0x02014b50,true);b.setUint16(10,8,true);b.setUint32(16,crc32(original),true);b.setUint32(20,compressed.length,true);b.setUint32(24,original.length,true);b.setUint16(28,name.length,true);c.set(name,46);
 d.setUint32(0,0x06054b50,true);d.setUint16(8,1,true);d.setUint16(10,1,true);d.setUint32(12,c.length,true);d.setUint32(16,h.length+compressed.length,true);
 const get=async()=> (await readZip(new Blob([h,compressed,c,e])))[0].extract();
 assert.deepEqual(new Uint8Array(await (await get()).arrayBuffer()),original);
 b.setUint32(24,1,true);await assert.rejects(get,/Länge überschritten/);
});
