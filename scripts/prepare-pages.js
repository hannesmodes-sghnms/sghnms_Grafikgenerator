import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {prepareOffline} from "./prepare-reel-offline.js";
import {prepareReelApplicationOffline} from "./prepare-reel-application-offline.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const DIST_DIR = path.join(ROOT, "dist");
const MANIFEST_FILE = path.join(PUBLIC_DIR, "data", "club-logos.json");
const SERVICE_WORKER_FILE = path.join(DIST_DIR, "sw.js");
const BUILD_VERSION_MARKER = 'const BUILD_VERSION = "development";';

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.cp(PUBLIC_DIR, DIST_DIR, { recursive: true });

  const buildVersion = String(
    process.env.GITHUB_SHA ||
    process.env.SGHNMS_BUILD_VERSION ||
    "local"
  )
    .trim()
    .slice(0, 12) || "local";

  const serviceWorkerSource = await fs.readFile(SERVICE_WORKER_FILE, "utf8");

  if (!serviceWorkerSource.includes(BUILD_VERSION_MARKER)) {
    throw new Error("Service-Worker Build-Version-Marker fehlt.");
  }

  await fs.writeFile(
    SERVICE_WORKER_FILE,
    serviceWorkerSource.replace(
      BUILD_VERSION_MARKER,
      `const BUILD_VERSION = ${JSON.stringify(buildVersion)};`
    )
  );

  // Raw-Logos sind Arbeits-/Fallback-Assets. Im Pages-Artefakt brauchen wir
  // nur Raw-Dateien, die das Manifest tatsaechlich als aktives Fallback nutzt.
  const distRawDir = path.join(DIST_DIR, "assets", "club-logos", "raw");
  await fs.rm(distRawDir, { recursive: true, force: true });
  await fs.mkdir(distRawDir, { recursive: true });

  if (await exists(MANIFEST_FILE)) {
    const manifest = JSON.parse(await fs.readFile(MANIFEST_FILE, "utf8"));
    const rawAssets = new Set(
      Object.values(manifest.clubs || {})
        .map((club) => club?.asset)
        .filter((asset) => typeof asset === "string" && asset.startsWith("assets/club-logos/raw/"))
    );

    for (const asset of rawAssets) {
      const source = path.join(PUBLIC_DIR, asset);
      const target = path.join(DIST_DIR, asset);
      if (!(await exists(source))) continue;
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.copyFile(source, target);
    }
  }

  // Nur die zur Laufzeit benoetigte Schrift wird deployed.
  const distFonts = path.join(DIST_DIR, "assets", "fonts");
  if (await exists(distFonts)) {
    for (const name of await fs.readdir(distFonts)) {
      if (["BebasNeue-Bold.ttf", "OFL.txt", "About.txt"].includes(name)) continue;
      await fs.rm(path.join(distFonts, name), { recursive: true, force: true });
    }
  }

  // Arbeits-/Dokumentationsdateien muessen nicht ins Pages-Artefakt.
  for (const relative of [
    "assets/README.txt",
    "assets/sghnms_images/README.txt",
    "assets/club-logos/README.md",
    "assets/club-logos/overrides/README.md",
    "assets/club-logos/overrides/LOGO_INDEX.csv"
  ]) {
    await fs.rm(path.join(DIST_DIR, relative), { force: true });
  }

  try { await prepareOffline(DIST_DIR); } catch(error) { await fs.rm(path.join(DIST_DIR,"reel-poc","offline"),{recursive:true,force:true}); console.warn("Reel offline PoC unavailable; graphics build continues:",error.message); }
  try { await prepareReelApplicationOffline(DIST_DIR); } catch(error) { await fs.rm(path.join(DIST_DIR,"reels","sw.js"),{force:true}); await fs.rm(path.join(DIST_DIR,"reels","pack.json"),{force:true}); console.warn("Reel application offline pack unavailable; graphics build continues:",error.message); }
  console.log(`Pages-Artefakt vorbereitet: ${DIST_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
