import test from "node:test";
import assert from "node:assert/strict";
import {bookendTitleLayout,drawBookendScene} from "../public/reels/engine/design.js";
const makeContext=()=>{
 const calls=[],ctx={font:"",globalAlpha:1,measureText(s){return {width:Array.from(s).length*Number(this.font.match(/(\d+)px/)?.[1]??116)*.6};}};
 return {calls,ctx:new Proxy(ctx,{get(o,k){if(k in o)return o[k];return (...args)=>calls.push({fn:k,args,font:o.font});},set(o,k,v){o[k]=v;return true;}})};
};
for(const kind of ["intro","outro"])test(kind+" keeps Tabellenführung intact and fits the available width",()=>{
 const {ctx,calls}=makeContext(),maxWidth=kind==="intro"?840:732;
 const l=bookendTitleLayout(ctx,"Der Weg zur Tabellenführung",{maxWidth});
 assert.ok(l.fontSize<116);
 assert.ok(l.lines.includes("TABELLENFÜHRUNG"));
 assert.equal(l.lines.join(" "),"DER WEG ZUR TABELLENFÜHRUNG");
 assert.ok(l.lines.length<=3);
 assert.ok(l.lines.every(line=>ctx.measureText(line).width+l.stroke+8<=maxWidth));
 drawBookendScene(ctx,{kind,text:"Der Weg zur Tabellenführung",phase:.5});
 const drawn=calls.filter(c=>c.fn==="strokeText").map(c=>c.args[0]);
 assert.ok(drawn.includes("TABELLENFÜHRUNG"));
 assert.equal(drawn.join(" "),"DER WEG ZUR TABELLENFÜHRUNG");
});
test("short titles retain original size and manual newlines remain intact",()=>{
 const {ctx}=makeContext();
 assert.equal(bookendTitleLayout(ctx,"Heimsieg").fontSize,116);
 assert.deepEqual(bookendTitleLayout(ctx,"Der Weg\nZur Spitze").lines,["DER WEG","ZUR SPITZE"]);
});
