// Presets contain only reusable metadata, never project/media IDs, originals,
// individual scene settings, private cover text or per-photo overrides.
import {createProject,normalizeProject} from "./project.js";
export const PRESET_LIMIT=50;
export function normalizePreset(raw){
 if(!raw||raw.version!==1||typeof raw.id!=="string"||!/^[a-zA-Z0-9_-]{1,80}$/.test(raw.id)||typeof raw.name!=="string"||!raw.name.trim()||raw.name.length>80||!Number.isFinite(raw.updatedAt))throw Error("Ungültiges Preset.");
 const config=raw.config;if(!config||typeof config!=="object"||Object.keys(config).some(k=>!["template","output","globalMotionIntensity","branding","bookends","photoDefaults"].includes(k)))throw Error("Ungültige Preset-Konfiguration.");
 const p=normalizeProject({...createProject({projectId:"preset"}),...config});
 return {version:1,id:raw.id,name:raw.name.trim(),updatedAt:raw.updatedAt,config:settings(p)};
}
function settings(p){const {opponentLogo,sponsorLogo,...branding}=p.branding??{};return {template:p.template,output:p.output,globalMotionIntensity:p.globalMotionIntensity,...(p.branding?{branding}:{}),...(p.bookends?{bookends:p.bookends}:{}),...(p.photoDefaults?{photoDefaults:p.photoDefaults}:{})};}
export function makePreset(raw,{id,name,updatedAt}){return normalizePreset({version:1,id,name,updatedAt,config:settings(normalizeProject(raw))});}
export function applyPreset(raw,preset){
 const p=normalizeProject(raw),q=normalizePreset(preset);
 if(p.scenes.length)throw Error("Presets nur vor der Szenenerstellung anwenden, damit manuelle Bearbeitungen geschützt bleiben.");
 const {branding,bookends,photoDefaults,...rest}=p;
 return normalizeProject({...rest,...q.config});
}
