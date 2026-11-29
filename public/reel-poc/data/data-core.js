import {BRAND,TEAM_LABELS} from "../../config.js";
const int=n=>Number.isSafeInteger(n)&&n>=0;
const date=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s);
const nonLeague=m=>m.statsRelevant===false||["nonLeague","tournament"].includes(m.competitionScope);
const text=(v,max=100)=>String(v??"").trim().slice(0,max);
export function readMatches(payload,scope="league"){
 if(!["league","all","tournament"].includes(scope)||!Array.isArray(payload?.matches)||!Number.isFinite(Date.parse(payload.generatedAt)))throw Error("Ungültiger Datenstand");
 const seen=new Set(),matches=[];
 for(const m of payload.matches){
  const id=String(m.id),teamId=String(m.ownTeamId);
  if(!/^\d+$/.test(id)||seen.has(id)||!date(m.date)||!m.status?.finished||m.status.live||!int(m.result?.home)||!int(m.result?.away))continue;
  if(scope==="league"&&nonLeague(m)||scope==="tournament"&&!nonLeague(m))continue;
  const home=String(m.home?.id)===teamId,away=String(m.away?.id)===teamId;
  if(home===away||!teamId)continue;
  const team=text(m.ownTeam?.label||TEAM_LABELS[teamId]||m.ownTeam?.name),opponent=text((home?m.away:m.home)?.name);
  if(!team||!opponent)continue;
  seen.add(id);
  const own=home?m.result.home:m.result.away,other=home?m.result.away:m.result.home;
  matches.push({id,date:m.date,teamId,team,opponent,own,other,home,competition:text(m.competition),scope:nonLeague(m)?"tournament":"league",flowAllowed:m.ownTeam?.ageGroup==="senior"&&m.quality?.analyticsEligible===true&&m.quality?.eventScoreMatchesOfficial===true&&m.analyticsAvailable===true&&m.analyticsPath==="match-analytics/"+id+".json"});
 }
 return {generatedAt:payload.generatedAt,matches:matches.sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id))};
}
export function readFlow(match,payload){
 if(!match.flowAllowed||String(payload?.match?.id)!==match.id||payload.match.ownTeam?.ageGroup!=="senior"||String(payload.match.ownTeamId)!==match.teamId||payload.quality?.analyticsEligible!==true||payload.quality?.eventScoreMatchesOfficial!==true)throw Error("Event-Analyse nicht freigegeben");
 const a=payload.analytics,seconds=a?.duration?.analysisSeconds;
 if(!int(seconds)||seconds<=0||!Array.isArray(a.matchFlow)||!int(a.score?.final?.own)||!int(a.score?.final?.opponent)||a.score.final.own!==match.own||a.score.final.opponent!==match.other)throw Error("Spielverlauf widerspricht Endstand");
 const goals=[];let own=0,other=0,last=0;
 for(const e of a.matchFlow){
  if(!Number.isFinite(e.seconds)||e.seconds<last||e.seconds>seconds||!int(e.score?.own)||!int(e.score?.opponent))throw Error("Ungültige Ereigniszeit");
  const x=e.score.own-own,y=e.score.opponent-other;
  if(!((x===1&&y===0)||(x===0&&y===1)))throw Error("Inkonsistente Torfolge");
  own=e.score.own;other=e.score.opponent;last=e.seconds;
  goals.push({seconds:e.seconds,own,other});
 }
 if(own!==match.own||other!==match.other)throw Error("Torfolge stimmt nicht mit Endstand überein");
 return {seconds,goals};
}
export function resultAt(match,flow,phase){
 const t=Math.max(0,Math.min(1,phase));
 if(!flow){const p=Math.min(1,t/.65),ease=1-(1-p)**3;return {own:Math.round(match.own*ease),other:Math.round(match.other*ease),seconds:null,progress:p};}
 const seconds=Math.min(flow.seconds,Math.floor(t/.85*flow.seconds));let own=0,other=0;
 for(const e of flow.goals){if(e.seconds>seconds)break;own=e.own;other=e.other;}
 return {own,other,seconds,progress:seconds/flow.seconds};
}
export const clock=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
export const clubName=BRAND.clubName;

export const DATA_CACHE_KEY="sghnms-reel-data-poc-v1";
export function resultCatalog(payload){
 const result=readMatches(payload,"all");
 if(!result.matches.length)throw Error("Keine gültigen abgeschlossenen Ergebnisse; letzter Datenstand bleibt erhalten.");
 return result;
}
export function cacheCatalog(catalog){
 return {schema:1,generatedAt:catalog.generatedAt,matches:catalog.matches.map(m=>({id:m.id,date:m.date,teamId:m.teamId,team:m.team,opponent:m.opponent,own:m.own,other:m.other,home:m.home,competition:m.competition,scope:m.scope}))};
}
export function restoreCatalog(raw){
 if(!raw||raw.schema!==1||!Number.isFinite(Date.parse(raw.generatedAt))||!Array.isArray(raw.matches)||!raw.matches.length||raw.matches.length>20000)throw Error("Ungültiger lokaler Datenstand");
 const seen=new Set(),matches=[];
 for(const m of raw.matches){
  if(!m||typeof m.id!=="string"||!/^\d+$/.test(m.id)||seen.has(m.id)||!date(m.date)||typeof m.teamId!=="string"||!m.teamId||![m.own,m.other].every(int)||typeof m.home!=="boolean"||!["league","tournament"].includes(m.scope)||![m.team,m.opponent,m.competition].every(s=>typeof s==="string"&&s.length<=100)||!m.team||!m.opponent)throw Error("Ungültiges lokales Ergebnis");
  seen.add(m.id);matches.push({...cacheCatalog({generatedAt:raw.generatedAt,matches:[m]}).matches[0],flowAllowed:false});
 }
 return {generatedAt:raw.generatedAt,matches};
}
export function selectCatalog(catalog,scope="league",teamId=""){
 if(!["league","all","tournament"].includes(scope))throw Error("Ungültiger Wettbewerbsfilter");
 return catalog.matches.filter(m=>(scope==="all"||scope===m.scope)&&(!teamId||m.teamId===teamId));
}
