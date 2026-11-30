import test from "node:test";import assert from "node:assert/strict";
import {createManualView,normalizeDataView,prepareDataView,dataViewAt,manualOriginal,MANUAL_METRICS} from "../public/reels/engine/data-motion.js";
import {adaptCatalog,freezeData,resultTotals} from "../public/reels/engine/data-catalog.js";
import {createProject,createDataScene,normalizeProject,encodeProject,decodeProject} from "../public/reels/engine/project.js";
import {appendScene,editScene} from "../public/reels/engine/edit.js";
import {assertRenderable} from "../public/reels/engine/render.js";
import {recordHistory,moveHistory} from "../public/reels/engine/history.js";
const recordedAt="2026-11-30T12:00:00.000Z",generatedAt="2026-11-29T12:00:00Z";
const match={id:1,date:"2026-11-29",ownTeamId:"86805",ownTeam:{label:"HERREN 1"},home:{id:99,name:"Gegner"},away:{id:86805,name:"SG"},result:{home:4,away:5},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true};
const snapshot=freezeData(adaptCatalog("results",{generatedAt,matches:[match]}),{teamId:"86805"});
const params={label:"Trainingsstunden",unit:"h",value:12.125,source:"Vereinsstatistik",recordedAt};
const scene=(view,id="m")=>createDataScene({sceneId:id,durationFrames:30,dataView:view});
const base=createProject({projectId:"p",templateId:"data-motion"});
test("standalone manual signed decimal or zero without backend snapshot",()=>{
 for(const value of [12.125,-4.75,0]){
  const view=createManualView(null,{...params,value});
  assert.equal(view.manual.original,null);assert.deepEqual(normalizeDataView(view,null),view);
  const p=appendScene(base,scene(view));assert.equal(p.dataSnapshot,null);assert.deepEqual(decodeProject(encodeProject(p)),p);
  assert.doesNotThrow(()=>assertRenderable(p,{exporting:true}));
  const model=prepareDataView(null,view);assert.equal(dataViewAt(model,0).value,0);assert.equal(dataViewAt(model,1).value,value);
  assert.doesNotThrow(()=>normalizeProject({...p,dataSnapshot:snapshot}));
 }
 for(const bad of [{value:NaN},{value:Infinity},{value:1.23456},{value:1e10},{source:" "},{label:""},{recordedAt:"invalid"}])assert.throws(()=>createManualView(null,{...params,...bad}));
 assert.throws(()=>createManualView(null,{...params,metric:"goalsFor",reason:"Korrektur",value:3}));
});
test("aggregate override preserves exact original and official scene independently",()=>{
 const view=createManualView(snapshot,{...params,metric:"goalsFor",reason:"Korrektur",value:7});
 assert.deepEqual(view.manual.original,manualOriginal(snapshot,"goalsFor"));
 assert.equal(view.manual.original.value,5);assert.equal(view.manual.label,"Tore");assert.equal(view.manual.unit,"");
 const p=appendScene(appendScene(normalizeProject({...base,dataSnapshot:snapshot}),scene({type:"count-up",key:""},"official")),scene(view));
 assert.deepEqual(p.dataSnapshot,snapshot);assert.equal(resultTotals(p.dataSnapshot.rows).goalsFor,5);
 assert.equal(dataViewAt(prepareDataView(snapshot,p.scenes[0].dataView),1).totals.goalsFor,5);
 assert.equal(dataViewAt(prepareDataView(snapshot,p.scenes[1].dataView),1).value,7);
 assert.deepEqual(decodeProject(encodeProject(p)),p);
 for(const metric of Object.keys(MANUAL_METRICS))assert.equal(manualOriginal(snapshot,metric).value,resultTotals(snapshot.rows)[metric]);
 for(const bad of [{reason:""},{value:-1},{value:3.5},{metric:"unknown"}])assert.throws(()=>createManualView(snapshot,{...params,metric:"goalsFor",reason:"Korrektur",value:7,...bad}));
 assert.throws(()=>normalizeDataView({...view,manual:{...view.manual,original:{...view.manual.original,value:99}}},snapshot));
 assert.throws(()=>normalizeDataView(view,null));
 assert.throws(()=>normalizeProject({...p,dataSnapshot:{...snapshot,generatedAt:"2026-11-30T12:00:00Z"}}));
 const updated=createManualView(snapshot,{...params,metric:"goalsFor",reason:"Weitere Korrektur",value:8});
 const q=editScene(p,"m",{type:"data-settings",durationFrames:30,dataView:updated});
 const h=recordHistory(p,q,null);assert.deepEqual(moveHistory(q,h,"undo").project,p);assert.equal(q.scenes[1].dataView.manual.original.value,5);assert.deepEqual(q.dataSnapshot,p.dataSnapshot);
});
