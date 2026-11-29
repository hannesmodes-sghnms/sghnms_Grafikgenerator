import {createProject,createScene,MAX_FRAMES} from "./engine/project.js";
import {compileTimeline} from "./engine/timeline.js";
import {saveProject,getProject,listProjects,deleteProject,storageEstimate,getOriginal} from "./storage/projects.js";
import {inspectMedia} from "./media/import.js";
import {attachOffline} from "./offline.js";
const uid=()=>crypto.randomUUID(),size=n=>new Intl.NumberFormat("de-DE",{maximumFractionDigits:2}).format(n/1048576)+" MiB";
export async function start({root=document,packVersion=document.querySelector('meta[name="reel-app-pack"]')?.content}={}){
 const $=id=>root.getElementById(id);
 let current=null,busy=false,controller=null,downloadUrl=null;
 const status=s=>$("status").textContent=s;
 const error=e=>e?.name==="QuotaExceededError"?"Nicht genug lokaler Speicher. Projekt unverändert.":e?.name==="InvalidStateError"?"Projekt wurde in einem anderen Tab geändert. Bitte neu öffnen.":String(e?.message||e).slice(0,300);
 function controls(){for(const e of $("workspace").querySelectorAll("button,input,select"))e.disabled=busy;const ready=!!current&&compileTimeline(current.project).totalFrames>0;for(const id of ["preview-frame","preview-show","preview-play","cover-frame","export-cover","export-hevc","export-avc"])$(id).disabled=busy||!ready;$("render-cancel").disabled=!controller;}
 function button(label,fn,cls=""){const e=document.createElement("button");e.type="button";e.textContent=label;e.className=cls;e.onclick=fn;return e;}
 function item(list,label,detail,actions){const li=document.createElement("li"),title=document.createElement("strong"),small=document.createElement("small"),row=document.createElement("div");title.textContent=label;small.textContent=detail;row.className="actions";row.append(...actions);li.append(title,small,row);list.append(li);}
 async function task(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){status(error(e));}finally{busy=false;controls();}}
 async function refresh(){
  const rows=await listProjects();$("projects").replaceChildren();
  for(const p of rows)item($("projects"),p.title,p.mediaCount+" Medien · "+size(p.mediaBytes)+" · "+p.sceneCount+" Szenen",[button("Öffnen",()=>task(async()=>{current=await getProject(p.projectId);$("import-errors").replaceChildren();render();status(current?"Projekt geöffnet.":"Projekt nicht mehr vorhanden.");}))]);
  try{const s=await storageEstimate();$("storage").textContent=s?.quota!=null?"Browser-Speicher (gesamte Website): "+size(s.usage??0)+" / "+size(s.quota):"Speicherquote nicht verfügbar.";}catch{$("storage").textContent="Speicherquote nicht verfügbar.";}
 }
 function clearOutput(){if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl=null;$("export-download").hidden=true;$("export-download").removeAttribute("href");$("export-report").textContent="";}
 function resetPreview(t){clearOutput();const c=$("preview");c.getContext("2d",{alpha:false}).fillStyle="#20385b";c.getContext("2d").fillRect(0,0,c.width,c.height);$("preview-frame").max=Math.max(0,t.totalFrames-1);$("preview-frame").value=0;$("frame-label").textContent=t.totalFrames?"Frame 1 / "+t.totalFrames:"Keine Szenen";$("cover-label").textContent="Cover: "+(current.project.cover.frame===null?"–":current.project.cover.frame+1);}
 function render(){
  $("editor").hidden=!current;if(!current){clearOutput();return;}const p=current.project,t=compileTimeline(p);resetPreview(t);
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
 function snapshot(){const e=current;return {project:e.project,canvas:$("preview"),loadOriginal:id=>getOriginal(e.project.projectId,id,e.revision)};}
 function frameLabel(i,total){$("preview-frame").value=i;$("frame-label").textContent="Frame "+(i+1)+" / "+total;}
 async function rendering(fn){await task(async()=>{if(!current)return;controller=new AbortController();controls();try{await fn(controller.signal);}finally{controller=null;controls();}});}
 $("render-cancel").onclick=()=>controller?.abort();
 $("preview-show").onclick=()=>rendering(async signal=>{
  const {createRenderer}=await import("./engine/render.js"),r=await createRenderer({...snapshot(),signal});
  try{const i=Number($("preview-frame").value);await r.draw(i);frameLabel(i,r.timeline.totalFrames);status("Vorschau bereit.");}finally{await r.dispose();}
 });
 $("preview-frame").oninput=()=>{$("frame-label").textContent="Gewählt: Frame "+(Number($("preview-frame").value)+1)+" (Vorschau aktualisieren)";};
 $("preview-play").onclick=()=>rendering(async signal=>{
  const {createRenderer}=await import("./engine/render.js"),r=await createRenderer({...snapshot(),signal});let i=0;
  try{const start=performance.now();while(i<r.timeline.totalFrames){if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");await r.draw(i);frameLabel(i,r.timeline.totalFrames);await new Promise(resolve=>requestAnimationFrame(resolve));i=Math.max(i+1,Math.floor((performance.now()-start)*30/1000));}if(Number($("preview-frame").value)!==r.timeline.totalFrames-1){await r.draw(r.timeline.totalFrames-1);frameLabel(r.timeline.totalFrames-1,r.timeline.totalFrames);}status("Stumme Vorschau beendet.");}finally{await r.dispose();}
 });
 $("cover-frame").onclick=()=>task(async()=>{await save({...current.project,cover:{type:"frame",frame:Number($("preview-frame").value)}});status("Cover-Frame gespeichert.");});
 function filename(ext){return "sghnms-reel-"+current.project.template.id+"-"+new Date().toISOString().slice(0,10)+"."+ext;}
 function download(blob,name){if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl=URL.createObjectURL(blob);const a=$("export-download");a.href=downloadUrl;a.download=name;a.textContent=name+" herunterladen";a.hidden=false;}
 $("export-cover").onclick=()=>rendering(async signal=>{clearOutput();const {exportCover}=await import("./engine/export.js");const blob=await exportCover({...snapshot(),signal});if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");download(blob,filename("png"));status("PNG-Cover bereit.");});
 async function video(kind){await rendering(async signal=>{clearOutput();const run={kind,status:"preparing"};try{
  const {exportVideo}=await import("./engine/export.js"),blob=await exportVideo({...snapshot(),kind,signal,run,progress:(n,ms)=>{const total=compileTimeline(current.project).totalFrames,remain=n?Math.max(0,(ms/n)*(total-n)/1000):0;status("Render "+n+" / "+total+" · "+Math.round(n/total*100)+" % · ca. "+Math.round(remain)+" s verbleibend");}});
  if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");download(blob,filename("mp4"));status("MP4 validiert und bereit.");
 }catch(e){run.status=signal.aborted?"cancelled":"failed";run.error=String(e?.message||e);throw e;}finally{$("export-report").textContent=JSON.stringify(run,null,2);}});}
 $("export-hevc").onclick=()=>video("hevc");$("export-avc").onclick=()=>video("avc");
 $("files").onchange=()=>{const files=Array.from($("files").files);$("files").value="";void importFiles(files);};
 const zone=$("drop-zone");zone.ondragover=e=>{e.preventDefault();if(!busy&&current)zone.classList.add("drag");};zone.ondragleave=()=>zone.classList.remove("drag");zone.ondrop=e=>{e.preventDefault();zone.classList.remove("drag");void importFiles(Array.from(e.dataTransfer.files));};
 $("locked").hidden=true;$("workspace").hidden=false;render();await task(async()=>{await refresh();status("Bereit. Projekte bleiben in diesem Browser.");});attachOffline({task,status,root,packVersion});
}
