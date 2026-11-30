import test from "node:test";import assert from "node:assert/strict";
import {adaptUpcoming,normalizeUpcoming,selectUpcoming,createUpcomingView,normalizeUpcomingView} from "../public/reels/engine/upcoming.js";
import {normalizeDataView,prepareDataView,dataViewAt,dataViewUsesSnapshot} from "../public/reels/engine/data-motion.js";
import {refreshDataCatalog,loadDataCatalog} from "../public/reels/engine/data-client.js";
import {createProject,createDataScene,encodeProject,decodeProject,normalizeProject} from "../public/reels/engine/project.js";
import {appendScene,editScene} from "../public/reels/engine/edit.js";
import {assertRenderable} from "../public/reels/engine/render.js";
const generatedAt="2026-11-30T12:00:00Z",today="2026-11-30";
const match={id:10,date:"2026-12-05",time:"15:00",ownTeamId:"86805",ownTeam:{label:"HERREN 1"},home:{id:99,name:"Gegner"},away:{id:86805,name:"SG"},result:{home:null,away:null},status:{finished:false,live:false},competitionScope:"league",statsRelevant:true,phase:{id:123,name:"Liga A"},competition:"Liga",opponentProfile:{teamId:"99",phaseId:"123",season:{games:3,wins:1,draws:1,losses:1,goalsFor:80,goalsAgainst:81,goalDifference:-1},recent:[{id:1,date:"2026-11-29",time:"14:00",opponent:{id:98,name:"Anderer Gegner"},goalsFor:30,goalsAgainst:28,result:"W"},{id:2,date:"2026-11-22",time:"15:00",opponent:{id:97,name:"Dritter Gegner"},goalsFor:20,goalsAgainst:20,result:"D"}],topScorers:[{name:"discard private"}]}};
const raw={generatedAt,matches:[match,{...match,id:11,opponentProfile:null},{...match,id:12,status:{finished:true,live:false}},{...match,id:13,status:{finished:false,live:true}}]};
test("upcoming projection filters finished/live games, exact team and phase identities, and discards all individual fields",()=>{
 const c=adaptUpcoming("upcoming",raw);assert.equal(c.rows.length,2);assert.equal(c.rows[0].home,false);assert.equal(c.rows[1].profile,null);assert.deepEqual(normalizeUpcoming(c),c);
 assert.ok(!JSON.stringify(c).includes("discard private"));assert.ok(!JSON.stringify(c).includes("topScorers"));
 assert.equal(selectUpcoming(c,{teamId:"86805"},today).length,2);assert.equal(selectUpcoming(c,{teamId:"123"},today).length,0);assert.equal(selectUpcoming(c,{},"2026-12-06").length,0);assert.equal(selectUpcoming(c,{to:"2026-12-04"},today).length,0);
 assert.throws(()=>createUpcomingView(c,"11","",today));assert.throws(()=>createUpcomingView(c,"10","","2026-12-06"));
 for(const bad of [{...match,opponentProfile:{...match.opponentProfile,teamId:"98"}},{...match,opponentProfile:{...match.opponentProfile,phaseId:"124"}},{...match,opponentProfile:{...match.opponentProfile,season:{...match.opponentProfile.season,wins:2}}},{...match,opponentProfile:{...match.opponentProfile,recent:[{...match.opponentProfile.recent[0],result:"L"}]}},{...match,opponentProfile:{...match.opponentProfile,recent:[{...match.opponentProfile.recent[0],date:"2026-12-01"}]}}])assert.throws(()=>adaptUpcoming("upcoming",{generatedAt,matches:[bad]}));
});
test("scene evidence is independent from shared snapshot, supports historical reopen, animated exact final values and editor changes",()=>{
 const c=adaptUpcoming("upcoming",raw),view=createUpcomingView(c,"10","Gegnercheck",today);
 assert.deepEqual(normalizeUpcomingView(view),view);assert.deepEqual(normalizeDataView(view,null),view);assert.equal(dataViewUsesSnapshot(view),false);
 const p=appendScene(createProject({projectId:"p",templateId:"data-motion"}),createDataScene({sceneId:"up",durationFrames:30,dataView:view}));
 assert.equal(p.dataSnapshot,null);assert.deepEqual(decodeProject(encodeProject(p)),p);assert.doesNotThrow(()=>assertRenderable(p,{exporting:true}));
 const model=prepareDataView(null,view);assert.equal(dataViewAt(model,0).wins,0);assert.deepEqual(dataViewAt(model,1),{wins:1,draws:1,losses:1,goalsFor:80,goalsAgainst:81,progress:1});
 const updated=editScene(p,"up",{type:"data-settings",durationFrames:60,dataView:{...view,headline:"Neuer Titel"}});assert.deepEqual(updated.scenes[0].dataView.upcoming,view.upcoming);
 assert.throws(()=>normalizeProject({...p,scenes:[{...p.scenes[0],dataView:{...view,key:"11"}}]}));
});
test("explicit catalog reads cache only the projection, stale/bad responses retain last good and offline does not fetch",async()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},calls=[];
 const refresh=(payload,online=true)=>refreshDataCatalog("upcoming",{storage,online,fetcher:async(url,options)=>{calls.push({url,options});return {ok:true,text:async()=>JSON.stringify(payload)};}});
 const teamMatch={...match,opponentProfile:{...match.opponentProfile}};delete teamMatch.opponentProfile.topScorers;const teamRaw={generatedAt,matches:[teamMatch,{...teamMatch,id:11,opponentProfile:null}]};
 const legacy=adaptUpcoming("upcoming",raw);storage.setItem("sghnms-reel-catalog-v1:upcoming",JSON.stringify(legacy));
 const x=await refresh(teamRaw);assert.equal(x.state,"fresh");assert.equal(calls[0].url,"/sghnms_analytics/data/upcoming-team-matches.json");assert.equal(calls[0].options.cache,"no-store");assert.equal(calls[0].options.credentials,"omit");assert.ok(![...map.values()].join("").includes("discard private"));
 assert.equal(x.catalog.source,"upcoming-team-matches.json");assert.equal(createUpcomingView(x.catalog,"10","",today).upcoming.source,"upcoming-team-matches.json");assert.equal(createUpcomingView(legacy,"10","",today).upcoming.source,"upcoming-matches.json");
 assert.equal((await refresh(raw)).state,"cached");assert.equal((await refresh({...teamRaw,matches:[teamMatch,teamMatch]})).state,"cached");assert.equal((await refresh({...teamRaw,generatedAt:"2026-11-29T12:00:00Z"})).state,"cached");assert.deepEqual(loadDataCatalog("upcoming",storage),x.catalog);
 const n=calls.length;assert.equal((await refresh(raw,false)).state,"cached");assert.equal(calls.length,n);
});


test("missing new export never falls back to legacy network route",async()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},calls=[];
 const request=()=>refreshDataCatalog("upcoming",{storage,online:true,fetcher:async(url)=>{calls.push(url);return {ok:false,status:404};}});
 const empty=await request();assert.equal(empty.state,"unavailable");assert.equal(empty.catalog,null);
 const legacy=adaptUpcoming("upcoming",raw);storage.setItem("sghnms-reel-catalog-v1:upcoming",JSON.stringify(legacy));
 const fallback=await request();assert.equal(fallback.state,"cached");assert.deepEqual(fallback.catalog,legacy);
 assert.deepEqual(calls,Array(2).fill("/sghnms_analytics/data/upcoming-team-matches.json"));
});
