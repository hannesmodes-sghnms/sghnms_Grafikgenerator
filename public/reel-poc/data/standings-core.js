const int=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const str=s=>typeof s==="string"&&s.trim().length>0&&s.length<=150;
const id=s=>typeof s==="string"&&/^\d+$/.test(s);
function point(p,teamCount){
 if(!p||!int(p.round,1)||p.round>200||!int(p.position,1)||p.position>teamCount||!int(p.played)||!int(p.points))throw Error("Ungültiger Tabellenpunkt");
 return {round:p.round,position:p.position,played:p.played,points:p.points};
}
export function readStandings(payload){
 if(!payload||!Number.isFinite(Date.parse(payload.generatedAt))||!Array.isArray(payload.teams))throw Error("Ungültiger Tabellenstand");
 const phases=[],seen=new Set();let rejected=0;
 for(const t of payload.teams){
  if(!id(t?.teamId)||!str(t.team?.label)||!Array.isArray(t.phases))continue;
  for(const p of t.phases){
   if(p?.competitionScope!=="league"||p.statsRelevant!==true)continue;
   try{
    if(!id(p.phaseId)||!str(p.competition)||!str(p.phaseName)||!int(p.teamCount,1)||p.teamCount>40||!Array.isArray(p.history)||!int(p.currentRound,1)||p.currentRound>200)throw Error("Ungültige Ligaphase");
    const key=t.teamId+":"+p.phaseId;if(seen.has(key))throw Error("Doppelte Ligaphase");
    const current=point(p.current,p.teamCount);if(current.round!==p.currentRound)throw Error("Aktueller Spieltag widersprüchlich");
    const points=p.history.map(x=>point(x,p.teamCount)).sort((a,b)=>a.round-b.round);
    if(points.some((x,i)=>x.round>current.round||(i>0&&points[i-1].round===x.round)))throw Error("Ungültige Historie");
    const existing=points.find(x=>x.round===current.round);
    if(existing&&JSON.stringify(existing)!==JSON.stringify(current))throw Error("Aktueller Tabellenstand widerspricht Historie");
    if(!existing)points.push(current);
    seen.add(key);phases.push({key,teamId:t.teamId,team:t.team.label,phaseId:p.phaseId,phaseName:p.phaseName,competition:p.competition,teamCount:p.teamCount,current,points});
   }catch{rejected++;}
  }
 }
 if(!phases.length)throw Error("Keine gültigen Ligaphasen");
 return {generatedAt:payload.generatedAt,phases,rejected};
}
export function standingAt(phase,t){
 const progress=Math.min(1,Math.max(0,t)),last=phase.current.round,first=phase.points[0].round,round=progress>=.8?last:Math.min(last,first+Math.floor(progress/.8*(last-first+1)));
 const visible=phase.points.filter(x=>x.round<=round),current=visible.find(x=>x.round===round)||null,segments=[];
 for(let i=1;i<visible.length;i++)if(visible[i].round===visible[i-1].round+1)segments.push([visible[i-1],visible[i]]);
 return {round,current,visible,segments,finished:progress>=.8};
}
