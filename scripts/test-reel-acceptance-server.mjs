import test from "node:test";
import assert from "node:assert/strict";
import {createAcceptanceServer} from "./serve-reel-acceptance.mjs";
test("serve built acceptance pack, correct MIME and no writes",async()=>{
 const server=await createAcceptanceServer();await new Promise(r=>server.listen(0,"127.0.0.1",r));
 try{
  const origin="http://127.0.0.1:"+server.address().port,base=origin+"/reel-poc/offline/";
  const p=await fetch(base+"pack.json");assert.equal(p.status,200);const pack=await p.json();assert.ok(pack.assets.some(a=>a.path==="reference.html"));
  const html=await fetch(base+"reference.html?reel=true");assert.equal(html.status,200);assert.match(await html.text(),/Reel-Referenzbenchmark/);
  const worker=await fetch(base+"sw.js");assert.ok((await worker.text()).includes(JSON.stringify(pack)));
  for(const [f,type] of [["reference-core.js","text/javascript"],["../../vendor/mediabunny/1.66.5/mediabunny.min.mjs","text/javascript"],["../../vendor/reel-depth/v1/runtime/ort-wasm-simd-threaded.jsep.wasm","application/wasm"]]){
   const r=await fetch(new URL(f,base),{method:"HEAD"});assert.equal(r.status,200);assert.ok(r.headers.get("content-type").startsWith(type));assert.ok(Number(r.headers.get("content-length"))>0);
  }
  assert.equal((await fetch(base+"reference.html",{method:"POST",body:"test"})).status,405);
  assert.equal((await fetch(origin+"/.git/config")).status,404);
  assert.equal((await fetch(origin+"/package.json")).status,404);
  assert.equal((await fetch(origin+"/vendor/reel-heic/decoder.wasm")).status,404);
 }finally{await new Promise(r=>{server.close(r);server.closeAllConnections();});}
});
