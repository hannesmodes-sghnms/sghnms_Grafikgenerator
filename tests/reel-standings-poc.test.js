import test from "node:test";import assert from "node:assert/strict";
import {readStandings,standingAt} from "../public/reel-poc/data/standings-core.js";
const a={round:1,position:2,played:1,points:2},b={round:3,position:1,played:2,points:4};
const phase={phaseId:"1",phaseName:"Liga",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:12,currentRound:3,current:b,history:[a,b]};
const payload=p=>({generatedAt:"2026-11-29T17:51:09Z",teams:[{teamId:"86805",team:{label:"HERREN 1"},phases:p}]});
test("official league history, missing round and rank one",()=>{const r=readStandings(payload([phase,{...phase,phaseId:"2",competitionScope:"nonLeague",statsRelevant:false}])).phases;assert.equal(r.length,1);assert.deepEqual(r[0].points,[a,b]);assert.equal(standingAt(r[0],.3).round,2);assert.equal(standingAt(r[0],.3).current,null);assert.equal(standingAt(r[0],1).current.position,1);assert.equal(standingAt(r[0],1).segments.length,0);});
test("reject conflicting current, invalid positions and duplicate rounds",()=>{for(const p of [{...phase,current:{...b,position:2}},{...phase,history:[a,{...b,position:13}]},{...phase,history:[a,a,b]}])assert.throws(()=>readStandings(payload([p])));});
test("current point without history is preserved, personal/table fields stripped",()=>{const r=readStandings(payload([{...phase,history:[],table:[{name:"discard"}]}])).phases[0];assert.deepEqual(r.points,[b]);assert.equal(r.table,undefined);assert.equal(standingAt(r,0).current.position,1);});
