import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {leagueDate,leagueArchiveFromPayload,normalizeLeagueArchive,mergeLeagueArchive,leagueTracks} from "../public/reels/engine/league-history.js";
import {adaptCatalog,freezeData,normalizeDataSnapshot} from "../public/reels/engine/data-catalog.js";
import {prepareDataView,dataViewAt,recommendedStandingSeconds} from "../public/reels/engine/data-motion.js";
import {standingCursorDay,standingMoments} from "../public/reels/engine/standings-timeline.js";
import {storySuggestions} from "../public/reels/engine/story.js";
const generatedAt="2026-12-02T18:01:33.705Z";
const row=(id,club,position,points,name)=>({position,points,team:{id,name,club:{id:club,name},players:[{name:"discard private"}]}});
const phase=(position,points)=>({phaseId:"12963",phaseName:"Kreisoberliga Männer West",competition:"Kreisoberliga Männer",competitionScope:"league",statsRelevant:true,teamCount:8,currentRound:3,current:{round:3,position,played:3,points},
 history:[{round:1,position:7,played:1,points:4},{round:3,position,played:3,points}],
 dateHistory:[{date:"2026-10-24",observedAt:"2026-10-24T14:45:38.265Z",position:7,played:1,points:4,teamCount:8},{date:"2026-12-02",observedAt:generatedAt,position,played:3,points,teamCount:8}],
 table:[row(86805,"1yrb3n9",position,points,"SG Handball Neumünster"),row(81720,"03erpv1",2,13,"HSG Kalkberg 06"),row(81548,"1qiybue",3,10,"HSG Holsteinische Schweiz")]
});
const source=(ts,p)=>({generatedAt:ts,teams:[{teamId:"86805",team:{label:"HERREN 1"},phases:[p]}]});
const oldest=source("2026-10-24T14:45:38.265Z",{...phase(7,4),table:[row(86805,"1yrb3n9",7,4,"SG Handball Neumünster"),row(81720,"03erpv1",1,10,"HSG Kalkberg 06"),row(81548,"1qiybue",3,8,"HSG Holsteinische Schweiz")]});
const live=source(generatedAt,phase(1,14));
test("only real complete league-table observations yield rival positions and local logo identities",()=>{
 const archive=leagueArchiveFromPayload(oldest),raw=leagueArchiveFromPayload(live),merged=mergeLeagueArchive(archive,[raw]);
 const key="86805:12963",snaps=merged.phases[key],tracks=leagueTracks(snaps);
 assert.equal(leagueDate(generatedAt),"2026-12-02");
 assert.deepEqual(snaps.map(s=>s.date),["2026-10-24","2026-12-02"]);
 assert.deepEqual(tracks.find(t=>t.teamId==="86805").points.map(p=>p.position),[7,1]);
 assert.deepEqual(tracks.find(t=>t.teamId==="81720").points.map(p=>p.position),[1,2]);
 assert.equal(tracks.find(t=>t.teamId==="81720").clubId,"03erpv1");
 assert.ok(!JSON.stringify(merged).includes("discard private"),"no private raw table columns");
 const catalog=adaptCatalog("standings",live,archive),frozen=freezeData(catalog,{teamId:"86805"}),model=prepareDataView(frozen,{type:"standings-line",key});
 assert.equal(model.standing.tracks.length,3);
 assert.deepEqual(normalizeDataSnapshot(frozen),frozen);
 assert.deepEqual(dataViewAt(model,0).tracks.find(t=>t.teamId==="86805").current.position,7);
 const last=dataViewAt(model,1);
 assert.equal(last.current.position,1);
 assert.equal(last.current.points,14);
 assert.equal(last.final,true);
 assert.equal(last.tracks.find(t=>t.teamId==="81720").current.position,2);
 assert.ok(recommendedStandingSeconds(model.standing)>=12);
 assert.deepEqual(storySuggestions(catalog,{teamId:"86805"}).find(t=>t.rule==="standing").headline,"HERREN 1 · Tabellenverlauf");
});
test("duplicate rankings, fictitious calendar dates and future observations fail closed",()=>{
 const correct=leagueArchiveFromPayload(live),key="86805:12963";
 const overlap=structuredClone(correct);overlap.phases[key][0].teams[1][2]=1;
 assert.throws(()=>normalizeLeagueArchive(overlap),/Ungültige belegte/);
 const impossible=structuredClone(correct);impossible.phases[key][0].date="2026-12-01";
 assert.throws(()=>normalizeLeagueArchive(impossible),/Ungültige belegte/);
 const future=structuredClone(correct);future.phases[key][0].observedAt="2026-12-03T18:00:00Z";future.phases[key][0].date="2026-12-03";
 const accepted=adaptCatalog("standings",live,future);assert.ok(accepted.rows[0].leagueSnapshots.every(s=>s.date<="2026-12-02"),"future published tables are excluded from frozen history");
});
test("source gaps remain gaps, steps occur only at observed dates, and closing hold uses the full period",()=>{
 const archive=mergeLeagueArchive(leagueArchiveFromPayload(oldest),[leagueArchiveFromPayload(live)]);
 const model=prepareDataView(freezeData(adaptCatalog("standings",live,archive)),{type:"standings-line",key:"86805:12963"}),s=model.standing;
 assert.ok(standingMoments(s).length>=2);
 assert.equal(standingCursorDay(s,0),s.points[0].day);
 assert.equal(standingCursorDay(s,.9),s.lastDay);
 const first=dataViewAt(model,0),mid=dataViewAt(model,.4),end=dataViewAt(model,1);
 assert.equal(first.tracks.find(t=>t.teamId==="81720").visible.length,1);
 assert.equal(mid.tracks.find(t=>t.teamId==="81720").current.position,1);
 assert.equal(end.tracks.find(t=>t.teamId==="81720").visible.length,2);
 for(const t of [0,.2,.4,.7,.9,1]){
  const frame=dataViewAt(model,t);
  for(const track of frame.tracks){for(let i=1;i<track.visible.length;i++)assert.ok(track.visible[i].day>track.visible[i-1].day);}
 }
});
test("checked-in archive has real historical rivals and never relies on SG rank alone",async()=>{
 const raw=JSON.parse(await fs.readFile(new URL("../public/reels/data/league-history.json",import.meta.url),"utf8"));
 const archive=normalizeLeagueArchive(raw),men=archive.phases["86805:12963"];
 assert.ok(men.length>=20,"men's historical tables must cover multiple dates");
 assert.ok(men.some(s=>s.teams.length>=10));
 assert.ok(men.some(s=>s.teams.find(t=>t[0]==="86805")?.[2]===7));
 assert.ok(men.at(-1).teams.find(t=>t[0]==="86805")?.[2]===1);
 assert.ok(!JSON.stringify(archive).includes("players"));
});

test("standings visual cursor advances sub-day per frame and logos ease without changing observed ranks",()=>{
 const archive=leagueArchiveFromPayload(oldest);
 const model=prepareDataView(freezeData(adaptCatalog("standings",live,archive)),{type:"standings-line",key:"86805:12963"}),s=model.standing;
 const frames=Array.from({length:661},(_,i)=>dataViewAt(model,i/660));
 const moving=frames.slice(0,528);
 assert.ok(moving.some(f=>!Number.isInteger(f.day)),"fractional cursor");
 assert.ok(moving.every((f,i)=>!i||f.day>moving[i-1].day),"continuous movement before finale");
 assert.ok(frames.every(f=>Number.isInteger(f.current.position)),"no invented rank values");
 const own=f=>f.tracks.find(t=>t.teamId==="86805");
 assert.ok(frames.some(f=>own(f).displayPosition>1&&own(f).displayPosition<7),"interpolated marker");
 assert.equal(own(frames.at(-1)).displayPosition,1);
 assert.equal(frames.at(-1).day,s.lastDay);
});
