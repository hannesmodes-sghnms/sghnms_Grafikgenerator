import test from "node:test";import assert from "node:assert/strict";
import {projectRecord,projectBytes,sceneCount,SCHEMA,CACHE_PREFIX,DB_NAME} from "../public/reel-poc/offline/offline-core.js";
const p={schema:SCHEMA,id:"a",title:"Test",photo:new Blob(["x"]),depth:null,mode:"slide",strength:100,snapshot:null};
test("isolated namespaces and local blob project",()=>{const r=projectRecord({...p,unwanted:"drop"});assert.equal(r.unwanted,undefined);assert.equal(projectBytes(r),1);assert.equal(sceneCount(r),1);assert.ok(!CACHE_PREFIX.startsWith("sghnms-generator-"));assert.ok(DB_NAME.startsWith("sghnms-reel-"));});
test("reject invalid schema, missing media and invalid motion",()=>{for(const x of [{...p,schema:2},{...p,photo:null},{...p,strength:101},{...p,mode:"unknown"}])assert.throws(()=>projectRecord(x));});
test("snapshot whitelist keeps only team result fields",()=>{const r=projectRecord({...p,snapshot:{generatedAt:"2026-11-29T00:00:00Z",match:{id:"1",date:"2026-11-29",team:"SG",opponent:"Gegner",competition:"Liga",home:true,own:2,other:1,players:["discard"]}}});assert.equal(r.snapshot.match.players,undefined);assert.equal(sceneCount(r),2);});

import {makeBackup,readBackup,MAX_BACKUP_BYTES} from "../public/reel-poc/offline/backup.js";
test("binary backup roundtrip preserves media bytes and uses fresh ID",async()=>{
 const original={...p,photo:new Blob([new Uint8Array([0,255,1])],{type:"image/jpeg"}),depth:new Blob(["depth"],{type:"image/png"}),mode:"dolly",strength:37,snapshot:{generatedAt:"2026-11-29T00:00:00Z",match:{id:"1",date:"2026-11-29",team:"SG",opponent:"Gegner",competition:"Liga",home:true,own:2,other:1}}};
 const b=await makeBackup(original),r=await readBackup(b,"fresh");assert.equal(r.id,"fresh");assert.equal(r.mode,"dolly");assert.equal(r.strength,37);assert.deepEqual(r.snapshot,original.snapshot);assert.equal(r.photo.type,"image/jpeg");assert.deepEqual(new Uint8Array(await r.photo.arrayBuffer()),new Uint8Array([0,255,1]));assert.equal(await r.depth.text(),"depth");
 const bytes=new Uint8Array(await b.arrayBuffer());bytes[bytes.length-1]^=1;await assert.rejects(readBackup(new Blob([bytes]),"bad"),/Prüfsumme/);await assert.rejects(readBackup(b.slice(0,b.size-1),"bad"));await assert.rejects(readBackup(new Blob([b,"x"]),"bad"));await assert.rejects(readBackup(new Blob(["unknown"]),"bad"));assert.ok(b.size<MAX_BACKUP_BYTES);
 const raw=new Uint8Array(await b.arrayBuffer()),len=new DataView(raw.buffer).getUint32(8),m=JSON.parse(new TextDecoder().decode(raw.slice(12,12+len)));m.format=2;const replacement=new TextEncoder().encode(JSON.stringify(m)),header=raw.slice(0,12);new DataView(header.buffer).setUint32(8,replacement.length);await assert.rejects(readBackup(new Blob([header,replacement,raw.slice(12+len)]),"bad"),/Version/);
});
