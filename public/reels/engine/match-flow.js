// Frozen aggregate score events only. No raw detail, lineups, player names,
// numbers or identifiers are retained. The API client checks eligibility anew.
import {teamGroup} from "./data-periods.js";
const int=n=>Number.isSafeInteger(n)&&n>=0;
const stamp=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(s)&&Number.isFinite(Date.parse(s));
const keys=(o,list)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).every(k=>list.includes(k));
export function normalizeFrozenFlow(raw,match,indexAt){
 if(!match||!teamGroup(match.team,"senior")||!keys(raw,["schema","matchId","source","generatedAt","quality","seconds","goals"])||raw.schema!==1||raw.matchId!==match.id||raw.source!=="match-analytics/"+match.id+".json"||!stamp(raw.generatedAt)||!stamp(indexAt)||Date.parse(raw.generatedAt)<Date.parse(indexAt)||Date.parse(raw.generatedAt)-Date.parse(indexAt)>900000||!["verified","warning"].includes(raw.quality)||!int(raw.seconds)||raw.seconds<=0||raw.seconds>7200||!Array.isArray(raw.goals)||raw.goals.length>500)throw Error("Ungültiger eingefrorener Torverlauf.");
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
// Editorial clock: explicit 10-minute checkpoints and a longer final hold.
// Scores are never interpolated. A checkpoint includes all goals at or before
// that clock time; same-timestamp events are not assigned an invented order.
export function flowMilestones(flow){
 const out=[];
 for(let seconds=600;seconds<flow.seconds;seconds+=600){
  const half=seconds===1800&&flow.seconds>=3600;
  out.push({seconds,label:half?"HALBZEITMARKE":String(seconds/60)+". MINUTE",kind:half?"half":"interval"});
 }
 out.push({seconds:flow.seconds,label:"ENDSTAND",kind:"final"});
 return out.map(m=>{const g=flow.goals.findLast(g=>g.seconds<=m.seconds);return {...m,own:g?.own??0,other:g?.other??0};});
}
export function flowStoryAt(flow,phase){
 const milestones=flowMilestones(flow),interim=milestones.filter(m=>m.kind!=="final"),final=milestones.at(-1);
 const t=Math.max(0,Math.min(1,phase)),finalHold=.18;
 if(t>=1-finalHold)return {seconds:flow.seconds,own:final.own,other:final.other,goals:flow.goals,progress:1,milestone:final,milestones};
 // A fixed share of the film is reserved for real reading beats. Clock speed
 // otherwise stays proportional to elapsed game time, not number of goals.
 const totalWeight=interim.reduce((n,m)=>n+(m.kind==="half"?1.5:1),0);
 const holdBudget=interim.length?.34:0,motionBudget=1-finalHold-holdBudget;
 let cursor=0,last=0,seconds=0,milestone=null;
 for(const m of milestones){
  const span=motionBudget*(m.seconds-last)/flow.seconds;
  if(t<cursor+span){seconds=last+Math.floor((t-cursor)/span*(m.seconds-last));break;}
  cursor+=span;seconds=m.seconds;
  if(m.kind!=="final"){
   const hold=holdBudget*(m.kind==="half"?1.5:1)/totalWeight;
   if(t<cursor+hold){milestone=m;break;}
   cursor+=hold;
  }
  last=m.seconds;
 }
 const goals=flow.goals.filter(g=>g.seconds<=seconds),score=goals.at(-1);
 return {seconds,own:score?.own??0,other:score?.other??0,goals,progress:seconds/flow.seconds,milestone,milestones};
}
export function flowFacts(flow){
 // Only use scores at the end of each distinct timestamp for claims;
 // same-time events do not prove an order within that timestamp.
 const checkpoints=[];for(const g of flow.goals){if(checkpoints.at(-1)?.seconds===g.seconds)checkpoints[checkpoints.length-1]=g;else checkpoints.push(g);}
 let deficit=0,leadChanges=0,lastLead=0;for(const g of checkpoints){const delta=g.own-g.other;deficit=Math.max(deficit,-delta);const sign=Math.sign(delta);if(sign){if(lastLead&&sign!==lastLead)leadChanges++;lastLead=sign;}}
 const final=flow.goals.at(-1)??{own:0,other:0};
 return {maxDeficit:deficit,leadChanges,comeback:deficit>=3&&final.own>final.other};
}
