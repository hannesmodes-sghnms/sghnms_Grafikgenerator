import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { patchEdoUmlauts } from "./patch-edo-umlauts.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, "..");

const source = path.join(
  ROOT,
  "node_modules",
  "html2canvas",
  "dist",
  "html2canvas.min.js"
);

const targetDir = path.join(ROOT, "public", "vendor", "html2canvas");
const target = path.join(targetDir, "html2canvas.min.js");

await fs.mkdir(targetDir, { recursive: true });
await fs.copyFile(source, target);
await fs.copyFile(path.join(ROOT,"node_modules","html2canvas","LICENSE"),path.join(targetDir,"LICENSE"));
console.log(`html2canvas kopiert nach ${target}`);

// Isolated PoC vendor, not loaded by the normal graphics application.
try {
  await import("./prepare-reel-vendor.js");
} catch (error) {
  // A PoC-only dependency must never block the regular graphics deployment.
  await fs.rm(path.join(ROOT, "public", "vendor", "mediabunny"), { recursive: true, force: true });
  console.warn("Reel PoC vendor unavailable; graphics build continues:", error.message);
  // PR QA separately requires the verified bundle and license in dist.
}

// Isolated depth PoC. Never fail the regular graphics deployment due to experimental assets.
try {
  await import("./prepare-reel-depth.js");
} catch (error) {
  await fs.rm(path.join(ROOT,"public","vendor","reel-depth"),{recursive:true,force:true});
  console.warn("Reel depth PoC unavailable; graphics build continues:",error.message);
}

// Isolated person-detection PoC. No runtime download on graphics route.
try { await import("./prepare-reel-person.js"); }
catch(error){await fs.rm(path.join(ROOT,"public","vendor","reel-person"),{recursive:true,force:true});console.warn("Reel person PoC unavailable; graphics build continues:",error.message);}

// Edo is authorized by the project owner. Use the same isolated vendor path in dev and Pages.
const reelFonts=path.join(ROOT,"public","vendor","reel-fonts","v1");
try {
  await fs.mkdir(reelFonts,{recursive:true});
  await patchEdoUmlauts(path.join(ROOT,"public","assets","fonts","edo.ttf"),path.join(reelFonts,"edo.ttf"));
  await fs.copyFile(path.join(ROOT,"public","assets","fonts","1001fonts-edo-eula.txt"),path.join(reelFonts,"1001fonts-edo-eula.txt"));
}catch(error){await fs.rm(reelFonts,{recursive:true,force:true});console.warn("Reel font unavailable; graphics build continues:",error.message);}
