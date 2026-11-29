import {DB_NAME,projectRecord} from "./offline-core.js";
async function open(){
 return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore("projects",{keyPath:"id"});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error("Lokale Datenbank blockiert"));});
}
async function tx(mode,fn){
 const db=await open();
 try{return await new Promise((resolve,reject)=>{const t=db.transaction("projects",mode);let r;try{r=fn(t.objectStore("projects"));}catch(e){t.abort();reject(e);return;}t.oncomplete=()=>resolve(r.result);t.onerror=()=>reject(t.error||r.error);t.onabort=()=>reject(t.error||Error("Speichern abgebrochen"));});}finally{db.close();}
}
export const saveProject=p=>tx("readwrite",s=>s.put(projectRecord(p)));
export const getProject=id=>tx("readonly",s=>s.get(id));
export const listProjects=()=>tx("readonly",s=>s.getAll());
export const deleteProject=id=>tx("readwrite",s=>s.delete(id));
