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
