const fs=require("node:fs"),assert=require("node:assert/strict");
const integration="feat/reel-ux-overhaul";
const workflows=[
 ".github/workflows/pr-qa.yml",
 ".github/workflows/reel-foundation-app.yml",
 ".github/workflows/reel-foundation-pwa.yml",
 ".github/workflows/reel-foundation-storage.yml",
 ".github/workflows/reel-mvp-audio.yml",
 ".github/workflows/reel-ux-flow.yml",
 ".github/workflows/reel-editorial-flow.yml"
];
for(const file of workflows){
 const text=fs.readFileSync(file,"utf8");
 assert.ok(text.includes("branches: [main, "+integration+"]"),file+" must run for main and the UX integration branch");
}
const ux=fs.readFileSync(".github/workflows/reel-ux-flow.yml","utf8");
for(const path of [
 "public/index.html",
 "public/root-entry.js",
 "public/reels/index.html",
 "public/reels/mount.js",
 "public/reels/app.js",
 "public/reels/app.css",
 "public/reels/engine/design.js",
 "public/reels/engine/preview.js",
 "public/reels/engine/templates.js",
 "public/reels/engine/render.js",
 "public/reels/engine/data-render.js",
 "public/reels/engine/story.js",
 "public/reels/engine/data-motion.js",
 "public/reels/engine/match-flow.js",
 "public/reels/engine/club-logos.js",
 "scripts/probe-reel-ux-flow.cjs"
])assert.ok(ux.includes("'"+path+"'"),"UX browser evidence must cover "+path);
const pr=fs.readFileSync(".github/workflows/pr-qa.yml","utf8");
assert.match(pr,/node scripts\/reel-ci-impact\.cjs/);
assert.match(pr,/startsWith\(github\.head_ref, 'feat\/reel-'\)/);
assert.match(pr,/node scripts\/verify-reel-ux-ci\.cjs/);
console.log("REEL_UX_CI_CONTRACT",JSON.stringify({integration,workflows:workflows.length,uxPaths:16}));
