import {createProject,createScene,MAX_FRAMES} from "./engine/project.js";
import {compileTimeline} from "./engine/timeline.js";
import {saveProject,getProject,listProjects,deleteProject,storageEstimate} from "./storage/projects.js";
import {inspectMedia} from "./media/import.js";
const $=id=>document.getElementById(id),uid=()=>crypto.randomUUID(),size=n=>new Intl.NumberFormat("de-DE",{maximumFractionDigits:2}).format(n/1048576)+" MiB";
export async function start(){
 let current=null,busy=false;
 const status=s=>$("status").textContent=s;
 const error=e=>e?.name==="QuotaExceededError"?"Nicht genug lokaler Speicher. Projekt unverändert.":e?.name==="InvalidStateError"?"Projekt wurde in einem anderen Tab geändert. Bitte neu öffnen.":String(e?.message||e).slice(0,300);
 function controls(){for(const e of $("workspace").querySelectorAll("button,input,select"))e.disabled=busy;}
 function button(label,fn,cls=""){const e=document.createElement("button");e.type="button";e.textContent=label;e.className=cls;e.onclick=fn;return e;}
 function item(list,label,detail,actions){const li=document.createElement("li"),title=document.createElement("strong"),small=document.createElement("small"),row=document.createElement("div");title.textContent=label;small.textContent=detail;row.className="actions";row.append(...actions);li.append(title,small,row);list.append(li);}
 async function task(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){status(error(e));}finally{busy=false;controls();}}
 async function refresh(){
  const rows=await listProjects();$("projects").replaceChildren();
  for(const p of rows)item($("projects"),p.title,p.mediaCount+" Medien · "+size(p.mediaBytes)+" · "+p.sceneCount+" Szenen",[button("Öffnen",()=>task(async()=>{current=await getProject(p.projectId);$("import-errors").replaceChildren();render();status(current?"Projekt geöffnet.":"Projekt nicht mehr vorhanden.");}))]);
  try{const s=await storageEstimate();$("storage").textContent=s?.quota!=null?"Browser-Speicher (gesamte Website): "+size(s.usage??0)+" / "+size(s.quota):"Speicherquote nicht verfügbar.";}catch{$("storage").textContent="Speicherquote nicht verfügbar.";}
 }
 function render(){
  $("editor").hidden=!current;if(!current)return;const p=current.project,t=compileTimeline(p);
  $("project-title").textContent=p.title;$("rename").value=p.title;$("project-summary").textContent=p.template.id+" · "+p.media.length+" Medien · "+size(p.media.reduce((n,m)=>n+m.bytes,0));
  $("duration").textContent="· "+(t.totalFrames/30).toLocaleString("de-DE")+" s";
  $("media").replaceChildren();$("scenes").replaceChildren();
  p.media.forEach((m,i)=>{
   const refs=p.scenes.filter(s=>s.mediaRefs.includes(m.id)).length,actions=[button("Szene hinzufügen",()=>task(async()=>{
    const available=MAX_FRAMES-compileTimeline(current.project).totalFrames,d=Math.min(90,available,m.kind==="video"?m.sourceFrames:90);if(d<1)throw Error("Maximale Reel-Länge erreicht.");
    const s=createScene({sceneId:uid(),mediaId:m.id,durationFrames:d,trim:m.kind==="video"?{startFrame:0,endFrameExclusive:d}:null});
    await save({...current.project,scenes:[...current.project.scenes,s],cover:{type:"frame",frame:current.project.cover.frame??0}});status("Szene hinzugefügt.");
   }))];
   if(!refs)actions.push(button("Medium entfernen",()=>task(async()=>{if(!confirm("Dieses lokale Medium entfernen?"))return;await save({...current.project,media:current.project.media.filter(x=>x.id!==m.id)});status("Medium entfernt.");}),"danger"));
   item($("media"),(m.kind==="image"?"Foto ":"Video ")+(i+1),m.width+" × "+m.height+" · "+size(m.bytes)+" · "+refs+" Szenen",actions);
  });
  p.scenes.forEach((s,i)=>item($("scenes"),"Szene "+(i+1),s.durationFrames+" Frames · "+(s.durationFrames/30).toLocaleString("de-DE")+" s",[button("Szene entfernen",()=>task(async()=>{
   const scenes=current.project.scenes.filter(x=>x.id!==s.id),total=scenes.reduce((n,x)=>n+(x.enabled?x.durationFrames:0),0);await save({...current.project,scenes,cover:{type:"frame",frame:total?Math.min(current.project.cover.frame??0,total-1):null}});status("Szene entfernt. Originalmedium bleibt erhalten.");
  }),"danger")]));
 }
 async function save(p,newMedia=new Map()){current=await saveProject(p,{expectedRevision:current.revision,newMedia});render();await refresh();}
 $("create-form").onsubmit=e=>{e.preventDefault();task(async()=>{const p=createProject({projectId:uid(),title:$("new-title").value.trim(),templateId:$("template").value,seed:crypto.getRandomValues(new Uint32Array(1))[0]});current=await saveProject(p);$("import-errors").replaceChildren();render();await refresh();status("Projekt lokal angelegt.");});};
 $("rename-form").onsubmit=e=>{e.preventDefault();task(async()=>{await save({...current.project,title:$("rename").value.trim()});status("Titel gespeichert.");});};
 $("refresh-projects").onclick=()=>task(refresh);
 $("delete-project").onclick=()=>task(async()=>{if(!current||!confirm("Dieses Projekt und seine Originalmedien dauerhaft lokal löschen?"))return;await deleteProject(current.project.projectId,current.revision);current=null;render();await refresh();status("Projekt gelöscht.");});
 async function importFiles(files){if(!files.length||!current||busy)return;await task(async()=>{
  $("import-errors").replaceChildren();const project=current.project,metas=[],blobs=new Map();
  for(let i=0;i<files.length;i++){
   status("Prüfe Datei "+(i+1)+" / "+files.length+" …");
   try{const {meta,blob}=await inspectMedia(files[i],project.projectId);metas.push(meta);blobs.set(meta.id,blob);}
   catch(e){const li=document.createElement("li");li.textContent="Datei "+(i+1)+": "+error(e);$("import-errors").append(li);}
  }
  if(metas.length)await save({...project,media:[...project.media,...metas]},blobs);
  status(metas.length+" von "+files.length+" Dateien lokal importiert.");
 });}
 $("files").onchange=()=>{const files=Array.from($("files").files);$("files").value="";void importFiles(files);};
 const zone=$("drop-zone");zone.ondragover=e=>{e.preventDefault();if(!busy&&current)zone.classList.add("drag");};zone.ondragleave=()=>zone.classList.remove("drag");zone.ondrop=e=>{e.preventDefault();zone.classList.remove("drag");void importFiles(Array.from(e.dataTransfer.files));};
 $("locked").hidden=true;$("workspace").hidden=false;render();await task(async()=>{await refresh();status("Bereit. Projekte bleiben in diesem Browser.");});
}
