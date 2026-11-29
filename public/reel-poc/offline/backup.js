import {projectRecord,SCHEMA,MAX_PHOTO_BYTES} from "./offline-core.js";
const MAGIC=new TextEncoder().encode("SGHPOC01"),HEADER=12,MAX_MANIFEST=65536,MAX_DEPTH=16*1024*1024;
export const MAX_BACKUP_BYTES=HEADER+MAX_MANIFEST+MAX_PHOTO_BYTES+MAX_DEPTH;
const mime=s=>typeof s==="string"&&s.length<=100&&(!s||/^image\/[a-z0-9.+-]+$/.test(s));
async function digest(blob){return [...new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer()))].map(x=>x.toString(16).padStart(2,"0")).join("");}
async function describe(blob){if(!mime(blob.type))throw Error("Nicht unterstützter Medientyp");return {bytes:blob.size,type:blob.type,sha256:await digest(blob)};}
export async function makeBackup(project){
 const p=projectRecord(project),{title,mode,strength,snapshot}=p;
 const manifest={format:1,projectSchema:SCHEMA,title,mode,strength,snapshot,photo:await describe(p.photo),depth:p.depth?await describe(p.depth):null};
 const bytes=new TextEncoder().encode(JSON.stringify(manifest));if(bytes.length>MAX_MANIFEST)throw Error("Projektbeschreibung zu groß");
 const header=new Uint8Array(HEADER);header.set(MAGIC);new DataView(header.buffer).setUint32(8,bytes.length);
 return new Blob([header,bytes,p.photo,...(p.depth?[p.depth]:[])],{type:"application/octet-stream"});
}
export async function readBackup(file,id){
 if(!(file instanceof Blob)||file.size<HEADER+1||file.size>MAX_BACKUP_BYTES)throw Error("Ungültige Backup-Größe");
 const header=new Uint8Array(await file.slice(0,HEADER).arrayBuffer());if(!MAGIC.every((n,i)=>header[i]===n))throw Error("Unbekanntes Backup-Format");
 const length=new DataView(header.buffer).getUint32(8);if(length<1||length>MAX_MANIFEST||HEADER+length>file.size)throw Error("Ungültiger Backup-Header");
 let m;try{m=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await file.slice(HEADER,HEADER+length).arrayBuffer()));}catch{throw Error("Ungültige Projektbeschreibung");}
 if(!m||m.format!==1||m.projectSchema!==SCHEMA)throw Error("Nicht unterstützte Backup-/Projektversion");
 let offset=HEADER+length;
 async function part(d,max){
  if(!d||!Number.isSafeInteger(d.bytes)||d.bytes<1||d.bytes>max||offset+d.bytes>file.size||!mime(d.type)||typeof d.sha256!=="string"||!/^[a-f0-9]{64}$/.test(d.sha256))throw Error("Ungültige Medienbeschreibung");
  const blob=file.slice(offset,offset+d.bytes,d.type);offset+=d.bytes;
  if(await digest(blob)!==d.sha256)throw Error("Backup-Prüfsumme stimmt nicht");
  return blob;
 }
 const photo=await part(m.photo,MAX_PHOTO_BYTES),depth=m.depth===null?null:await part(m.depth,MAX_DEPTH);
 if(offset!==file.size)throw Error("Unerwartete Backup-Daten");
 return projectRecord({schema:SCHEMA,id,title:m.title,mode:m.mode,strength:m.strength,snapshot:m.snapshot,photo,depth});
}
