import {flagEnabled,FPS} from "../encoding/core.js";
import {encodeDeterministic} from "../encoding/deterministic.js";
import {readStandings} from "./standings-core.js";
import {drawStandings} from "./standings-render.js";
if(flagEnabled(location.search))init();
function init(){
 const $=id=>document.getElementById(id),canvas=$("canvas"),seconds=10;
 let catalog=null,frozen=null,busy=false,cancelled=false,url=null,report=null;
 $("lab").hidden=false;$("locked").hidden=true;
 const status=s=>$("status").textContent=s;
 function show(){$("diagnostics").textContent=report?JSON.stringify(report,null,2):"";}
 function controls(){for(const id of ["refresh","phase-select"])$(id).disabled=busy;$("prepare").disabled=busy||!catalog||!$("phase-select").value;for(const id of ["position","hevc","avc","report"])$(id).disabled=busy||!frozen;$("cancel").disabled=!busy;show();}
 function clear(){if(url)URL.revokeObjectURL(url);url=null;$("video").removeAttribute("src");$("video").hidden=true;$("download").hidden=true;}
 async function task(fn){if(busy)return;busy=true;cancelled=false;controls();try{await fn();}catch(e){status(String(e.message||e));}finally{busy=false;controls();}}
 $("refresh").onclick=()=>task(async()=>{
  status("Lade veröffentlichte Tabellen …");const r=await fetch("https://hannesmodes-sghnms.github.io/sghnms_analytics/data/standings.json",{cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error("Tabellen nicht verfügbar: HTTP "+r.status);
  const next=readStandings(await r.json());if(cancelled)return;if(catalog&&Date.parse(next.generatedAt)<Date.parse(catalog.generatedAt))throw Error("Älterer Tabellenstand abgelehnt");
  const previous=$("phase-select").value;catalog=next;$("phase-select").replaceChildren();for(const p of next.phases)$("phase-select").add(new Option(p.team+" · "+p.phaseName,p.key));if(next.phases.some(p=>p.key===previous))$("phase-select").value=previous;
  $("source").textContent="Datenstand "+new Date(next.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"})+" · "+next.phases.length+" Ligaphasen · "+next.rejected+" abgelehnt";
  status(frozen?"Liste aktualisiert, Animation bleibt eingefroren.":"Ligaphase auswählen.");
 });
 $("phase-select").onchange=controls;
 $("prepare").onclick=()=>{if(busy||!catalog)return;const p=catalog.phases.find(p=>p.key===$("phase-select").value);if(!p)return;clear();frozen={phase:structuredClone(p),generatedAt:catalog.generatedAt};report={test:"standings-motion-v1",generatedAt:frozen.generatedAt,teamId:p.teamId,phaseId:p.phaseId,teamCount:p.teamCount,history:p.points,current:p.current,runs:[]};$("position").value=1000;drawStandings(canvas,p,1);$("frozen").textContent="Eingefroren: "+p.team+" · "+p.phaseName+" · "+new Date(frozen.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"});status("Animation bereit.");controls();};
 $("position").oninput=()=>{if(frozen)drawStandings(canvas,frozen.phase,Number($("position").value)/1000);};
 async function run(kind){await task(async()=>{if(!frozen)return;clear();const p=frozen.phase,r={kind,status:"running",workload:"standings-motion-v1"};report.runs.push(r);try{const blob=await encodeDeterministic({canvas,kind,run:r,seconds,cancelled:()=>cancelled,draw:i=>drawStandings(canvas,p,i/(seconds*FPS-1)),progress:n=>status("Render "+n+" / "+seconds*FPS)});if(!r.trackValidated)throw Error("Track-Validierung fehlgeschlagen");r.status="deterministic-output";url=URL.createObjectURL(blob);$("video").src=url;$("video").hidden=false;$("download").href=url;$("download").download="sghnms-standings-"+kind+".mp4";$("download").hidden=false;status(r.status);}catch(e){r.status=cancelled?"cancelled":"failed";r.error=String(e.message||e);throw e;}});}
 $("hevc").onclick=()=>run("hevc");$("avc").onclick=()=>run("avc");$("cancel").onclick=()=>{cancelled=true;status("Abbruch angefordert.");};
 $("report").onclick=()=>{if(!report)return;const a=document.createElement("a"),u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));a.href=u;a.download="sghnms-standings-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);};
 controls();$("refresh").click();
}
