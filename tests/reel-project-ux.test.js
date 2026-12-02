import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const html=await fs.readFile(new URL("../public/reels/index.html",import.meta.url),"utf8");
const app=await fs.readFile(new URL("../public/reels/app.js",import.meta.url),"utf8");

test("project name is explicit before creation and editable in workflow step 1",()=>{
 assert.match(html,/id="new-title"[^>]*required[^>]*placeholder=/);
 assert.doesNotMatch(html,/id="new-title"[^>]*value="Neues Reel"/);
 const step=html.indexOf('<section id="production-media"'),rename=html.indexOf('<form id="rename-form"'),scenes=html.indexOf('id="scenes-title"');
 assert.ok(step>=0&&rename>step&&rename<scenes);
 assert.match(html,/id="rename"[^>]*required/);
});

test("projects can be deleted from the project list and from the open project",()=>{
 assert.match(html,/<button id="delete-project" class="danger" type="button">Projekt löschen<\/button>/);
 assert.doesNotMatch(html,/id="delete-project" class="danger advanced-only"/);
 assert.match(app,/button\("Löschen",\(\)=>task\(\(\)=>removeProject\(p\.projectId,p\.revision,p\.title\)\),"danger"\)/);
 assert.match(app,/deleteProject\(projectId,revision\)/);
});


test("one Spiel-CountUp automatically chooses a verified flow or an honest result animation",()=>{
 assert.match(html,/id="result-countup"[^>]*>[\\s\\S]*id="result-countup-match"[\\s\\S]*id="result-countup-source"[\\s\\S]*id="result-countup-seconds"/);
 assert.match(html,/id="result-countup-seconds"[^>]*value="6"/);
 assert.doesNotMatch(html,/id="flow-match"|id="flow-add"|id="result-countup-view"/);
 assert.match(html,/<div class="actions advanced-only"><button id="data-freeze"/);
 assert.match(html,/<fieldset class="advanced-only"><legend>Weitere Datenvisualisierungen/);
 const dataPanel=html.slice(html.indexOf('id="production-data"'),html.indexOf('<div class="history-quick"'));
 assert.doesNotMatch(dataPanel,/Dauer \\(Frames, 30 = 1 s\\)/);
 assert.match(app,/function resultRows\\(\\).*selectData\\(catalogs\\.results,dataFilter\\(\\)\\)/s);
 assert.match(app,/const official=normalizeDataSnapshot\\(\\{\\.\\.\\.full,rows:\\[row\\]\\}\\)/);
 assert.match(app,/planMatchCountup\\(official,verified/);
 assert.match(app,/verified=await fetchVerifiedFlow\\(row\\)/);
 assert.match(app,/secondsToFrames\\(plan\\.durationSeconds,"Dauer"\\)/);
});

test("visible data-reel duration inputs use seconds while the renderer keeps frame timing internally",()=>{
 for(const id of ["wrapped-frames","upcoming-frames","manual-frames","data-scene-frames"]){
  assert.match(html,new RegExp('Dauer[^<]*\\(Sekunden\\)<input id="'+id+'"'));
 }
 assert.match(app,/secondsToFrames\(\$\("wrapped-frames"\)\.value/);
 assert.match(app,/secondsToFrames\(\$\("upcoming-frames"\)\.value/);
 assert.match(app,/secondsToFrames\(\$\("manual-frames"\)\.value/);
 assert.match(app,/secondsToFrames\(\$\("data-scene-frames"\)\.value/);
});


test("verified match flows work for all teams through the same CountUp entry",()=>{
 assert.match(html,/Wenn verifizierte Tore verfügbar sind/);
 assert.match(html,/ohne erfundene Spieluhr oder Torfolge/);
 assert.doesNotMatch(html,/<legend>Verifizierte Torverläufe<\\/legend>/);
 assert.match(app,/import \\{fetchVerifiedFlow\\} from "\\.\\/engine\\/flow-client\\.js"/);
 assert.match(app,/const rows=resultRows\\(\\),cached=new Map\\(\\)/);
 assert.match(app,/verified=candidate\\?\\.snapshot\\?\\?null/);
 assert.match(app,/verified=await fetchVerifiedFlow\\(row\\)/);
 assert.doesNotMatch(app,/Bitte verifiziertes Seniorenspiel auswählen/);
});
