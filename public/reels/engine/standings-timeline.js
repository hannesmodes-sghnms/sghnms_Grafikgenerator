// Event-paced standings motion: actual published observations are the only
// position changes. A continuous visual cursor avoids day-sized frame jumps.
const dayISO=day=>new Date(day*86400000).toISOString().slice(0,10);
const limit=v=>Math.min(1,Math.max(0,v));
const smooth=t=>t*t*(3-2*t);
export function standingMoments(standing){
 const points=standing.points??[],moments=[];
 for(const point of points)if(!moments.length||point.position!==moments.at(-1).position)moments.push({day:point.day,position:point.position});
 if(points.length&&moments.at(-1).day!==points.at(-1).day)moments.push({day:points.at(-1).day,position:points.at(-1).position});
 return moments;
}
export function recommendedStandingSeconds(standing){
 const count=Math.max(0,standingMoments(standing).length-2);
 return Math.max(12,Math.min(42,Math.round((10+count*1.25+(standing.leagueSnapshots?.length>25?2:0))*2)/2));
}
export function standingCursorDay(standing,phase){
 const t=limit(phase),marks=standingMoments(standing);
 if(!marks.length)return standing.lastDay;
 if(t>=.8)return standing.lastDay; // Full-season closing hold
 if(marks.length===1)return marks[0].day;
 const legs=[];
 for(let i=1;i<marks.length;i++){
  legs.push({from:marks[i-1].day,to:marks[i].day,weight:Math.max(1,marks[i].day-marks[i-1].day)});
 }
 const total=legs.reduce((n,x)=>n+x.weight,0),cursor=t/.8*total;
 let start=0;
 for(const leg of legs){
  if(cursor<=start+leg.weight){const p=limit((cursor-start)/leg.weight);return leg.from===leg.to?leg.to:Math.min(leg.to,leg.from+(leg.to-leg.from)*p);}
  start+=leg.weight;
 }
 return standing.lastDay;
}
// Animate only the endpoint marker after a published rank change; the underlying
// historical path and displayed rank/points remain discrete source observations.
function displayRank(standing,points,phase){
 const day=standingCursorDay(standing,phase),i=points.findLastIndex(p=>p.day<=day);
 if(i<0)return null;
 const current=points[i];
 let previous=i-1;while(previous>=0&&points[previous].position===current.position)previous--;
 if(previous<0)return current.position;
 const eventDay=points[previous+1].day;
 let lo=0,hi=.8;for(let j=0;j<20;j++){const mid=(lo+hi)/2;if(standingCursorDay(standing,mid)>=eventDay)hi=mid;else lo=mid;}
 const t=smooth(limit((phase-hi)/.025));
 return points[previous].position+(current.position-points[previous].position)*t;
}
export function animatedStandingAt(standing,phase){
 const day=standingCursorDay(standing,phase),visible=standing.points.filter(p=>p.day<=day),current=visible.at(-1)??standing.points[0];
 const segments=[];
 for(let i=1;i<visible.length;i++){
  const a=visible[i-1],b=visible[i];
  segments.push([a,{day:b.day,position:a.position}],[{day:b.day,position:a.position},b]);
 }
 if(current.day<day)segments.push([current,{day,position:current.position}]);
 const tracks=(standing.tracks??[]).map(track=>{
  const shown=track.points.filter(p=>p.day<=day);return {...track,visible:shown,current:shown.at(-1)??null,displayPosition:displayRank(standing,track.points,phase)};
 });
 // Keep SG's rank/points aligned with the same dated published table as rivals.
 const own=tracks.find(t=>t.teamId===standing.teamId)?.current;
 const actual=own?{...current,position:own.position,points:own.points,date:own.date}:current;
 return {date:dayISO(Math.floor(day)),day,current:actual,visible,segments,displayPosition:displayRank(standing,standing.points,phase),
  observed:actual.date===dayISO(Math.floor(day)),progress:limit(phase),final:phase>=.8,tracks};
}
