import test from "node:test";import assert from "node:assert/strict";
import {adaptCatalog,normalizeCatalog,freezeData,normalizeDataSnapshot,resultTotals,selectData} from "../public/reels/engine/data-catalog.js";
import {refreshDataCatalog,loadDataCatalog} from "../public/reels/engine/data-client.js";
import {createProject,normalizeProject,encodeProject,decodeProject} from "../public/reels/engine/project.js";
import {recordHistory,moveHistory} from "../public/reels/engine/history.js";
const timestamp="2026-11-29T12:00:00Z";
const match={id:1,date:"2026-11-29",ownTeamId:"86805",ownTeam:{label:"HERREN 1",ageGroup:"senior"},home:{id:99,name:"Gegner"},away:{id:86805,name:"SG"},result:{home:1,away:2},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true,analyticsAvailable:true,players:[{name:"discard"}]};
const payload=(matches=[match],generatedAt=timestamp)=>({generatedAt,matches});
const point={round:3,position:2,played:2,points:4};
const phase={phaseId:"1",phaseName:"Liga",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:12,currentRound:3,current:point,history:[{round:1,position:3,played:1,points:2},point]};
const tables={generatedAt:timestamp,teams:[{teamId:"86805",team:{label:"HERREN 1"},phases:[phase,{...phase,phaseId:"2",competitionScope:"nonLeague",statsRelevant:false}]}]};
const catalog=()=>adaptCatalog("results",payload([match,{...match,id:2,date:"2026-11-28",competitionScope:"nonLeague",statsRelevant:false,result:{home:2,away:1}},{...match,id:3,date:"2026-11-20",result:{home:3,away:3}}]));
test("official results, league default, tournaments and inclusive local dates; no individual fields",()=>{
 const c=catalog();assert.equal(c.rows.length,3);assert.ok(!JSON.stringify(c).includes("players"));assert.ok(c.rows.every(r=>!("flowAllowed" in r)));
 assert.deepEqual(resultTotals(selectData(c)),{games:2,wins:1,draws:1,losses:0,goalsFor:5,goalsAgainst:4,goalDifference:1});
 assert.equal(selectData(c,{scope:"all"}).length,3);assert.equal(selectData(c,{scope:"tournament"}).length,1);assert.equal(selectData(c,{from:"2026-11-29",to:"2026-11-29"}).length,1);assert.equal(selectData(c,{teamId:"99"}).length,0);
 assert.throws(()=>freezeData(c,{teamId:"99"}));assert.throws(()=>selectData(c,{from:"2026-02-30"}));assert.throws(()=>selectData(c,{from:"2026-11-30",to:"2026-11-29"}));
 for(const p of [payload([]),payload([match,match]),payload([{...match,date:"2026-02-30"}]),payload([{...match,competitionScope:"unknown"}]),payload([{...match,result:{home:null,away:2}}])])assert.throws(()=>adaptCatalog("results",p));
});
test("youth team results stay available while individual youth data is discarded",()=>{
 const youth={...match,id:46,date:"2026-12-01",ownTeamId:"87276",ownTeam:{label:"MJC 2",name:"mJC 2",ageGroup:"youth"},home:{id:87276,name:"SG Handball Neumünster II"},away:{id:82192,name:"SG DITHMARSCHEN SÜD"},result:{home:46,away:46},players:[{name:"must not survive"}],lineup:[{playerId:"secret"}],analyticsAvailable:true};
 const c=adaptCatalog("results",payload([youth],"2026-12-01T13:00:00Z")),snap=freezeData(c,{teamId:"87276"});
 assert.equal(c.rows.length,1);assert.equal(c.rows[0].team,"MJC 2");assert.equal(c.rows[0].own,46);assert.equal(c.rows[0].other,46);
 assert.equal(selectData(c,{group:"youth"}).length,1);assert.equal(selectData(c,{group:"senior"}).length,0);
 assert.deepEqual(resultTotals(snap.rows),{games:1,wins:0,draws:1,losses:0,goalsFor:46,goalsAgainst:46,goalDifference:0});
 assert.ok(!JSON.stringify(c).includes("must not survive"));assert.ok(!JSON.stringify(snap).includes("playerId"));assert.ok(!("flowAllowed" in c.rows[0]));
});
test("standings preserve gaps and league-only filters, reject inconsistent history",()=>{
 const c=adaptCatalog("standings",tables);assert.equal(c.rows.length,1);assert.deepEqual(c.rows[0].points.map(x=>x.round),[1,3]);assert.deepEqual(normalizeCatalog(c),c);
 assert.throws(()=>selectData(c,{scope:"tournament"}));assert.throws(()=>selectData(c,{from:"2026-11-29"}));assert.throws(()=>adaptCatalog("standings",{...tables,teams:[{...tables.teams[0],phases:[{...phase,current:{...point,position:1}}]}]}));
 const snap=freezeData(c);assert.equal(snap.source,"standings.json");assert.equal(snap.filter.scope,"league");assert.deepEqual(normalizeDataSnapshot(snap),snap);
});
test("current league table keeps only validated team aggregates and point ratio",()=>{
 const current={round:2,position:2,played:2,points:3},p={phaseId:"9",phaseName:"Testliga",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:3,currentRound:2,current,history:[{round:1,position:2,played:1,points:1},current],
  table:[
   {position:1,team:{id:11,name:"Team Eins",club:{id:"club1",logo:"https://discard.example/logo.png"}},played:2,won:2,drawn:0,lost:0,goalsFor:60,goalsAgainst:40,goalDifference:20,points:4,form:[{secret:true}]},
   {position:2,team:{id:86805,name:"SG Handball Neumünster",club:{id:"1yrb3n9"}},played:2,won:1,drawn:1,lost:0,goalsFor:50,goalsAgainst:45,goalDifference:5,points:3},
   {position:3,team:{id:12,name:"Team Drei",club:{id:"club3"}},played:8,won:0,drawn:0,lost:0,goalsFor:40,goalsAgainst:65,goalDifference:-25,points:0}
  ]};
 const source={generatedAt:timestamp,teams:[{teamId:"86805",team:{label:"HERREN 1"},phases:[p]}]},catalog=adaptCatalog("standings",source),table=catalog.rows[0].currentTable;
 assert.equal(table.length,3);assert.deepEqual(table.map(r=>[r.position,r.played,r.points,r.pointsAgainst,r.goalsFor,r.goalsAgainst,r.goalDifference]),[[1,2,4,0,60,40,20],[2,2,3,1,50,45,5],[3,8,0,0,40,65,-25]]);
 assert.ok(!JSON.stringify(table).includes("discard.example"));assert.ok(!JSON.stringify(table).includes("secret"));assert.ok(!JSON.stringify(table).includes("won"));
 assert.deepEqual(normalizeCatalog(catalog),catalog);const snap=freezeData(catalog,{teamId:"86805"});assert.deepEqual(normalizeDataSnapshot(snap),snap);
 const bad=structuredClone(source);bad.teams[0].phases[0].table[0].goalDifference=99;assert.equal(adaptCatalog("standings",bad).rows[0].currentTable,undefined);
});

test("frozen project snapshot persists across roundtrip and undo, separate from refresh",()=>{
 const c=catalog(),snap=freezeData(c,{scope:"tournament"}),p=createProject({projectId:"p"}),q=normalizeProject({...p,dataSnapshot:snap});assert.deepEqual(decodeProject(encodeProject(q)),q);
 const newer=adaptCatalog("results",payload([{...match,result:{home:2,away:8}}],"2026-11-30T00:00:00Z"));assert.notDeepEqual(freezeData(newer),q.dataSnapshot);assert.deepEqual(q.dataSnapshot,snap);
 const h=recordHistory(p,q,null);assert.equal(h.past[0].label,"Eingefrorener Datenstand");const undone=moveHistory(q,h,"undo");assert.deepEqual(undone.project,p);assert.deepEqual(moveHistory(p,undone.history,"redo").project,q);
 assert.throws(()=>normalizeDataSnapshot({...snap,filter:{...snap.filter,scope:"league"}}));assert.throws(()=>normalizeDataSnapshot({...snap,source:"players.json"}));assert.throws(()=>normalizeDataSnapshot({...snap,calculationVersion:2}));
});
test("last valid independent catalogs survive bad, empty, older, same-time changed, offline and quota failure",async()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},calls=[];
 const response=p=>async(url,options)=>{calls.push({url,options});return {ok:true,text:async()=>JSON.stringify(p)};};
 const refresh=(p,options={})=>refreshDataCatalog("results",{storage,online:true,fetcher:response(p),...options});
 const first=await refresh(payload());assert.equal(first.state,"fresh");assert.equal(calls[0].url,"/sghnms_analytics/data/matches.json");assert.equal(calls[0].options.credentials,"omit");assert.equal(calls[0].options.cache,"no-store");assert.equal(calls[0].options.redirect,"error");
 const t=await refreshDataCatalog("standings",{storage,online:true,fetcher:response(tables)});assert.equal(t.state,"fresh");assert.equal(loadDataCatalog("standings",storage).kind,"standings");
 for(const p of [payload([]),payload([match],"2026-11-28T00:00:00Z"),payload([{...match,result:{home:2,away:8}}])]){const r=await refresh(p);assert.equal(r.state,"cached");assert.deepEqual(r.catalog,first.catalog);}
 const count=calls.length,offline=await refresh(payload(),{online:false});assert.equal(calls.length,count);assert.equal(offline.state,"cached");assert.deepEqual(offline.catalog,first.catalog);
 const newer=payload([match],"2026-11-30T00:00:00Z"),volatile=await refresh(newer,{storage:{getItem:storage.getItem,setItem:()=>{throw Error("quota");}}});assert.equal(volatile.state,"volatile");assert.equal(loadDataCatalog("results",storage).generatedAt,timestamp);
 const latest=await refresh(newer);assert.equal(latest.state,"fresh");assert.equal(loadDataCatalog("results",storage).generatedAt,newer.generatedAt);assert.deepEqual(loadDataCatalog("standings",storage),t.catalog);
});

test("same-timestamp standings projection may add current table but never change a known one",async()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const smallCurrent={round:1,position:1,played:1,points:2},smallPhase={phaseId:"77",phaseName:"Mini",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:2,currentRound:1,current:smallCurrent,history:[smallCurrent],
  table:[
   {position:1,team:{id:86805,name:"SG Handball Neumünster"},played:1,won:1,drawn:0,lost:0,goalsFor:30,goalsAgainst:20,goalDifference:10,points:2},
   {position:2,team:{id:99,name:"Gegner"},played:1,won:0,drawn:0,lost:1,goalsFor:20,goalsAgainst:30,goalDifference:-10,points:0}
  ]},raw={generatedAt:timestamp,teams:[{teamId:"86805",team:{label:"HERREN 1"},phases:[smallPhase]}]},fresh=adaptCatalog("standings",raw),legacy={...fresh,rows:fresh.rows.map(({currentTable,...r})=>r)};
 storage.setItem("sghnms-reel-catalog-v1:standings",JSON.stringify(legacy));assert.equal(loadDataCatalog("standings",storage).rows[0].currentTable,undefined);
 const fetcher=async url=>url.endsWith("standings.json")?{ok:true,text:async()=>JSON.stringify(raw)}:{ok:false,text:async()=>""};
 const upgraded=await refreshDataCatalog("standings",{storage,online:true,fetcher});assert.equal(upgraded.state,"fresh");assert.equal(upgraded.catalog.rows[0].currentTable.length,2);
 const changed=structuredClone(raw);changed.teams[0].phases[0].table[0].goalsFor=31;changed.teams[0].phases[0].table[0].goalDifference=11;
 const rejected=await refreshDataCatalog("standings",{storage,online:true,fetcher:async url=>url.endsWith("standings.json")?{ok:true,text:async()=>JSON.stringify(changed)}:{ok:false,text:async()=>""}});
 assert.equal(rejected.state,"cached");assert.deepEqual(rejected.catalog,upgraded.catalog);
});

test("same-timestamp catalog upgrade adds identities only, never changes known identity or result",async()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const c=adaptCatalog("results",payload()),legacy={...c,rows:c.rows.map(({opponentId,...r})=>r)};
 storage.setItem("sghnms-reel-catalog-v1:results",JSON.stringify(legacy));
 assert.deepEqual(loadDataCatalog("results",storage),legacy);
 const refresh=p=>refreshDataCatalog("results",{storage,online:true,fetcher:async()=>({ok:true,text:async()=>JSON.stringify(p)})});
 assert.equal((await refresh(payload())).state,"fresh");
 assert.equal(loadDataCatalog("results",storage).rows[0].opponentId,"99");
 assert.equal((await refresh(payload([{...match,home:{id:98,name:"Gegner"}}]))).state,"cached");
 assert.equal((await refresh(payload([{...match,result:{home:2,away:8}}]))).state,"cached");
 assert.throws(()=>normalizeCatalog({...c,rows:[{...c.rows[0],opponentId:"86805"}]}));
});
