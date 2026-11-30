// SG Wrapped is an editorial sequence, not a new template or data source.
import {freezeData,resultTotals,berlinDataDay,normalizeDataSnapshot} from "./data-catalog.js";
import {periodBounds,GROUPS} from "./data-periods.js";
import {createDataScene} from "./project.js";
import {dataViewUsesSnapshot,normalizeDataView} from "./data-motion.js";
import {appendScene} from "./edit.js";
export const WRAPPED_VARIANTS=Object.freeze({compact:"Kompakt · Bilanz und Tore",extended:"Ausführlich · Bilanz, Tore und Entwicklung"});
const periods={month:"Monatsrückblick",year:"Jahresrückblick",season:"Saisonrückblick",quarter:"Quartalsrückblick"};
const dateLabel=d=>d.slice(8,10)+"."+d.slice(5,7)+"."+d.slice(0,4);
export function planWrapped(catalog,filter,period,anchor,variant="compact"){
 if(catalog?.kind!=="results"||!Object.hasOwn(periods,period)||!Object.hasOwn(WRAPPED_VARIANTS,variant)||filter.last)throw Error("Für SG Wrapped einen Kalenderzeitraum und offizielle Ergebnisse wählen.");
 const bounds=periodBounds(period,anchor);
 if(filter.from!==bounds.from||filter.to!==bounds.to)throw Error("Zeitraum stimmt nicht mit dem gewählten Rückblick überein.");
 const snapshot=freezeData(catalog,filter),asOf=berlinDataDay(snapshot.generatedAt);
 if(bounds.from>asOf||snapshot.rows.some(r=>r.date>asOf))throw Error("Rückblick liegt außerhalb des veröffentlichten Datenstands.");
 const totals=resultTotals(snapshot.rows),teamCount=new Set(snapshot.rows.map(r=>r.teamId)).size,days=new Set(snapshot.rows.map(r=>r.date)).size;
 const subject=filter.teamId?snapshot.rows[0].team:filter.group?GROUPS[filter.group]:"Gesamte SG";
 const partial=bounds.to>asOf;
 const label=periods[period]+" · "+subject+(partial?" (Zwischenstand)":"");
 const chapter=(type,headline)=>normalizeDataView({type,key:"",headline},snapshot);
 const views=[chapter("tiles",label),chapter("count-up","SG Wrapped · Tore"),chapter("ring","SG Wrapped · Spielbilanz")];
 if(variant==="extended"){
  if(teamCount>1)views.push(chapter("bars","SG Wrapped · Tore nach Mannschaft"+(teamCount>6?" (Top 6)":"")));
  if(days>1)views.push(chapter("race","SG Wrapped · Torentwicklung"+(teamCount>6?" (Top 6)":"")));
  if(teamCount===1&&snapshot.rows.length>1)views.push(chapter("form","SG Wrapped · letzte Spiele"));
 }
 return {snapshot,period,variant,subject,partial,asOf,totals,teamCount,views,range:dateLabel(bounds.from)+" – "+dateLabel(bounds.to)};
}
// One explicit adoption and one project save; no automatic drafts or source rewrites.
// Refuse fixed timing rather than silently shortening existing material.
export function adoptWrapped(project,plan,sceneIds,durationFrames=120){
 if(project.timingMode!=="flexible")throw Error("Für SG Wrapped bitte flexible Gesamtlänge wählen.");
 const snapshot=normalizeDataSnapshot(plan.snapshot);
 if(project.scenes.some(s=>dataViewUsesSnapshot(s.dataView))&&JSON.stringify(project.dataSnapshot)!==JSON.stringify(snapshot))throw Error("Vorhandene Datenszenen schützen den eingefrorenen Datenstand.");
 if(!Array.isArray(sceneIds)||sceneIds.length!==plan.views.length||new Set(sceneIds).size!==sceneIds.length)throw Error("Ungültige Szenenauswahl.");
 if(!Number.isSafeInteger(durationFrames)||durationFrames<1||durationFrames>2700)throw Error("Ungültige Szenendauer.");
 let next={...project,dataSnapshot:snapshot};
 for(let i=0;i<plan.views.length;i++)next=appendScene(next,createDataScene({sceneId:sceneIds[i],dataView:plan.views[i],durationFrames}));
 return next;
}
