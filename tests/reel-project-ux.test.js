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


test("one Spiel-CountUp chooses verified evidence or an honest result animation",()=>{
 const panel=html.slice(html.indexOf('id="result-countup"'),html.indexOf('</fieldset>',html.indexOf('id="result-countup"')));
 for(const token of ['id="result-countup-match"','id="result-countup-source"','id="result-countup-seconds"','value="6"'])assert.ok(panel.includes(token),token);
 for(const id of ["flow-match","flow-add","result-countup-view"])assert.ok(!html.includes('id="'+id+'"'));
 assert.match(html,/<div class="actions advanced-only"><button id="data-freeze"/);
 assert.match(html,/<fieldset class="advanced-only"><legend>Weitere Datenvisualisierungen/);
 for(const signature of ['function resultRows()','const official=normalizeDataSnapshot({...full,rows:[row]})','planMatchCountup(official,verified','verified=await fetchVerifiedFlow(row)','secondsToFrames(plan.durationSeconds,"Dauer")'])assert.ok(app.includes(signature),signature);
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


test("all teams use the same CountUp entry without claiming invented goal times",()=>{
 assert.ok(html.includes('Wenn verifizierte Tore verfügbar sind'));
 assert.ok(html.includes('ohne erfundene Spieluhr oder Torfolge'));
 assert.ok(!html.includes('<legend>Verifizierte Torverläufe</legend>'));
 for(const code of ['import {fetchVerifiedFlow} from "./engine/flow-client.js"','const rows=resultRows(),cached=new Map()','verified=candidate?.snapshot??null','verified=await fetchVerifiedFlow(row)'])assert.ok(app.includes(code),code);
 assert.ok(!app.includes("Bitte verifiziertes Seniorenspiel auswählen"));
});

test("bookends precede scene selection and bulk removal belongs to preview",()=>{assert.ok(html.indexOf('id="bookends-form"')<html.indexOf('id="scenes"'));assert.ok(html.indexOf('id="preview-title"')<html.indexOf('id="scenes-clear"')&&html.indexOf('id="scenes-clear"')<html.indexOf('id="export-title"'));assert.ok(!html.includes('id="refresh-projects"'));assert.match(app,/save\(clearScenes\(current\.project\)\)/);});
