// Progressive disclosure for the existing editor. The original controls,
// event handlers, project schema and persistence remain the source of truth.
import {TEAM_LABELS} from "../config.js";
const MODE_KEY="sghnms-reel-workspace-mode";
const labels={"dynamic-sports":"Sport-Highlights · schnell","documentary":"Reportage · ruhig","data-motion":"SG-Daten · Statistik & Spielverlauf","photo-collage":"Fotocollage","cinematic-parallax":"3D-Fotobewegung","editorial":"Editorial · Porträt & Typografie","product-showcase":"Merch & Partner"};
export function setupEditorUX(root){
 const $=id=>root.getElementById(id),workspace=$("workspace"),editor=$("editor"),grid=workspace.querySelector(".workspace-grid");
 const create=(tag,attrs={},text)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;return e;};
 const button=(id,text,fn)=>{const e=create("button",{id,type:"button"},text);e.addEventListener("click",fn);return e;};
 let mode="guided",stage="content",source="media",purpose="story",projectsOpen=false,offlineOpen=false,lastId=null,lastMedia=0,lastScenes=0,project=null,ready=false,busy=false;
 try{if(sessionStorage.getItem(MODE_KEY)==="full")mode="full";}catch{}
 const projectPanel=$("create-form").closest("section");projectPanel.classList.add("ux-projects");projectPanel.querySelector("h2").textContent="Neues Reel";
 const toolbar=create("div",{class:"ux-toolbar"}),intro=create("div",{class:"ux-intro"});
 intro.append(create("span",{class:"ux-kicker"},"SG SOCIAL STUDIO"),create("h2",{},"Ein Reel. Deine Geschichte."),create("p",{},"Fotos, Videos oder SG-Daten auswählen – Entwurf ansehen, kurz anpassen und exportieren."));
 const toolbarActions=create("div",{class:"actions ux-toolbar-actions"});
 const switchMode=button("ux-mode","Alle Werkzeuge",()=>{mode=mode==="guided"?"full":"guided";try{sessionStorage.setItem(MODE_KEY,mode);}catch{}paint();});
 const toggleProjects=button("ux-projects-toggle","Projekte",()=>{projectsOpen=!projectsOpen;paint();if(projectsOpen)projectPanel.scrollIntoView({block:"start"});});
 const toggleOffline=button("ux-offline-toggle","Offline",()=>{offlineOpen=!offlineOpen;paint();});
 toolbarActions.append(toggleProjects,toggleOffline,switchMode);toolbar.append(intro,toolbarActions);
 workspace.insertBefore(toolbar,workspace.querySelector(".offline-panel"));
 const nav=create("nav",{class:"ux-steps","aria-label":"Reel erstellen"});
 const stepDefs=[["content","1","Inhalt"],["draft","2","Entwurf"],["edit","3","Feinschliff"],["export","4","Export"]];
 const stepButtons={};
 for(const [key,num,label] of stepDefs){const b=button("ux-step-"+key,label,()=>go(key));b.prepend(create("span",{"aria-hidden":"true"},num));stepButtons[key]=b;nav.append(b);}
 const guidance=create("div",{class:"ux-guidance"}),guideText=create("p",{id:"ux-guidance",role:"status"}),next=button("ux-next","Weiter",()=>go(stage==="edit"?"export":ready?"edit":"draft"));
 guidance.append(guideText,next);$("project-summary").after(nav,guidance);
 const groups={};
 function wrap(name,nodes){const box=create("div",{class:"ux-group","data-ux-group":name});nodes[0].before(box);box.append(...nodes);groups[name]=box;return box;}
 function range(start,end){const arr=[];for(let e=start;e&&e!==end;e=e.nextElementSibling)arr.push(e);return arr;}
 const data=editor.querySelector('section[aria-label="Datenkatalog"]'),mediaHead=[...editor.children].find(e=>e.tagName==="H3"&&e.textContent==="Medien"),draft=$("draft-title").closest("section"),scenesHead=$("duration").closest("h3"),bookends=$("bookends-form"),preview=$("preview-title").closest("section");
 wrap("data",[data]);wrap("media",range(mediaHead,draft));wrap("draft",[draft]);wrap("scenes",range(scenesHead,bookends));wrap("brand",range(bookends,preview));wrap("preview",[preview]);
 // Place the actual preview above optional editing tools, without duplicating
 // canvases, inputs or event listeners. Desktop uses a compact side-by-side grid.
 const editLayout=create("div",{class:"ux-edit-layout"});groups.scenes.before(editLayout);editLayout.append(groups.preview,groups.scenes,groups.brand);
 const sourceBar=create("div",{class:"ux-source-bar","aria-label":"Inhaltsquelle"});
 const mediaButton=button("ux-source-media","Fotos & Videos",()=>setSource("media"));
 const dataButton=button("ux-source-data","SG-Daten",()=>setSource("data"));
 sourceBar.append(mediaButton,dataButton);groups.data.before(sourceBar);
 function setSource(value){source=value;stage="content";paint();}
 function go(value){if(value==="draft"&&(!project||project.scenes.length||!project.media.length&&!project.dataSnapshot))return;if((value==="edit"||value==="export")&&!ready)return;stage=value;paint();nav.scrollIntoView({block:"nearest"});}
 // Editorial choices rather than a stack of unrelated fieldsets.
 data.querySelector("h3").textContent="Welche Geschichte möchtest du erzählen?";
 const purposeLabel=create("label",{class:"ux-purpose","data-ux-simple":""},"Thema");
 const purposeSelect=create("select",{id:"ux-data-purpose"});
 for(const [value,name] of [["story","Story-Vorschläge & Bilanzen"],["flow","Spielverlauf mit Zwischenständen"],["standings","Tabellenentwicklung"],["upcoming","Gegnercheck · nächstes Spiel"],["wrapped","Saison- / Zeitraumrückblick"],["manual","Eigene Statistik"],["visual","Weitere Datenvisualisierungen"]])purposeSelect.append(create("option",{value},name));
 purposeLabel.append(purposeSelect);data.querySelector("h3").after(purposeLabel);
 const advanced=e=>{if(e)e.setAttribute("data-ux-advanced","");};
 const simple=e=>{if(e)e.setAttribute("data-ux-simple","");};
 for(const [selector,kind] of [["#flow-match","flow"],["#story-select","story"],["#wrapped-variant","wrapped"],["#upcoming-match","upcoming"],["#manual-metric","manual"],["#data-scene-view","visual standings"]]){
  const e=data.querySelector(selector)?.closest("fieldset");if(e)e.dataset.uxPurpose=kind;
 }
 advanced(data.querySelector("#quality-matches")?.closest("fieldset"));
 advanced($("data-kind").closest("label"));
 for(const id of ["data-clear","data-frozen"])advanced($(id));
 const flowLength=create("label",{},"Reel-Länge (Sek.)"),flowSeconds=create("input",{id:"flow-seconds",type:"number",min:"1",max:"90",step:"0.1",value:"15"});flowLength.append(flowSeconds);$("flow-add").before(flowLength);
 const freeze=$("data-freeze");freeze.dataset.uxPurpose="visual standings manual";freeze.textContent="Datenauswahl übernehmen";
 const filters=range($("data-kind").closest("label"),$("data-summary").nextElementSibling).filter(e=>e!==purposeLabel);
 for(const e of filters)e.dataset.uxFilter="";
 // Manual override must remain possible; in this mode keep the normal filter.
 function applyPurpose(value){purpose=value;purposeSelect.value=value;const kind=value==="standings"?"standings":"results";if($("data-kind").value!==kind){$("data-kind").value=kind;$("data-kind").dispatchEvent(new Event("change",{bubbles:true}));}paint();}
 purposeSelect.addEventListener("change",()=>applyPurpose(purposeSelect.value));
 // Make the frequently used controls prominent; hide advanced controls only
 // in guided mode. Full mode is deliberately one click away, no functions lost.
 for(const e of [editor.querySelector('section[aria-label="Lokale Presets"]'),editor.querySelector('section[aria-label="Änderungshistorie"]'),$("rename-form"),$("annotation-form"),$("photo-form"),$("paste-zone").closest("label"),$("timing-form"),$("global-motion-form"),$("batch-form"),editor.querySelector('section[aria-label="Smart Crop"]'),editor.querySelector('section[aria-label="Cinematic Parallax"]'),$("bookends-form"),$("scene-replacements"),$("profile-form"),$("export-name").closest("label"),$("cover-text").closest(".design-panel")])advanced(e);
 for(const id of ["motion-regenerate","transition-regenerate","staging-regenerate","arrangement-regenerate","depth-view","scene-regenerate","scene-transition-regenerate","scene-staging-regenerate","scene-arrangement-regenerate","smart-crop-scene","scene-focus-x","scene-focus-y","scene-zoom","scene-background","scene-composition","scene-mask","scene-blur","scene-intensity","scene-depth","scene-curve","scene-audio-fade-in","scene-audio-fade-out","brand-x","brand-y","brand-scale","brand-background","brand-accent","annotation-text-source","annotation-text-add","text-position","text-x","text-y","text-size","text-animation","sound-type","sound-volume","sound-duck","sound-save","scrub-live","safe-zone"]){const e=$(id);advanced(e?.closest("label")??e);}
 // Keep real geometry available in full mode. The normal controls express
 // duration/trim in seconds, with a frame-exact conversion to the same inputs.
 const pairs=[];
 for(const id of ["scene-frames","scene-trim-start","scene-trim-end","data-scene-frames","upcoming-frames","manual-frames","wrapped-frames"]){
  const original=$(id);if(!original)continue;const label=original.closest("label");advanced(label);
  const title=id==="scene-trim-start"?"Clip ab (Sek.)":id==="scene-trim-end"?"Clip bis (Sek.)":id==="wrapped-frames"?"Dauer je Szene (Sek.)":"Dauer (Sek.)";
  const l=create("label",{"data-ux-simple":""},title),input=create("input",{id:"ux-"+id,type:"number",step:"any",inputmode:"decimal"});
  l.append(input);label.after(l);pairs.push({original,input});
  input.addEventListener("input",()=>{if(input.value==="")return;const n=Math.round(Number(input.value)*30);if(!Number.isFinite(n))return;original.value=String(Math.max(Number(original.min||0),Math.min(Number(original.max||2700),n)));original.dispatchEvent(new Event("input",{bubbles:true}));});
  input.addEventListener("change",()=>{input.value=String(Number(original.value)/30);});
 }
 const team=$("brand-team"),teamSelect=create("select",{id:"ux-brand-team"});
 teamSelect.append(create("option",{value:""},"Keine Mannschaft / gesamte SG"),...Object.values(TEAM_LABELS).sort((a,b)=>a.localeCompare(b,"de")).map(t=>create("option",{value:t},t)),create("option",{value:"custom"},"Eigene Bezeichnung"));
 const teamLabel=create("label",{"data-ux-simple":""},"Mannschaft");teamLabel.append(teamSelect);team.closest("label").before(teamLabel);team.closest("label").classList.add("ux-custom-team");
 teamSelect.addEventListener("change",()=>{if(teamSelect.value!=="custom")team.value=teamSelect.value;paintTeam();});
 function paintTeam(){workspace.dataset.uxCustomTeam=teamSelect.value==="custom"?"true":"false";}
 const preset=button("ux-brand-preset","SG-Design übernehmen",()=>{$("brand-logo").checked=true;$("brand-background").value="#001f44";$("brand-accent").value="#bf0b0f";$("brand-x").value=String(72/1080);$("brand-y").value=String(260/1920);$("brand-scale").value="1";$("brand-form").requestSubmit();});
 simple(preset);$("brand-form").querySelector("h4").after(preset,create("p",{class:"hint","data-ux-simple":""},"Originalfarben, Logo und Mannschaftsnamen aus dem Grafikgenerator. Logos und Partner bleiben optional."));
 const brandTitle=$("brand-form").querySelector("h4");brandTitle.textContent="SG-Design";
 const brandField=$("brand-opponent-file").closest("fieldset");advanced(brandField);for(const id of ["brand-claim","brand-opponent","brand-sponsor"])advanced($(id).closest("label"));
 for(const id of ["template","draft-template"]){const select=$(id);for(const o of select.options)if(labels[o.value])o.textContent=labels[o.value];}
 $("create-project").textContent="Mit gewähltem Stil starten";$("start-files").closest("label").firstChild.textContent="Oder direkt Fotos / Videos auswählen";
 $("draft-title").textContent="Drei Vorschläge für dein Reel";$("draft-generate").textContent="Vorschläge erstellen";$("draft-play").textContent="Vorschau abspielen";$("draft-apply").textContent="Diesen Entwurf verwenden";
 $("preview-title").textContent="Dein Reel";$("preview-show").textContent="Bild ansehen";$("preview-play").textContent="Reel abspielen";$("export-cover").textContent="Cover als PNG";
 // A single primary export respects the saved codec; a second format is an
 // explicit choice, never an automatic fallback. Existing native checks stay.
 const exportPrimary=button("ux-export-primary","Video exportieren",()=>$(project?.output.codecPreference==="avc"?"export-avc":"export-hevc").click());
 simple(exportPrimary);$("export-hevc").before(exportPrimary);advanced($("export-hevc"));advanced($("export-avc"));advanced($("export-zip"));
 const alternative=button("ux-export-alternative","Anderes Videoformat",()=>$(project?.output.codecPreference==="avc"?"export-hevc":"export-avc").click());
 simple(alternative);exportPrimary.after(alternative);
 const exportHint=create("p",{class:"hint","data-ux-simple":"",id:"ux-export-hint"},"1080 × 1920 · 30 FPS · Standardqualität. Das Video bleibt auf deinem Gerät.");
 exportPrimary.closest(".actions").after(exportHint);
 for(const id of ["ux-export-primary","ux-export-alternative","export-cover","export-download","export-diagnostic","export-report","export-name","export-zip","export-hevc","export-avc","ux-export-hint"])$(id)?.setAttribute("data-ux-export-only","");
 function paint(){
  workspace.dataset.uxMode=mode;workspace.dataset.uxStage=stage;workspace.dataset.uxSource=source;workspace.dataset.uxPurpose=purpose;workspace.dataset.uxHasProject=project?"true":"false";workspace.dataset.uxProjectsOpen=projectsOpen?"true":"false";workspace.dataset.uxOfflineOpen=offlineOpen?"true":"false";
  if(project)$("project-summary").textContent=(mode==="guided"?labels[project.template.id]+" · "+project.media.length+" Medien · "+project.scenes.length+" Szenen":$("project-summary").dataset.fullSummary??project.template.id);
  switchMode.textContent=mode==="guided"?"Alle Werkzeuge":"Einfache Ansicht";switchMode.setAttribute("aria-pressed",String(mode==="full"));
  mediaButton.setAttribute("aria-pressed",String(source==="media"));dataButton.setAttribute("aria-pressed",String(source==="data"));
  for(const [key,b] of Object.entries(stepButtons)){if(stage===key)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current");b.disabled=busy||(key==="draft"&&(!project||project.scenes.length>0||!project.media.length&&!project.dataSnapshot))||(["edit","export"].includes(key)&&!ready);}
  next.hidden=!project||!(stage==="edit"&&ready||stage==="content"&&(ready||project.media.length||project.dataSnapshot));next.disabled=busy;next.textContent=stage==="edit"?"Weiter zum Export":ready?"Reel ansehen":"Weiter zu Entwürfen";
  guideText.textContent=stage==="content"?(source==="data"?"Thema und Mannschaft wählen. Datenszenen verwenden geprüfte, gespeicherte Daten.":"Füge Fotos und Videos hinzu. Die Reihenfolge bleibt erhalten."):(stage==="draft"?"Vergleiche die drei Vorschläge und übernimm deinen Favoriten.":stage==="edit"?"Sieh dir das Reel an. Passe nur an, was du wirklich ändern möchtest.":"Video und Cover sind getrennte Downloads. Du entscheidest, wann du veröffentlichst.");
  exportPrimary.disabled=busy||!ready;alternative.disabled=busy||!ready;exportPrimary.textContent="Video exportieren ("+(project?.output.codecPreference==="avc"?"H.264":"H.265")+")";alternative.textContent="Alternativ "+(project?.output.codecPreference==="avc"?"H.265":"H.264");
  for(const {original,input} of pairs){input.disabled=original.disabled;input.min=String(Number(original.min||0)/30);input.max=String(Number(original.max||2700)/30);if(document.activeElement!==input&&root.activeElement!==input)input.value=original.value===""?"":String(Number(original.value)/30);}
  paintTeam();
 }
 function sync(p,isReady,isBusy){
  const before=stage;
  project=p;ready=isReady;busy=isBusy;
  if((p?.projectId??null)!==lastId){lastId=p?.projectId??null;stage=p?.scenes.length?"edit":"content";source=p?.template.id==="data-motion"?"data":"media";projectsOpen=false;lastMedia=p?.media.length??0;lastScenes=p?.scenes.length??0;}
  if(p&&p.scenes.length>0&&lastScenes===0){stage="edit";}else if(p&&p.media.length>lastMedia&&!p.scenes.length&&source==="media"){stage="draft";}
  lastScenes=p?.scenes.length??0;lastMedia=p?.media.length??0;
  if(p){const value=p.branding?.team??"";if(team.value===value)teamSelect.value=[...teamSelect.options].some(o=>o.value===value)?value:"custom";}
  paint();if(mode==="guided"&&stage!==before&&p)requestAnimationFrame(()=>nav.scrollIntoView({block:"start"}));
 }
 paint();return {sync,get guided(){return mode==="guided";},get stage(){return stage;},go};
}
