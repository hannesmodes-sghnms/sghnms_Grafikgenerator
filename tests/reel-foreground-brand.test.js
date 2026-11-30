import test from "node:test";import assert from "node:assert/strict";
import {createProject,normalizeProject,normalizeBrandLogo,createScene} from "../public/reels/engine/project.js";
import {foregroundMatte,sceneNeedsDepth} from "../public/reels/engine/depth-artifact.js";
import {creativeBackground,compositeCreative} from "../public/reels/engine/photo.js";
import {makePreset} from "../public/reels/engine/presets.js";
import {recordHistory,moveHistory} from "../public/reels/engine/history.js";
const logo="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL5sAAAAASUVORK5CYII=";
test("local bounded logo derivatives roundtrip, are undoable and excluded from presets",()=>{
 assert.equal(normalizeBrandLogo(logo),logo);assert.throws(()=>normalizeBrandLogo("https://example.com/logo.png"));assert.throws(()=>normalizeBrandLogo("data:image/svg+xml;base64,AAAA"));assert.throws(()=>normalizeBrandLogo("data:image/png;base64,AAAA"));
 const bytes=Buffer.from(logo.slice(22),"base64");bytes.writeUInt32BE(129,16);assert.throws(()=>normalizeBrandLogo("data:image/png;base64,"+bytes.toString("base64")));
 const p=createProject({projectId:"test"}),q=normalizeProject({...p,branding:{logo:false,team:"SG",opponentLogo:logo,sponsorLogo:logo}});
 assert.equal(q.branding.opponentLogo,logo);assert.deepEqual(normalizeProject(q),q);
 const h=recordHistory(p,q,null);assert.deepEqual(moveHistory(q,h,"undo").project,p);
 const preset=makePreset(q,{id:"local",name:"Brand",updatedAt:1});assert.equal(preset.config.branding.opponentLogo,undefined);assert.equal(preset.config.branding.sponsorLogo,undefined);
});
test("automatic depth matte separates nearer pixels and rejects ambiguous distributions",()=>{
 const source=new Uint8Array([0,5,220,230,0,10,235,255]),m=foregroundMatte(source,4,2);assert.equal(m.ratio,.5);assert.deepEqual([...m.data],[0,0,255,255,0,0,255,255]);
 assert.throws(()=>foregroundMatte(new Uint8Array(100).fill(100),10,10));assert.throws(()=>foregroundMatte(Uint8Array.from({length:100},(_,i)=>i===0?255:0),10,10));
 const s=createScene({sceneId:"s",mediaId:"m",durationFrames:30});assert.equal(sceneNeedsDepth(s),false);assert.equal(sceneNeedsDepth({...s,layout:{...s.layout,mask:"foreground"}}),true);
});
test("foreground and animated reveal use source-aligned matte while retaining opaque output",()=>{
 const width=108,height=192,source={width:2,height:2,data:new Uint8ClampedArray(Array(4).fill([224,32,32,255]).flat())},background=creativeBackground(width,height,"full"),out=new Uint8ClampedArray(background.length),box={x:0,y:0,w:1080,h:1920},f={x:0,y:0,w:1080,h:1920},matte=foregroundMatte(new Uint8Array([0,255,0,255]),2,2);
 const sample=(x,y)=>[...out.slice((y*width+x)*4,(y*width+x)*4+4)];
 compositeCreative(out,background,width,height,source,box,f,{mask:"foreground",matte});assert.deepEqual(sample(20,96),[32,56,91,255]);assert.deepEqual(sample(80,96),[224,32,32,255]);assert.ok(out.every((v,i)=>i%4!==3||v===255));
 compositeCreative(out,background,width,height,source,box,f,{mask:"foreground-reveal",matte,reveal:.5});assert.deepEqual(sample(80,96),[32,56,91,255]);
 compositeCreative(out,background,width,height,source,box,f,{mask:"foreground-reveal",matte,reveal:1});assert.deepEqual(sample(80,96),[224,32,32,255]);
});
