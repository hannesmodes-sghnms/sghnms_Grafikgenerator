// Build-time public history backfill. The client never contacts GitHub,
// and its frozen projects stay usable offline. This updates only the Pages
// artifact; the checked-in archive is a verified bootstrap for CI/local use.
import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {leagueDate,leagueArchiveFromPayload,mergeLeagueArchive,normalizeLeagueArchive} from "../public/reels/engine/league-history.js";
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const TARGET=path.join(ROOT,"public/reels/data/league-history.json");
const API="https://api.github.com/repos/hannesmodes-sghnms/sghnms_analytics";
const RAW="https://raw.githubusercontent.com/hannesmodes-sghnms/sghnms_analytics/";
const headers={"Accept":"application/vnd.github+json","User-Agent":"sghnms-reel-league-archive"};
if(process.env.GITHUB_TOKEN)headers.Authorization="Bearer "+process.env.GITHUB_TOKEN;
async function json(url,options={}){
 const response=await fetch(url,{headers:options.api?headers:{"User-Agent":headers["User-Agent"]},signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw Error("Tabellenarchiv: HTTP "+response.status+" für "+new URL(url).pathname);
 const text=await response.text();
 if(text.length>9*1024*1024)throw Error("Tabellenarchiv: Quelle zu groß");
 return JSON.parse(text);
}
const currentDay=archive=>Object.values(archive.phases).flatMap(rows=>rows.map(r=>r.date)).sort().at(-1)??"2026-10-01";
async function backfill(base,{list=json,load=json}={}){
 const start=Object.values(base.phases).some(rows=>rows.some(s=>s.teams.some(t=>t.length===5)))?"2026-10-01":currentDay(base),since=new Date(Date.parse(start+"T00:00:00Z")-2*86400000).toISOString(),heads=[];
 for(let page=1;page<=6;page++){
  const commits=await list(API+"/commits?path=data%2Fstandings.json&per_page=100&page="+page+"&since="+encodeURIComponent(since),{api:true});
  if(!Array.isArray(commits))throw Error("Tabellenarchiv: Commitliste ungültig");
  heads.push(...commits);
  if(commits.length<100)break;
  if(page===6)throw Error("Tabellenarchiv: mehr als 600 Commits; bitte Archivbasis aktualisieren");
 }
 // Select most recent revision per Berlin day. The published payload is
 // checked separately and also determines the actual observation date.
 const byDay=new Map();
 for(const commit of heads){
  const ts=commit.commit?.committer?.date;
  if(!/^[a-f0-9]{40}$/.test(commit.sha)||!ts)continue;
  const day=leagueDate(ts);
  if(!byDay.has(day))byDay.set(day,commit.sha);
 }
 const entries=[...byDay.entries()].sort((a,b)=>a[0].localeCompare(b[0]));
 let archive=base,failed=[];
 // Bounded concurrent public requests; any failed day is retained as a gap,
 // never synthesized. The preceding baseline remains valid if fetch fails.
 for(let i=0;i<entries.length;i+=5){
  const batch=await Promise.all(entries.slice(i,i+5).map(async ([date,sha])=>{
   try{
    const payload=await load(RAW+sha+"/data/standings.json");
    return {date,snapshot:leagueArchiveFromPayload(payload)};
   }catch(error){return {date,error:String(error.message||error)};}
  }));
  for(const entry of batch){if(entry.error)failed.push(entry.date+": "+entry.error);else archive=mergeLeagueArchive(archive,[entry.snapshot]);}
 }
 return {archive,days:entries.length,failed};
}
export {backfill};
async function main(){
 const base=normalizeLeagueArchive(JSON.parse(await fs.readFile(TARGET,"utf8")));
 try{
  const {archive,days,failed}=await backfill(base);
  if(failed.length&&failed.length===days)throw Error("Alle archivierten Tage konnten nicht geladen werden: "+failed.slice(0,3).join(", "));
  const bytes=JSON.stringify(archive)+"\n";
  await fs.writeFile(TARGET,bytes);
  console.log("LEAGUE_HISTORY_READY",JSON.stringify({snapshots:days,failed:failed.length,phases:Object.keys(archive.phases).length,bytes:bytes.length,last:currentDay(archive)}));
  if(failed.length)console.warn("LEAGUE_HISTORY_GAPS",failed.slice(0,12));
 }catch(e){
  console.warn("LEAGUE_HISTORY_STALE",String(e.message||e));
  // Graceful fallback to the checked-in archive plus current official table.
 }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e);process.exitCode=1;});
