import test from "node:test";import assert from "node:assert/strict";
import {adaptCatalog,freezeData,resultTotals} from "../public/reels/engine/data-catalog.js";
import {DATA_VIEWS,dataViewOptions,dataViewKeys,normalizeDataView,prepareDataView,dataViewAt,detachDataViews,dataViewSnapshot,dataViewUsesSnapshot,assertPreservedDataViews,createManualView,recommendedCurrentTableSeconds} from "../public/reels/engine/data-motion.js";
import {createProject,createDataScene,normalizeProject,encodeProject,decodeProject} from "../public/reels/engine/project.js";
import {generateDrafts} from "../public/reels/engine/drafts.js";
import {planTemplate,recommendFrames} from "../public/reels/engine/templates.js";
import {appendScene,editScene,editScenes,regenerateArrangement,regenerateMotion,regenerateTransitions,setTiming} from "../public/reels/engine/edit.js";
import {compileTimeline,frameAt} from "../public/reels/engine/timeline.js";
import {assertRenderable} from "../public/reels/engine/render.js";
import {recordHistory,moveHistory} from "../public/reels/engine/history.js";
const generatedAt="2026-11-29T12:00:00Z";
const match=(id,date,team,own,other)=>({id,date,ownTeamId:String(team),ownTeam:{label:team===1?"Team A":"Team B",ageGroup:"senior"},home:{id:team,name:"SG"},away:{id:99,name:"Gegner"},result:{home:own,away:other},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true});
const result=freezeData(adaptCatalog("results",{generatedAt,matches:[match(1,"2026-11-01",1,5,3),match(2,"2026-11-08",2,9,10),match(3,"2026-11-15",1,12,12)]}));
const current={round:3,position:1,played:2,points:4};
const standings=freezeData(adaptCatalog("standings",{generatedAt,teams:[{teamId:"1",team:{label:"Team A"},phases:[{phaseId:"1",phaseName:"Liga",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:8,currentRound:3,current,history:[{round:1,position:4,played:1,points:2},current],dateHistory:[{date:"2026-11-01",observedAt:"2026-11-01T10:00:00Z",position:4,played:1,points:2,teamCount:8},{date:"2026-11-03",observedAt:"2026-11-03T10:00:00Z",position:3,played:1,points:2,teamCount:8},{date:"2026-11-29",observedAt:generatedAt,position:1,played:2,points:4,teamCount:8}]}]}]}));
const currentTablePhase={phaseId:"1",phaseName:"Liga",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:3,currentRound:2,current:{round:2,position:2,played:2,points:3},history:[{round:1,position:2,played:1,points:1},{round:2,position:2,played:2,points:3}],
 table:[
  {position:1,team:{id:11,name:"Team Eins",club:{id:"club1"}},played:2,won:2,drawn:0,lost:0,goalsFor:60,goalsAgainst:40,goalDifference:20,points:4},
  {position:2,team:{id:1,name:"Team A",club:{id:"club2"}},played:2,won:1,drawn:1,lost:0,goalsFor:50,goalsAgainst:45,goalDifference:5,points:3},
  {position:3,team:{id:12,name:"Team Drei",club:{id:"club3"}},played:2,won:0,drawn:0,lost:2,goalsFor:40,goalsAgainst:65,goalDifference:-25,points:0}
 ]};
const currentStandings=freezeData(adaptCatalog("standings",{generatedAt,teams:[{teamId:"1",team:{label:"Team A"},phases:[currentTablePhase]}]}));
const view=(type,key="")=>({type,key}),model=(type,key="",snap=result)=>prepareDataView(snap,view(type,key));
const img={id:"a",storageKey:"p/a",kind:"image",mime:"image/png",bytes:100,width:1600,height:900,sourceFrames:null,hasAudio:false};
const vid={id:"b",storageKey:"p/b",kind:"video",mime:"video/mp4",bytes:100,width:1600,height:900,sourceFrames:12,hasAudio:false};
const base=(media=[],snap=result)=>normalizeProject({...createProject({projectId:"p",templateId:"data-motion",seed:0}),dataSnapshot:snap,media});
test("registry validates source and individual selected record; exact final counts and coherent intermediate totals",()=>{
 const active=dataViewOptions(result).map(o=>o.type),legacy=dataViewOptions(result,{includeLegacy:true}).map(o=>o.type),table=dataViewOptions(standings).map(o=>o.type);
 for(const type of ["count-up","tiles","ring","result","milestone-countup","result-journey"])assert.ok(active.includes(type),"Missing active result template: "+type);
 for(const type of ["bars","race","form","opponent-check"]){assert.ok(!active.includes(type),"Retired template exposed: "+type);assert.ok(legacy.includes(type),"Legacy template unreadable: "+type);}
 for(const type of ["standings-line","standings-table"])assert.ok(table.includes(type),"Missing table template: "+type);const currentTable=dataViewOptions(currentStandings).map(o=>o.type);assert.ok(currentTable.includes("standings-current"),"Missing current table template");
 for(const types of [active,legacy,table]){assert.equal(new Set(types).size,types.length);for(const type of types)assert.ok(DATA_VIEWS[type],"Unregistered template: "+type);}
 assert.deepEqual(new Set(dataViewKeys(result,"result").map(o=>o.key)),new Set(result.rows.map(r=>r.id)));
 for(const type of ["tiles","count-up","bars","ring"]){const m=model(type),first=dataViewAt(m,0),last=dataViewAt(m,1);assert.equal(first.totals.games,0);assert.deepEqual(last.totals,resultTotals(result.rows));for(const t of [.1,.2,.3,.5]){const v=dataViewAt(m,t).totals;assert.equal(v.games,v.wins+v.draws+v.losses);assert.equal(v.goalDifference,v.goalsFor-v.goalsAgainst);}}
 assert.deepEqual(dataViewAt(model("result","2"),1),{own:9,other:10,progress:1});assert.throws(()=>normalizeDataView(view("result","99"),result));assert.throws(()=>normalizeDataView(view("standings-line","1:1"),result));assert.throws(()=>normalizeDataView(view("tiles"),null));
});
test("youth single results support a score count-up without unlocking event flows",()=>{
 const youthMatch={id:46,date:"2026-12-01",ownTeamId:"87276",ownTeam:{label:"MJC 2",ageGroup:"youth"},home:{id:87276,name:"SG Handball Neumünster II"},away:{id:82192,name:"SG DITHMARSCHEN SÜD"},result:{home:46,away:46},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true,analyticsAvailable:true};
 const snapshot=freezeData(adaptCatalog("results",{generatedAt:"2026-12-01T13:00:00Z",matches:[youthMatch]}));
 assert.ok(dataViewOptions(snapshot).some(x=>x.type==="result"));assert.ok(!dataViewOptions(snapshot).some(x=>x.type==="match-flow"));
 const m=prepareDataView(snapshot,{type:"result",key:"46"}),mid=dataViewAt(m,.5),end=dataViewAt(m,1);
 assert.ok(mid.own>0&&mid.own<46);assert.equal(mid.own,mid.other);assert.deepEqual(end,{own:46,other:46,progress:1});
});
test("race uses actual match dates; standings use actual observation dates without matchday gaps",()=>{
 const race=model("race");assert.deepEqual(race.steps.map(s=>s.date),["2026-11-01","2026-11-08","2026-11-15"]);assert.deepEqual(dataViewAt(race,1).bars.map(b=>[b.id,b.value]),[["1",17],["2",9]]);assert.equal(dataViewAt(race,0).bars[0].value,5);
 const form=model("form");assert.deepEqual(dataViewAt(form,1).points.map(p=>p.value),[2,-1,0]);
 const table=model("standings-line","1:1",standings),mid=dataViewAt(table,.3),end=dataViewAt(table,1);
 assert.equal(mid.date,"2026-11-11");assert.equal(mid.current.position,3);assert.equal(mid.current.played,1);assert.equal(mid.current.date,"2026-11-03");assert.equal(mid.observed,false);assert.equal(mid.segments.at(-1)[1].day,mid.day);
 assert.equal(end.current.position,1);assert.equal(end.segments.length,4);assert.equal(end.date,"2026-11-29");assert.deepEqual(dataViewAt(model("standings-table","1:1",standings),1).visible.map(p=>p.date),["2026-11-01","2026-11-03","2026-11-29"]);
 for(let i=0;i<100;i++){const s=dataViewAt(table,i/99);assert.ok(s.current);assert.ok(s.current.date<=s.date);}
});
test("current table reveals official rows successively and keeps exact requested columns",()=>{
 const m=model("standings-current","1:1",currentStandings),start=dataViewAt(m,0),mid=dataViewAt(m,.4),end=dataViewAt(m,1);
 assert.equal(start.visible.length,0);assert.ok(mid.visible.length>0&&mid.visible.length<3);assert.equal(end.visible.length,3);assert.equal(end.final,true);
 assert.deepEqual(end.visible.map(r=>[r.position,r.played,r.points+":"+r.pointsAgainst,r.goalsFor+":"+r.goalsAgainst,r.goalDifference]),[[1,2,"4:0","60:40",20],[2,2,"3:1","50:45",5],[3,2,"0:4","40:65",-25]]);
 assert.ok(recommendedCurrentTableSeconds(3)>=9);assert.ok(recommendedCurrentTableSeconds(18)<=18);
 assert.throws(()=>normalizeDataView(view("standings-current","1:1"),standings));
});

test("independent story snapshots coexist across result and standings sources; shorter duration speeds up the full data animation",()=>{
 let p=createProject({projectId:"multi",templateId:"data-motion",seed:0});
 p=appendScene(p,createDataScene({sceneId:"streak-source",dataView:{...view("tiles"),snapshot:result},durationFrames:30}));
 p=appendScene(p,createDataScene({sceneId:"table",dataView:{...view("standings-current","1:1"),snapshot:currentStandings},durationFrames:300}));
 assert.equal(p.dataSnapshot,null);assert.equal(p.scenes.length,2);assert.equal(dataViewUsesSnapshot(p.scenes[0].dataView),false);assert.equal(dataViewUsesSnapshot(p.scenes[1].dataView),false);
 assert.deepEqual(dataViewSnapshot(p.scenes[0].dataView,null),result);assert.deepEqual(dataViewSnapshot(p.scenes[1].dataView,null),currentStandings);
 assert.deepEqual(decodeProject(encodeProject(p)),p);assert.doesNotThrow(()=>assertRenderable(p,{exporting:true}));
 const fast=editScene(p,"table",{type:"data-settings",durationFrames:150,dataView:p.scenes[1].dataView,transition:"cut"});
 const slowTimeline=compileTimeline(p),fastTimeline=compileTimeline(fast),wallFrame=30+75;
 const slowPhase=frameAt(slowTimeline,wallFrame).phase,fastPhase=frameAt(fastTimeline,wallFrame).phase,model=prepareDataView(null,p.scenes[1].dataView);
 assert.ok(fastPhase>slowPhase*1.9,"halving scene duration approximately doubles normalized animation progress at the same wall time");
 assert.ok(dataViewAt(model,fastPhase).visible.length>dataViewAt(model,slowPhase).visible.length,"shorter table scene reveals more rows at the same wall time");
 assert.equal(dataViewAt(model,frameAt(fastTimeline,179).phase).visible.length,3);assert.equal(dataViewAt(model,frameAt(fastTimeline,179).phase).final,true);
 assert.deepEqual(fast.scenes[1].dataView.snapshot,currentStandings,"duration edit must not trim or replace frozen evidence");
});

test("data-only and mixed draft plans are deterministic, use no fake media and keep all sources in order",()=>{
 for(const p of [base(),base([img,vid]),base([vid]),base([],standings)]){
  const ds=generateDrafts(p);assert.equal(ds.length,3);assert.deepEqual(ds,generateDrafts(p));
  for(const d of ds){assert.deepEqual(d.project.media,p.media);assert.deepEqual(d.project.dataSnapshot,p.dataSnapshot);assert.deepEqual(d.project.scenes[0].mediaRefs,[]);assert.ok(d.project.scenes[0].dataView);assert.deepEqual(d.project.scenes.flatMap(s=>s.mediaRefs),p.media.map(m=>m.id));assert.equal(compileTimeline(d.project).totalFrames,d.totalFrames);assert.doesNotThrow(()=>assertRenderable(d.project,{exporting:true}));}
 }
 const short=planTemplate(base([vid]),{targetFrames:30});assert.equal(short.project.scenes[1].durationFrames,12);assert.equal(short.project.scenes[0].durationFrames,18);
 assert.throws(()=>planTemplate(base([],null)));assert.throws(()=>planTemplate(base([img,vid]),{targetFrames:30}));
 assert.equal(recommendFrames(base()),180);
});
test("scene edit, cover, history, fixed timing and regeneration protect data sources",()=>{
 const p=base(),s=createDataScene({sceneId:"d",dataView:view("tiles"),durationFrames:60}),q=appendScene(p,s);assert.equal(compileTimeline(q).totalFrames,60);assert.equal(frameAt(compileTimeline(q),59).sourceFrame,null);assert.deepEqual(decodeProject(encodeProject(q)),q);
 const edited=editScene(q,"d",{type:"data-settings",durationFrames:45,dataView:view("result","1"),transition:"cut"});assert.equal(edited.scenes[0].durationFrames,45);assert.deepEqual(edited.scenes[0].dataView,view("result","1"));
 assert.deepEqual(regenerateMotion(edited).project,edited);assert.deepEqual(regenerateTransitions(edited).project,edited);assert.deepEqual(regenerateArrangement(edited).project,edited);
 assert.throws(()=>normalizeProject({...q,dataSnapshot:null}));assert.throws(()=>normalizeProject({...q,scenes:[{...s,mediaRefs:["a"]}]}));assert.throws(()=>editScenes(q,["d"],{type:"motion",motion:{type:"zoom",direction:"in",intensity:1}}));assert.throws(()=>editScenes(q,["d"],{type:"photo",settings:{}}));
 const copied=editScene(edited,"d",{type:"duplicate",newId:"copy"});assert.equal(copied.scenes.length,2);assert.deepEqual(copied.scenes[1].dataView,edited.scenes[0].dataView);
 const fixed=setTiming(q,"fixed",90);assert.equal(compileTimeline(fixed).totalFrames,90);
 const h=recordHistory(q,edited,null);assert.deepEqual(moveHistory(edited,h,"undo").project,q);
});

test("legacy round-only snapshots remain readable but cannot generate a falsely dated chart",()=>{
 const legacy={...standings,rows:standings.rows.map(({dateHistory,...row})=>row)};
 assert.equal(dataViewOptions(legacy).length,0);assert.throws(()=>normalizeDataView(view("standings-line","1:1"),legacy));
 assert.doesNotThrow(()=>normalizeProject({...base(),dataSnapshot:legacy}));assert.throws(()=>planTemplate(base([],legacy)));
 const p=standings.rows[0],invalid={...standings,rows:[{...p,dateHistory:[...p.dateHistory,{...p.dateHistory.at(-1)}]}]};
 assert.throws(()=>normalizeProject({...base(),dataSnapshot:invalid}));
 const future={...standings,rows:[{...p,dateHistory:p.dateHistory.map((x,i)=>i===0?{...x,observedAt:"2026-11-02T10:00:00Z"}:x)}]};assert.throws(()=>normalizeProject({...base(),dataSnapshot:future}));
});

test("opponent check uses both verified team identities, never club-name matching",()=>{
 const a=match(10,"2026-11-01",1,5,3),b=match(11,"2026-11-02",1,4,4),c=match(12,"2026-11-03",1,9,10),d=match(13,"2026-11-04",2,3,7);
 const snapshot=freezeData(adaptCatalog("results",{generatedAt,matches:[a,{...b,away:{id:99,name:"Gegner umbenannt"}},{...c,away:{id:98,name:"Gegner"}},d]}));
 assert.equal(dataViewKeys(snapshot,"opponent-check").length,3);
 const m=model("opponent-check","1:99",snapshot);
 assert.deepEqual(m.pair.rows.map(r=>r.id),["10","11"]);
 assert.equal(m.pair.opponent,"Gegner umbenannt");
 assert.deepEqual(dataViewAt(m,1).totals,{games:2,wins:1,draws:1,losses:0,goalsFor:9,goalsAgainst:7,goalDifference:2});
 assert.equal(dataViewAt(m,0).totals.games,0);
 assert.throws(()=>normalizeDataView(view("opponent-check","1:77"),snapshot));
 const legacy={...snapshot,rows:snapshot.rows.map(({opponentId,...r})=>r)};
 assert.ok(!dataViewOptions(legacy).some(o=>o.type==="opponent-check"));
 assert.doesNotThrow(()=>normalizeProject({...base(),dataSnapshot:legacy}));
 const p=appendScene(base([],snapshot),createDataScene({sceneId:"op",durationFrames:30,dataView:view("opponent-check","1:99")}));
 assert.ok(p.cover.frame!==null);
 assert.deepEqual(decodeProject(encodeProject(p)),p);
});

test("independent frozen evidence survives source switch, editor changes and history",()=>{
 const original=appendScene(base(),createDataScene({sceneId:"results",dataView:view("tiles"),durationFrames:30}));
 const override=createManualView(result,{metric:"goalsFor",value:27,source:"Korrektur",reason:"Test",recordedAt:generatedAt});
 const initial=appendScene(original,createDataScene({sceneId:"override",dataView:override,durationFrames:30}));
 const detached=normalizeProject(detachDataViews(initial));
 assert.equal(detached.scenes.length,2);
 for(const s of detached.scenes){assert.equal(dataViewUsesSnapshot(s.dataView),false);assert.deepEqual(dataViewSnapshot(s.dataView,null),result);}
 assert.doesNotThrow(()=>assertPreservedDataViews(initial,detached));
 const switched=normalizeProject({...detached,dataSnapshot:standings});
 assert.doesNotThrow(()=>assertPreservedDataViews(detached,switched));
 const mixed=appendScene(switched,createDataScene({sceneId:"standing",dataView:view("standings-line","1:1"),durationFrames:30}));
 assert.deepEqual(decodeProject(encodeProject(mixed)),mixed);
 assert.equal(dataViewAt(prepareDataView(mixed.dataSnapshot,mixed.scenes[0].dataView),1).totals.goalsFor,26);
 assert.equal(dataViewAt(prepareDataView(mixed.dataSnapshot,mixed.scenes[1].dataView),1).value,27);
 assert.equal(dataViewAt(prepareDataView(mixed.dataSnapshot,mixed.scenes[2].dataView),1).current.position,1);
 const changed=editScene(mixed,"results",{type:"data-settings",dataView:{...mixed.scenes[0].dataView,headline:"Neuer Titel"},durationFrames:40});
 assert.deepEqual(changed.scenes[0].dataView.snapshot,result);
 assert.doesNotThrow(()=>assertPreservedDataViews(mixed,changed));
 const history=recordHistory(initial,detached,null);
 assert.deepEqual(moveHistory(detached,history,"undo").project,initial);
 const bad={...mixed,scenes:mixed.scenes.map(s=>s.id==="results"?{...s,dataView:{...s.dataView,snapshot:{...result,generatedAt:"2026-11-30T12:00:00Z"}}}:s)};
 assert.throws(()=>assertPreservedDataViews(mixed,normalizeProject(bad)));
 assert.throws(()=>normalizeDataView({...view("tiles"),snapshot:standings},result));
 assert.throws(()=>normalizeDataView({...view("tiles"),snapshot:null},result));
 assert.throws(()=>normalizeDataView({...createManualView(null,{label:"Test",value:1,source:"Test",recordedAt:generatedAt}),snapshot:result},result));
 assert.throws(()=>detachDataViews(detached));
 assert.doesNotThrow(()=>assertRenderable(mixed,{exporting:true}));
});
