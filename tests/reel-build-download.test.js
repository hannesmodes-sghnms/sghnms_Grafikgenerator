import test from "node:test";import assert from "node:assert/strict";import {createHash} from "node:crypto";
import {fetchVerifiedAsset} from "../scripts/fetch-verified-asset.js";
const bytes=Buffer.from("pinned asset"),hash=createHash("sha256").update(bytes).digest("hex"),url="https://example.invalid/asset";
const options=(fetcher,waits=[])=>({fetcher,wait:async n=>waits.push(n),log:()=>{}});
test("transient fetch failure and 503 retry; verified bytes returned",async()=>{
 let n=0;const waits=[];const out=await fetchVerifiedAsset(url,hash,options(async()=>{n++;if(n===1)throw new TypeError("fetch failed",{cause:{code:"ECONNRESET"}});if(n===2)return new Response("",{status:503});return new Response(bytes);},waits));
 assert.deepEqual(out,bytes);assert.equal(n,3);assert.deepEqual(waits,[1000,2000]);
});
test("body transport failure retries, HTTP 404 and hash mismatch fail without retry",async()=>{
 let n=0;const out=await fetchVerifiedAsset(url,hash,options(async()=>++n===1?{ok:true,arrayBuffer:async()=>{throw new TypeError("terminated");}}:new Response(bytes)));assert.deepEqual(out,bytes);assert.equal(n,2);
 for(const [response,error] of [[()=>new Response("",{status:404}),/HTTP 404/],[()=>new Response("wrong"),/integrity mismatch/]]){let calls=0;await assert.rejects(fetchVerifiedAsset(url,hash,options(async()=>{calls++;return response();})),error);assert.equal(calls,1);}
});
test("retry budget exhausted reports exact URL and transport reason",async()=>{
 let n=0;await assert.rejects(fetchVerifiedAsset(url,hash,options(async()=>{n++;throw new TypeError("fetch failed",{cause:{code:"ETIMEDOUT"}});})),/example\.invalid\/asset failed after 3 attempts: fetch failed \(ETIMEDOUT\)/);assert.equal(n,3);
});
