import test from "node:test";
import assert from "node:assert/strict";
import {adaptUpcoming} from "../public/reels/engine/upcoming.js";
import {upcomingStorySuggestions,adoptUpcomingStory} from "../public/reels/engine/story.js";
const generatedAt="2026-11-30T12:00:00Z";
const fixture=(id,date,teamId,team,opponentId,opponent,season,profile=true)=>({id,date,time:"15:00",ownTeamId:teamId,ownTeam:{label:team},home:{id:opponentId,name:opponent},away:{id:teamId,name:"SG"},result:{home:null,away:null},status:{finished:false,live:false},competitionScope:"league",statsRelevant:true,phase:{id:123,name:"Liga A"},competition:"Liga",...(profile?{opponentProfile:{teamId:opponentId,phaseId:"123",season,recent:[]}}:{})});
const strong={games:10,wins:10,draws:0,losses:0,goalsFor:400,goalsAgainst:200,goalDifference:200};
const weak={games:10,wins:0,draws:0,losses:10,goalsFor:200,goalsAgainst:400,goalDifference:-200};
const zero={games:0,wins:0,draws:0,losses:0,goalsFor:0,goalsAgainst:0,goalDifference:0};
const raw={generatedAt,matches:[fixture(1,"2026-12-01","86805","HERREN 1","99","Stark",strong),fixture(2,"2026-12-02","86806","HERREN 2","98","Schwach",weak),fixture(3,"2026-12-08","86805","HERREN 1","97","Ohne Spiele",zero),fixture(4,"2026-12-09","86806","HERREN 2","96","Ohne Profil",weak,false)]};
const catalog=adaptUpcoming("upcoming",raw);
test("every usable opponent profile has equal sporting priority; rotation comes first",()=>{
 const base=upcomingStorySuggestions(catalog);
 assert.deepEqual(base.map(x=>x.id),["86805:upcoming:1","86806:upcoming:2"]);
 assert.ok(base.every(x=>x.priority===50));assert.match(base[0].detail,/10 Spiele · 10 Siege/);assert.match(base[1].detail,/10 Spiele · 0 Siege/);
 const rotated=upcomingStorySuggestions(catalog,{},[{teamId:"86805",count:2,last:1}]);
 assert.equal(rotated[0].teamId,"86806");assert.equal(rotated[1].teamId,"86805");
 assert.ok(!base.some(x=>x.matchId==="3"||x.matchId==="4"));
});
test("team/date filtering and adoption freeze exactly the selected opponent evidence",()=>{
 assert.deepEqual(upcomingStorySuggestions(catalog,{teamId:"86806"}).map(x=>x.matchId),["2"]);
 assert.deepEqual(upcomingStorySuggestions(catalog,{from:"2026-12-02",to:"2026-12-02"}).map(x=>x.matchId),["2"]);
 const s=upcomingStorySuggestions(catalog,{},[])[0],adopted=adoptUpcomingStory(catalog,{},[],s.id);
 assert.equal(adopted.teamId,"86805");assert.equal(adopted.view.type,"upcoming-opponent");assert.equal(adopted.view.key,"1");assert.equal(adopted.view.upcoming.match.profile.season.wins,10);assert.equal(adopted.view.headline,s.headline);
 assert.throws(()=>adoptUpcomingStory(catalog,{teamId:"86806"},[],s.id));
});
test("future story selection is deterministic for the published source date, not wall-clock now",()=>{
 const historical={generatedAt:"2026-01-01T12:00:00Z",matches:[
  fixture(21,"2026-02-01","86805","HERREN 1","99","Stark",strong),
  fixture(22,"2026-02-02","86806","HERREN 2","98","Schwach",weak)
 ]};
 const c=adaptUpcoming("upcoming",historical);
 assert.deepEqual(upcomingStorySuggestions(c).map(x=>x.matchId),["21","22"]);
});
