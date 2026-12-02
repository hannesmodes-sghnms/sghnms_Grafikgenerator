// Event-paced standings motion: actual published observations are the only
// position changes. Pauses emphasize SG rank changes; no invented matchdays.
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
 const legs=[{from:marks[0].day,to:marks[0].day,weight:.65}];
 for(let i=1;i<marks.length;i++){
  legs.push({from:marks[i-1].day,to:marks[i].day,weight:1.55});
  legs.push({from:marks[i].day,to:marks[i].day,weight:.65});
 }
 const total=legs.reduce((n,x)=>n+x.weight,0),cursor=t/.8*total;
 let start=0;
 for(const leg of legs){
  if(cursor<=start+leg.weight){const p=limit((cursor-start)/leg.weight);return leg.from===leg.to?leg.to:Math.min(leg.to,Math.floor(leg.from+(leg.to-leg.from)*smooth(p)));}
  start+=leg.weight;
 }
 return standing.lastDay;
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
  const shown=track.points.filter(p=>p.day<=day);return {...track,visible:shown,current:shown.at(-1)??null};
 });
 // Keep SG's rank/points aligned with the same dated published table as rivals.
 const own=tracks.find(t=>t.teamId===standing.teamId)?.current;
 const actual=own?{...current,position:own.position,points:own.points,date:own.date}:current;
 return {date:dayISO(day),day,current:actual,visible,segments,
  observed:actual.date===dayISO(day),progress:limit(phase),final:phase>=.8,tracks};
}
