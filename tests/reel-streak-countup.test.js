import test from "node:test";import assert from "node:assert/strict";
import {winningStreaks,streakAt,recommendedStreakSeconds} from "../public/reels/engine/data-motion.js";
import {drawDataScene} from "../public/reels/engine/data-render.js";
const rows=Array.from({length:8},(_,i)=>({id:String(i+1),teamId:"87265",team:"WJC 1",date:"2026-11-"+String(i+1).padStart(2,"0"),opponent:"Gegner "+i,own:20+i,other:10}));
test("only winning suffix; dates and teams stay distinct",()=>{const loss={...rows[2],own:0};assert.equal(winningStreaks([...rows.slice(0,2),loss,...rows.slice(3)])[0].rows.length,5);assert.equal(winningStreaks([...rows,{...rows[7],id:"99"}]).length,0);assert.equal(winningStreaks(rows)[0].rows.length,8);});
test("8 wins, exact scores, monotone counter, final hold",()=>{assert.equal(recommendedStreakSeconds(8),12);assert.equal(streakAt(rows,0).count,0);let last=0;for(let i=0;i<=100;i++){const s=streakAt(rows,i/100);assert.ok(s.count>=last);last=s.count;assert.deepEqual(s.visible,rows.slice(0,s.count));}assert.equal(last,8);assert.equal(streakAt(rows,.8).final,true);});
test("renderer shows actual opponents and scores without technical footer",()=>{const texts=[];const ctx=new Proxy({globalAlpha:1,measureText:t=>({width:String(t).length*20}),fillText:t=>texts.push(String(t)),strokeText:t=>texts.push(String(t))},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});drawDataScene(ctx,{view:{type:"streak-countup"},streak:{team:"WJC 1",rows}},1,{backgroundPrepared:true});assert.ok(texts.includes("WJC 1"));assert.ok(texts.includes("8"));assert.ok(texts.includes("27:10"));assert.ok(texts.includes("Gegner 7"));assert.ok(!texts.some(t=>t.includes("ANALYTICS")));});

test("streak layout mirrors 72px margins and centers main counter",()=>{
 const rectangles=[],labels=[];const ctx=new Proxy({globalAlpha:1,measureText:t=>({width:String(t).length*20}),fillRect:(...a)=>rectangles.push(a),fillText:(...a)=>labels.push(a)},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
 drawDataScene(ctx,{view:{type:"streak-countup"},streak:{team:"WJC 1",rows}},1,{backgroundPrepared:true});
 assert.ok(rectangles.some(([x,y,w])=>x===72&&y===266&&w===936));
 assert.ok(rectangles.some(([x,y,w])=>x===552&&y===860&&x+w===1008));
 assert.ok(labels.some(([value,x])=>String(value)==="8"&&x===540));
 assert.ok(rectangles.some(([x,y,w,h])=>x===72&&y===860&&w===456&&h>=150));
});

test("no redundant progress or page counter, even in multi-page streaks",()=>{
 const games=Array.from({length:14},(_,i)=>({...rows[i%rows.length],id:String(i+1),date:"2026-11-"+String(i+1).padStart(2,"0")}));
 for(const phase of [.2,.7,1]){
  const texts=[];const ctx=new Proxy({globalAlpha:1,measureText:t=>({width:String(t).length*20}),fillText:t=>texts.push(String(t)),strokeText:t=>texts.push(String(t))},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
  drawDataScene(ctx,{view:{type:"streak-countup"},streak:{team:"WJC 1",rows:games}},phase,{backgroundPrepared:true});
  assert.ok(!texts.some(t=>/^\d+\s*\/\s*\d+$/.test(t)));
  assert.equal(texts.some(t=>t.includes("14 SPIELE. 14 SIEGE.")),phase===1);
 }
});
