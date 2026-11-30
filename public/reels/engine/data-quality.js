// Read-only diagnostic projections. Never keep raw player/lineup/event data.
const int=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==="string"&&/^\d{1,20}$/.test(s);
const stamp=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(s)&&Number.isFinite(Date.parse(s));
const day=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
const fail=()=>{throw Error("Ungültiger Coverage-/Quality-Export.");};
const count=(n,max)=>{if(!int(n)||n>max)fail();return n;};
const label=s=>{if(typeof s!=="string"||!s.trim()||s.length>100)fail();return s;};
const flag=b=>{if(typeof b!=="boolean")fail();return b;};
const code=s=>{if(typeof s!=="string"||!/^[A-Z][A-Z0-9_]{0,79}$/.test(s))fail();return s;};
const severity=s=>{if(!["warning","critical","info"].includes(s))fail();return s;};
const unique=(rows,key)=>{if(new Set(rows.map(r=>r[key])).size!==rows.length)fail();return rows;};
function counts(r,max){
 const finished=count(r.finished,max),events=count(r.events,finished),lineups=count(r.lineups,finished),both=count(r.both,Math.min(events,lineups)),eligible=count(r.eligible,finished),excluded=count(r.excluded,finished);
 if(eligible+excluded!==finished||both<events+lineups-finished||eligible>events)fail();
 return {finished,events,lineups,both,eligible,excluded};
}
function warningRows(rows,max,withCount){
 if(!Array.isArray(rows)||rows.length>100)fail();
 return unique(rows.map(w=>({code:code(w.code),severity:severity(w.severity),...(withCount?{count:count(w.count,max)}:{})})),"code").sort((a,b)=>a.code.localeCompare(b.code));
}
export function normalizeQualityCatalog(raw){
 if(raw?.schema!==1||!stamp(raw.generatedAt))fail();
 if(raw.kind==="coverage"){
  const totals=counts(raw.totals,20000),verifiedScores=count(raw.verifiedScores,totals.finished),verifiedClocks=count(raw.verifiedClocks,totals.finished),analyses=count(raw.analyses,totals.finished);
  if(!Array.isArray(raw.teams)||raw.teams.length>500)fail();
  const teams=unique(raw.teams.map(t=>{if(!id(t.teamId))fail();return {teamId:t.teamId,team:label(t.team),...counts(t,totals.finished)};}),"teamId").sort((a,b)=>a.teamId.localeCompare(b.teamId));
  return {schema:1,kind:"coverage",generatedAt:raw.generatedAt,totals,analyses,verifiedScores,verifiedClocks,teams,warnings:warningRows(raw.warnings,totals.finished,true)};
 }
 if(raw.kind!=="quality"||!Array.isArray(raw.rows)||!raw.rows.length||raw.rows.length>20000)fail();
 const rows=unique(raw.rows.map(r=>{
  if(!id(r.id)||!id(r.teamId)||!day(r.date)||!["verified","warning","invalid"].includes(r.status))fail();
  const events=flag(r.events),lineups=flag(r.lineups),eligible=flag(r.eligible),score=flag(r.score),clock=flag(r.clock);
  if(eligible&&(!events||!score)||r.status==="verified"&&(!eligible||!score))fail();
  if(!int(r.home)||!int(r.away))fail();
  return {id:r.id,teamId:r.teamId,date:r.date,status:r.status,home:r.home,away:r.away,events,lineups,eligible,score,clock,warnings:warningRows(r.warnings,0,false)};
 }),"id").sort((a,b)=>a.id.localeCompare(b.id));
 return {schema:1,kind:"quality",generatedAt:raw.generatedAt,rows};
}
export function adaptQualityCatalog(kind,p){
 if(kind==="coverage"){
  const map=t=>({finished:t.finishedMatches,events:t.eventsAvailable,lineups:t.lineupsAvailable,both:t.bothAvailable,eligible:t.analyticsEligible,excluded:t.analyticsExcluded});
  return normalizeQualityCatalog({schema:1,kind,generatedAt:p.generatedAt,totals:map({finishedMatches:p.finishedMatches,...p.endpointCoverage,analyticsEligible:p.verifiedAnalytics?.eligibleMatches,analyticsExcluded:p.verifiedAnalytics?.excludedMatches}),analyses:p.analysesAvailable,verifiedScores:p.verification?.eventScoreMatchesOfficial,verifiedClocks:p.verification?.durationMatchesExpected,teams:p.teams?.map(t=>({teamId:String(t.id),team:t.label,...map(t)})),warnings:p.warningSummary});
 }
 if(kind!=="quality")fail();
 return normalizeQualityCatalog({schema:1,kind,generatedAt:p.generatedAt,rows:p.matches?.map(m=>{const q=m.quality;return {id:String(m.id),teamId:String(m.ownTeamId),date:m.date,status:q?.status,home:q?.officialScore?.home,away:q?.officialScore?.away,events:q?.eventsAvailable,lineups:q?.lineupsAvailable,eligible:q?.analyticsEligible,score:q?.eventScoreMatchesOfficial,clock:q?.durationMatchesExpected,warnings:q?.warnings};})});
}
// Only align independently published snapshots from the same refresh window,
// and only where match ID, team ID, date AND official result still agree.
// Unknown is not a failure, nor a zero; diagnostics never grant flow access.
export function qualityForSelection(results,quality,rows){
 const out={total:rows.length,matched:0,unknown:rows.length,events:0,lineups:0,eligible:0,score:0,clock:0,strict:0,warnings:[],records:[]};
 if(!results||!quality||Math.abs(Date.parse(results.generatedAt)-Date.parse(quality.generatedAt))>15*60000)return out;
 const byId=new Map(quality.rows.map(r=>[r.id,r])),warnings=new Map();
 for(const r of rows){
  const q=byId.get(r.id);
  if(!q||q.teamId!==r.teamId||q.date!==r.date||q.home!==(r.home?r.own:r.other)||q.away!==(r.home?r.other:r.own))continue;
  out.matched++;out.unknown--;for(const k of ["events","lineups","eligible","score","clock"])if(q[k])out[k]++;
  if(q.eligible&&q.score&&q.clock)out.strict++;
  for(const w of q.warnings)warnings.set(w.code,{...w,count:(warnings.get(w.code)?.count??0)+1});
  out.records.push({id:r.id,team:r.team,opponent:r.opponent,date:r.date,status:q.status,eligible:q.eligible,score:q.score,clock:q.clock,warnings:q.warnings});
 }
 out.warnings=[...warnings.values()].sort((a,b)=>b.count-a.count||a.code.localeCompare(b.code));
 return out;
}
