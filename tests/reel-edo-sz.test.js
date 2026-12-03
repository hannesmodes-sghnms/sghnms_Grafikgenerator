import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {EDO_SZ_PATH,EDO_SZ_BYTES,EDO_SZ_SHA256,verifyEdoSz} from "../scripts/prepare-edo-sz.js";
const read=p=>fs.readFile(new URL("../"+p,import.meta.url),"utf8");
test("both generators and both offline packs reference the same versioned original Edo SZ",async()=>{
 assert.equal(EDO_SZ_BYTES,48820);
 assert.equal(EDO_SZ_SHA256,"bc67cf1c852c6d4ffbb7bc8fb4cd702d293ee49bda3de12c94e3635d80a4d55b");
 assert.equal(verifyEdoSz(null),false);
 assert.equal(verifyEdoSz(Buffer.alloc(EDO_SZ_BYTES)),false);
 for(const p of ["public/slide-base.css","public/reel-poc/shared/edo.js","scripts/prepare-reel-application-offline.js","scripts/prepare-reel-offline.js","public/sw.js"])assert.ok((await read(p)).includes(EDO_SZ_PATH),p);
 assert.match(await read("public/slide.css"),/\.slide \.slide-title-fallback\s*\{[^}]*SGHNMS Edo/s);
 assert.match(await read("public/single-slide.css"),/\.single-headline__fallback\s*\{[^}]*SGHNMS Edo/s);
 assert.match(await read("scripts/prepare-static.js"),/await prepareEdoSz\(\)/);
 assert.doesNotMatch(await read("scripts/prepare-static.js"),/patchEdoUmlauts/);
});
