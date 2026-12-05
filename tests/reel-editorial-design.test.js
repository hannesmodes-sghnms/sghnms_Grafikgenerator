import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {normalizeClubLogoIndex,clubLogoUrl,opponentIdentity} from "../public/reels/engine/club-logos.js";

const html=await fs.readFile(new URL("../public/reels/index.html",import.meta.url),"utf8");
const app=await fs.readFile(new URL("../public/reels/app.js",import.meta.url),"utf8");
const renderer=await fs.readFile(new URL("../public/reels/engine/data-render.js",import.meta.url),"utf8");
const render=await fs.readFile(new URL("../public/reels/engine/render.js",import.meta.url),"utf8");
const story=await fs.readFile(new URL("../public/reels/engine/story.js",import.meta.url),"utf8");
const motion=await fs.readFile(new URL("../public/reels/engine/data-motion.js",import.meta.url),"utf8");
const rawLogos=JSON.parse(await fs.readFile(new URL("../public/data/club-logos.json",import.meta.url),"utf8"));

test("editorial recommendations expose duration in seconds before and after adoption",()=>{
 assert.match(html,/id="story-seconds"[^>]*value="6"/);
 assert.match(html,/id="scene-data-seconds"[^>]*value="6"/);
 assert.doesNotMatch(html,/class="advanced-only"[^>]*>Dauer \(Sekunden\)<input id="scene-data-seconds"/);
 assert.match(app,/recommendedStorySeconds=item=>Number\(item\?\.recommendedSeconds\)\|\|\(item\?\.view\?\.type==="match-flow"\?10:6\)/);
 assert.match(app,/durationFrames:secondsToFrames\(\$\("story-seconds"\)\.value,"Dauer"\)/);
 assert.match(app,/\$\("scene-data-seconds"\)\.value=String\(s\.durationFrames\/FPS\)/);
 assert.match(app,/durationFrames:secondsToFrames\(\$\("scene-data-seconds"\)\.value,"Dauer"\)/);
});

test("opponent-related data reels use the local club-logo index",()=>{
 const index=normalizeClubLogoIndex(rawLogos);
 const byName=clubLogoUrl(index,{name:"SG Hörnerkirchen/Hohenfelde"});
 assert.match(byName,/\/assets\/club-logos\/overrides\/0c4lr57\.png$/);
 const teamId=Object.entries(index.teams).find(([,clubId])=>clubId==="0c4lr57")?.[0];
 assert.ok(teamId,"Hörnerkirchen/Hohenfelde team mapping missing");
 assert.equal(clubLogoUrl(index,{teamId}),byName);
 assert.deepEqual(opponentIdentity({match:{opponentId:teamId,opponent:"SG Hörnerkirchen/Hohenfelde"}}),{teamId,name:"SG Hörnerkirchen/Hohenfelde"});
 assert.match(render,/loadClubLogoIndex,clubLogoUrl,opponentIdentity/);
 assert.match(render,/logos:r\.dataLogos,durationSeconds:s\.durationFrames\/FPS/);
 assert.match(renderer,/function transparentLogo\(image,cx,cy,maxW=230,maxH=230\)/);
 assert.match(renderer,/function logoPlate\(image,cx,cy,size,fallback\)/);
 assert.match(renderer,/function matchupLogos\(y=850,size=300\)/);
 assert.match(renderer,/rgba\(255,255,255,\.96\)/);
 assert.match(render,/decodeLogo\(src\)/);
 assert.doesNotMatch(render,/decodeLogo\(src,\{cropAlpha:true,removeOpaqueWhiteEdge:true/);
 for(const type of ["match-flow","result","opponent-check","upcoming-opponent"])assert.ok(renderer.includes(type));
});

test("opponent reel design uses Edo headline, one compact matchup line and no date footer",()=>{
 assert.match(renderer,/import \{drawEdo\} from "\.\.\/\.\.\/reel-poc\/shared\/edo\.js"/);
 assert.match(renderer,/const proposed=cleanHeadline\(model\.title,team\)/);
 assert.match(renderer,/const standingsChart=type==="standings-line",standingsView=standingsChart\|\|type==="standings-current"/);\n assert.match(renderer,/edoHeadline\(standingsChart&&\(oldPlacement\|\|!model\.view\.headline\)\?"TABELLENVERLAUF":proposed,standingsView\)/);
 assert.match(renderer,/else if\(opponentRelated\)opponentContext\(team,opponent,575\)/);
 assert.match(renderer,/team\+" gegen "\+opponent/);
 assert.match(renderer,/scoreOverview\(state\.own,state\.other/);
 assert.match(renderer,/scoreOverview\(own,other,null,state\.progress>=\.999\?"ENDSTAND":null/);
 assert.doesNotMatch(renderer,/text\(model\.match\.date\+/);
 assert.doesNotMatch(renderer,/type==="result"\?model\.match\.date/);
 assert.match(story,/facts\.comeback\?"Aufholjagd nach "/);
 assert.doesNotMatch(story,/const headline=team\+" · "/);
 assert.ok(motion.includes('"result":"Ergebnis-CountUp","match-flow":"Spielverlauf"'));
 assert.match(renderer,/type==="standings-current"/);\n assert.match(renderer,/text\("SPIELE"/);assert.match(renderer,/text\("PUNKTE"/);assert.match(renderer,/text\("TORVERH\."/);assert.match(renderer,/text\("DIFF\."/);\n assert.match(motion,/const sceneTitle=view=>view\.headline\?\?EDITORIAL_TITLES\[view\.type\]\?\?DATA_VIEWS\[view\.type\]/);
});

test("editorial reel copy hides technical validation language",()=>{
 assert.doesNotMatch(renderer,/VERIFIZIERTE TORFOLGE/);
 assert.doesNotMatch(renderer,/ERGEBNIS-COUNT-UP · KEIN TORVERLAUF/);
 assert.doesNotMatch(story,/geprüfter eingefrorener Torverlauf/);
});
