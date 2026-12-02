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

// Keep every verified goal in the continuously running counter. Only editorial
// key moments pause the game clock and add highlighted captions.
const distinctGoals=flow=>{
 const out=[];for(const g of flow.goals){if(out.at(-1)?.seconds===g.seconds)out[out.length-1]=g;else out.push(g);}return out;
};
const scoreAt=(flow,seconds)=>{const last=flow.goals.filter(g=>g.seconds<=seconds).at(-1);return {own:last?.own??0,other:last?.other??0};};
export function flowCheckpoints(flow){
 const halftime=flow.seconds/2,times=new Set();for(let s=600;s<flow.seconds;s+=600)times.add(s);if(Number.isInteger(halftime)&&halftime>0&&halftime<flow.seconds)times.add(halftime);times.add(flow.seconds);
 return [...times].sort((a,b)=>a-b).map(seconds=>{const score=scoreAt(flow,seconds),half=seconds===halftime;return {seconds,...score,label:seconds===flow.seconds?"ENDSTAND":half?"HALBZEIT · "+Math.floor(seconds/60)+". MINUTE":Math.floor(seconds/60)+". MINUTE",kind:seconds===flow.seconds?"final":half?"halftime":"time"};});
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
const PRIORITY={"final":5,"halftime":4,"deficit":3,"equalizer":2,"lead-change":1};
export function flowKeyMoments(flow){
 const moments=new Map();
 const add=s=>{
  const previous=moments.get(s.seconds);
  if(!previous||PRIORITY[s.kind]>PRIORITY[previous.kind])moments.set(s.seconds,{seconds:s.seconds,own:s.own,other:s.other,label:s.label,kind:s.kind});
 };
 for(const point of flowCheckpoints(flow))if(point.kind==="halftime"||point.kind==="final")add(point);
 for(const point of flowLeadChanges(flow))add(point);
 const deficit=flowDeficitMoment(flow);if(deficit)add(deficit);
 for(const point of flowEqualizers(flow))add(point);
 let result=[...moments.values()].sort((a,b)=>a.seconds-b.seconds);
 if(result.length>30){
  // Never squeeze dozens of key moments below reading time. Keep the final,
  // halftime, and strongest stories; choose remaining moments chronologically.
  const ranked=[...result].sort((a,b)=>PRIORITY[b.kind]-PRIORITY[a.kind]||b.seconds-a.seconds).slice(0,30);
  result=ranked.sort((a,b)=>a.seconds-b.seconds);
 }
 return result;
}
export const flowStops=flow=>flowKeyMoments(flow);
// Running stretches are long enough to show score count-ups. Stops are the
// readable visual highlights, not a series of jump-cut scoreboards.
function flowSegments(flow){
 const moments=flowKeyMoments(flow),unique=distinctGoals(flow);
 let previous=0;
 return moments.map(moment=>{
  const count=unique.filter(g=>g.seconds>previous&&g.seconds<=moment.seconds).length;
  previous=moment.seconds;
  return {...moment,travelSeconds:Math.max(.9,Math.min(3.2,count*.28)),holdSeconds:moment.kind==="final"?3.5:moment.kind==="halftime"?2.8:3};
 });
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
