// Public, dated league-table observations. Never infer other clubs' positions
// from the SG's own rank or from today's league table.
const keyOK=v=>typeof v==="string"&&/^\d{1,20}:\d{1,20}$/.test(v);
const idOK=v=>typeof v==="string"&&/^\d{1,20}$/.test(v);
const dayOK=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\d$/.test(v)&&!Number.isNaN(Date.parse(v+"T00:00:00Z"));
const stampOK=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
const berlin=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"});
export function leagueDate(ts){const obj=Object.fromEntries(berlin.formatToParts(new Date(ts)).map(p=>[p.type,p.value]));return obj.year+"-"+obj.month+"-"+obj.day;}
const fail=()=>{throw Error("Ungültige belegte Ligatabellenhistorie.");};
function rows(raw,capacity){
 if(!Array.isArray(raw)||!Number.isInteger(capacity)||capacity<1||capacity>40||raw.length<1||raw.length>capacity)fail();
 const seen=new Set(),ranks=new Set();
 return raw.map(r=>{
  if(!Array.isArray(r)||![5,6].includes(r.length))fail();
  const [id,club,position,points,name,played]=r;
  if(played!==undefined&&(!Number.isSafeInteger(played)||played<0||played>100))fail();
  if(!idOK(id)||typeof club!=="string"||club.length>64||!/^[A-Za-z0-9_-]*$/.test(club)||
     !Number.isSafeInteger(position)||position<1||position>capacity||!Number.isSafeInteger(points)||points<0||points>500||
     typeof name!=="string"||!name.trim()||name.length>150||seen.has(id)||ranks.has(position))fail();
  seen.add(id);ranks.add(position);return [id,club,position,points,name,...(played===undefined?[]:[played])];
 }).sort((a,b)=>a[2]-b[2]);
}
export function normalizeLeagueArchive(raw){
 if(!raw||raw.schema!==1||!raw.phases||typeof raw.phases!=="object"||Array.isArray(raw.phases)||Object.keys(raw).some(k=>!["schema","phases"].includes(k)))fail();
 const phases={};
 if(Object.keys(raw.phases).length>500)fail();
 for(const [key,observations] of Object.entries(raw.phases)){
  if(!keyOK(key)||!Array.isArray(observations)||observations.length>500)fail();
  let prev="";
  phases[key]=observations.map(s=>{
   if(!s||Object.keys(s).some(k=>!["date","observedAt","teams","teamCount"].includes(k))||!dayOK(s.date)||!stampOK(s.observedAt)||
      leagueDate(s.observedAt)!==s.date||s.date<=prev)fail();
   prev=s.date;
   return {date:s.date,observedAt:new Date(s.observedAt).toISOString(),teamCount:s.teamCount,teams:rows(s.teams,s.teamCount)};
  });
 }
 return {schema:1,phases};
}
// One canonical observation for each calendar day: the latest published
// snapshot wins. Every rival entry retains its own source date.
export function mergeLeagueArchive(base,updates){
 const prior=normalizeLeagueArchive(base??{schema:1,phases:{}}),merged={...prior.phases};
 for(const item of updates){
  const one=normalizeLeagueArchive(item);
  for(const [key,snaps] of Object.entries(one.phases)){
   const byDay=new Map((merged[key]??[]).map(s=>[s.date,s]));
   for(const s of snaps){const old=byDay.get(s.date);if(!old||Date.parse(s.observedAt)>Date.parse(old.observedAt))byDay.set(s.date,s);}
   merged[key]=[...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-500);
  }
 }
 return normalizeLeagueArchive({schema:1,phases:merged});
}
// Source data includes the COMPLETE published table at that date. Project
// only team identifiers, names, club IDs, rank and points. No player data,
// remote logo URLs, or fields fabricated from partial SG history.
export function leagueArchiveFromPayload(payload){
 if(!stampOK(payload?.generatedAt)||!Array.isArray(payload.teams))fail();
 const date=leagueDate(payload.generatedAt),phases={};
 for(const t of payload.teams){
  if(!idOK(String(t?.teamId??"")))continue;
  for(const p of t.phases??[]){
   if(p?.competitionScope&&p.competitionScope!=="league"||p?.statsRelevant===false||!idOK(String(p.phaseId??""))||!Array.isArray(p.table))continue;
   const teams=p.table.map(e=>[
    String(e?.team?.id??""),
    String(e?.team?.club?.id??""),
    e?.position,e?.points,String(e?.team?.name??""),...(Number.isSafeInteger(e?.played)?[e.played]:[])
   ]);
   const key=String(t.teamId)+":"+String(p.phaseId);
   phases[key]=[{date,observedAt:new Date(payload.generatedAt).toISOString(),teamCount:p.teamCount,teams:rows(teams,p.teamCount)}];
  }
 }
 return normalizeLeagueArchive({schema:1,phases});
}
export function leagueSnapshotsForPhase(archive,key,generatedAt){
 if(!keyOK(key)||!stampOK(generatedAt))return [];
 const source=normalizeLeagueArchive(archive??{schema:1,phases:{}}),limit=Date.parse(generatedAt);
 return (source.phases[key]??[]).filter(s=>Date.parse(s.observedAt)<=limit);
}
export function leagueTracks(snapshots){
 const byTeam=new Map();
 for(const s of snapshots){
  for(const [teamId,clubId,position,points,name] of s.teams){
   const old=byTeam.get(teamId)??{teamId,clubId,name,points:[]};
   old.clubId=clubId||old.clubId;old.name=name||old.name;
   old.points.push({date:s.date,day:Math.floor(Date.parse(s.date+"T00:00:00Z")/86400000),position,points,observedAt:s.observedAt});
   byTeam.set(teamId,old);
  }
 }
 return [...byTeam.values()];
}
