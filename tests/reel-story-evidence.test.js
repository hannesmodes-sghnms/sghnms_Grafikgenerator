import test from "node:test";import assert from "node:assert/strict";
import {adaptCatalog,freezeData,normalizeDataSnapshot} from "../public/reels/engine/data-catalog.js";
import {storySuggestions,adoptStory} from "../public/reels/engine/story.js";
import {recommendedFlowSeconds} from "../public/reels/engine/match-flow.js";
import {prepareDataView,dataViewAt} from "../public/reels/engine/data-motion.js";
const generatedAt="2026-11-29T12:00:00Z";
const match=(id,date,own,other,opponent=99,team=86805)=>({id,date,ownTeamId:String(team),ownTeam:{label:team===86805?"HERREN 1":"HERREN 2",ageGroup:"senior"},home:{id:team,name:"SG"},away:{id:opponent,name:"Gegner"},result:{home:own,away:other},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true});
const raw={generatedAt,matches:[match(1,"2026-11-01",4,3),match(2,"2026-11-08",3,3),match(3,"2026-11-15",1,5,98),match(4,"2026-11-22",2,3,99,86806)]};
const catalog=adaptCatalog("results",raw);
function evidence(id,sequence){
 const r=catalog.rows.find(r=>r.id===String(id)),snap=freezeData({...catalog,rows:[r]},{scope:"league",teamId:r.teamId,from:r.date,to:r.date});
 let own=0,other=0;const goals=[...sequence].map((side,i)=>{if(side==="o")own++;else other++;return {seconds:30*(i+1),own,other};});
 return normalizeDataSnapshot({...snap,flow:{schema:1,matchId:r.id,source:"match-analytics/"+r.id+".json",generatedAt,quality:"verified",seconds:3600,goals}});
}
test("opponent stories group exact team pairs and preserve filter, not club names",()=>{
 const stories=storySuggestions(catalog),pair=stories.find(s=>s.id==="86805:opponent:99");
 assert.ok(pair);assert.match(pair.detail,/2 direkte Duelle.*1 Siege.*1 Remis/);assert.equal(stories.filter(s=>s.rule.startsWith("opponent:")).length,1);
 const adopted=adoptStory(catalog,{},[],pair.id),model=prepareDataView(adopted.snapshot,adopted.view);
 assert.deepEqual(model.pair.rows.map(r=>r.id),["1","2"]);assert.equal(dataViewAt(model,1).totals.goalsFor,7);
 assert.ok(!storySuggestions(catalog,{last:1}).some(s=>s.rule.startsWith("opponent:")));
 assert.ok(!storySuggestions({...catalog,rows:catalog.rows.map(({opponentId,...r})=>r)}).some(s=>s.rule.startsWith("opponent:")));
 const rotated=storySuggestions(catalog,{},[{teamId:"86805",count:2,last:1}]);assert.equal(rotated[0].teamId,"86806");assert.equal(rotated[1].teamId,"86805");
});
test("comebacks and draw recoveries require matching canonical event evidence",()=>{
 const win=evidence(1,"xxxoooo"),draw=evidence(2,"xxxooo");
 assert.ok(!storySuggestions(catalog).some(s=>["comeback","draw-recovery","lead-changes"].includes(s.rule)));
 const stories=storySuggestions(catalog,{},[],[win,draw,win]);const w=stories.find(s=>s.rule==="comeback"),d=stories.find(s=>s.rule==="draw-recovery");
 assert.match(w.headline,/Aufholjagd nach 3 Toren Rückstand/);assert.match(d.headline,/Aufholjagd zum Remis nach 3 Toren Rückstand/);
 assert.equal(w.recommendedSeconds,recommendedFlowSeconds(win.flow),"explicit editorial recommendation must use the same legible count-up as the neutral visualization");
 assert.equal(d.recommendedSeconds,recommendedFlowSeconds(draw.flow));
 assert.deepEqual(adoptStory(catalog,{},[],w.id,[win]).snapshot,win);
 assert.throws(()=>adoptStory(catalog,{},[],w.id,[]));
 assert.ok(!storySuggestions(catalog,{from:"2026-11-02"},[],[win]).some(s=>s.rule==="comeback"));
 const changed=adaptCatalog("results",{...raw,matches:[{...raw.matches[0],result:{home:5,away:3}},...raw.matches.slice(1)]});
 assert.ok(!storySuggestions(changed,{},[],[win]).some(s=>s.rule==="comeback"));
 const alternate=evidence(1,"oxxxooo");assert.ok(!storySuggestions(catalog,{},[],[win,alternate]).some(s=>s.id===w.id));
 assert.ok(!storySuggestions(catalog,{},[],[{...win,flow:{...win.flow,goals:[]}}]).some(s=>s.rule==="comeback"));
});
test("lead changes are derived from distinct verified score checkpoints",()=>{
 const flow=evidence(1,"oxxoo xo".replaceAll(" ","")); // 4 own, 3 other: +1, -1, +1
 const s=storySuggestions(catalog,{},[],[flow]).find(s=>s.rule==="lead-changes");assert.ok(s);assert.match(s.headline,/2 Führungswechsel/);
});
