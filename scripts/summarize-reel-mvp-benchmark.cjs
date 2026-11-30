// Aggregate only current workflow artifacts, never prior-run substitutions.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const templates=["dynamic-sports","documentary","photo-collage","cinematic-parallax"],codecs=["avc","hevc"],root=process.argv[2]||"benchmark-results";
const baseline={
 "dynamic-sports":{avc:[127446,128671],hevc:[161757,158831]},
 "documentary":{avc:[106006,86318],hevc:[153346,146742]},
 "photo-collage":{avc:[111240,137802],hevc:[164689,217666]},
 "cinematic-parallax":{avc:[197522,166274],hevc:[225511,214959]}
};
const avg=values=>Math.round(values.reduce((a,b)=>a+b,0)/values.length);
const rows=[];
for(const template of templates)for(const kind of codecs){
 const file=path.join(root,"mvp-benchmark-"+kind+"-"+template,"mvp-benchmark-"+kind+".json"),r=JSON.parse(fs.readFileSync(file,"utf8"));
 assert.equal(r.complete,true,file);assert.equal(r.kind,kind);assert.equal(r.selection,template);assert.equal(r.results.length,1);assert.equal(r.externalRequests,0);assert.equal(r.nonReadRequests,0);assert.equal(r.pageErrors,0);
 const t=r.results[0];assert.equal(t.template,template);assert.equal(t.kind,kind);assert.equal(t.frames,450);assert.equal(t.seconds,15);assert.equal(t.sourceCount,6);assert.equal(t.outputs.length,2);
 for(const k of ["originalHashesMatch","reopen","noReinference","coverRepeat"])assert.equal(t[k],true,k);assert.ok(t.repeatMeanRGBDelta<=2);
 for(const o of t.outputs){assert.equal(o.fullDecode,true);assert.equal(o.within120s,o.renderMs<=120000);assert.ok(o.bytes>0&&o.renderMs>0);assert.ok(Number.isFinite(o.encoderTiming?.videoSubmitMs));assert.ok(Number.isFinite(o.rendererTiming?.sceneOpenMs));if(template==="cinematic-parallax")assert.ok(o.parallaxFrames>0);}
 assert.equal(t.outputs[0].coverSha256,t.outputs[1].coverSha256);
 const renderMs=avg(t.outputs.map(o=>o.renderMs)),oldMs=avg(baseline[template][kind]),within=t.outputs.filter(o=>o.within120s).length;
 rows.push({template,kind,renderMs,baselineMs:oldMs,changePct:Math.round((renderMs/oldMs-1)*1000)/10,within120s:within,bytes:avg(t.outputs.map(o=>o.bytes)),depthMs:t.depthMs,drawMs:avg(t.outputs.map(o=>o.encoderTiming.drawMs)),videoSubmitMs:avg(t.outputs.map(o=>o.encoderTiming.videoSubmitMs)),finalizeMs:avg(t.outputs.map(o=>o.encoderTiming.finalizeMs)),sceneOpenMs:avg(t.outputs.map(o=>o.rendererTiming.sceneOpenMs)),parallaxSubmitCompositeMs:avg(t.outputs.map(o=>o.rendererTiming.parallaxSubmitCompositeMs)),browser:r.browser,cpu:r.cpu,cores:r.cores,graphics:r.graphics,outputs:t.outputs});
}
const report={schema:1,integrityPassed:16,frames:7200,within120s:rows.reduce((n,r)=>n+r.within120s,0),targetMs:120000,physicalAcceptance:"not-tested",comparison:"Indicative separate virtual runners; no causal speedup or real GPU claim.",rows};
fs.writeFileSync("mvp-acceptance-summary.json",JSON.stringify(report,null,2));
console.log("MVP_ACCEPTANCE_SUMMARY",JSON.stringify(report));
if(process.env.GITHUB_STEP_SUMMARY){const lines=["## MVP benchmark: technical integrity","16/16 exports; 7200 frames; "+report.within120s+"/16 within 120s. Physical-device acceptance not tested.","","| Template | Codec | Mean ms | Baseline ms | Change | Within target | Mean video submit ms |","|---|---|---:|---:|---:|---:|---:|",...rows.map(r=>"| "+[r.template,r.kind,r.renderMs,r.baselineMs,r.changePct+"%",r.within120s+"/2",r.videoSubmitMs].join(" | ")+" |"),"","Timing comparison is indicative only; runner instances are separate."];fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join("\n")+"\n");}
