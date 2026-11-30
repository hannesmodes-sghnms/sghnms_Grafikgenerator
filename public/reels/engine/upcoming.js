// Only the separate team export is fetched. Legacy normalized catalogs and
// frozen scenes remain readable with their original source provenance.
export const UPCOMING_SOURCE="upcoming-team-matches.json";
const LEGACY_SOURCE="upcoming-matches.json";
const validSource=s=>s===UPCOMING_SOURCE||s===LEGACY_SOURCE;
import {berlinDataDay} from "./data-catalog.js";
import {teamGroup} from "./data-periods.js";
const fail=()=>{throw Error("Ungültiges Gegnerprofil oder widersprüchliche Begegnung.");};
const id=v=>typeof v==="string"&&/^\d{1,20}$/.test(v);
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
const time=v=>typeof v==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
const stamp=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&Number.isFinite(Date.parse(v));
const txt=(v,max=100)=>{if(typeof v!=="string"||!v.trim()||v.length>max||/[\x00-\x1f]/.test(v))fail();return v.trim();};
const count=n=>{if(!Number.isSafeInteger(n)||n<0||n>1000000)fail();return n;};
const order=(a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.id.localeCompare(b.id);
function row(raw,generatedAt){
 if(!raw||!id(raw.id)||!id(raw.teamId)||!id(raw.opponentId)||raw.teamId===raw.opponentId||!id(raw.phaseId)||!date(raw.date)||!time(raw.time)||raw.date<berlinDataDay(generatedAt)||typeof raw.home!=="boolean")fail();
 const base={id:raw.id,date:raw.date,time:raw.time,teamId:raw.teamId,team:txt(raw.team),opponentId:raw.opponentId,opponent:txt(raw.opponent),home:raw.home,phaseId:raw.phaseId,phase:txt(raw.phase),competition:txt(raw.competition)};
 if(raw.profile===null)return {...base,profile:null};
 const p=raw.profile;
 if(!p||p.teamId!==base.opponentId||p.phaseId!==base.phaseId||!p.season||!Array.isArray(p.recent)||p.recent.length>5)fail();
 const s=p.season,season=Object.fromEntries(["games","wins","draws","losses","goalsFor","goalsAgainst"].map(k=>[k,count(s[k])]));
 season.goalDifference=season.goalsFor-season.goalsAgainst;
 if(s.goalDifference!==season.goalDifference||season.games!==season.wins+season.draws+season.losses||p.recent.length>season.games||!season.games&&(season.goalsFor||season.goalsAgainst))fail();
 const recent=p.recent.map(r=>{
  if(!id(r.id)||!date(r.date)||!time(r.time)||r.date>berlinDataDay(generatedAt)||r.date>base.date||!id(r.opponentId)||r.opponentId===base.opponentId||r.id===base.id)fail();
  const own=count(r.own),other=count(r.other),result=own>other?"W":own<other?"L":"D";
  if(r.result!==result)fail();
  return {id:r.id,date:r.date,time:r.time,opponentId:r.opponentId,opponent:txt(r.opponent),own,other,result};
 }).sort((a,b)=>order(b,a));
 if(new Set(recent.map(r=>r.id)).size!==recent.length||recent.filter(r=>r.result==="W").length>season.wins||recent.filter(r=>r.result==="D").length>season.draws||recent.filter(r=>r.result==="L").length>season.losses||recent.reduce((n,r)=>n+r.own,0)>season.goalsFor||recent.reduce((n,r)=>n+r.other,0)>season.goalsAgainst)fail();
 return {...base,profile:{teamId:p.teamId,phaseId:p.phaseId,season,recent}};
}
export function normalizeUpcoming(raw){
 if(raw?.schema!==1||raw.kind!=="upcoming"||!stamp(raw.generatedAt)||!Array.isArray(raw.rows)||raw.rows.length>20000)fail();
 const rows=raw.rows.map(r=>row(r,raw.generatedAt)).sort(order);
 if(new Set(rows.map(r=>r.id)).size!==rows.length)fail();
 if(raw.source!==undefined&&!validSource(raw.source))fail();
 return {schema:1,kind:"upcoming",generatedAt:raw.generatedAt,rows,...(raw.source?{source:raw.source}:{})};
}
function assertTeamContract(raw){
 const keys=(o,allowed)=>{if(!o||Object.getPrototypeOf(o)!==Object.prototype||Object.keys(o).some(k=>!allowed.includes(k)))fail();};
 keys(raw,["generatedAt","matches"]);
 if(!Array.isArray(raw.matches))fail();
 for(const m of raw.matches){
  keys(m,["id","date","time","home","away","ownTeamId","ownTeam","result","status","competitionScope","statsRelevant","phase","competition","opponentProfile"]);
  keys(m.home,["id","name"]);keys(m.away,["id","name"]);keys(m.ownTeam,["label"]);keys(m.result,["home","away"]);keys(m.status,["finished","live"]);keys(m.phase,["id","name"]);
  if(m.status.finished!==false||m.status.live!==false||m.competitionScope!=="league"||m.statsRelevant!==true)fail();
  if(m.opponentProfile!=null){
   const p=m.opponentProfile;keys(p,["teamId","phaseId","season","recent"]);keys(p.season,["games","wins","draws","losses","goalsFor","goalsAgainst","goalDifference"]);
   if(!Array.isArray(p.recent))fail();for(const r of p.recent){keys(r,["id","date","time","opponent","goalsFor","goalsAgainst","result"]);keys(r.opponent,["id","name"]);}
  }
 }
}
export function adaptUpcoming(kind,raw,source=LEGACY_SOURCE){
 if(!validSource(source))fail();if(source===UPCOMING_SOURCE)assertTeamContract(raw);
 if(kind!=="upcoming"||!stamp(raw?.generatedAt)||!Array.isArray(raw.matches)||raw.matches.length>20000)fail();
 const ids=new Set(),rows=[];
 for(const m of raw.matches){
  const matchId=String(m.id);if(!id(matchId)||ids.has(matchId)||typeof m.status?.finished!=="boolean"||typeof m.status?.live!=="boolean")fail();ids.add(matchId);
  if(m.status.finished||m.status.live)continue;
  if(m.competitionScope!=="league"||m.statsRelevant!==true)continue;
  const teamId=String(m.ownTeamId),home=String(m.home?.id)===teamId,away=String(m.away?.id)===teamId;
  if(home===away||m.result?.home!==null||m.result?.away!==null)fail();
  const opponent=home?m.away:m.home,p=m.opponentProfile;
  rows.push({id:matchId,date:m.date,time:m.time,teamId,team:m.ownTeam?.label,opponentId:String(opponent?.id),opponent:opponent?.name,home,phaseId:String(m.phase?.id),phase:m.phase?.name,competition:m.competition,profile:p?{teamId:String(p.teamId),phaseId:String(p.phaseId),season:p.season,recent:p.recent?.map(r=>({id:String(r.id),date:r.date,time:r.time,opponentId:String(r.opponent?.id),opponent:r.opponent?.name,own:r.goalsFor,other:r.goalsAgainst,result:r.result}))}:null});
 }
 return normalizeUpcoming({schema:1,kind,generatedAt:raw.generatedAt,rows,...(source===UPCOMING_SOURCE?{source}:{})});
}
export function selectUpcoming(catalog,{teamId="",group="",from="",to=""}={},today=berlinDataDay(new Date().toISOString())){
 if(!catalog)return [];
 if(!date(today)||from&&!date(from)||to&&!date(to)||from&&to&&from>to)fail();
 return catalog.rows.filter(r=>r.date>=today&&(!teamId||r.teamId===teamId)&&teamGroup(r.team,group)&&(!from||r.date>=from)&&(!to||r.date<=to));
}
export function createUpcomingView(catalog,matchId,headline="",today=berlinDataDay(new Date().toISOString())){
 const c=normalizeUpcoming(catalog),r=selectUpcoming(c,{},today).find(r=>r.id===matchId);
 if(!r?.profile||!r.profile.season.games)throw Error("Kein auswertbares Gegnerprofil für dieses kommende Spiel.");
 return normalizeUpcomingView({type:"upcoming-opponent",key:r.id,...(headline.trim()?{headline:headline.trim()}:{}),upcoming:{schema:1,source:c.source??LEGACY_SOURCE,generatedAt:c.generatedAt,match:r}});
}
export function normalizeUpcomingView(raw){
 if(!raw||Object.getPrototypeOf(raw)!==Object.prototype||Object.keys(raw).some(k=>!["type","key","headline","upcoming"].includes(k))||raw.type!=="upcoming-opponent")fail();
 const p=raw.upcoming;
 if(!p||p.schema!==1||!validSource(p.source)||!stamp(p.generatedAt))fail();
 const match=row(p.match,p.generatedAt);
 if(!match.profile?.season.games||raw.key!==match.id)fail();
 const headline=raw.headline===undefined?"":txt(raw.headline);
 return {type:"upcoming-opponent",key:match.id,...(headline?{headline}:{}),upcoming:{schema:1,source:p.source,generatedAt:p.generatedAt,match}};
}
