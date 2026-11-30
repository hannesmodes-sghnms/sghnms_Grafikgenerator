import {readMatches,readFlow} from "../../reel-poc/data/data-core.js";
import {adaptCatalog,freezeData,normalizeDataSnapshot} from "./data-catalog.js";
import {normalizeFrozenFlow} from "./match-flow.js";
import {teamGroup} from "./data-periods.js";
const ROOT="/sghnms_analytics/data/";
async function readJson(path,fetcher){
 const r=await fetcher(ROOT+path,{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error("Datenquelle HTTP "+r.status);
 const text=await r.text();if(text.length>8*1024*1024)throw Error("Datenquelle zu groß.");
 return JSON.parse(text);
}
const goodClock=q=>q?.analyticsEligible===true&&q.eventScoreMatchesOfficial===true&&q.durationMatchesExpected===true&&Number.isSafeInteger(q.expectedDurationSeconds)&&q.expectedDurationSeconds>0&&q.expectedDurationSeconds===q.eventDurationSeconds&&["verified","warning"].includes(q.status);
export async function fetchVerifiedFlow(selected,{online=navigator.onLine,fetcher=fetch}={}){
 if(!online)throw Error("Neue Torverläufe benötigen eine Online-Prüfung. Gespeicherte Projekte bleiben offline nutzbar.");
 if(!selected||!/^\d{1,20}$/.test(selected.id)||!teamGroup(selected.team,"senior"))throw Error("Nur Seniorenspiele sind für Torverläufe freigegeben.");
 // Fresh index, never a cached or user-supplied permission. Check exact
 // aggregate identity and current quality before requesting a detail URL.
 const raw=await readJson("matches.json",fetcher),catalog=adaptCatalog("results",raw),row=catalog.rows.find(r=>r.id===selected.id);
 if(!row||JSON.stringify(row)!==JSON.stringify(selected))throw Error("Offizielles Ergebnis geändert. Bitte Daten aktualisieren und neu auswählen.");
 const match=readMatches(raw,"all").matches.find(r=>r.id===row.id),origin=raw.matches.find(r=>String(r.id)===row.id);
 if(!match?.flowAllowed||!goodClock(origin?.quality))throw Error("Torverlauf nicht freigegeben: Ereignisse oder Spieluhr nicht verifiziert. Das offizielle Ergebnis bleibt verfügbar.");
 const source="match-analytics/"+row.id+".json",detail=await readJson(source,fetcher);
 if(!goodClock(detail?.quality)||detail.match?.date!==row.date||detail.quality.expectedDurationSeconds!==origin.quality.expectedDurationSeconds||detail.analytics?.duration?.analysisSeconds!==origin.quality.expectedDurationSeconds)throw Error("Torverlauf: Spieluhr oder Datenidentität widersprüchlich.");
 const flow=readFlow(match,detail);
 const frozen=freezeData({...catalog,rows:[row]},{scope:row.scope,teamId:row.teamId,from:row.date,to:row.date});
 const evidence=normalizeFrozenFlow({schema:1,matchId:row.id,source,generatedAt:detail.generatedAt,quality:origin.quality.status==="warning"||detail.quality.status==="warning"?"warning":"verified",...flow},row,catalog.generatedAt);
 return normalizeDataSnapshot({...frozen,flow:evidence});
}
