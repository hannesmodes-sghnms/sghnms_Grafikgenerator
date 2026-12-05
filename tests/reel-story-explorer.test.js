import test from "node:test";import assert from "node:assert/strict";
import {periodBounds,teamGroup} from "../public/reels/engine/data-periods.js";
import {adaptCatalog,selectData,freezeData,normalizeDataSnapshot} from "../public/reels/engine/data-catalog.js";
import {STORY_CLUSTERS,clusterStories,storySuggestions,adoptStory,readRotation,recordRotation} from "../public/reels/engine/story.js";
import {prepareDataView} from "../public/reels/engine/data-motion.js";
const generatedAt="2026-11-30T12:00:00Z";
const match=(id,date,teamId,label,own,other)=>({id,date,ownTeamId:String(teamId),ownTeam:{label},home:{id:teamId,name:"SG"},away:{id:99,name:"Gegner"},result:{home:own,away:other},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true});
const rows=[match(1,"2026-11-01",1,"WJE 2",20,25),match(2,"2026-11-08",1,"WJE 2",20,25),match(3,"2026-11-15",1,"WJE 2",25,24),match(4,"2026-11-22",1,"WJE 2",35,30),match(5,"2026-11-01",2,"HERREN 1",5,15),match(6,"2026-11-15",2,"HERREN 1",7,12),match(7,"2026-11-29",2,"HERREN 1",10,11)];
const catalog=adaptCatalog("results",{generatedAt,matches:rows});
test("Berlin calendar presets use dates, Monday-Sunday weeks and Friday-Sunday weekends",()=>{
 assert.deepEqual(periodBounds("weekend","2026-11-30"),{from:"2026-11-27",to:"2026-11-29"});
 assert.deepEqual(periodBounds("weekend","2026-11-28"),{from:"2026-11-27",to:"2026-11-29"});
 assert.deepEqual(periodBounds("week","2026-01-01"),{from:"2025-12-29",to:"2026-01-04"});
 assert.deepEqual(periodBounds("month","2028-02-29"),{from:"2028-02-01",to:"2028-02-29"});
 assert.deepEqual(periodBounds("quarter","2026-12-31"),{from:"2026-10-01",to:"2026-12-31"});
 assert.deepEqual(periodBounds("year","2026-12-31"),{from:"2026-01-01",to:"2026-12-31"});
 assert.deepEqual(periodBounds("season","2027-01-01"),{from:"2026-07-01",to:"2027-06-30"});
 assert.throws(()=>periodBounds("month","2026-02-30"));
});
test("group and last-X filters are explicit and survive snapshot roundtrip",()=>{
 assert.equal(teamGroup("WJE 2","E"),true);assert.equal(teamGroup("HERREN 1","youth"),false);
 assert.equal(selectData(catalog,{group:"E"}).length,4);assert.equal(selectData(catalog,{group:"senior"}).length,3);
 assert.deepEqual(selectData(catalog,{last:2}).map(r=>r.id),["7","4"]);
 const snapshot=freezeData(catalog,{group:"youth",last:2});assert.deepEqual(snapshot.rows.map(r=>r.id),["4","3"]);assert.deepEqual(normalizeDataSnapshot(snapshot),snapshot);
 assert.throws(()=>selectData(catalog,{last:501}));assert.throws(()=>selectData(catalog,{group:"bogus"}));
});
test("stories remain factual and round-robin includes a losing team before another topic for a winner",()=>{
 const topics=storySuggestions(catalog);assert.equal(new Set(topics.slice(0,2).map(s=>s.teamId)).size,2);assert.ok(topics.some(s=>s.teamId==="2"&&s.rule==="latest"));assert.ok(!topics.some(s=>s.rule==="close"));assert.ok(topics.some(s=>s.teamId==="1"&&s.rule==="wins"));assert.ok(topics.some(s=>s.teamId==="1"&&s.rule==="goals"));
 const cut=storySuggestions(catalog,{to:"2026-11-15"});assert.ok(cut.some(s=>s.rule==="loss-end"));assert.ok(cut.some(s=>s.rule==="first-win"&&s.detail.includes("nicht zwingend der Saison")));
 const ranked=storySuggestions(catalog,{},[{teamId:"1",count:2,last:10}]);assert.equal(ranked[0].teamId,"2");
 const ambiguous=adaptCatalog("results",{generatedAt,matches:[...rows,match(8,"2026-11-22",1,"WJE 2",1,2)]});assert.ok(!storySuggestions(ambiguous,{teamId:"1",last:2}).some(s=>["wins","loss-end","first-win","goals"].includes(s.rule)));
});
test("manual adoption freezes only the selected evidence and never writes rotation until explicitly recorded",()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const f={last:2},topics=storySuggestions(catalog,f,readRotation(storage)),item=topics.find(s=>s.teamId==="1");
 const adopted=adoptStory(catalog,f,[],item.id);assert.ok(adopted.snapshot.rows.some(r=>r.id==="4"));assert.ok(adopted.snapshot.rows.every(r=>r.date<="2026-11-22"));assert.equal(adopted.snapshot.filter.to,"2026-11-22");assert.equal(prepareDataView(adopted.snapshot,adopted.view).title,item.headline);assert.deepEqual(readRotation(storage),[]);
 assert.equal(recordRotation(item.teamId,storage,100),true);assert.deepEqual(readRotation(storage),[{teamId:"1",count:1,last:100}]);assert.equal(storySuggestions(catalog,f,readRotation(storage))[0].teamId,"2");assert.throws(()=>adoptStory(catalog,f,[],"unknown"));
});
test("standings stories use dated observations and never claim change from round-only history",()=>{
 const current={round:3,position:2,played:2,points:4},p={phaseId:"1",phaseName:"Liga",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:8,currentRound:3,current,history:[{round:1,position:5,played:1,points:2},current]};
 const make=phase=>adaptCatalog("standings",{generatedAt,teams:[{teamId:"1",team:{label:"WJE 2"},phases:[phase]}]});
 assert.deepEqual(storySuggestions(make(p)),[]);
 const dated=make({...p,dateHistory:[{date:"2026-11-01",observedAt:"2026-11-01T10:00:00Z",position:5,played:1,points:2,teamCount:8},{date:"2026-11-30",observedAt:generatedAt,position:2,played:2,points:4,teamCount:8}]});
 const s=storySuggestions(dated)[0];assert.equal(s.view.type,"standings-line");assert.ok(storySuggestions(dated).some(t=>t.rule==="top-three"));assert.match(storySuggestions(dated).find(t=>t.rule==="standing").detail,/von Platz 5 auf 2/);assert.equal(s.view.type,"standings-line");assert.equal(adoptStory(dated,{},[],s.id).snapshot.rows.length,1);
});

test("current table story freezes the complete published table and recommends a readable duration",()=>{
 const current={round:2,position:2,played:2,points:3},p={phaseId:"1",phaseName:"Testliga",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:3,currentRound:2,current,history:[{round:1,position:2,played:1,points:1},current],
  table:[
   {position:1,team:{id:11,name:"Team Eins",club:{id:"club1"}},played:2,won:2,drawn:0,lost:0,goalsFor:60,goalsAgainst:40,goalDifference:20,points:4},
   {position:2,team:{id:1,name:"WJE 2",club:{id:"club2"}},played:2,won:1,drawn:1,lost:0,goalsFor:50,goalsAgainst:45,goalDifference:5,points:3},
   {position:3,team:{id:12,name:"Team Drei",club:{id:"club3"}},played:2,won:0,drawn:0,lost:2,goalsFor:40,goalsAgainst:65,goalDifference:-25,points:0}
  ]};
 const standings=adaptCatalog("standings",{generatedAt,teams:[{teamId:"1",team:{label:"WJE 2"},phases:[p]}]}),topic=storySuggestions(standings).find(t=>t.rule==="current-table");
 assert.ok(topic);assert.equal(topic.view.type,"standings-current");assert.match(topic.headline,/Aktuelle Tabelle/);assert.match(topic.detail,/3 Mannschaften/);assert.ok(topic.recommendedSeconds>=9);
 const adopted=adoptStory(standings,{},[],topic.id),model=prepareDataView(adopted.snapshot,adopted.view);
 assert.equal(adopted.snapshot.rows.length,1);assert.equal(model.table.length,3);assert.equal(model.table[1].pointsAgainst,1);
});

test("winning story adopts only consecutive wins and deterministic countup",()=>{
 const topic=storySuggestions(catalog).find(s=>s.rule==="wins");assert.equal(topic.view.type,"streak-countup");assert.deepEqual(topic.rows.map(r=>r.id),["3","4"]);assert.ok(topic.recommendedSeconds>=6);
 const adopted=adoptStory(catalog,{},[],topic.id);const model=prepareDataView(adopted.snapshot,adopted.view);assert.deepEqual(model.streak.rows.map(r=>r.id),["3","4"]);
});

test('new journey variants freeze their exact result evidence',()=>{const cut={to:'2026-11-15'};for(const rule of ['first-win','loss-end']){const topic=storySuggestions(catalog,cut).find(t=>t.rule===rule);assert.ok(topic);const a=adoptStory(catalog,cut,[],topic.id);const m=prepareDataView(a.snapshot,a.view);assert.equal(m.streak.variant,rule);assert.deepEqual(m.streak.rows.map(r=>r.id),['1','2','3']);}});

test("weekend selects trigger, not historical context",()=>{const f={from:"2026-11-22",to:"2026-11-22"},t=storySuggestions(catalog,f).find(s=>s.rule==="wins");assert.equal(t.triggerDate,"2026-11-22");assert.deepEqual(t.rows.map(r=>r.id),["3","4"]);assert.equal(adoptStory(catalog,f,[],t.id).snapshot.rows.length,2);});
test("first point after three losses, no later result in historical context",()=>{const matches=[...Array.from({length:3},(_,i)=>match(i+1,"2026-11-0"+(i+1),1,"WJE 2",10,20)),match(4,"2026-11-08",1,"WJE 2",20,20),match(5,"2026-11-15",1,"WJE 2",21,20)];const c=adaptCatalog("results",{generatedAt,matches}),f={from:"2026-11-08",to:"2026-11-08"};const t=storySuggestions(c,f).find(s=>s.rule==="first-points");assert.ok(t);assert.equal(t.rows.length,4);assert.ok(!storySuggestions(c,f).some(s=>s.rule==="loss-end"));assert.equal(prepareDataView(adoptStory(c,f,[],t.id).snapshot,t.view).streak.variant,"first-points");});

test("editorial clusters partition all suggestions without changing rotation within each cluster",()=>{
 const rules=[...STORY_CLUSTERS.flatMap(c=>c.rules),"future-rule"];
 const input=rules.map((rule,i)=>({id:String(i),rule})).reverse(),clusters=clusterStories(input);
 assert.deepEqual(clusters.map(c=>c.id),STORY_CLUSTERS.filter(c=>c.rules.length||c.id==="other").map(c=>c.id));assert.equal(clusters.flatMap(c=>c.stories).length,input.length);assert.equal(new Set(clusters.flatMap(c=>c.stories.map(s=>s.id))).size,input.length);
 for(const c of clusters)assert.deepEqual(c.stories,input.filter(s=>c.stories.includes(s)));
 assert.deepEqual(clusterStories([]),[]);for(const [rule,id] of [["wins","series"],["favorite","turning-points"],["revenge","turning-points"],["first-points","turning-points"],["comeback","match"],["standing","standings"],["goals","milestones"],["latest","overview"]])assert.ok(clusters.find(c=>c.id===id)?.stories.some(s=>s.rule===rule),rule+" must belong to "+id);assert.ok(!STORY_CLUSTERS.some(c=>c.id==="opponents"||c.rules.some(r=>["close","lead-changes","opponent"].includes(r))));assert.equal(clusters.find(c=>c.id==="other").stories[0].rule,"future-rule");
});
