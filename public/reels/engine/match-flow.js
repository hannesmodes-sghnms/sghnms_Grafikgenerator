// Frozen aggregate score events only. No raw detail, lineups, player names,
// numbers or identifiers are retained. The API client checks eligibility anew.
const int=n=>Number.isSafeInteger(n)&&n>=0;
const stamp=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(s)&&Number.isFinite(Date.parse(s));
const keys=(o,list)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).every(k=>list.includes(k));
export function normalizeFrozenFlow(raw,match,indexAt){
 if(!match||!keys(raw,["schema","matchId","source","generatedAt","quality","seconds","goals"])||raw.schema!==1||raw.matchId!==match.id||raw.source!=="match-analytics/"+match.id+".json"||!stamp(raw.generatedAt)||!stamp(indexAt)||Date.parse(raw.generatedAt)<Date.parse(indexAt)||Date.parse(raw.generatedAt)-Date.parse(indexAt)>900000||!["verified","warning"].includes(raw.quality)||!int(raw.seconds)||raw.seconds<=0||raw.seconds>7200||!Array.isArray(raw.goals)||raw.goals.length>500)throw Error("Ungültiger eingefrorener Torverlauf.");
 let own=0,other=0,last=0;
 const goals=raw.goals.map(g=>{
  if(!keys(g,["seconds","own","other"])||!Number.isFinite(g.seconds)||g.seconds<last||g.seconds>raw.seconds||!int(g.own)||!int(g.other)||!((g.own===own+1&&g.other===other)||(g.own===own&&g.other===other+1)))throw Error("Widersprüchliche Torfolge oder Spieluhr.");
  own=g.own;other=g.other;last=g.seconds;return {seconds:last,own,other};
 });
 if(own!==match.own||other!==match.other)throw Error("Torfolge widerspricht offiziellem Ergebnis.");
 return {schema:1,matchId:match.id,source:raw.source,generatedAt:raw.generatedAt,quality:raw.quality,seconds:raw.seconds,goals};
}
export function flowAt(flow,phase){
 const progress=Math.min(1,Math.max(0,phase)/.85),seconds=Math.floor(progress*flow.seconds);
 const goals=flow.goals.filter(g=>g.seconds<=seconds),last=goals.at(-1);
 return {seconds,own:last?.own??0,other:last?.other??0,goals,progress};
}
export function flowFacts(flow){
 // Only use scores at the end of each distinct timestamp for claims;
 // same-time events do not prove an order within that timestamp.
 const checkpoints=[];for(const g of flow.goals){if(checkpoints.at(-1)?.seconds===g.seconds)checkpoints[checkpoints.length-1]=g;else checkpoints.push(g);}
 let deficit=0,leadChanges=0,lastLead=0;for(const g of checkpoints){const delta=g.own-g.other;deficit=Math.max(deficit,-delta);const sign=Math.sign(delta);if(sign){if(lastLead&&sign!==lastLead)leadChanges++;lastLead=sign;}}
 const final=flow.goals.at(-1)??{own:0,other:0};
 return {maxDeficit:deficit,leadChanges,comeback:deficit>=3&&final.own>final.other};
}

// Keep every verified goal in the continuously running counter. The default
// visualization pauses only at fixed game-clock checkpoints, not inferred stories.
const distinctGoals=flow=>{
 const out=[];for(const g of flow.goals){if(out.at(-1)?.seconds===g.seconds)out[out.length-1]=g;else out.push(g);}return out;
};
const scoreAt=(flow,seconds)=>{const last=flow.goals.filter(g=>g.seconds<=seconds).at(-1);return {own:last?.own??0,other:last?.other??0};};
export function flowCheckpoints(flow){
 const halftime=Math.floor(flow.seconds/2);
 // Fixed checkpoints at 10/20/30/40/50 minutes only. Halftime wins a
 // collision with a time checkpoint; the final wins over any other marker.
 const times=[600,1200,1800,2400,3000].filter(s=>s<flow.seconds);
 if(halftime>0&&halftime<flow.seconds)times.push(halftime);
 times.push(flow.seconds);
 return [...new Set(times)].sort((a,b)=>a-b).map(seconds=>{
  const score=scoreAt(flow,seconds),kind=seconds===flow.seconds?"final":seconds===halftime?"halftime":"time";
  const label=kind==="final"?"ENDSTAND":kind==="halftime"?"HALBZEIT":Math.floor(seconds/60)+". MINUTE";
  return {seconds,...score,label,kind};
 });
}
export function flowLeadChanges(flow){
 let lastLeader=0;const out=[];
 for(const g of distinctGoals(flow)){const sign=Math.sign(g.own-g.other);if(sign){if(lastLeader&&sign!==lastLeader)out.push({...g,label:"FÜHRUNGSWECHSEL",kind:"lead-change"});lastLeader=sign;}}
 return out;
}
export function flowDeficitMoment(flow){
 const max=flowFacts(flow).maxDeficit;if(max<3)return null;
 const goal=distinctGoals(flow).find(g=>g.other-g.own===max);
 return goal?{...goal,label:max+" TORE RÜCKSTAND",kind:"deficit"}:null;
}
export function flowEqualizers(flow){
 let deficit=0;const out=[];
 for(const goal of distinctGoals(flow)){
  const delta=goal.own-goal.other;
  if(delta<0)deficit=Math.max(deficit,-delta);
  else if(delta===0){if(deficit>=2||deficit>=1&&goal.seconds>=flow.seconds*.75)out.push({...goal,label:"AUSGLEICH NACH RÜCKSTAND",kind:"equalizer"});deficit=0;}
  else deficit=0;
 }
 return out;
}
// The standard reel is a neutral moving result card. Narrative functions above
// remain available as evidence for a future, separately designed editorial reel.
export const flowKeyMoments=flow=>flowCheckpoints(flow);
export const flowStops=flow=>flowKeyMoments(flow);
// Running stretches are long enough to show score count-ups. Stops are the
// readable visual highlights, not a series of jump-cut scoreboards.
function flowSegments(flow){
 const moments=flowKeyMoments(flow),unique=distinctGoals(flow);
 let previous=0;
 return moments.map(moment=>{
  const count=unique.filter(g=>g.seconds>previous&&g.seconds<=moment.seconds).length;
  previous=moment.seconds;
  return {...moment,travelSeconds:Math.max(1.25,Math.min(3.4,count*.2)),holdSeconds:moment.kind==="final"?3.5:moment.kind==="halftime"?2.4:2.2};
 });
}
export function minimumReadableFlowSeconds(flow){
 const segments=flowSegments(flow);
 const raw=segments.reduce((total,s)=>total+(s.kind==="final"?3:s.kind==="halftime"?2.2:1.9)+Math.max(.8,s.travelSeconds*.55),0);
 // Prevent manually shortened high-scoring games from collapsing the running
 // goal sequence, even if the static marker holds would still fit.
 return Math.min(90,Math.ceil(Math.max(raw,recommendedFlowSeconds(flow)*.8)*2)/2);
}
export function recommendedFlowSeconds(flow){
 const raw=flowSegments(flow).reduce((sum,m)=>sum+m.travelSeconds+m.holdSeconds,0);
 return Math.min(90,Math.max(3,Math.ceil(raw*2)/2));
}
function editorialSchedule(flow,durationSeconds){
 const segments=flowSegments(flow),duration=Math.max(.1,Number(durationSeconds)||recommendedFlowSeconds(flow));
 const originalTravel=segments.reduce((n,s)=>n+s.travelSeconds,0),originalHold=segments.reduce((n,s)=>n+s.holdSeconds,0);
 const total=originalTravel+originalHold;
 // On manually shortened scenes the stops remain more important than transit.
 const holdBudget=duration>=total?originalHold+(duration-total)*.65:duration*.76;
 const travelBudget=duration-holdBudget;
 const timeline=[];let elapsed=0,previous=0;
 for(const s of segments){
  const move=s.travelSeconds/originalTravel*travelBudget,hold=s.holdSeconds/originalHold*holdBudget;
  const start=elapsed/duration,arrival=(elapsed+move)/duration,end=(elapsed+move+hold)/duration;
  timeline.push({...s,previous,start,arrival,end});elapsed+=move+hold;previous=s.seconds;
 }
 return timeline;
}
export function editorialFlowAt(flow,phase,durationSeconds=recommendedFlowSeconds(flow)){
 const timeline=editorialSchedule(flow,durationSeconds),t=Math.max(0,Math.min(1,phase));
 let seconds=0,active=null;
 for(const stop of timeline){
  if(t<stop.arrival){
   const ratio=(t-stop.start)/Math.max(stop.arrival-stop.start,1e-10);
   seconds=Math.floor(stop.previous+(stop.seconds-stop.previous)*Math.max(0,Math.min(1,ratio)));
   break;
  }
  if(t<stop.end||stop.kind==="final"){
   seconds=stop.seconds;active=stop;break;
  }
 }
 if(t>=1){seconds=flow.seconds;active=timeline.at(-1)??null;}
 const goals=flow.goals.filter(g=>g.seconds<=seconds),last=goals.at(-1),before=goals.at(-2);
 const scorer=last?(last.own>(before?.own??0)?"own":"other"):null;
 // Pulse briefly only while counting, never during a stopped highlight.
 const recentGoal=!active&&last&&seconds-last.seconds<=Math.max(1,flow.seconds*.004);
 const pulse=recentGoal?1-Math.max(0,seconds-last.seconds)/Math.max(1,flow.seconds*.004):0;
 return {seconds,own:last?.own??0,other:last?.other??0,goals,progress:seconds/flow.seconds,stops:timeline,active,pulse,scorer};
}
