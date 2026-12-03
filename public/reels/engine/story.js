// Rule-based editorial suggestions, no inferred event or season coverage.
// Local rotation counts explicit adoption, never views or publication.
import {freezeData,selectData,resultTotals,normalizeFilter,normalizeDataSnapshot,berlinDataDay} from "./data-catalog.js";
import {selectUpcoming,createUpcomingView} from "./upcoming.js";
import {flowFacts,recommendedFlowSeconds} from "./match-flow.js";
import {recommendedStreakSeconds,resultJourneys} from "./data-motion.js";
import {recommendedStandingSeconds} from "./standings-timeline.js";
import {periodBounds} from "./data-periods.js";
const KEY="sghnms-reel-story-rotation-v1",MAX=500;
// Presentation-only classification: preserve the engine's rotation order
// within every cluster. Unknown future rules remain discoverable.
export const STORY_CLUSTERS=Object.freeze([
 {id:"series",label:"Serien",rules:["wins","unbeaten","home-wins","away-wins"]},
 {id:"turning-points",label:"Wendepunkte & Erfolge",rules:["first-win","first-points","loss-end","revenge","favorite"]},
 {id:"match",label:"Spielgeschichten",rules:["comeback","draw-recovery","lead-changes","close"]},
 {id:"standings",label:"Tabellenentwicklung",rules:["lead-taken","lead-held","places-gained","top-three","standing"]},
 {id:"milestones",label:"Meilensteine",rules:["goals"]},
 {id:"opponents",label:"Gegnerbilanzen",rules:["opponent"]},
 {id:"overview",label:"Ergebnisse & Bilanzen",rules:["latest","balance"]},
 {id:"other",label:"Weitere Themen",rules:[]}
]);
export function clusterStories(stories){
 const buckets=new Map(STORY_CLUSTERS.map(c=>[c.id,[]]));
 for(const story of stories){
  const rule=String(story.rule??"").split(":")[0],cluster=STORY_CLUSTERS.find(c=>c.rules.includes(rule))??STORY_CLUSTERS.at(-1);
  buckets.get(cluster.id).push(story);
 }
 return STORY_CLUSTERS.map(({id,label})=>({id,label,stories:buckets.get(id)})).filter(c=>c.stories.length);
}
const chronological=(a,b)=>a.date.localeCompare(b.date)||a.id.length-b.id.length||a.id.localeCompare(b.id);
export function readRotation(storage=localStorage){
 try{const rows=JSON.parse(storage.getItem(KEY)||"[]");return Array.isArray(rows)?rows.filter(r=>r&&typeof r.teamId==="string"&&/^\d{1,20}$/.test(r.teamId)&&Number.isSafeInteger(r.count)&&r.count>0&&Number.isFinite(r.last)).slice(0,MAX):[];}catch{return [];}
}
export function recordRotation(teamId,storage=localStorage,now=Date.now()){
 if(!/^\d{1,20}$/.test(teamId)||!Number.isFinite(now))throw Error("Ungültige Themenhistorie.");
 const rows=readRotation(storage),previous=rows.find(r=>r.teamId===teamId);
 const next=[{teamId,count:Math.min(Number.MAX_SAFE_INTEGER,(previous?.count??0)+1),last:now},...rows.filter(r=>r.teamId!==teamId)].slice(0,MAX);
 try{storage.setItem(KEY,JSON.stringify(next));return true;}catch{return false;}
}
// Use only already verified and frozen project evidence. Never fetch detail
// records in the automatic suggestion path or infer comebacks from results.
function verifiedFlows(snapshots){
 const byId=new Map(),conflicts=new Set();
 for(const raw of snapshots){
  if(!raw?.flow)continue;
  try{
   const snap=normalizeDataSnapshot(raw),id=snap.flow.matchId,prior=byId.get(id);
   if(prior&&JSON.stringify(prior)!==JSON.stringify(snap))conflicts.add(id);
   else byId.set(id,snap);
  }catch{}
 }
 for(const id of conflicts)byId.delete(id);
 return byId;
}
// Require a complete pre-match table with at least three games for every
// participant. No inference from points, today's ranks or partial tables.
export function favoriteEvidence(match,standings){
 if(match.scope!=="league"||!match.phaseId||!match.opponentId||match.own<=match.other)return null;
 const phase=standings?.rows?.find(p=>p.teamId===match.teamId&&p.phaseId===match.phaseId);
 const table=phase?.leagueSnapshots?.filter(s=>s.date<match.date).at(-1);
 if(!table||table.teams.length!==table.teamCount||table.teams.some(t=>!Number.isSafeInteger(t[5])||t[5]<3))return null;
 const own=table.teams.find(t=>t[0]===match.teamId),other=table.teams.find(t=>t[0]===match.opponentId);
 if(!own||!other||other[2]>Math.ceil(table.teamCount/3)||own[2]-other[2]<Math.max(3,Math.ceil(table.teamCount/3)))return null;
 return {phaseId:match.phaseId,date:table.date,teamCount:table.teamCount,own:own[2],other:other[2],table};
}
export function storySuggestions(catalog,rawFilter={},rotation=[],snapshots=[],standings=null){
 if(!["results","standings"].includes(catalog?.kind))return [];
 const filter=normalizeFilter(catalog.kind,rawFilter),selection=selectData(catalog,filter),groups=new Map(),history=new Map(rotation.map(r=>[r.teamId,r]));
 for(const r of selection){const rows=groups.get(r.teamId)??[];rows.push(r);groups.set(r.teamId,rows);}
 const buckets=[],flows=catalog.kind==="results"?verifiedFlows(snapshots):new Map();
 for(const [teamId,raw] of groups){
  if(catalog.kind==="standings"){
   const topics=[];
   for(const phase of raw.filter(p=>p.dateHistory?.length)){
    const first=phase.dateHistory[0],last=phase.dateHistory.at(-1),change=first.position-last.position;
    const timed={points:phase.dateHistory.map(p=>({day:Math.floor(Date.parse(p.date+"T00:00:00Z")/86400000),position:p.position})),leagueSnapshots:phase.leagueSnapshots};
     const recommendation=recommendedStandingSeconds(timed);
     const prior=phase.dateHistory.at(-2),add=(rule,headline,priority)=>topics.push({id:teamId+":"+rule+":"+phase.phaseId,teamId,team:phase.team,rule,priority,recommendedSeconds:recommendation,headline:phase.team+" · "+headline,detail:phase.phaseName+" · veröffentlichte Platzierungen "+first.position+" → "+last.position,view:{type:"standings-line",key:phase.key},rows:[phase],filter:{...filter,teamId},source:catalog.generatedAt});
     if(prior&&prior.position>1&&last.position===1)add("lead-taken","Tabellenführung übernommen",90);
     if(prior&&prior.position===1&&last.position===1&&last.played>prior.played)add("lead-held","Tabellenführung verteidigt",80);
     if(change>0)add("places-gained",change+" Plätze gutgemacht",75);
     if(prior&&prior.position>3&&last.position<=3)add("top-three","Sprung in die Top 3",80);
     topics.push({id:teamId+":standing:"+phase.phaseId,teamId,team:phase.team,rule:"standing",priority:change!==0?70:35,recommendedSeconds:recommendation,headline:phase.team+" · Tabellenverlauf",detail:phase.phaseName+" · "+first.date+" bis "+last.date+" · von Platz "+first.position+" auf "+last.position+" · "+phase.dateHistory.length+" veröffentlichte SG-Stände"+(phase.leagueSnapshots?.length?" · Ligavergleich aus archivierten Tabellen":" · noch kein archivierter Ligavergleich"),view:{type:"standings-line",key:phase.key},rows:[phase],filter:{...filter,teamId},source:catalog.generatedAt});
   }
   if(topics.length){topics.sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));const h=history.get(teamId);buckets.push({teamId,team:topics[0].team,count:h?.count??0,last:h?.last??0,topics});}
   continue;
  }
  const events=[...raw].sort(chronological),latest=events.at(-1),team=latest.team,topics=[],season=periodBounds("season",latest.date);
  const contextFilter={scope:filter.scope,teamId,...(filter.group?{group:filter.group}:{}),from:season.from,to:latest.date};
  const eligible=selectData(catalog,contextFilter),rows=[...eligible].sort(chronological),totals=resultTotals(rows),eventTotals=resultTotals(events);
  const propose=(rule,priority,headline,detail,view)=>topics.push({id:teamId+":"+rule,teamId,team,rule,priority,headline,detail,view,rows,triggerDate:latest.date,contextScope:"season",filter:contextFilter,source:catalog.generatedAt});
  const favorite=favoriteEvidence(latest,standings);
  if(favorite){propose("favorite",95,team+" · Favorit geschlagen","Vor dem Spiel: Platz "+favorite.own+" gegen Platz "+favorite.other+" · Tabelle vom "+favorite.date,{type:"result",key:latest.id,ranks:favorite});topics.at(-1).rows=[latest];topics.at(-1).contextScope="match";}
  const match=latest.own>latest.other?"Sieg":latest.own===latest.other?"Remis":"Niederlage";
  propose("latest",30,team+": "+match,latest.date+" · "+latest.opponent+" · "+latest.own+":"+latest.other,{type:"result",key:latest.id});
  topics.at(-1).rows=[latest];topics.at(-1).contextScope="match";
  if(rows.length>=2){
   if(events.length>=2){const t=eventTotals;propose("balance",40,team+" · Bilanz der Auswahl",t.games+" Spiele · "+t.wins+" Siege · "+t.draws+" Remis · "+t.losses+" Niederlagen · "+t.goalsFor+":"+t.goalsAgainst,{type:"tiles",key:""});Object.assign(topics.at(-1),{rows:events,contextScope:"selection",filter:{...filter,teamId}});}
   let streak=0;for(let i=rows.length-1;i>=0&&rows[i].own>rows[i].other;i--)streak++;
   // Same-day results without kickoff order cannot prove a sequence.
   const distinctDates=new Set(rows.map(r=>r.date)).size===rows.length&&rows.every(r=>eligible.filter(x=>x.date===r.date).length===1);
   if(distinctDates&&streak>=2){propose("wins",75,team+" · "+streak+" Siege in Folge","Letzte "+streak+" Spiele innerhalb der Auswahl gewonnen.",{type:"streak-countup",key:teamId});const topic=topics.at(-1);topic.rows=rows.slice(-streak);topic.recommendedSeconds=recommendedStreakSeconds(streak);}
   if(distinctDates)for(const j of resultJourneys(rows)){
    if(j.rows.at(-1).id!==latest.id)continue;
    if(j.variant==="loss-end"&&j.rows.length>=4&&latest.own===latest.other&&rows.every(r=>r.own<=r.other)&&rows.slice(0,-1).every(r=>r.own<r.other))continue;
    const names={"first-win":"Erster Sieg der Auswahl","loss-end":"Niederlagenserie beendet",unbeaten:j.rows.length+" Spiele ungeschlagen","home-wins":j.rows.length+" Heimsiege in Folge","away-wins":j.rows.length+" Auswärtssiege in Folge","first-points":"Erste Punkte",revenge:"Revanche geglückt"};
    const detail=j.variant==="first-win"?"Erster belegter Sieg im gewählten Datenausschnitt, nicht zwingend der Saison.":j.rows.length+" belegte Begegnungen innerhalb der Auswahl · "+j.final;
    propose(j.variant,j.variant==="loss-end"?85:j.variant==="first-win"?80:70,team+" · "+names[j.variant],detail,{type:"result-journey",key:j.key});
    const topic=topics.at(-1);topic.rows=j.rows;topic.recommendedSeconds=recommendedStreakSeconds(j.rows.length);
   }
   const before=totals.goalsFor-latest.own,threshold=[100,250,500,1000,2000,3000,4000,5000].filter(n=>before<n&&totals.goalsFor>=n).at(-1);
   if(distinctDates&&threshold)propose("goals",80,team+" · "+threshold+" Tore erreicht","Kumulierte Tore ausschließlich im gewählten Datenausschnitt: "+totals.goalsFor+".",{type:"milestone-countup",key:""});
  }
  // Pair identities, not similar club names; no full-history claim.
  const pairs=new Map();
  for(const r of rows){if(!r.opponentId)continue;const group=pairs.get(r.opponentId)??[];group.push(r);pairs.set(r.opponentId,group);}
  for(const [opponentId,pair] of pairs){
   if(pair.length<2||!events.some(r=>r.id===pair.at(-1).id))continue;
   const t=resultTotals(pair),opponent=pair.at(-1).opponent;
   propose("opponent:"+opponentId,55,team+" · Bilanz gegen "+opponent,pair.length+" direkte Duelle innerhalb der Auswahl · "+t.wins+" Siege · "+t.draws+" Remis · "+t.losses+" Niederlagen · "+t.goalsFor+":"+t.goalsAgainst+" Tore.",{type:"opponent-check",key:teamId+":"+opponentId});
  }
  for(const r of events){
   const evidence=flows.get(r.id);
   if(!evidence||JSON.stringify(evidence.rows[0])!==JSON.stringify(r))continue;
   const facts=flowFacts(evidence.flow),drawRecovery=facts.maxDeficit>=3&&r.own===r.other;
   const rule=facts.comeback?"comeback":drawRecovery?"draw-recovery":facts.leadChanges>=2?"lead-changes":null;
   if(!rule)continue;
   const headline=facts.comeback?"Aufholjagd nach "+facts.maxDeficit+" Toren Rückstand":drawRecovery?"Aufholjagd zum Remis nach "+facts.maxDeficit+" Toren Rückstand":facts.leadChanges+" Führungswechsel";
   topics.push({id:teamId+":"+rule+":"+r.id,teamId,team,rule,priority:rule==="lead-changes"?72:90,recommendedSeconds:recommendedFlowSeconds(evidence.flow),headline,detail:r.date+" · "+r.opponent+" · "+r.own+":"+r.other+" · "+facts.maxDeficit+" Tore maximaler Rückstand · "+facts.leadChanges+" Führungswechsel",view:{type:"match-flow",key:r.id},rows:[r],filter:evidence.filter,source:evidence.generatedAt,evidence});
  }
  if(Math.abs(latest.own-latest.other)<=2){propose("close",60,team+" · Enges Spiel",latest.date+" · "+latest.opponent+" · "+latest.own+":"+latest.other+"; maximal zwei Tore Differenz.",{type:"result",key:latest.id});topics.at(-1).rows=[latest];topics.at(-1).contextScope="match";}
  for(const topic of topics.filter(t=>["latest","close"].includes(t.rule))){
   const evidence=flows.get(latest.id);
   if(evidence&&JSON.stringify(evidence.rows[0])===JSON.stringify(latest)){
    topic.view={type:"match-flow",key:latest.id};topic.rows=[latest];topic.evidence=evidence;topic.filter=evidence.filter;topic.source=evidence.generatedAt;topic.recommendedSeconds=recommendedFlowSeconds(evidence.flow);
   }
  }
  // A return-leg or first-point story is more specific than the generic duplicate.
  const specific=new Set(topics.map(t=>t.rule));
  if(specific.has("revenge")||specific.has("first-points")||specific.has("favorite")){for(let i=topics.length-1;i>=0;i--)if(["latest","close"].includes(topics[i].rule))topics.splice(i,1);}
  topics.sort((a,b)=>b.priority-a.priority||a.rule.localeCompare(b.rule));
  const h=history.get(teamId);buckets.push({teamId,team,count:h?.count??0,last:h?.last??0,topics});
 }
 // Round-robin: one candidate per team before any team's second topic.
 // Relevance is a tie-breaker after rotation, not a league-position proxy.
 buckets.sort((a,b)=>a.count-b.count||a.last-b.last||b.topics[0].priority-a.topics[0].priority||a.team.localeCompare(b.team,"de")||a.teamId.localeCompare(b.teamId));
 const output=[];for(let i=0;i<Math.max(0,...buckets.map(b=>b.topics.length));i++)for(const b of buckets)if(b.topics[i])output.push(b.topics[i]);return output;
}
export function adoptStory(catalog,filter,rotation,id,snapshots=[],standings=null){
 const story=storySuggestions(catalog,filter,rotation,snapshots,standings).find(s=>s.id===id);if(!story)throw Error("Thema nicht mehr verfügbar. Bitte erneut auswählen.");
 // Freeze exactly the selected rows, not a new unfiltered query. A global
 // last-X selection can contain fewer than X matches for the chosen team.
 const snapshot=story.evidence??freezeData({...catalog,rows:story.rows},story.filter);
 return {snapshot,view:{...story.view,headline:story.headline.slice(0,100)},teamId:story.teamId};
}


export function upcomingStorySuggestions(catalog,rawFilter={},rotation=[]){
 if(catalog?.kind!=="upcoming")return [];
 const filter={teamId:rawFilter.teamId??"",group:rawFilter.group??"",from:rawFilter.from??"",to:rawFilter.to??""};
 const rows=selectUpcoming(catalog,filter,berlinDataDay(catalog.generatedAt)).filter(r=>r.profile?.season.games>0);
 const history=new Map(rotation.map(r=>[r.teamId,r])),groups=new Map();
 for(const r of rows){const list=groups.get(r.teamId)??[];list.push(r);groups.set(r.teamId,list);}
 const buckets=[];
 for(const [teamId,list] of groups){
  list.sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.id.localeCompare(b.id));
  const topics=list.map(r=>{
   const x=r.profile.season,place=r.home?"Heimspiel":"Auswärtsspiel";
   return {id:teamId+":upcoming:"+r.id,teamId,team:r.team,rule:"upcoming",priority:50,headline:r.team+" · Gegnercheck "+r.opponent,detail:r.date+" · "+r.time+" Uhr · "+place+" · Gegnerbilanz: "+x.games+" Spiele · "+x.wins+" Siege · "+x.draws+" Remis · "+x.losses+" Niederlagen · "+x.goalsFor+":"+x.goalsAgainst+" Tore.",matchId:r.id};
  });
  const h=history.get(teamId);buckets.push({teamId,team:list[0].team,count:h?.count??0,last:h?.last??0,topics});
 }
 // Same team rotation as retrospective stories. Fixture date is only a
 // deterministic tie-breaker after adoption balance, never sporting strength.
 buckets.sort((a,b)=>a.count-b.count||a.last-b.last||a.topics[0].detail.localeCompare(b.topics[0].detail)||a.team.localeCompare(b.team,"de")||a.teamId.localeCompare(b.teamId));
 const output=[];for(let i=0;i<Math.max(0,...buckets.map(b=>b.topics.length));i++)for(const b of buckets)if(b.topics[i])output.push(b.topics[i]);return output;
}
export function adoptUpcomingStory(catalog,filter,rotation,id){
 const story=upcomingStorySuggestions(catalog,filter,rotation).find(s=>s.id===id);if(!story)throw Error("Kommendes Thema nicht mehr verfügbar. Bitte erneut auswählen.");
 return {view:createUpcomingView(catalog,story.matchId,story.headline,berlinDataDay(catalog.generatedAt)),teamId:story.teamId};
}
