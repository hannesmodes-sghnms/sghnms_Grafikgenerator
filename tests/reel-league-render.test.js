import test from "node:test";
import assert from "node:assert/strict";
import {drawDataScene} from "../public/reels/engine/data-render.js";
import {adaptCatalog,freezeData} from "../public/reels/engine/data-catalog.js";
import {prepareDataView} from "../public/reels/engine/data-motion.js";
import {leagueArchiveFromPayload} from "../public/reels/engine/league-history.js";
const now="2026-12-02T18:01:33.705Z",before="2026-10-24T14:45:38.265Z";
const entry=(id,club,position,points,name)=>({position,points,team:{id,name,club:{id:club}}});
const src=(generatedAt,sg,other)=>({generatedAt,teams:[{teamId:"86805",team:{label:"HERREN 1"},phases:[{
 phaseId:"12963",phaseName:"Kreisoberliga Männer West",competition:"Kreisoberliga Männer",
 competitionScope:"league",statsRelevant:true,teamCount:3,currentRound:2,
 current:{round:2,position:sg,played:2,points:sg===1?4:2},
 history:[{round:1,position:2,played:1,points:2},{round:2,position:sg,played:2,points:sg===1?4:2}],
 dateHistory:[{date:"2026-10-24",observedAt:before,position:2,played:1,points:2,teamCount:3},{date:"2026-12-02",observedAt:now,position:sg,played:2,points:sg===1?4:2,teamCount:3}],
 table:[entry(86805,"1yrb3n9",sg,sg===1?4:2,"SG Handball Neumünster"),entry(81720,"03erpv1",other,3,"HSG Kalkberg 06"),entry(81548,"1qiybue",3,1,"HSG Holsteinische Schweiz")]
 }]}]});
test("full-height standings renderer draws multiple stepped paths, moving mini-logos and real final score",()=>{
 const archive=leagueArchiveFromPayload(src(before,2,1)),model=prepareDataView(freezeData(adaptCatalog("standings",src(now,1,2),archive)),{type:"standings-line",key:"86805:12963",headline:"HERREN 1 · Platz 2 → 1"});
 const calls=[],props={globalAlpha:1,measureText:v=>({width:v.length*16})},ctx=new Proxy(props,{
  get(o,k){if(k in o)return o[k];return (...args)=>{calls.push({fn:k,args,strokeStyle:o.strokeStyle,fillStyle:o.fillStyle,lineWidth:o.lineWidth});};},
  set(o,k,v){o[k]=v;return true;}
 });
 const logo={naturalWidth:100,naturalHeight:100};
 drawDataScene(ctx,model,1,{backgroundPrepared:true,logos:{sg:logo,teams:new Map([["86805",logo],["81720",logo],["81548",logo]])}});
 assert.equal(calls.some(c=>c.fn==="bezierCurveTo"),false,"never suggest smooth intermediate ranks");
 assert.ok(calls.some(c=>c.fn==="stroke"&&c.strokeStyle==="#bf0b0f"&&c.lineWidth===10),"SG line has prominent red width");
 assert.ok(calls.some(c=>c.fn==="stroke"&&c.strokeStyle==="#ffffff"&&c.lineWidth===4),"competitors have muted white lines");
 assert.equal(calls.filter(c=>c.fn==="drawImage").length,3,"one local mini-logo per team");
 assert.ok(calls.some(c=>c.fn==="strokeText"&&c.args[0]==="TABELLENVERLAUF"),"legacy arrow headline is replaced");
 assert.ok(calls.some(c=>c.fn==="fillText"&&String(c.args[0]).includes("VON 2 AUF 1")),"rank change is explicit");
 assert.ok(calls.some(c=>c.fn==="fillText"&&String(c.args[0]).includes("1 PLATZ GUTGEMACHT")),"closing story explains the movement");
 assert.ok(calls.some(c=>c.fn==="fillText"&&String(c.args[0]).includes("START PLATZ 2")),"current chart state includes starting rank");
 assert.ok(calls.some(c=>c.fn==="fillText"&&String(c.args[0]).includes("4 PUNKTE")),"final rank and points remain source-derived");
 assert.ok(calls.some(c=>c.fn==="fillText"&&c.args[0]==="SG HANDBALL NEUMÜNSTER"&&c.args[2]===220));
 assert.ok(calls.some(c=>c.fn==="fillRect"&&c.args[0]===72&&c.args[1]===266&&c.fillStyle==="#bf0b0f"));
 assert.ok(!calls.some(c=>c.fn==="fillText"&&/SG ANALYTICS|LETZTE BEOBACHTUNG|VERÖFFENTLICHT|VERFÜGBARER DATENSTAND/i.test(String(c.args[0]))));
 assert.ok(!calls.some(c=>c.fn==="fill"&&c.fillStyle==="#bf0b0f"),"no red logo backing");
 const sizes=calls.filter(c=>c.fn==="drawImage").map(c=>c.args[3]);assert.ok(sizes.at(-1)>sizes[0],"SG logo is larger and drawn last");
 const lines=calls.filter(c=>c.fn==="lineTo"&&c.args[1]>=684&&c.args[1]<=1510);
 assert.ok(lines.length>=5,"large full-width chart renders multiple rank steps");
});

test("current table renderer reveals requested columns and highlights the SG row",()=>{
 const current={round:2,position:2,played:2,points:3},phase={phaseId:"12963",phaseName:"Testliga",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:3,currentRound:2,current,history:[{round:1,position:2,played:1,points:1},current],
  table:[
   {position:1,team:{id:11,name:"Team Eins",club:{id:"club1"}},played:2,won:2,drawn:0,lost:0,goalsFor:60,goalsAgainst:40,goalDifference:20,points:4},
   {position:2,team:{id:86805,name:"SG Handball Neumünster",club:{id:"1yrb3n9"}},played:2,won:1,drawn:1,lost:0,goalsFor:50,goalsAgainst:45,goalDifference:5,points:3},
   {position:3,team:{id:12,name:"Team Drei",club:{id:"club3"}},played:2,won:0,drawn:0,lost:2,goalsFor:40,goalsAgainst:65,goalDifference:-25,points:0}
  ]};
 const snapshot=freezeData(adaptCatalog("standings",{generatedAt:now,teams:[{teamId:"86805",team:{label:"HERREN 1"},phases:[phase]}]})),model=prepareDataView(snapshot,{type:"standings-current",key:"86805:12963",headline:"HERREN 1 · Aktuelle Tabelle"});
 const calls=[],props={globalAlpha:1,measureText:v=>({width:v.length*16})},ctx=new Proxy(props,{get(o,k){if(k in o)return o[k];return (...args)=>{calls.push({fn:k,args,fillStyle:o.fillStyle,strokeStyle:o.strokeStyle,globalAlpha:o.globalAlpha});};},set(o,k,v){o[k]=v;return true;}});
 const logo={naturalWidth:100,naturalHeight:100};drawDataScene(ctx,model,1,{backgroundPrepared:true,logos:{sg:logo,teams:new Map([["11",logo],["86805",logo],["12",logo]])}});
 for(const label of ["SPIELE","PUNKTE","TORVERH.","DIFF."])assert.ok(calls.some(x=>x.fn==="fillText"&&x.args[0]===label),label);
 for(const value of ["4:0","3:1","0:4","60:40","50:45","40:65","+20","+5","-25"])assert.ok(calls.some(x=>x.fn==="fillText"&&String(x.args[0])===value),value);
 assert.ok(calls.some(x=>x.fn==="fillText"&&x.args[0]==="SG Handball Neumünster"));assert.ok(calls.some(x=>x.fn==="fillRect"&&x.fillStyle==="rgba(191,11,15,.34)"),"SG row highlighted");
 assert.equal(calls.filter(x=>x.fn==="drawImage").length,0,"simple table rows do not spend width on club logos");assert.equal(calls.some(x=>x.fn==="fillText"&&x.args[0]==="AKTUELLER TABELLENSTAND"),false,"current table must not render a footer disclaimer");
});

test("matchup logos use neutral contrast plates and equal optical bounds",()=>{
 const results=freezeData(adaptCatalog("results",{generatedAt:now,matches:[{id:7,date:"2026-12-02",ownTeamId:"86805",ownTeam:{label:"HERREN 1",ageGroup:"senior"},home:{id:86805,name:"SG Handball Neumünster"},away:{id:81720,name:"HSG Kalkberg 06"},result:{home:31,away:28},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true}]}));
 const model=prepareDataView(results,{type:"result",key:"7"});
 const calls=[],props={globalAlpha:1,measureText:v=>({width:v.length*16})},ctx=new Proxy(props,{
  get(o,k){if(k in o)return o[k];return (...args)=>{calls.push({fn:k,args,strokeStyle:o.strokeStyle,fillStyle:o.fillStyle,lineWidth:o.lineWidth});};},
  set(o,k,v){o[k]=v;return true;}
 });
 const wide={naturalWidth:300,naturalHeight:100},tall={naturalWidth:100,naturalHeight:300};
 drawDataScene(ctx,model,1,{backgroundPrepared:true,logos:{sg:wide,opponent:tall}});
 const plates=calls.filter(c=>c.fn==="fill"&&c.fillStyle==="rgba(255,255,255,.96)");
 assert.equal(plates.length,2,"both teams receive the same neutral contrast plate");
 const logos=calls.filter(c=>c.fn==="drawImage");
 assert.equal(logos.length,2);
 assert.ok(logos.every(c=>Math.max(c.args[3],c.args[4])<=234.1),"logos keep consistent padding inside 300px plates");
 assert.ok(calls.some(c=>c.fn==="fillText"&&c.args[0]==="ENDSTAND"),"result storytelling remains intact");
});
