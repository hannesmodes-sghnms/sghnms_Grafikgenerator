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

// Editorial count-up: time flows continuously, with short readable holds at
// ten-minute marks, halftime/final score and verified lead changes.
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
export function flowStops(flow){
 const map=new Map();
 const add=s=>{const old=map.get(s.seconds),kinds=new Set([...(old?.kinds??[]),s.kind]);map.set(s.seconds,{seconds:s.seconds,own:s.own,other:s.other,kinds:[...kinds],label:s.kind==="final"?"ENDSTAND":s.kind==="halftime"?"HALBZEIT":s.kind==="lead-change"?(old?.label&&old.kind!=="lead-change"?old.label+" · FÜHRUNGSWECHSEL":"FÜHRUNGSWECHSEL"):old?.label??s.label,kind:s.kind==="final"||old?.kind==="final"?"final":s.kind==="halftime"||old?.kind==="halftime"?"halftime":s.kind});};
 for(const s of flowCheckpoints(flow))add(s);for(const s of flowLeadChanges(flow))add(s);const deficit=flowDeficitMoment(flow);if(deficit)add(deficit);
 return [...map.values()].sort((a,b)=>a.seconds-b.seconds);
}
function editorialSchedule(flow,durationSeconds=6){
 // Ordinary ten-minute markers keep the clock legible but do not interrupt it.
 // Editorial key moments get real-time holds, then scale down only if the user
 // deliberately chooses a very short scene.
 const stops=flowStops(flow).filter(s=>s.kind!=="time"),seconds=Math.max(1,Number(durationSeconds)||6);
 const holdFor=s=>s.kind==="final"?1.4:s.kind==="deficit"?1.1:s.kind==="lead-change"?.9:s.kind==="halftime"?.8:0;
 const raw=stops.reduce((sum,s)=>sum+holdFor(s),0),maxHold=seconds*.58,scale=raw>maxHold?maxHold/raw:1,totalHold=raw*scale,travel=Math.max(.25,seconds-totalHold);
 let phase=0,previous=0;const timeline=[];
 for(const stop of stops){
  const move=travel*(stop.seconds-previous)/flow.seconds/seconds,start=phase,end=start+move,hold=holdFor(stop)*scale/seconds;
  timeline.push({...stop,start,end,stop:end+hold});phase=end+hold;previous=stop.seconds;
 }
 return {timeline,travel:travel/seconds,finalPhase:Math.min(1,phase)};
}
function phaseForSecond(flow,schedule,seconds){
 let previous=0;
 for(const stop of schedule.timeline){
  if(seconds<=stop.seconds){const span=Math.max(1,stop.seconds-previous);return stop.start+(stop.end-stop.start)*(seconds-previous)/span;}
  previous=stop.seconds;
 }
 return 1;
}
export function editorialFlowAt(flow,phase,durationSeconds=6){
 const t=Math.max(0,Math.min(1,phase)),schedule=editorialSchedule(flow,durationSeconds);let seconds=0,active=null,previous=0;
 for(const stop of schedule.timeline){
  if(t<stop.end){seconds=Math.floor(previous+(stop.seconds-previous)*(t-stop.start)/Math.max(stop.end-stop.start,1e-9));break;}
  if(t<=stop.stop||stop.kind==="final"&&t>=stop.end){seconds=stop.seconds;active=stop;break;}
  previous=stop.seconds;
 }
 if(t>=schedule.finalPhase)seconds=flow.seconds;
 const goals=flow.goals.filter(g=>g.seconds<=seconds),last=goals.at(-1),before=goals.length>1?goals[goals.length-2]:null;
 const eventPhase=last?phaseForSecond(flow,schedule,last.seconds):-1,age=t-eventPhase,pulse=age>=0&&age<.028?1-age/.028:0;
 const scorer=last?(last.own>(before?.own??0)?"own":"other"):null;
 return {seconds,own:last?.own??0,other:last?.other??0,goals,progress:seconds/flow.seconds,stops:schedule.timeline,active,pulse,scorer};
}
