import {normalizeProject,mediaStorageKey} from "../engine/project.js";
import {validateDepth} from "../engine/depth-artifact.js";
import {readHistory,recordHistory,moveHistory} from "../engine/history.js";
import {normalizePreset,PRESET_LIMIT} from "../engine/presets.js";
export const DB_NAME="sghnms-reels-projects-v1",DB_VERSION=3;
function conflict(){return new DOMException("Projekt wurde in einem anderen Vorgang geändert.","InvalidStateError");}
function open(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open(DB_NAME,DB_VERSION);let blocked=false;
  r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains("projects"))db.createObjectStore("projects",{keyPath:"projectId"});if(!db.objectStoreNames.contains("media"))db.createObjectStore("media",{keyPath:"storageKey"}).createIndex("projectId","projectId",{unique:false});if(!db.objectStoreNames.contains("depth"))db.createObjectStore("depth",{keyPath:"storageKey"}).createIndex("projectId","projectId",{unique:false});if(!db.objectStoreNames.contains("presets"))db.createObjectStore("presets",{keyPath:"id"});};
  r.onblocked=()=>{blocked=true;reject(new Error("Lokale Reel-Datenbank blockiert."));};
  r.onerror=()=>reject(r.error);
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();if(blocked)db.close();else resolve(db);};
 });
}
// Queue requests synchronously inside IDB callbacks, including on WebKit.
// Resolve only on transaction completion, never on a single request's success.
async function transaction(stores,mode,body){
 const db=await open();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(stores,mode);let value,reason;
  const abort=e=>{reason=e;try{tx.abort();}catch{}};
  const guard=fn=>{try{fn();}catch(e){abort(e);}};
  const remember=e=>{if(e&&(!reason||(reason.name==="AbortError"&&e.name!=="AbortError")))reason=e;};
  const request=(r,fn=()=>{})=>{r.onsuccess=()=>guard(()=>fn(r.result));r.onerror=()=>remember(r.error);};
  tx.onerror=e=>remember(e.target?.error);
  tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(reason||tx.error||new Error("Lokaler Vorgang abgebrochen."));
  guard(()=>body({store:n=>tx.objectStore(n),request,finish:v=>{value=v;},abort}));
 });}finally{db.close();}
}
function envelope(row){
 if(!row)return null;
 const project=normalizeProject(row.project);
 if(row.projectId!==project.projectId||typeof row.revision!=="string"||!row.revision||!Number.isFinite(row.updatedAt)||!Number.isFinite(row.createdAt))throw Error("Ungültiger lokaler Projektdatensatz.");
 const history=readHistory(row.history);return {project,revision:row.revision,createdAt:row.createdAt,updatedAt:row.updatedAt,...(history.past.length||history.future.length?{history}:{})};
}
function blobMatches(blob,meta){
 if(!(blob instanceof Blob)||blob.size!==meta.bytes||blob.type!==meta.mime)throw Error("Originalmedium stimmt nicht mit Medienmetadaten überein.");
}
// IndexedDB implementations (notably some WebKit contexts) can reject Blob
// persistence even when ordinary records work. Retry only after transaction
// abort, with the same revision guard and lossless ArrayBuffer representation.
const BYTE_RETRY_LIMIT=256*1024*1024;
function readBinary(record,mime){
 if(record.blob instanceof Blob&&record.bytes===undefined)return record.blob;
 if(record.blob===undefined&&record.bytes instanceof ArrayBuffer)return new Blob([record.bytes],{type:mime});
 throw Error("Ungültige lokale Binärdaten.");
}
const readDepthRecord=d=>({...d,blob:readBinary(d,"application/octet-stream")});
async function withBinaryRetry(blobs,write){
 let attempted=false;
 try{return await write(new Map([...blobs].map(([key,blob])=>[key,{blob}])),()=>{attempted=true;});}
 catch(e){
  if(!attempted||!blobs.size||!["AbortError","UnknownError","DataCloneError"].includes(e?.name))throw e;
  // Do not retry quota, revision, integrity or constraint failures. Every
  // request is rolled back before converting bytes and opening another tx.
  const size=[...blobs.values()].reduce((n,b)=>n+b.size,0);
  if(size>BYTE_RETRY_LIMIT)throw Error("Dieser Browser benötigt eine alternative lokale Speicherung. Bitte Medien in kleineren Gruppen (max. 256 MiB) importieren.",{cause:e});
  console.warn("REEL_STORAGE_BINARY_RETRY",e.name,String(e.message||e),size);
  const bytes=new Map();
  for(const [key,blob] of blobs){const buffer=await blob.arrayBuffer();if(buffer.byteLength!==blob.size)throw Error("Originalbytes unvollständig.");bytes.set(key,{bytes:buffer});}
  return write(bytes,()=>{});
 }
}
function depthPayload(d,payload){const {blob,...meta}=d;return {...meta,...payload};}
function validateId(projectId){mediaStorageKey(projectId,"validation");return projectId;}
export async function saveProject(raw,{expectedRevision=null,newMedia=new Map(),newDepth=new Map(),historyMove=null}={}){
 const project=normalizeProject(raw),projectId=project.projectId;
 if(expectedRevision!==null&&(typeof expectedRevision!=="string"||!expectedRevision))throw Error("Ungültige Projektrevision.");
 if(!(newMedia instanceof Map))throw Error("Neue Medien müssen als Map vorliegen.");
 const incoming=new Map(newMedia),byId=new Map(project.media.map(m=>[m.id,m]));
 for(const [id,blob] of incoming){const m=byId.get(id);if(!m)throw Error("Medium fehlt in Projekt.");blobMatches(blob,m);}
 if(!(newDepth instanceof Map))throw Error("Tiefenkarten müssen als Map vorliegen.");
 const artifacts=new Map();for(const [id,d] of newDepth){const m=byId.get(id);if(!m)throw Error("Tiefenmedium fehlt im Projekt.");artifacts.set(id,await validateDepth(d,m));}
 const revision=crypto.randomUUID(),binary=new Map([...incoming].map(([id,blob])=>["media/"+id,blob]));
 for(const [id,d] of artifacts)binary.set("depth/"+id,d.blob);
 return withBinaryRetry(binary,(payload,markBinary)=>transaction(["projects","media","depth"],"readwrite",({store,request,finish})=>{
  const projects=store("projects"),media=store("media"),depth=store("depth");
  request(projects.get(projectId),row=>{
   const old=envelope(row);if((old?.revision??null)!==expectedRevision)throw conflict();
   if(!historyMove&&old?.project.scenes.some(s=>s.dataView&&s.dataView.type!=="upcoming-opponent"&&(s.dataView.type!=="manual-count"||s.dataView.manual.original!==null)&&project.scenes.some(n=>n.id===s.id&&n.dataView&&n.dataView.type!=="upcoming-opponent"&&(n.dataView.type!=="manual-count"||n.dataView.manual.original!==null)))&&JSON.stringify(old.project.dataSnapshot)!==JSON.stringify(project.dataSnapshot))throw Error("Vorhandene Datenszenen schützen den eingefrorenen Datenstand.");
   const prior=new Map((old?.project.media||[]).map(m=>[m.id,m]));
   for(const m of project.media){
    if(prior.has(m.id)){
     if(incoming.has(m.id)||JSON.stringify(prior.get(m.id))!==JSON.stringify(m))throw Error("Originalmedium ist unveränderlich; neue Medien-ID erforderlich.");
     request(media.getKey(m.storageKey),key=>{if(key!==m.storageKey)throw Error("Gespeichertes Originalmedium fehlt.");});
    }else{
     if(!incoming.has(m.id))throw Error("Neues Originalmedium fehlt.");
     markBinary();request(media.add({storageKey:m.storageKey,projectId,mediaId:m.id,...payload.get("media/"+m.id)}));
    }
   }
   for(const m of prior.values())if(!byId.has(m.id)){request(media.delete(m.storageKey));request(depth.delete(m.storageKey));}
   for(const [id,d] of artifacts){const m=byId.get(id);request(depth.get(m.storageKey),old=>{if(old){if(old.sha256!==d.sha256||old.model!==d.model)throw Error("Tiefenkarte wurde bereits anders berechnet. Projekt bitte neu öffnen.");}else{markBinary();request(depth.add({...depthPayload(d,payload.get("depth/"+id)),storageKey:m.storageKey,projectId,mediaId:id}));}});}
   let history;if(historyMove){if(!old||incoming.size||artifacts.size)throw Error("Ungültige Historienoperation.");const moved=moveHistory(old.project,old.history,historyMove.direction,historyMove.count);if(JSON.stringify(moved.project)!==JSON.stringify(project))throw conflict();history=moved.history;}else history=old?recordHistory(old.project,project,old.history):readHistory(null);
   const now=Date.now(),next={projectId,project,revision,createdAt:old?.createdAt??now,updatedAt:now,...(history.past.length||history.future.length?{history}:{})};
   request(projects.put(next));finish(envelope(next));
  });
 }));
}
export async function getProject(projectId){
 validateId(projectId);return transaction(["projects"],"readonly",({store,request,finish})=>request(store("projects").get(projectId),row=>finish(envelope(row))));
}
export async function restoreProjectHistory(projectId,expectedRevision,direction,count=1){const e=await getProject(projectId);if(!e||e.revision!==expectedRevision)throw conflict();const next=moveHistory(e.project,e.history,direction,count);return saveProject(next.project,{expectedRevision,historyMove:{direction,count}});}
export async function listProjects(){
 return transaction(["projects"],"readonly",({store,request,finish})=>request(store("projects").getAll(),rows=>{
  const summaries=rows.map(row=>{const e=envelope(row),p=e.project;return {projectId:p.projectId,title:p.title,templateId:p.template.id,revision:e.revision,createdAt:e.createdAt,updatedAt:e.updatedAt,mediaCount:p.media.length,mediaBytes:p.media.reduce((n,m)=>n+m.bytes,0),sceneCount:p.scenes.length};});
  finish(summaries.sort((a,b)=>b.updatedAt-a.updatedAt||a.projectId.localeCompare(b.projectId)));
 }));
}
export async function getOriginal(projectId,mediaId,expectedRevision){
 const key=mediaStorageKey(projectId,mediaId);
 return transaction(["projects","media"],"readonly",({store,request,finish})=>{
  request(store("projects").get(projectId),row=>{
   const e=envelope(row);if(!e||e.revision!==expectedRevision)throw conflict();
   const m=e.project.media.find(m=>m.id===mediaId);if(!m)throw Error("Medium nicht im Projekt.");
   request(store("media").get(key),record=>{
    if(!record||record.projectId!==projectId||record.mediaId!==mediaId||record.storageKey!==key)throw Error("Gespeichertes Originalmedium fehlt.");
    const blob=readBinary(record,m.mime);blobMatches(blob,m);finish(blob);
   });
  });
 });
}
export async function getDepth(projectId,mediaId,expectedRevision){
 const key=mediaStorageKey(projectId,mediaId);
 const r=await transaction(["projects","depth"],"readonly",({store,request,finish})=>{
  request(store("projects").get(projectId),row=>{
   const e=envelope(row);if(!e||e.revision!==expectedRevision)throw conflict();
   const m=e.project.media.find(m=>m.id===mediaId);if(!m||m.kind!=="image")throw Error("Tiefenmedium nicht im Projekt.");
   request(store("depth").get(key),d=>{
    if(d&&(d.storageKey!==key||d.projectId!==projectId||d.mediaId!==mediaId))throw Error("Ungültige lokale Tiefenkarte.");
    finish({media:m,artifact:d??null});
   });
  });
 });
 return r.artifact?validateDepth(readDepthRecord(r.artifact),r.media):null;
}
export async function storeDepth(projectId,mediaId,expectedRevision,artifact){
 // Validate outside the IndexedDB transaction. Recheck revision and immutable media inside.
 const e=await getProject(projectId);if(!e||e.revision!==expectedRevision)throw conflict();
 const m=e.project.media.find(m=>m.id===mediaId);if(!m)throw Error("Tiefenmedium nicht im Projekt.");
 const d=await validateDepth(artifact,m),key=m.storageKey;
 const stored=await withBinaryRetry(new Map([[mediaId,d.blob]]),(payload,markBinary)=>transaction(["projects","depth"],"readwrite",({store,request,finish})=>{
  request(store("projects").get(projectId),row=>{
   if(envelope(row)?.revision!==expectedRevision)throw conflict();
   const depth=store("depth");request(depth.get(key),old=>{
    if(old){if(old.projectId!==projectId||old.mediaId!==mediaId||old.storageKey!==key)throw Error("Ungültige lokale Tiefenkarte.");finish(old);}
    else{markBinary();request(depth.add({...depthPayload(d,payload.get(mediaId)),storageKey:key,projectId,mediaId}));finish(d);}
   });
  });
 }));
 return validateDepth(readDepthRecord(stored),m);
}
export async function deleteProject(projectId,expectedRevision){
 validateId(projectId);
 return transaction(["projects","media","depth"],"readwrite",({store,request,finish})=>{
  const projects=store("projects"),media=store("media"),depth=store("depth");
  request(projects.get(projectId),row=>{
   const e=envelope(row);if(!e||e.revision!==expectedRevision)throw conflict();
   request(media.index("projectId").getAllKeys(IDBKeyRange.only(projectId)),keys=>{for(const key of keys)request(media.delete(key));request(depth.index("projectId").getAllKeys(IDBKeyRange.only(projectId)),depthKeys=>{for(const key of depthKeys)request(depth.delete(key));request(projects.delete(projectId));finish(true);});});
  });
 });
}
export async function storageEstimate(){
 if(!navigator.storage?.estimate)return null;
 const v=await navigator.storage.estimate();return {usage:v.usage??null,quota:v.quota??null,persisted:navigator.storage.persisted?await navigator.storage.persisted():null};
}


export async function listPresets(){return transaction(["presets"],"readonly",({store,request,finish})=>request(store("presets").getAll(),rows=>finish(rows.map(normalizePreset).sort((a,b)=>a.name.localeCompare(b.name)))));}
export async function savePreset(raw){const p=normalizePreset(raw);return transaction(["presets"],"readwrite",({store,request,finish})=>{const s=store("presets");request(s.getAllKeys(),keys=>{if(!keys.includes(p.id)&&keys.length>=PRESET_LIMIT)throw Error("Maximal 50 lokale Presets. Bitte zuerst eines entfernen.");request(s.put(p),()=>finish(p));});});}
export async function deletePreset(id){return transaction(["presets"],"readwrite",({store,request,finish})=>request(store("presets").delete(id),()=>finish(true)));}
