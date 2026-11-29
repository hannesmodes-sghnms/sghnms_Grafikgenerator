import test from "node:test";import assert from "node:assert/strict";
import {projectRecord,projectBytes,sceneCount,SCHEMA,CACHE_PREFIX,DB_NAME} from "../public/reel-poc/offline/offline-core.js";
const p={schema:SCHEMA,id:"a",title:"Test",photo:new Blob(["x"]),depth:null,mode:"slide",strength:100,snapshot:null};
test("isolated namespaces and local blob project",()=>{const r=projectRecord({...p,unwanted:"drop"});assert.equal(r.unwanted,undefined);assert.equal(projectBytes(r),1);assert.equal(sceneCount(r),1);assert.ok(!CACHE_PREFIX.startsWith("sghnms-generator-"));assert.ok(DB_NAME.startsWith("sghnms-reel-"));});
test("reject invalid schema, missing media and invalid motion",()=>{for(const x of [{...p,schema:2},{...p,photo:null},{...p,strength:101},{...p,mode:"unknown"}])assert.throws(()=>projectRecord(x));});
test("snapshot whitelist keeps only team result fields",()=>{const r=projectRecord({...p,snapshot:{generatedAt:"2026-11-29T00:00:00Z",match:{id:"1",date:"2026-11-29",team:"SG",opponent:"Gegner",competition:"Liga",home:true,own:2,other:1,players:["discard"]}}});assert.equal(r.snapshot.match.players,undefined);assert.equal(sceneCount(r),2);});
