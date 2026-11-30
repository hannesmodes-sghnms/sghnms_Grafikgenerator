import test from "node:test";
import assert from "node:assert/strict";
import {exportDiagnostic} from "../public/reels/engine/diagnostics.js";
import {supportProblem} from "../public/reels/engine/export.js";
import {drawText,textLayout} from "../public/reels/engine/design.js";
test("shareable report excludes identifiers, free text and original data",()=>{
 const report=exportDiagnostic({status:"failed",stage:"render",kind:"hevc",quality:"standard",error:"SECRET",title:"SECRET",warnings:["SECRET"],encoderTiming:{drawMs:12,secret:"SECRET"},rendererTiming:{sceneOpenMs:3,sceneOpens:2},capability:{video:true,audioRequired:true,audioSupported:false},track:{width:1080,codecString:"SECRET"},audioPreparation:{scenes:[{sceneId:"SECRET"}]}});
 assert.equal(report.encoderTiming.drawMs,12);assert.equal(report.rendererTiming.sceneOpens,2);assert.equal(report.support.audioSupported,false);assert.equal(report.stage,"render");assert.ok(!JSON.stringify(report).includes("SECRET"));
});
test("unsupported codecs and AAC never silently select an alternative",()=>{
 assert.match(supportProblem({video:false,alternate:"avc",alternateSupported:true}),/H.264.*ausdrücklich/);
 assert.match(supportProblem({video:false,alternateSupported:false}),/Keiner/);
 assert.match(supportProblem({video:true,audioRequired:true,audioSupported:false}),/AAC/);
 assert.equal(supportProblem({video:true,audioRequired:false}),null);
});
test("cached text layout renders identical calls without measuring per frame",()=>{
 const o={font:"Edo",size:.08,x:.5,y:.6,text:"SG HANDBALL",wrap:true,animation:"rise",fill:"#fff",stroke:"#000"};
 let measured=0,draws=[];const ctx={globalAlpha:1,save(){this.savedAlpha=this.globalAlpha;},restore(){this.globalAlpha=this.savedAlpha;},measureText(t){measured++;return {width:t.length*30};},strokeText(...x){draws.push(["stroke",this.font,this.globalAlpha,...x]);},fillText(...x){draws.push(["fill",this.font,this.globalAlpha,...x]);}};
 drawText(ctx,o,2,30);const direct=draws.slice();const layout=textLayout(ctx,o);measured=0;draws=[];ctx.font="other";drawText(ctx,o,2,30,{layout});assert.equal(measured,0);assert.deepEqual(draws,direct);
});
