import {createProject,createScene,createDataScene,MAX_FRAMES,FPS,DEFAULT_AUDIO,setMediaAnnotation,mediaAnnotationText} from "./engine/project.js";
import {compileTimeline} from "./engine/timeline.js";
import {SAFE_ZONES} from "./engine/design.js";
import {playAdaptive} from "./engine/preview.js";
import {NEUTRAL_PHOTO,photoSettings,setPhotoSettings} from "./engine/photo.js";
import {generateDrafts} from "./engine/drafts.js";
import {clearScenes,editScene,setTiming,appendScene,regenerateMotion,regenerateTransitions,regenerateStaging,cropEligible,setGlobalMotion,reorderDraftMedia,selectDraftTemplate,editScenes,regenerateArrangement} from "./engine/edit.js";
import {saveProject,getProject,listProjects,deleteProject,storageEstimate,getOriginal,getDepth,storeDepth,restoreProjectHistory,listPresets,savePreset,deletePreset} from "./storage/projects.js";
import {inspectMedia} from "./media/import.js";
import {isZip,readZip,makeZip} from "./media/zip.js";
import {attachOffline} from "./offline.js";
import {sceneNeedsDepth,depthDimensions} from "./engine/depth-artifact.js";
import {assessDepthArtifact,recommendDepthFrames,recommend2DMotion,guidanceText} from "./engine/depth-guidance.js";
import {depthQualityLabel} from "./engine/depth-quality.js";
import {makePreset,applyPreset} from "./engine/presets.js";
import {DATA_VIEWS,dataViewOptions,dataViewKeys,MANUAL_METRICS,manualOriginal,createManualView,dataViewUsesSnapshot,dataViewSnapshot,detachDataViews,prepareDataView,recommendedStandingSeconds} from "./engine/data-motion.js";
import {flowFacts,recommendedFlowSeconds,minimumReadableFlowSeconds,flowKeyMoments} from "./engine/match-flow.js";
import {planMatchCountup} from "./engine/match-countup.js";
import {flowSnapshotsForSelection} from "./engine/flow-catalog.js";
import {fetchVerifiedFlow} from "./engine/flow-client.js";
import {GROUPS,periodBounds} from "./engine/data-periods.js";
import {clusterStories,storySuggestions,adoptStory,readRotation,recordRotation} from "./engine/story.js";
import {berlinDataDay,freezeData,normalizeDataSnapshot,selectData,resultTotals} from "./engine/data-catalog.js";
import {loadDataCatalog,refreshDataCatalog} from "./engine/data-client.js";
import {qualityForSelection} from "./engine/data-quality.js";
import {WRAPPED_VARIANTS,planWrapped,adoptWrapped} from "./engine/wrapped.js";
import {exportDiagnostic} from "./engine/diagnostics.js";
const uid=()=>crypto.randomUUID(),size=n=>new Intl.NumberFormat("de-DE",{maximumFractionDigits:2}).format(n/1048576)+" MiB";
const secondsToFrames=(value,label="Dauer")=>{const seconds=Number(value),frames=Math.round(seconds*FPS);if(!Number.isFinite(seconds)||seconds<=0||frames<1||frames>MAX_FRAMES)throw Error(label+" muss zwischen 0,1 und "+(MAX_FRAMES/FPS)+" Sekunden liegen.");return frames;};
export async function start({root=document,packVersion=document.querySelector('meta[name="reel-app-pack"]')?.content}={}){
 const $=id=>root.getElementById(id);
 let current=null,busy=false,controller=null,downloadUrl=null,drafts=[],draftRevision=null,sceneId=null,dragged=null,draftDepth=new Map(),scrubTimer=null,scrubbing=false,scrubWanted=0,selection=new Set(),selectionProject=null,positioning=false,presets=[],depthGuidance=null,advancedMode=(()=>{try{return sessionStorage.getItem("reel-advanced")==="1"}catch{return false}})(),previewSeen=false,previewStage=false,previewProject=null,trimPreviewUrl=null,trimPreviewToken=0;
 const kinds=["results","standings","coverage","quality","flows"],catalogs=Object.fromEntries(kinds.map(k=>[k,loadDataCatalog(k)])),catalogStates=Object.fromEntries(kinds.map(k=>[k,"Lokaler Stand"]));let dataBusy=false;
 const status=s=>$("status").textContent=s;
 const studio=$("editor"),workspace=$("workspace");
 let studioTool="media";
 const library=studio.querySelector(".studio-library"),inspector=studio.querySelector(".studio-inspector"),inspectorLabel=inspector.querySelector(".studio-panel-label"),settingsPanel=$("studio-settings-panel"),topActions=studio.querySelector(".studio-top-actions");
 const offlinePanel=workspace.querySelector(".offline-panel"),offlineHome=offlinePanel.parentNode,offlineAnchor=offlinePanel.nextSibling;
 const statusNode=$("status"),statusHome=statusNode.parentNode,statusAnchor=statusNode.nextSibling;
 const placeStatus=inStudio=>{if(inStudio){studio.querySelector(".studio-identity").append(statusNode);statusNode.classList.add("studio-status");}else{if(statusAnchor?.parentNode===statusHome)statusHome.insertBefore(statusNode,statusAnchor);else statusHome.append(statusNode);statusNode.classList.remove("studio-status");}};
 const placeOffline=inStudio=>{if(inStudio){settingsPanel.prepend(offlinePanel);offlinePanel.classList.add("studio-offline");}else{if(offlineAnchor?.parentNode===offlineHome)offlineHome.insertBefore(offlinePanel,offlineAnchor);else offlineHome.insertBefore(offlinePanel,statusNode);offlinePanel.classList.remove("studio-offline");}};
 const fitStudioViewport=()=>{if(workspace.dataset.studioOpen!=="true"){workspace.style.removeProperty("--studio-workspace-height");workspace.style.removeProperty("--studio-viewport-height");workspace.style.removeProperty("--studio-export-height");return;}const workspaceTop=Math.max(0,workspace.getBoundingClientRect().top),editorTop=Math.max(0,studio.getBoundingClientRect().top);workspace.style.setProperty("--studio-workspace-height",Math.max(1,window.innerHeight-workspaceTop)+"px");workspace.style.setProperty("--studio-viewport-height",Math.max(1,window.innerHeight-editorTop)+"px");const exportTop=exportStep?.getBoundingClientRect().top??0;if(exportTop>0)workspace.style.setProperty("--studio-export-height",Math.max(1,window.innerHeight-exportTop-4)+"px");};
 window.addEventListener("resize",()=>requestAnimationFrame(fitStudioViewport));
 const safeControl=studio.querySelector(".studio-safe-control"),previewHeading=studio.querySelector(".studio-preview-heading");if(safeControl&&previewHeading)previewHeading.append(safeControl);
 settingsPanel.append($("rename-form"),$("production-tools"),$("scene-global-tools"),$("delete-project"));
 const previewStep=$("preview-step"),previewWrap=previewStep.querySelector(".preview-wrap"),previewActions=$("preview-play").closest(".actions"),playerControls=document.createElement("div"),playerMeta=document.createElement("div"),previewStageEl=document.createElement("div");
 previewStageEl.className="studio-preview-stage";playerControls.className="studio-player-controls";playerMeta.className="studio-player-meta";previewActions.classList.add("studio-player-actions");
 $("preview-play").textContent="▶ Reel ansehen";$("preview-play").classList.add("studio-play-primary");$("preview-play").title="Reel ansehen (Leertaste)";$("preview-show").textContent="Bild";$("cover-frame").textContent="Cover";
 previewWrap.before(previewStageEl);previewStageEl.append(previewWrap);playerMeta.append($("frame-label"),$("preview-quality"));playerControls.append(playerMeta,$("preview-frame"),previewActions,$("cover-label"));previewStageEl.after(playerControls);
 const exportStep=$("export-step"),exportActions=exportStep.querySelector(".export-actions"),exportDownload=$("export-download"),exportDiagnostics=exportStep.querySelector("details.advanced-only");exportActions.append(exportDownload);exportDownload.classList.add("export-download-action");if(exportDiagnostics)exportStep.querySelector("#export-title").after(exportDiagnostics);
 const inspectorTabs=inspector.querySelector(".studio-inspector-tabs"),inspectorBody=document.createElement("div"),inspectorFooter=document.createElement("div"),brandForm=$("brand-form"),brandShell=brandForm.parentElement;
 inspectorBody.className="studio-inspector-body";inspectorFooter.className="studio-inspector-footer";inspectorTabs.after(inspectorBody);
 inspectorBody.append($("studio-inspector-empty"),$("scene-form"),$("text-form"),$("data-text-form"),brandForm);if(brandShell!==inspector&&!brandShell.children.length)brandShell.remove();inspector.append(inspectorFooter);
 const dockInspectorActions=(key,source,formId)=>{const group=document.createElement("div"),nodes=source.classList?.contains("actions")?[...source.children]:[source];group.className="studio-inspector-action-group";group.dataset.inspectorActions=key;group.hidden=true;for(const node of nodes){if(node.matches?.('button[type="submit"]'))node.setAttribute("form",formId);group.append(node);}if(source.classList?.contains("actions"))source.remove();inspectorFooter.append(group);return group;};
 const inspectorActionGroups={scene:dockInspectorActions("scene",$("scene-save"),"scene-form"),text:dockInspectorActions("text",$("text-form").querySelector(":scope > .actions"),"text-form"),dataText:dockInspectorActions("data-text",$("data-text-form").querySelector(":scope > .actions"),"data-text-form"),design:dockInspectorActions("design",$("brand-save"),"brand-form")};
 const syncInspectorFooter=()=>{const tab=studio.dataset.inspector||"scene",hasScene=!!current?.project.scenes.find(s=>s.id===sceneId),hasProject=!!current;inspectorActionGroups.scene.hidden=!hasScene||tab!=="scene";inspectorActionGroups.text.hidden=!hasScene||tab!=="text"||$("text-form").hidden;inspectorActionGroups.dataText.hidden=!hasScene||tab!=="text"||$("data-text-form").hidden;inspectorActionGroups.design.hidden=!hasProject||tab!=="design";inspectorFooter.hidden=studioTool==="export"||Object.values(inspectorActionGroups).every(g=>g.hidden);};
 const scenePanel=document.createElement("div");scenePanel.id="studio-scenes-panel";scenePanel.className="studio-context-panel";scenePanel.hidden=true;const sceneDanger=document.createElement("div");sceneDanger.className="studio-scene-danger";sceneDanger.append($("scenes-clear"));scenePanel.append($("scenes-title"),$("scenes"),sceneDanger);library.append(scenePanel);
 const bookendsPanel=document.createElement("div");bookendsPanel.id="studio-bookends-panel";bookendsPanel.className="studio-context-panel";bookendsPanel.hidden=true;bookendsPanel.append($("bookends-form"));library.append(bookendsPanel);
 const studioTools=studio.querySelector(".studio-tools");
 const legacyTools=[...studioTools.querySelectorAll("[data-studio-jump]")];
 const createPanel=document.createElement("div");createPanel.id="studio-create-panel";createPanel.className="studio-context-panel";createPanel.hidden=true;
 const createIntro=document.createElement("p");createIntro.className="studio-create-intro";createIntro.textContent="Was möchtest du für dein Reel verwenden?";
 const createChoices=document.createElement("div");createChoices.className="studio-create-grid";
 const createChoice=(title,detail,tool)=>{const b=document.createElement("button"),strong=document.createElement("strong"),small=document.createElement("small");b.type="button";b.className="studio-create-choice";b.dataset.createTool=tool;strong.textContent=title;small.textContent=detail;b.append(strong,small);b.onclick=()=>studioMode(tool);return b;};
 createChoices.append(
  createChoice("Fotos & Videos","Medien importieren und direkt als Szenen verwenden.","media"),
  createChoice("Datenstory","Story-Vorschläge, Spielverlauf, Rückblick oder eigene Statistik.","story"),
  createChoice("Vorlagen & Entwürfe","Stil wählen und drei automatische Entwürfe vergleichen.","draft"),
  createChoice("Intro / Outro","Optionale Titelkarten am Anfang oder Ende des Reels.","bookends")
 );
 createPanel.append(createIntro,createChoices);library.append(createPanel);
 const dataPanel=$("production-data"),dataBody=dataPanel.querySelector(".data-panel-body"),dataNav=document.createElement("nav");
 dataNav.className="studio-data-nav";dataNav.setAttribute("aria-label","Datenstory auswählen");
 for(const [tool,label] of [["story","Vorschläge"],["countup","Spielverlauf"],["wrapped","Rückblick"],["manual","Eigene Zahl"],["data","Diagnose"]]){const b=document.createElement("button");b.type="button";b.dataset.dataTool=tool;b.textContent=label;if(tool==="data")b.classList.add("advanced-only");b.onclick=()=>studioMode(tool);dataNav.append(b);}
 dataBody.prepend(dataNav);
 for(const old of legacyTools)old.remove();
 const historyQuick=studio.querySelector(".history-quick"),historyUndo=$("history-undo"),historyRedo=$("history-redo");
 historyUndo.classList.add("studio-history-control");historyRedo.classList.add("studio-history-control");
 historyUndo.textContent="↶";historyUndo.setAttribute("aria-label","Rückgängig");historyUndo.title="Rückgängig (Strg/⌘ Z)";
 historyRedo.textContent="↷";historyRedo.setAttribute("aria-label","Wiederholen");historyRedo.title="Wiederholen (Strg/⌘ Y)";
 topActions.insertBefore(historyUndo,$("studio-settings"));topActions.insertBefore(historyRedo,$("studio-settings"));
 if(historyQuick)historyQuick.hidden=true;
 const utilityMenu=document.createElement("details"),utilitySummary=document.createElement("summary"),utilityBody=document.createElement("div");
 utilityMenu.className="studio-utility-menu";utilitySummary.textContent="Mehr";utilitySummary.setAttribute("aria-label","Weitere Studio-Einstellungen");utilityBody.className="studio-utility-actions";utilityBody.append($("studio-settings"),$("studio-advanced"));utilityMenu.append(utilitySummary,utilityBody);topActions.insertBefore(utilityMenu,$("studio-export"));
 $("studio-settings").classList.add("studio-utility");$("studio-advanced").classList.add("studio-utility");$("studio-export").classList.add("studio-top-export");

 const primaryTools=[["create","Erstellen"],["scenes","Szenen"],["preview","Vorschau"],["export","Export"]];
 for(const [tool,label] of primaryTools){const b=document.createElement("button");b.type="button";b.dataset.primaryTool=tool;b.textContent=label;b.onclick=()=>studioMode(tool);studioTools.append(b);}
 const backToScenes=document.createElement("button");backToScenes.type="button";backToScenes.id="studio-back-scenes";backToScenes.className="studio-mobile-back";backToScenes.textContent="← Szenen";backToScenes.onclick=()=>studioMode("scenes");studio.querySelector(".studio-inspector").prepend(backToScenes);
 const creationTools=new Set(["create","media","draft","story","countup","wrapped","manual","bookends","data"]);
 const primaryArea=tool=>tool==="scenes"||tool==="preview"||tool==="export"?tool:creationTools.has(tool)?"create":null;
 function setMobilePanel(panel){studio.dataset.mobilePanel=panel;for(const b of studio.querySelectorAll(".studio-mobile-nav [data-mobile-panel]")){const active=panel==="edit"?b.dataset.mobilePanel==="scenes":b.dataset.mobilePanel===panel;b.setAttribute("aria-pressed",String(active));}}
 function studioMode(tool){
  studioTool=tool;studio.dataset.tool=tool;
  settingsPanel.hidden=tool!=="settings";scenePanel.hidden=tool!=="scenes";bookendsPanel.hidden=tool!=="bookends";createPanel.hidden=tool!=="create";
  const names={create:"Erstellen",media:"Fotos & Videos",draft:"Vorlagen & Entwürfe",story:"Datenstory",countup:"Spielverlauf",wrapped:"Rückblick",manual:"Eigene Zahl",bookends:"Intro / Outro",settings:"Projekteinstellungen",data:"Datenwerkzeuge",scenes:"Szenen",preview:"Vorschau",export:"Export"};
  $("studio-tool-title").textContent=names[tool]||"Erstellen";inspectorLabel.textContent=tool==="export"?"Export":"Bearbeiten";
  const area=primaryArea(tool);for(const b of studioTools.querySelectorAll("[data-primary-tool]"))b.setAttribute("aria-pressed",String(b.dataset.primaryTool===area));
  for(const b of dataNav.querySelectorAll("[data-data-tool]"))b.setAttribute("aria-pressed",String(b.dataset.dataTool===tool));
  if(["story","countup","wrapped","manual","data"].includes(tool))$("production-data").open=true;
  if(tool==="export"){inspectorBody.scrollTop=0;requestAnimationFrame(fitStudioViewport);}syncInspectorFooter();
  if(area)setMobilePanel(area);else if(tool==="settings")setMobilePanel("create");
 }
 function inspectorTab(tab){studio.dataset.inspector=tab;inspectorBody.scrollTop=0;for(const b of studio.querySelectorAll("[data-inspector-tab]"))b.setAttribute("aria-pressed",String(b.dataset.inspectorTab===tab));syncInspectorFooter();}
 for(const b of studio.querySelectorAll("[data-inspector-tab]"))b.onclick=()=>inspectorTab(b.dataset.inspectorTab);
 $("studio-settings").onclick=()=>{utilityMenu.open=false;studioMode("settings");};$("studio-advanced").onclick=()=>{utilityMenu.open=false;setAdvanced(!advancedMode);};$("studio-settings").textContent="Setup";$("studio-advanced").textContent="Details";$("studio-scene-list").onclick=()=>studioMode("scenes");$("studio-bookends").onclick=()=>studioMode("bookends");$("studio-clear").onclick=()=>$("scenes-clear").click();
 for(const b of studio.querySelectorAll(".studio-mobile-nav [data-mobile-panel]"))b.onclick=()=>studioMode(b.dataset.mobilePanel);
 function studioRoute(el){if(!el)return;const id=el.id;if(el.closest("#export-step"))studioMode("export");else if(id==="preview-title"||el.closest("#preview-step"))studioMode("preview");else if(el.closest("#bookends-form"))studioMode("bookends");else if(el.closest("#studio-settings-panel"))studioMode("settings");else if(el.closest("#studio-story"))studioMode("story");else if(el.closest("#result-countup"))studioMode("countup");else if(el.closest("#studio-wrapped"))studioMode("wrapped");else if(el.closest("#studio-manual"))studioMode("manual");else if(el.closest("#production-data")){if(!["story","countup","wrapped","manual","data"].includes(studioTool))studioMode("story");}else if(el.closest(".draft-panel"))studioMode("draft");else if(el.closest("#production-media"))studioMode("media");else if(id==="scenes"||id==="scenes-title")studioMode("scenes");else if(el.closest("#text-form,#data-text-form"))inspectorTab("text");else if(el.closest("#scene-form"))inspectorTab("scene");}

 const studioMediaUrls=new Set();let studioMediaToken=0;
 function releaseStudioMedia(){studioMediaToken++;for(const url of studioMediaUrls)URL.revokeObjectURL(url);studioMediaUrls.clear();}
 async function studioThumbnail(target,m,p,revision,token){if(m.kind!=="image")return;try{const blob=await getOriginal(p.projectId,m.id,revision);if(token!==studioMediaToken||!target.isConnected)return;const url=URL.createObjectURL(blob);studioMediaUrls.add(url);const img=document.createElement("img");img.src=url;img.alt="";img.loading="lazy";img.decoding="async";target.replaceChildren(img);}catch{}}
 function studioSelection(){for(const b of $("studio-stories").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.storyId===$("story-select").value));for(const b of $("studio-clusters").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.clusterId===$("story-cluster").value));}
 function studioStoryCards(){const chips=$("studio-clusters"),grid=$("studio-stories");chips.replaceChildren();grid.replaceChildren();for(const o of $("story-cluster").options){const b=button(o.textContent,()=>{$("story-cluster").value=o.value;$("story-cluster").dispatchEvent(new Event("change"));},"studio-chip");b.dataset.clusterId=o.value;chips.append(b);}for(const item of visibleStories()){const b=button("",()=>{$("story-select").value=item.id;showStoryDetails();},"studio-story-card"),kind=document.createElement("span"),headline=document.createElement("strong"),detail=document.createElement("small");b.dataset.storyId=item.id;kind.className="studio-story-kind";kind.textContent=item.team+" · "+recommendedStorySeconds(item)+" s";headline.textContent=item.headline;detail.textContent=item.detail;b.append(kind,headline,detail);grid.append(b);}if(!grid.children.length){const empty=document.createElement("p");empty.textContent="Keine Storys für diese Auswahl.";grid.append(empty);}studioSelection();}
 function studioPlayhead(i,total){const seek=$("studio-seek");seek.max=Math.max(0,total-1);seek.value=i;$("studio-clock").textContent=(i/FPS).toLocaleString("de-DE",{minimumFractionDigits:1,maximumFractionDigits:1})+" / "+(total/FPS).toLocaleString("de-DE",{maximumFractionDigits:1})+" s";for(const b of $("studio-track").querySelectorAll("button"))b.classList.toggle("playing",i>=Number(b.dataset.start)&&i<Number(b.dataset.end));}
 function studioTrack(p,t){const track=$("studio-track");track.replaceChildren();for(const e of t.entries){const scene=p.scenes.find(s=>s.id===e.sceneId),label=e.bookend?e.bookend==="intro"?"Intro":"Outro":scene?.dataView?DATA_VIEWS[scene.dataView.type]:scene?.trim?"Video":"Foto";const b=button("",()=>{if(busy)return;if(e.bookend){jump("bookends-form");$(e.bookend+"-text").focus({preventScroll:true});}else openSceneEditor(e.sceneId,scene?.trim?"trim":"scene");frameLabel(e.startFrame,t.totalFrames);if(!$("preview-show").disabled)$("preview-show").click();},"studio-clip");b.dataset.start=e.startFrame;b.dataset.end=e.endFrameExclusive;b.dataset.sceneId=e.sceneId;b.dataset.kind=e.bookend?"title":scene?.dataView?"data":scene?.trim?"video":"photo";b.classList.toggle("selected",e.sceneId===sceneId);b.style.flexGrow=String(e.durationFrames);const name=document.createElement("strong"),duration=document.createElement("small");name.textContent=label;duration.textContent=(e.durationFrames/FPS).toLocaleString("de-DE",{maximumFractionDigits:1})+" s";b.append(name,duration);track.append(b);}if(!t.entries.length){const empty=document.createElement("p");empty.textContent="Füge eine Szene hinzu, um dein Reel zu starten.";track.append(empty);}studioPlayhead(0,t.totalFrames);}
 $("studio-seek").oninput=()=>{if(!current)return;$("preview-frame").value=$("studio-seek").value;$("preview-frame").dispatchEvent(new Event("input"));};$("studio-seek").onchange=()=>{if(!$("preview-show").disabled)$("preview-show").click();};
 for(const b of $("editor").querySelectorAll("[data-studio-jump]"))b.onclick=()=>{const id=b.dataset.studioJump;if(b.hasAttribute("data-inspector-jump")){jump(sceneId?"scene-form":"studio-inspector-empty");return;}const target=$(id);if(id==="production-data")studioMode("data");if(target?.closest("#production-data")){$("production-data").open=true;if(id==="result-countup"&&dataKind()!=="results"){$("data-kind").value="results";$("data-kind").dispatchEvent(new Event("change"));}}jump(target);};
 root.addEventListener("keydown",e=>{if(!current||busy||e.defaultPrevented||e.repeat)return;const target=e.composedPath()[0];if(target?.matches?.("input,textarea,select,button,[contenteditable=true]"))return;const mod=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();const id=mod&&key==="z"?(e.shiftKey?"history-redo":"history-undo"):mod&&key==="y"?"history-redo":!mod&&key===" "?"preview-play":null;if(id&&!$(id).disabled){e.preventDefault();$(id).click();}});
 function setAdvanced(value){advancedMode=!!value;try{sessionStorage.setItem("reel-advanced",advancedMode?"1":"0")}catch{}if($("editor"))$("editor").dataset.advanced=advancedMode?"true":"false";if($("advanced-toggle"))$("advanced-toggle").textContent=advancedMode?"Standardansicht":"Erweiterte Einstellungen";$("studio-advanced").setAttribute("aria-pressed",String(advancedMode));if(!advancedMode&&studioTool==="data")studioMode("story");syncInspectorFooter();}
 function jump(target){const el=typeof target==="string"?$(target):target;if(!el)return;studioRoute(el);el.scrollIntoView({block:"nearest",behavior:"instant"});if(el.matches("input,select,textarea,button"))el.focus({preventScroll:true});}
 function openSceneEditor(id,mode="scene"){sceneSettings(id);controls();jump(mode==="trim"?$("scene-video-settings"):mode==="text"?$("text-form"):$("scene-form"));setMobilePanel("edit");}
 function clipClock(frame){const seconds=Math.max(0,frame/30),m=Math.floor(seconds/60),s=seconds-m*60;return m+":"+s.toLocaleString("de-DE",{minimumIntegerDigits:2,minimumFractionDigits:s%1?1:0,maximumFractionDigits:1});}
 function workflowState(p,t){
  const hasContent=!!(p.media.length||p.dataSnapshot||p.scenes.some(s=>s.dataView)),hasScenes=!!p.scenes.length,video=p.scenes.find(s=>s.trim);
  const step=!hasContent?1:!hasScenes?2:previewSeen?5:previewStage?4:3;
  for(const button of $("editor").querySelectorAll(".workflow-nav [data-step]")){const n=Number(button.dataset.step);button.classList.toggle("current",n===step);button.classList.toggle("done",n<step);button.disabled=busy||(n===2&&!hasContent)||(n>=3&&!hasScenes);}
  const primary=$("workflow-primary");primary.disabled=busy;
  if(step===1){primary.textContent=p.template.id==="data-motion"?"SG-Daten auswählen":"Medien auswählen";primary.onclick=()=>p.template.id==="data-motion"?($("production-data").open=true,jump("data-kind")):$("files").click();}
  else if(step===2){primary.textContent="Entwürfe erstellen";primary.onclick=()=>{if(!$("draft-generate").disabled)$("draft-generate").click();else jump(p.template.id==="data-motion"?"production-data":"draft-title");};}
  else if(step===3){primary.textContent="Zur Vorschau";primary.onclick=()=>{previewStage=true;workflowState(p,t);jump("preview-title");};}
  else if(step===4){primary.textContent="Reel ansehen";primary.onclick=()=>{if(!$("preview-play").disabled)$("preview-play").click();};}
  else{primary.textContent="Reel exportieren";primary.onclick=()=>jump("export-title");}
  $("production-next").textContent=step===1?"Inhalt auswählen.":step===2?"Entwurf erstellen.":step===3?"Szenen prüfen.":"Export bereit.";
 }
 const error=e=>e?.name==="QuotaExceededError"?"Nicht genug lokaler Speicher. Projekt unverändert.":e?.name==="InvalidStateError"?"Projekt wurde in einem anderen Tab geändert. Bitte neu öffnen.":(e instanceof DOMException?e.name+": ":"")+String(e?.message||e).slice(0,300);
 const dataKind=()=>$("data-kind").value;
 function dataFilter(){const standings=dataKind()==="standings";if(!standings&&$("data-period").value==="last"&&(!Number.isInteger(Number($("data-last").value))||Number($("data-last").value)<1||Number($("data-last").value)>500))throw Error("Bitte 1 bis 500 Spiele wählen.");return {scope:standings?"league":$("data-scope").value,teamId:$("data-team").value,from:standings?"":$("data-from").value,to:standings?"":$("data-to").value,...($("data-group").value?{group:$("data-group").value}:{}),...(!standings&&$("data-period").value==="last"?{last:Number($("data-last").value)}:{})};}
 function resultRows(){if(dataKind()!=="results"||!catalogs.results)return [];return [...selectData(catalogs.results,dataFilter())].sort((a,b)=>b.date.localeCompare(a.date)||b.id.length-a.id.length||b.id.localeCompare(a.id));}
 function resultCountupDisplay(){
  const panel=$("result-countup"),sel=$("result-countup-match"),previous=sel.value;panel.hidden=dataKind()!=="results";sel.replaceChildren();let rows=[];
  try{rows=resultRows();}catch{}
  for(const r of rows)option(sel,r.id,r.date+" · "+r.team+" – "+r.opponent+" · "+r.own+":"+r.other);
  if(!rows.length)option(sel,"","Keine abgeschlossenen Spiele im gewählten Zeitraum");
  if(rows.some(r=>r.id===previous))sel.value=previous;
  return rows;
 }
 function setPeriod(){const type=$("data-period").value;if(type==="free"||type==="last"){if(type==="last"){$("data-from").value="";$("data-to").value="";}return;}const anchor=$("data-anchor").value||berlinDataDay(catalogs.results?.generatedAt??new Date().toISOString());$("data-anchor").value=anchor;const {from,to}=periodBounds(type,anchor);$("data-from").value=from;$("data-to").value=to;}
 for(const [value,label] of Object.entries(GROUPS))option($("data-group"),value,label);
 $("data-period").onchange=$("data-anchor").onchange=()=>{try{setPeriod();dataDisplay();}catch(e){$("data-summary").textContent=error(e);dataControls();}};
 $("data-last").oninput=$("data-last").onchange=()=>dataDisplay();
 $("data-group").onchange=()=>dataDisplay({teams:true});
 let stories=[];
 const storyEvidence=()=>{
  const local=current?[current.project.dataSnapshot,...current.project.scenes.map(s=>s.dataView?.snapshot)].filter(Boolean):[];
  try{
   if(dataKind()==="results"&&catalogs.results&&catalogs.flows)return [...local,...flowSnapshotsForSelection(catalogs.results,catalogs.flows,selectData(catalogs.results,dataFilter()))];
  }catch{}
  return local;
 };
 const recommendedStorySeconds=item=>Number(item?.recommendedSeconds)||(item?.view?.type==="match-flow"?10:6);
 function showStoryDetails(){const item=stories.find(s=>s.id===$("story-select").value);$("story-detail").textContent=item?item.detail:"Thema bewusst auswählen. Vorschläge erzeugen noch kein Reel.";if(item)$("story-seconds").value=String(recommendedStorySeconds(item));studioSelection();dataControls();}
 $("story-select").onchange=showStoryDetails;
 function visibleStories(){const cluster=$("story-cluster").value;return cluster?clusterStories(stories).find(c=>c.id===cluster)?.stories??[]:stories;}
 function renderStoryOptions(previous){
  const sel=$("story-select"),cluster=$("story-cluster").value,visible=visibleStories();
  sel.replaceChildren();option(sel,"","Thema auswählen ("+visible.length+")");
  if(cluster){for(const s of visible)option(sel,s.id,s.headline+" · "+s.detail);}
  else for(const c of clusterStories(stories)){const group=document.createElement("optgroup");group.label=c.label+" ("+c.stories.length+")";for(const s of c.stories)option(group,s.id,s.headline+" · "+s.detail);sel.append(group);}
  if(previous&&visible.some(s=>s.id===previous.id&&JSON.stringify(s)===JSON.stringify(previous)))sel.value=previous.id;
  $("story-cluster-summary").textContent=visible.length+" von "+stories.length+" Themen · "+clusterStories(stories).length+" Cluster";studioStoryCards();
 }
 $("story-cluster").onchange=()=>{const previous=stories.find(s=>s.id===$("story-select").value);renderStoryOptions(previous);showStoryDetails();};
 function renderStories(){
  const sel=$("story-select"),previous=stories.find(s=>s.id===sel.value);let next=[];
  try{if(catalogs[dataKind()])next=storySuggestions(catalogs[dataKind()],dataFilter(),readRotation(),storyEvidence(),catalogs.standings);}catch{}
  // Input and subsequent change/blur may describe the same filter. Do not
  // rebuild the select during a no-op event while the user is selecting.
  if(sel.options.length&&JSON.stringify(next)===JSON.stringify(stories))return;
  stories=next;
  const cluster=$("story-cluster"),prior=cluster.value;
  cluster.replaceChildren();option(cluster,"","Alle Themen ("+stories.length+")");for(const c of clusterStories(stories))option(cluster,c.id,c.label+" ("+c.stories.length+")");
  if([...cluster.options].some(o=>o.value===prior))cluster.value=prior;
  renderStoryOptions(previous);
  const item=stories.find(s=>s.id===sel.value);$("story-detail").textContent=item?item.detail:"Thema bewusst auswählen. Vorschläge erzeugen noch kein Reel.";if(item)$("story-seconds").value=String(recommendedStorySeconds(item));
 }
 $("story-adopt").onclick=()=>task(async()=>{
  if(dataBusy)throw Error("Daten werden noch geladen.");
  const filter=dataFilter(),rotation=readRotation(),catalog=catalogs[dataKind()],selected=stories.find(s=>s.id===$("story-select").value);
  const fresh=storySuggestions(catalog,filter,rotation,storyEvidence(),catalogs.standings).find(s=>s.id===selected?.id);
  if(!selected||!fresh||JSON.stringify(fresh)!==JSON.stringify(selected)){renderStories();throw Error("Datenauswahl geändert. Bitte Thema erneut auswählen.");}
  const item=adoptStory(catalog,filter,rotation,selected.id,storyEvidence(),catalogs.standings),dataView={...item.view,snapshot:item.snapshot};
  const next=appendScene(current.project,createDataScene({sceneId:uid(),dataView,durationFrames:secondsToFrames($("story-seconds").value,"Dauer")}));
  await save(next);const persisted=recordRotation(item.teamId);$("story-select").value="";renderStories();showStoryDetails();status("Thema als unabhängig eingefrorene Datenszene übernommen."+(persisted?"":" Themenhistorie konnte nicht gespeichert werden."));
 });

 let wrappedPlan=null;
 for(const [key,label] of Object.entries(WRAPPED_VARIANTS))option($("wrapped-variant"),key,label);
 function currentWrapped(){
  if(dataKind()!=="results")throw Error("Offizielle Ergebnisse auswählen.");
  return planWrapped(catalogs.results,dataFilter(),$("data-period").value,$("data-anchor").value,$("wrapped-variant").value);
 }
 function wrappedDisplay(){
  wrappedPlan=null;const list=$("wrapped-chapters");list.replaceChildren();
  try{
   const p=currentWrapped(),t=p.totals;wrappedPlan=p;
   $("wrapped-summary").textContent=p.subject+" · "+p.range+" · "+(p.partial?"Zwischenstand":"Veröffentlichte Ergebnisse")+" bis Datenstand "+p.asOf+" · "+p.teamCount+" Mannschaft(en) · "+t.games+" Spiele · "+t.wins+" S / "+t.draws+" U / "+t.losses+" N · "+t.goalsFor+":"+t.goalsAgainst+" Tore.";
   for(const v of p.views){const li=document.createElement("li");li.textContent=v.headline;list.append(li);}
  }catch(e){$("wrapped-summary").textContent=String(e.message);}
 }
 function wrappedControls(){
  const p=current?.project,locked=!!p?.scenes.some(protectsData)&&JSON.stringify(p.dataSnapshot)!==JSON.stringify(wrappedPlan?.snapshot);
  $("wrapped-variant").disabled=busy||dataBusy;$("wrapped-frames").disabled=busy||dataBusy;
  $("wrapped-adopt").disabled=busy||dataBusy||!p||!wrappedPlan||locked||p.timingMode!=="flexible";
  $("wrapped-state").textContent=locked?"Vorhandene Datenszenen schützen einen anderen Datenstand.":p?.timingMode==="fixed"?"Für den Rückblick flexible Gesamtlänge wählen.":"";
 }
 $("wrapped-variant").onchange=()=>{wrappedDisplay();wrappedControls();};
 $("wrapped-adopt").onclick=()=>task(async()=>{
  if(dataBusy||!wrappedPlan)throw Error("Bitte zunächst einen gültigen Rückblick auswählen.");
  const p=currentWrapped();
  if(JSON.stringify(p)!==JSON.stringify(wrappedPlan)){wrappedDisplay();throw Error("Daten geändert. Bitte Rückblick erneut prüfen.");}
  if(current.project.dataSnapshot&&JSON.stringify(current.project.dataSnapshot)!==JSON.stringify(p.snapshot)&&!confirm("Vorhandenen Datenstand ausdrücklich durch den Rückblick ersetzen?"))return;
  const next=adoptWrapped(current.project,p,p.views.map(()=>uid()),secondsToFrames($("wrapped-frames").value,"Dauer je Szene"));
  await save(next);
  const persisted=p.snapshot.filter.teamId?recordRotation(p.snapshot.filter.teamId):true;
  status("SG Wrapped als "+p.views.length+" Datenszenen übernommen."+(persisted?"":" Themenhistorie konnte nicht gespeichert werden."));
 });

 const selectedView=()=>current?.project.scenes.find(s=>s.id===sceneId)?.dataView;
 function viewSelect(prefix,{view=null}={}){
  const snapshot=prefix==="scene-data"?dataViewSnapshot(view??selectedView(),current?.project.dataSnapshot):current?.project.dataSnapshot,sel=$(prefix+"-view"),old=view?.type??sel.value;sel.replaceChildren();
  for(const item of dataViewOptions(snapshot))option(sel,view?.type==="match-flow"&&item.type==="result"?"match-flow":item.type,view?.type==="match-flow"&&item.type==="result"?DATA_VIEWS["match-flow"]:item.label);
  if(view&&["bars","race","form","opponent-check"].includes(view.type)&&![...sel.options].some(o=>o.value===view.type))option(sel,view.type,DATA_VIEWS[view.type]+" (Altbestand)");
  if([...sel.options].some(o=>o.value===old))sel.value=old;
  const keys=$(prefix+"-key"),prior=view?.key??keys.value;keys.replaceChildren();
  for(const item of dataViewKeys(snapshot,sel.value))option(keys,item.key,item.label);
  if([...keys.options].some(o=>o.value===prior))keys.value=prior;
  if(view)$(prefix+"-headline").value=view.headline??"";
 }
 const protectsData=s=>dataViewUsesSnapshot(s.dataView);
 function manualFields(prefix,view=null){
  const snapshot=prefix==="scene-manual"?view?.snapshot??selectedView()?.snapshot??current?.project.dataSnapshot:current?.project.dataSnapshot,select=$(prefix+"-metric"),prior=view?view.manual.original?.metric??"":select.value;
  select.replaceChildren();option(select,"","Eigene Statistik");
  if(snapshot?.kind==="results")for(const [key,label] of Object.entries(MANUAL_METRICS))option(select,key,label+" · Originalwert "+manualOriginal(snapshot,key).value);
  if([...select.options].some(o=>o.value===prior))select.value=prior;
  if(view){const m=view.manual;for(const k of ["label","unit","value","source","reason"])$(prefix+"-"+k).value=m[k];}
  manualControls(prefix);
 }
 function manualControls(prefix){
  const select=$(prefix+"-metric"),metric=select.value,override=!!metric,snapshot=prefix==="scene-manual"?selectedView()?.snapshot??current?.project.dataSnapshot:current?.project.dataSnapshot;
  const original=override&&snapshot?.kind==="results"?manualOriginal(snapshot,metric):null;
  $(prefix+"-original").textContent=original?"Originalwert: "+original.value+" · "+original.source+" · "+new Date(original.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"}):"Eigene Zahl ohne Backend-Original.";
  $(prefix+"-label").disabled=busy||override;$(prefix+"-unit").disabled=busy||override;
  $(prefix+"-metric").disabled=busy||!current;
  for(const k of ["value","source","reason"])$(prefix+"-"+k).disabled=busy||!current;
 }
 for(const prefix of ["manual","scene-manual"])$(prefix+"-metric").onchange=()=>manualControls(prefix);
 function readManual(prefix,headline,previous=null){
  const value=$(prefix+"-value").value.trim();
  if(!value)throw Error("Bitte einen manuellen Wert eingeben.");
  const params={metric:$(prefix+"-metric").value,label:$(prefix+"-label").value,unit:$(prefix+"-unit").value,value:Number(value),source:$(prefix+"-source").value,reason:$(prefix+"-reason").value,recordedAt:previous?.manual.recordedAt??new Date().toISOString(),headline};
  const snapshot=previous?.snapshot??current.project.dataSnapshot;
  let next=createManualView(snapshot,params);
  if(previous&&JSON.stringify(next.manual)!==JSON.stringify(previous.manual))next=createManualView(snapshot,{...params,recordedAt:new Date().toISOString()});
  return previous?.snapshot&&next.manual.original?{...next,snapshot:previous.snapshot}:next;
 }
 $("manual-add").onclick=()=>task(async()=>{
  const view=readManual("manual",$("manual-headline").value.trim());
  if(view.manual.original&&!confirm("Originalwert "+view.manual.original.value+" ausschließlich in dieser Datenszene durch "+view.manual.value+" ersetzen?"))return;
  await save(appendScene(current.project,createDataScene({sceneId:uid(),dataView:view,durationFrames:secondsToFrames($("manual-frames").value,"Dauer")})));
  for(const k of ["label","unit","value","source","reason","headline"])$("manual-"+k).value="";
  $("manual-metric").value="";manualControls("manual");status("Manuelle Statistik hinzugefügt.");
 });
 const dataSceneView=prefix=>({type:$(prefix+"-view").value,key:$(prefix+"-key").value,...($(prefix+"-headline").value.trim()?{headline:$(prefix+"-headline").value.trim()}:{})});
 function syncAdvancedMatchCountup(){
  const snap=current?.project.dataSnapshot,flow=snap?.flow;
  if($("data-scene-view").value==="result"&&flow?.matchId===$("data-scene-key").value)$("data-scene-frames").value=String(recommendedFlowSeconds(flow));
   if($("data-scene-view").value==="standings-line"&&snap){
    try{const model=prepareDataView(snap,{type:"standings-line",key:$("data-scene-key").value});$("data-scene-frames").value=String(recommendedStandingSeconds(model.standing));}catch{}
   }
 }
 $("data-scene-view").onchange=()=>{viewSelect("data-scene");syncAdvancedMatchCountup();};
 $("data-scene-key").onchange=syncAdvancedMatchCountup;
 $("scene-data-view").onchange=()=>{$("scene-data-headline").value="";viewSelect("scene-data");};
 $("scene-data-key").onchange=()=>{$("scene-data-headline").value="";};
 $("data-scene-add").onclick=()=>task(async()=>{
  if(!current.project.dataSnapshot)throw Error("Bitte zuerst einen Datenstand einfrieren.");
  const view=dataSceneView("data-scene"),snapshot=current.project.dataSnapshot;
  const flow=view.type==="result"&&snapshot.flow?.matchId===view.key?snapshot.flow:null;
  const durationFrames=secondsToFrames($("data-scene-frames").value,"Dauer");
  if(flow){
   if(durationFrames/FPS<minimumReadableFlowSeconds(flow))throw Error("Verifizierter Spiel-CountUp benötigt mindestens "+minimumReadableFlowSeconds(flow).toLocaleString("de-DE")+" s. Bitte die empfohlene Dauer übernehmen.");
   view.type="match-flow";
  }
  await save(appendScene(current.project,createDataScene({sceneId:uid(),dataView:view,durationFrames})));
  status(flow?"Spiel-CountUp mit geprüften Torzeiten hinzugefügt.":"Datenszene hinzugefügt.");
 });
 let flowCandidates=[],lastCountupId=null;
 function showCountupSource(){
  const id=$("result-countup-match").value,item=flowCandidates.find(x=>x.row.id===id),flow=item?.snapshot?.flow??null;
  if(lastCountupId!==id){$("result-countup-seconds").value=String(flow?recommendedFlowSeconds(flow):6);lastCountupId=id;}
  $("result-countup-source").textContent=!item?"Bitte Spiel auswählen.":flow?
   "Verifizierte Torfolge verfügbar: Echte Tore mit Spieluhr und festen Zeitmarken. Empfohlene Dauer: "+recommendedFlowSeconds(flow).toLocaleString("de-DE")+" s.":
   "Offizieller Endstand verfügbar. Beim Hinzufügen wird online auf verifizierte Torzeiten geprüft. Falls keine freigegebenen Torzeiten vorliegen, entsteht ein rechnerischer CountUp ohne Spieluhr, keine Rekonstruktion des Spielverlaufs.";
 }
 function flowOptions(){
  let next=[];
  try{
   if(dataKind()==="results"&&catalogs.results){
    const rows=resultRows(),cached=new Map();
    if(catalogs.flows)for(const snapshot of flowSnapshotsForSelection(catalogs.results,catalogs.flows,rows))cached.set(snapshot.rows[0].id,snapshot);
    next=rows.map(row=>({row,snapshot:cached.get(row.id)??null}));
   }
  }catch{}
  flowCandidates=next;
  showCountupSource();
 }
 $("result-countup-match").onchange=()=>{showCountupSource();dataControls();};
 $("result-countup-add").onclick=()=>task(async()=>{
  if(dataKind()!=="results"||!catalogs.results)throw Error("Bitte offizielle Ergebnisse auswählen.");
  const matchId=$("result-countup-match").value,full=freezeData(catalogs.results,dataFilter()),row=full.rows.find(r=>r.id===matchId);
  if(!row)throw Error("Bitte ein Spiel aus dem gewählten Zeitraum auswählen.");
  const official=normalizeDataSnapshot({...full,rows:[row]}),headline=$("result-countup-headline").value.trim();
  const candidate=flowCandidates.find(x=>x.row.id===matchId);
  let verified=candidate?.snapshot??null,verificationNote="";
  if(!verified&&navigator.onLine)try{verified=await fetchVerifiedFlow(row);}catch(e){verificationNote=" · Keine verifizierte Torfolge: "+error(e);}
  const plan=planMatchCountup(official,verified,{headline,seconds:Number($("result-countup-seconds").value)});
  await save(appendScene(current.project,createDataScene({sceneId:uid(),dataView:plan.view,durationFrames:secondsToFrames(plan.durationSeconds,"Dauer")})));
  status(plan.source==="verified"?"Spiel-CountUp mit echten Torzeiten und Zeitmarken hinzugefügt.":"Spiel-CountUp aus offiziellem Endstand hinzugefügt, ohne Spieluhr und Torzeiten."+verificationNote);
  jump("scenes-title");
 });
function dataControls(){
  const c=catalogs[dataKind()],standings=dataKind()==="standings";
  $("quality-matches").disabled=busy||dataBusy||$("quality-matches").options.length<=1;$("data-refresh").disabled=busy||dataBusy;$("data-scope").disabled=busy||standings;$("data-from").disabled=$("data-to").disabled=busy||standings;
  $("data-team").disabled=busy||!c;$("data-group").disabled=busy||!c;$("data-period").disabled=busy||standings;$("data-anchor").disabled=busy||standings||["free","last"].includes($("data-period").value);$("data-last").disabled=busy||standings||$("data-period").value!=="last";let valid=false;try{valid=!!c&&selectData(c,dataFilter()).length>0;}catch{}
  const used=!!current?.project.scenes.some(protectsData),snapshot=current?.project.dataSnapshot;wrappedControls();
  $("data-freeze").disabled=busy||dataBusy||!current||!valid||used;$("data-clear").disabled=busy||!snapshot||used;$("data-detach").disabled=busy||dataBusy||!used;
  manualControls("manual");$("manual-add").disabled=busy||!current;const available=dataViewOptions(snapshot).length>0;$("data-scene-add").disabled=busy||!available;for(const id of ["data-scene-view","data-scene-key","data-scene-frames","data-scene-headline"])$(id).disabled=busy||!available;let countupRows=[];try{countupRows=resultRows();}catch{}const countupReady=dataKind()==="results"&&countupRows.some(r=>r.id===$("result-countup-match").value);for(const id of ["result-countup-headline","result-countup-seconds"])$(id).disabled=busy||dataBusy||!countupReady;$("result-countup-match").disabled=busy||dataBusy||!countupRows.length;$("result-countup-add").disabled=busy||dataBusy||!current||!countupReady;
   $("story-cluster").disabled=busy||dataBusy||!stories.length;$("story-select").disabled=busy||dataBusy||!visibleStories().length;$("story-seconds").disabled=busy||dataBusy||!stories.some(s=>s.id===$("story-select").value);$("story-adopt").disabled=busy||dataBusy||!current||!stories.some(s=>s.id===$("story-select").value);for(const b of $("studio-stories").querySelectorAll("button"))b.disabled=busy||dataBusy;for(const b of $("studio-clusters").querySelectorAll("button"))b.disabled=busy||dataBusy;
  $("data-snapshot-lock").textContent=used?"Gemeinsamer Datenstand geschützt. Mit „Datenszenen unabhängig einfrieren“ kannst du die Quelle wechseln, ohne bestehende Szenen zu verändern.":snapshot?.kind==="standings"&&!available?"Keine datierte Tabellenhistorie im Snapshot. Bitte aktualisieren und erneut einfrieren.":"";
 }
 function qualityDisplay(){
  const source=(kind,c)=>catalogStates[kind]+(c?" · "+new Date(c.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"}):" · Kein gültiger Datenstand");
  const coverage=catalogs.coverage,quality=catalogs.quality;
  $("coverage-source").textContent=source("coverage",coverage);
  $("quality-source").textContent=source("quality",quality);
  if(coverage){
   const t=coverage.totals;
   $("coverage-summary").textContent=t.finished+" abgeschlossene Spiele · "+t.events+" mit Ereignissen · "+t.lineups+" mit Aufstellungen · "+coverage.analyses+" mit Analyse · "+t.eligible+" freigegeben / "+t.excluded+" ausgeschlossen · "+coverage.verifiedScores+" mit geprüftem Endstand · "+coverage.verifiedClocks+" mit passender Spieluhr.";
   $("coverage-warnings").textContent=coverage.warnings.length?coverage.warnings.map(w=>w.code+" ("+w.count+")").join(" · "):"Keine gemeldeten Warnungen.";
   const team=coverage.teams.find(t=>t.teamId===$("data-team").value);
   $("coverage-team").textContent=team?team.team+" · "+team.finished+" Spiele · "+team.eligible+" freigegeben / "+team.excluded+" ausgeschlossen (veröffentlichte Mannschaftsbilanz, ohne Zeitfilter).":"Mannschaftsübersicht: "+coverage.teams.length+" Mannschaften · "+coverage.teams.reduce((n,t)=>n+t.finished,0)+" Spiele laut separater Übersicht (kann von Gesamtzahl abweichen).";
  }else{$("coverage-summary").textContent="Datenabdeckung unbekannt.";$("coverage-warnings").textContent="";$("coverage-team").textContent="";}
  const list=$("quality-matches"),previous=list.value;list.replaceChildren();option(list,"","Spiel zur Qualitätsprüfung auswählen");
  let summary=null;
  try{if(dataKind()==="results"&&catalogs.results)summary=qualityForSelection(catalogs.results,quality,selectData(catalogs.results,dataFilter()));}catch{}
  $("quality-summary").textContent=summary?summary.total+" offizielle Ergebnisse · "+summary.matched+" zugeordnet · "+summary.unknown+" ohne passenden Qualitätsnachweis"+(summary.matched?" · "+summary.eligible+" für Ereignisanalysen freigegeben · "+summary.strict+" mit zusätzlicher Endstand-/Spieluhr-Übereinstimmung (keine Detailvalidierung).":"."):"Für Einzelspielqualität offizielle Ergebnisse auswählen.";
  $("quality-warnings").textContent=summary?.warnings.length?summary.warnings.map(w=>w.code+" ("+w.count+")").join(" · "):"";
  for(const r of summary?.records??[])option(list,r.id,r.date+" · "+r.team+" – "+r.opponent+" · "+r.status);
  if([...list.options].some(o=>o.value===previous))list.value=previous;
  function show(){const r=summary?.records.find(r=>r.id===list.value);$("quality-detail").textContent=r?"Status "+r.status+" · Analyse "+(r.eligible?"freigegeben":"nicht freigegeben")+" · Endstand "+(r.score?"übereinstimmend":"nicht bestätigt")+" · Spieluhr "+(r.clock?"übereinstimmend":"nicht bestätigt")+(r.warnings.length?" · "+r.warnings.map(w=>w.code).join(" · "):""):"Keine Einzelspielauswahl.";}
  list.onchange=show;show();list.disabled=busy||dataBusy||!summary?.records.length;
 }
 function dataDisplay({teams=false}={}){
  const c=catalogs[dataKind()],sel=$("data-team"),previous=sel.value,standings=dataKind()==="standings";
  if(teams){sel.replaceChildren();option(sel,"","Gesamte SG");if(c){const list=selectData(c,{scope:standings?"league":$("data-scope").value,...($("data-group").value?{group:$("data-group").value}:{})});for(const [id,label] of [...new Map(list.map(m=>[m.teamId,m.team])).entries()].sort((a,b)=>a[1].localeCompare(b[1],"de")))option(sel,id,label);}if([...sel.options].some(o=>o.value===previous))sel.value=previous;}
  $("data-source").textContent=(dataBusy?"Aktualisiere veröffentlichte Daten …":catalogStates[dataKind()])+(c?" · "+new Date(c.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"}):" · Kein gültiger Datenstand");
  try{const rows=c?selectData(c,dataFilter()):[];if(standings)$("data-summary").textContent=rows.length+" Ligaphasen (ohne Turniere) · "+rows.filter(r=>r.dateHistory?.length).length+" mit datierter Historie";else{const t=resultTotals(rows);$("data-summary").textContent=t.games+" Spiele · "+t.wins+" S / "+t.draws+" U / "+t.losses+" N · "+t.goalsFor+":"+t.goalsAgainst+" Tore";}}catch(e){$("data-summary").textContent=String(e.message);}
  const snap=current?.project.dataSnapshot;$("data-frozen").textContent=snap?"Projekt eingefroren: "+snap.source+" · "+new Date(snap.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"})+" · "+snap.rows.length+" Datensätze · "+snap.filter.scope+(snap.filter.teamId?" · Team "+snap.filter.teamId:"")+(snap.filter.group?" · "+GROUPS[snap.filter.group]:"")+(snap.filter.last?" · max. "+snap.filter.last+" Spiele":"")+(snap.filter.from||snap.filter.to?" · "+(snap.filter.from||"…")+" bis "+(snap.filter.to||"…"):""):"Projekt ohne eingefrorenen Datenstand.";
  $("flow-quality").textContent=snap?.flow?"Eingefroren: "+snap.flow.source+" · "+snap.flow.goals.length+" Tore · Endstand und Spieluhr geprüft"+(snap.flow.quality==="warning"?" · weitere Datenwarnung":"")+" · "+new Date(snap.flow.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"}):catalogs.flows?catalogStates.flows+" · "+catalogs.flows.totals.verified+" vorverifizierte veröffentlichte Spielverläufe. Weitere Spiele werden beim Hinzufügen online geprüft.":"Spielverläufe werden beim Hinzufügen online gegen den veröffentlichten Match-Analytics-Datensatz geprüft.";
  resultCountupDisplay();qualityDisplay();renderStories();wrappedDisplay();flowOptions();viewSelect("data-scene");manualFields("manual");dataControls();
 }
 async function refreshData(){
  if(dataBusy)return;dataBusy=true;dataDisplay();
  try{await Promise.all([...Object.keys(catalogs).map(async kind=>{const r=await refreshDataCatalog(kind,{previous:catalogs[kind]});catalogs[kind]=r.catalog;catalogStates[kind]=({fresh:"Aktuell geladen",cached:"Letzter gültiger Stand",volatile:"Nur aktuell im Speicher",unavailable:"Nicht verfügbar"})[r.state]+(r.reason?" · "+r.reason:"");})]);}
  finally{dataBusy=false;dataDisplay({teams:true});}
 }
 $("data-refresh").onclick=()=>void refreshData();window.addEventListener("online",dataControls);window.addEventListener("offline",dataControls);
 $("data-kind").onchange=$("data-scope").onchange=()=>dataDisplay({teams:true});
 $("data-team").onchange=()=>dataDisplay();$("data-from").onchange=$("data-to").onchange=()=>{$("data-period").value="free";dataDisplay();};
 $("data-freeze").onclick=()=>task(async()=>{if(current.project.scenes.some(protectsData))throw Error("Datenszenen schützen den Datenstand.");if(current.project.dataSnapshot&&!confirm("Eingefrorenen Projekt-Datenstand ausdrücklich ersetzen?"))return;await save({...current.project,dataSnapshot:freezeData(catalogs[dataKind()],dataFilter())});status("Datenstand im Projekt eingefroren.");});
 $("data-detach").onclick=()=>task(async()=>{if(!confirm("Alle bisherigen Datenszenen behalten exakt ihren bisherigen Datenstand. Anschließend kann ein anderer gemeinsamer Datenstand gewählt werden. Fortfahren?"))return;await save(detachDataViews(current.project));status("Datenszenen unabhängig eingefroren.");});
 $("data-clear").onclick=()=>task(async()=>{if(current.project.scenes.some(protectsData))throw Error("Datenszenen schützen den Datenstand.");if(!confirm("Eingefrorenen Datenstand aus dem Projekt entfernen?"))return;await save({...current.project,dataSnapshot:null});status("Projekt-Datenstand entfernt.");});
 function controls(){for(const e of $("workspace").querySelectorAll("button,input,select,textarea"))e.disabled=busy;const ready=!!current&&compileTimeline(current.project).totalFrames>0;for(const id of ["preview-frame","preview-show","preview-play","cover-frame","export-cover","export-hevc","export-avc"])$(id).disabled=busy||!ready;$("render-cancel").disabled=!controller;$("export-zip").disabled=busy||!ready;$("studio-export").disabled=busy||!current;$("studio-seek").disabled=busy||!ready;$("scenes-clear").disabled=busy||!current||!(current.project.scenes.length||current.project.bookends);$("studio-clear").disabled=$("scenes-clear").disabled;$("export-diagnostic").disabled=busy||!$("export-report").textContent;$("paste-zone").disabled=busy||!current;
  $("draft-generate").disabled=busy||!current||!!current.project.scenes.length||(current.project.template.id==="data-motion"?!dataViewOptions(current.project.dataSnapshot).length:!current.project.media.length);$("draft-template").disabled=busy||!current||!!current.project.scenes.length;$("draft-template-save").disabled=$("draft-template").disabled;$("scrub-live").disabled=busy||!ready;if(scrubbing)$("preview-frame").disabled=false;
  const d=selectedDraft();$("draft-select").disabled=busy||!drafts.length;$("draft-show").disabled=$("draft-play").disabled=busy||!d;$("draft-apply").disabled=busy||!d;$("draft-cancel").disabled=!controller;
  $("annotation-save").disabled=busy||!current?.project.media.length;$("annotation-target").disabled=busy||!current?.project.media.length;$("annotation-team").disabled=$("annotation-caption").disabled=$("annotation-save").disabled;
  $("photo-save").disabled=$("photo-reset").disabled=busy||!current;$("scene-save").disabled=busy||!sceneId;$("text-save").disabled=busy||!sceneId;$("brand-save").disabled=busy||!current;$("profile-save").disabled=busy||!current;$("cover-design-save").disabled=$("cover-preview").disabled=busy||!ready;$("cover-design-remove").disabled=busy||!ready||current?.project.cover.type!=="designed";
  $("timing-save").disabled=busy||!ready;$("timing-frames").disabled=busy||$("timing-mode").value!=="fixed";$("motion-regenerate").disabled=$("transition-regenerate").disabled=$("staging-regenerate").disabled=busy||!ready;
  $("scene-regenerate").disabled=$("scene-transition-regenerate").disabled=$("scene-staging-regenerate").disabled=busy||!sceneId;$("global-motion-save").disabled=busy||!current;
  const p=current?.project,s=p?.scenes.find(s=>s.id===sceneId);if(s?.dataView?.type==="manual-count")manualControls("scene-manual");if(s?.dataView){for(const id of ["scene-layout","scene-focus-x","scene-focus-y","scene-zoom","scene-background","scene-composition","scene-mask","scene-blur","scene-motion","scene-intensity","scene-depth","scene-curve"])$(id).disabled=true;$("scene-regenerate").disabled=$("scene-staging-regenerate").disabled=true;}const parallax=!!s&&!s.dataView&&$("scene-motion").value.startsWith("parallax:");$("scene-depth-field").hidden=!parallax;$("scene-depth").disabled=busy||!parallax;$("scene-preview-play").disabled=busy||!s?.enabled;$("annotation-text-add").disabled=busy||!s||s.locked||!$("annotation-text-source").value||s.textOverlays.length>=20;
  $("arrangement-regenerate").disabled=busy||!ready;$("scene-arrangement-regenerate").disabled=busy||!s||s.locked||!s.enabled;$("sound-save").disabled=busy||!s;
  $("preset-save").disabled=busy||!current;$("preset-apply").disabled=busy||!current||!!p?.scenes.length||!$("preset-select").value;$("preset-delete").disabled=busy||!$("preset-select").value;
  $("smart-crop-scene").disabled=busy||!s||!cropEligible(p,s,{explicit:true});
  $("smart-crop-all").disabled=busy||!p?.scenes.some(s=>cropEligible(p,s));
  $("smart-crop-cancel").disabled=!controller;
  $("depth-prepare").disabled=busy||!p?.scenes.some(s=>s.enabled&&sceneNeedsDepth(s));
  const guidanceMedia=depthGuidanceEligible(p,s);$("depth-assess").disabled=busy||!guidanceMedia;$("depth-view").disabled=busy||!s||!s.enabled||!sceneNeedsDepth(s);$("depth-cancel").disabled=!controller;renderDepthGuidance();
  $("text-delete").disabled=busy||!sceneId||$("text-select").value==="new";enforceEdo();
  $("history-undo").disabled=busy||!current?.history?.past.length;$("history-redo").disabled=busy||!current?.history?.future.length;$("history-jump").disabled=busy||!current?.history||!$("history-target").value;$("batch-apply").disabled=busy||!selection.size;$("batch-count").textContent=selection.size+" Szenen ausgewählt";for(const box of $("scenes").querySelectorAll(".batch-select"))box.disabled=busy||box.dataset.locked==="true";$("text-position").disabled=busy||!s?.enabled;
  for(const id of ["scene-composition","scene-mask","scene-blur"])$(id).disabled=busy||!s||!!s.trim||s.mediaRefs.length!==1;
  const video=!!s?.trim,hasAudio=video&&p.media.find(m=>m.id===s.mediaRefs[0])?.hasAudio;
  $("scene-trim-start").disabled=$("scene-trim-end").disabled=$("scene-trim-start-range").disabled=$("scene-trim-end-range").disabled=$("scene-trim-use-start").disabled=$("scene-trim-use-end").disabled=busy||!video;
  $("scene-audio-enabled").disabled=busy||!hasAudio;
  for(const id of ["scene-audio-volume","scene-audio-fade-in","scene-audio-fade-out"])$(id).disabled=busy||!hasAudio||!$("scene-audio-enabled").checked;dataControls();if(current)workflowState(current.project,compileTimeline(current.project));
 }
 function button(label,fn,cls=""){const e=document.createElement("button");e.type="button";e.textContent=label;e.className=cls;e.onclick=fn;return e;}
 function item(list,label,detail,actions){const li=document.createElement("li"),title=document.createElement("strong"),small=document.createElement("small"),row=document.createElement("div");title.textContent=label;small.textContent=detail;row.className="actions";row.append(...actions);li.append(title,small,row);list.append(li);return li;}
 async function removeProject(projectId,revision,title){if(!confirm("Projekt „"+title+"“ inklusive Originalmedien und Tiefenkarten dauerhaft lokal löschen?"))return;await deleteProject(projectId,revision);if(current?.project.projectId===projectId){current=null;sceneId=null;render();}await refresh();status("Projekt gelöscht.");}
 async function task(fn){if(busy)return;clearTimeout(scrubTimer);busy=true;controls();try{await fn();}catch(e){if(e?.name==="InvalidStateError")await refresh();status(error(e));}finally{busy=false;controls();}}
 async function refresh(){
  const rows=await listProjects();await refreshPresets();$("projects").replaceChildren();
  for(const p of rows)item($("projects"),p.title,p.mediaCount+" Medien · "+size(p.mediaBytes)+" · "+p.sceneCount+" Szenen",[button("Öffnen",()=>task(async()=>{current=await getProject(p.projectId);sceneId=null;$("import-errors").replaceChildren();render();status(current?"Projekt geöffnet.":"Projekt nicht mehr vorhanden.");})),button("Löschen",()=>task(()=>removeProject(p.projectId,p.revision,p.title)),"danger")]);
  try{const s=await storageEstimate();$("storage").textContent=s?.quota!=null?"Browser-Speicher (gesamte Website): "+size(s.usage??0)+" / "+size(s.quota):"Speicherquote nicht verfügbar.";}catch{$("storage").textContent="Speicherquote nicht verfügbar.";}
 }
 function clearOutput(){if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl=null;$("export-download").hidden=true;$("export-download").removeAttribute("href");$("export-report").textContent="";}
 function resetPreview(t){clearTimeout(scrubTimer);clearOutput();const c=$("preview"),empty=$("preview-empty");c.getContext("2d",{alpha:false}).fillStyle="#001f44";c.getContext("2d").fillRect(0,0,c.width,c.height);empty.hidden=false;guides();empty.querySelector("strong").textContent=t.totalFrames?"Vorschau bereit.":"Hier erscheint dein Reel.";empty.querySelector("span").textContent=t.totalFrames?"„Bild anzeigen“ oder „Reel ansehen“ startet die Vorschau.":"Erstelle einen Entwurf oder eine Datenszene – Medien sind nicht zwingend erforderlich.";$("preview-frame").max=Math.max(0,t.totalFrames-1);$("preview-frame").value=0;$("frame-label").textContent=t.totalFrames?"Frame 1 / "+t.totalFrames:"Keine Szenen";$("cover-label").textContent="Cover: "+(current.project.cover.frame===null?"–":current.project.cover.frame+1)+(current.project.cover.type==="designed"?" · gestaltet":"");$("design-warnings").textContent="";$("preview-quality").textContent=t.totalFrames?"Vorschau noch nicht gestartet. Export: Full HD.":"Sobald eine Szene existiert, kannst du hier das Reel ansehen.";}
 function selectedDraft(){return drafts.find(d=>d.id===$("draft-select").value)||null;}
 function wipeDraftCanvas(){const c=$("draft-preview"),ctx=c.getContext("2d",{alpha:false});ctx.fillStyle="#20385b";ctx.fillRect(0,0,c.width,c.height);}
 function clearDrafts(){drafts=[];draftRevision=null;draftDepth=new Map();$("draft-select").replaceChildren();$("draft-result").hidden=true;$("draft-info").textContent="";$("draft-quality").textContent="";wipeDraftCanvas();}
 function draftDetails(){const d=selectedDraft();wipeDraftCanvas();if(!d)return;
  $("draft-info").textContent=d.project.scenes.length+" Szenen · "+(d.totalFrames/30).toLocaleString("de-DE",{maximumFractionDigits:2})+" s · "+d.mediaCount+" Medien"+(d.equivalentTo?" · Mit diesen Medien entspricht dieser Entwurf einem anderen Entwurf.":"")+(d.requiresDepth?" · Tiefenkarten werden bei Vorschau lokal berechnet; erst die Übernahme speichert sie.":"");
  controls();
 }
 $("draft-generate").onclick=()=>task(async()=>{
  clearDrafts();const input=$("draft-seconds").value,targetFrames=input===""?null:Math.round(Number(input)*30);
  const variants=generateDrafts(current.project,{targetFrames});drafts=variants;draftRevision=current.revision;
  for(const d of drafts){const o=document.createElement("option");o.value=d.id;o.textContent=d.label+" · "+(d.totalFrames/30).toLocaleString("de-DE",{maximumFractionDigits:2})+" s";$("draft-select").append(o);}
  $("draft-result").hidden=false;draftDetails();status("Drei Entwürfe erstellt. Noch nicht gespeichert.");
 });
 $("draft-seconds").oninput=()=>{clearDrafts();controls();};
 $("draft-select").onchange=draftDetails;
 $("draft-apply").onclick=()=>task(async()=>{
  const d=selectedDraft();if(!d||current.revision!==draftRevision||current.project.scenes.length)throw Error("Entwürfe veraltet. Bitte neu erstellen.");
  await save(d.project,new Map(),new Map(draftDepth));const firstVideo=current.project.scenes.find(s=>s.trim);if(firstVideo)openSceneEditor(firstVideo.id,"trim");else jump("scenes-title");status("Entwurf übernommen.");
 });
 async function showDraft(play){await rendering(async signal=>{
  const d=selectedDraft();if(!d||current.revision!==draftRevision)throw Error("Entwurf veraltet.");
  const e=current,loadDepth=await prepareDepths(e,d.project,signal,{draft:true}),{createRenderer}=await import("./engine/render.js"),options={project:d.project,loadOriginal:id=>getOriginal(e.project.projectId,id,e.revision),loadDepth,signal},canvas=$("draft-preview");
  if(!play){const r=await createRenderer({...options,canvas});try{await r.draw(0);$("draft-quality").textContent="Einzelbild: Full HD.";status("Entwurf: erstes Bild angezeigt.");}finally{await r.dispose();}return;}
  await playAdaptive({canvas,create:c=>createRenderer({...options,canvas:c,playback:true}),totalFrames:d.totalFrames,signal,onQuality:(w,h)=>$("draft-quality").textContent="Wiedergabe: "+w+" × "+h+" (automatisch)."});status("Entwurf abgespielt.");
 });}
 $("draft-show").onclick=()=>showDraft(false);$("draft-play").onclick=()=>showDraft(true);$("draft-cancel").onclick=()=>controller?.abort();
 function option(select,value,label){const o=document.createElement("option");o.value=value;o.textContent=label;select.append(o);}
 function hideDepth(){const c=$("depth-preview");c.hidden=true;c.width=1;c.height=1;}
 function webgl2Available(){const c=document.createElement("canvas");try{const gl=c.getContext("webgl2");if(!gl)return false;gl.getExtension("WEBGL_lose_context")?.loseContext();return true;}catch{return false;}finally{c.width=1;c.height=1;}}
 function depthGuidanceEligible(p,s){const m=s&&!s.dataView&&s.mediaRefs.length===1?p?.media.find(m=>m.id===s.mediaRefs[0]):null;return s?.enabled&&m?.kind==="image"&&!s.trim?m:null;}
 function guidanceFrames(){
  const s=current?.project.scenes.find(s=>s.id===sceneId),m=depthGuidanceEligible(current?.project,s);
  if(!m||!depthGuidance||depthGuidance.sceneId!==s.id||depthGuidance.mediaId!==m.id||!depthGuidance.deviceAvailable||depthGuidance.assessment?.rating==="unsuitable")return null;
  const [type,direction]=$("scene-motion").value.split(":");if(type!=="parallax")return null;
  return recommendDepthFrames({rating:depthGuidance.assessment.rating,direction,intensity:Number($("scene-intensity").value)/100,depthIntensity:Number($("scene-depth").value)/100});
 }
 function renderDepthGuidance(){
  const s=current?.project.scenes.find(s=>s.id===sceneId),m=depthGuidanceEligible(current?.project,s),panel=$("depth-guidance-panel");panel.hidden=!m;if(!m)return;
  const valid=depthGuidance&&depthGuidance.sceneId===s.id&&depthGuidance.mediaId===m.id;
  if(!valid){$("depth-guidance").textContent="Noch nicht geprüft. Die Analyse ändert keine Szene.";$("depth-duration").textContent="";$("depth-duration-apply").disabled=true;$("depth-2d").hidden=true;return;}
  if(!depthGuidance.deviceAvailable)$("depth-guidance").textContent="WebGL2 ist auf diesem Gerät/Browser nicht verfügbar. Für diese Szene wird 2D empfohlen.";
  else if(depthGuidance.reason)$("depth-guidance").textContent=depthGuidance.reason+" 2D-Alternative empfohlen.";
  else $("depth-guidance").textContent=guidanceText(depthGuidance.assessment)+" · Qualität "+depthQualityLabel(depthGuidance.quality)+" · Tiefenbereich P10–P90: "+depthGuidance.assessment.spread+" · Kernbereich P25–P75: "+depthGuidance.assessment.coreSpread;
  const frames=guidanceFrames();$("depth-duration").textContent=frames?"Empfohlene 3D-Dauer für die aktuell gewählte Bewegung: "+frames+" Frames · "+(frames/30).toLocaleString("de-DE",{maximumFractionDigits:1})+" s.":depthGuidance.deviceAvailable&&depthGuidance.assessment?.rating!=="unsuitable"?"Für eine Dauerempfehlung zuerst selbst eine 3D-Bewegung auswählen.":"Keine 3D-Dauerempfehlung.";
  $("depth-duration-apply").disabled=busy||!frames;$("depth-2d").hidden=depthGuidance.deviceAvailable&&depthGuidance.assessment?.rating!=="unsuitable";$("depth-2d").disabled=busy;
 }
 function sceneSettings(id){
  positioning=false;positionMarker();
  hideDepth();if(sceneId!==id)depthGuidance=null;sceneId=id;const s=current?.project.scenes.find(x=>x.id===id);
  for(const b of $("studio-track").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.sceneId===id));$("studio-inspector-empty").hidden=!!s;$("scene-form").hidden=!s;$("text-form").hidden=!s;$("data-text-form").hidden=!s?.dataView;if(!s){sceneId=null;clearTrimPreview();syncInspectorFooter();return;}$("scene-form").dataset.kind=s.trim?"video":s.dataView?"data":"photo";syncInspectorFooter();
  populateText(s.textOverlays);if(s.dataView)populateDataText(s);
  const source=$("annotation-text-source");source.replaceChildren();option(source,"","Medienbeschriftung auswählen");for(const ref of s.mediaRefs){const text=mediaAnnotationText(current.project,ref);if(text)option(source,ref,text.replace(/\s+/g," ").slice(0,70));}

  const m=current.project.media.find(m=>m.id===s.mediaRefs[0])??{};$("scene-data-fields").hidden=!s.dataView;$("scene-photo-fields").hidden=!!s.dataView;const manual=s.dataView?.type==="manual-count";
  const upcomingView=s.dataView?.type==="upcoming-opponent";
  $("scene-snapshot-info").hidden=!s.dataView?.snapshot;if(s.dataView?.snapshot){const d=s.dataView.snapshot;$("scene-snapshot-info").textContent="Eigener eingefrorener Datenstand: "+d.source+" · "+d.rows.length+" Datensätze · "+new Date(d.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"});}
  $("scene-manual-fields").hidden=!manual;$("scene-data-selectors").hidden=manual||upcomingView;$("scene-upcoming-info").hidden=!upcomingView;
  if(upcomingView){const u=s.dataView.upcoming;$("scene-upcoming-info").textContent="Eingefroren: "+u.match.team+" – "+u.match.opponent+" · "+u.match.date+" · Quelle "+u.source+" · "+new Date(u.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"});$("scene-data-headline").value=s.dataView.headline??"";}
  if(manual){manualFields("scene-manual",s.dataView);$("scene-data-headline").value=s.dataView.headline??"";}
  else if(s.dataView&&!upcomingView)viewSelect("scene-data",{view:s.dataView});
  const number=current.project.scenes.indexOf(s)+1;
  $("scene-edit-title").textContent=s.trim?"Video "+number+" · Ausschnitt wählen":s.dataView?"Datenszene "+number+" bearbeiten":"Szene "+number+" gestalten";
  $("scene-save").textContent=s.trim?"Ausschnitt speichern":s.dataView?"Datenszene speichern":"Szene speichern";
  $("scene-frames").value=s.durationFrames;$("scene-frames").max=s.trim?Math.min(MAX_FRAMES,m.sourceFrames-s.trim.startFrame):MAX_FRAMES;if(s.dataView)$("scene-data-seconds").value=String(s.durationFrames/FPS);
  const flow=s.dataView?.type==="match-flow"?(s.dataView.snapshot?.flow??current.project.dataSnapshot?.flow):null;
  let standing=null;
   if(s.dataView?.type==="standings-line"){
    try{standing=prepareDataView(dataViewSnapshot(s.dataView,current.project.dataSnapshot),s.dataView).standing;}catch{}
   }
   const suggested=flow&&flow.matchId===s.dataView.key?recommendedFlowSeconds(flow):standing?recommendedStandingSeconds(standing):null;
  $("scene-flow-timing-hint").hidden=suggested===null;$("scene-flow-timing-apply").hidden=suggested===null;
  $("scene-flow-timing-hint").textContent=suggested===null?"":standing?"Tabellenverlauf mit belegten Rangwechseln, kurzen Haltepunkten und abschließender Gesamtansicht. Empfohlen: "+suggested.toLocaleString("de-DE")+" s."+(s.durationFrames/FPS<suggested?" Bei kürzerer Dauer sind Änderungen schwerer lesbar.":""):"Neutraler Spielverlauf: "+flowKeyMomentCount(flow)+" feste Zeitmarker, CountUp dazwischen. Empfehlung: "+suggested.toLocaleString("de-DE")+" s (Minimum für lesbaren Export: "+minimumReadableFlowSeconds(flow).toLocaleString("de-DE")+" s)."+(s.durationFrames/FPS<minimumReadableFlowSeconds(flow)?" Achtung: Diese Szene ist zu kurz und kann so nicht exportiert werden.":"");
  $("scene-flow-timing-apply").onclick=()=>{$("scene-data-seconds").value=String(suggested);status("Dauerempfehlung eingetragen. Mit „Datenszene speichern“ übernehmen.");};

  $("scene-video-settings").hidden=!s.trim;
  $("scene-trim-start").value=s.trim?.startFrame??0;$("scene-trim-start").max=s.trim?m.sourceFrames-1:0;
  $("scene-trim-end").value=s.trim?.endFrameExclusive??1;$("scene-trim-end").max=s.trim?m.sourceFrames:1;$("scene-trim-end").min=(s.trim?.startFrame??0)+1;
  $("scene-trim-start-range").min=0;$("scene-trim-start-range").max=s.trim?m.sourceFrames-1:0;$("scene-trim-start-range").value=s.trim?.startFrame??0;
  $("scene-trim-end-range").min=1;$("scene-trim-end-range").max=s.trim?m.sourceFrames:1;$("scene-trim-end-range").value=s.trim?.endFrameExclusive??1;
  $("scene-source-duration").textContent=s.trim?"Videolänge: "+(m.sourceFrames/30).toLocaleString("de-DE",{maximumFractionDigits:1})+" s":"";
  if(s.trim){updateTrimUi(s.trim.startFrame,s.trim.endFrameExclusive,m.sourceFrames);void loadTrimPreview(s,m);}else clearTrimPreview();
  $("sound-type").value=s.soundEffect?.type??"none";$("sound-volume").value=(s.soundEffect?.volume??.5)*100;$("sound-duck").value=(s.soundEffect?.duck??.5)*100;
  const audio=s.audioSettings??DEFAULT_AUDIO;
  $("scene-audio-enabled").checked=s.originalAudioEnabled;$("scene-audio-volume").value=String(audio.volume*100);
  $("scene-audio-fade-in").value=audio.fadeInFrames;$("scene-audio-fade-out").value=audio.fadeOutFrames;
  $("scene-audio-hint").textContent=m.hasAudio?"Nur Originalton dieses Clips. Standardmäßig stumm; Hallenmusik kann geschützt sein.":"Keine Originaltonspur vorhanden.";
  $("scene-layout").replaceChildren();for(const type of s.mediaRefs.length>1?["collage"]:["contain","cover"])option($("scene-layout"),type,{contain:"Ganzes Motiv",cover:"Vollbild",collage:"Collage"}[type]);$("scene-layout").value=s.layout.type;
  $("scene-motion").replaceChildren();const options=s.dataView?[["none:none","Keine"]]:[["none:none","Keine"],["zoom:in","Zoom In"],["zoom:out","Zoom Out"],["pan:left-to-right","Pan nach rechts"],["pan:right-to-left","Pan nach links"],["pan:up","Pan nach oben"],["pan:down","Pan nach unten"]];
  if(s.mediaRefs.length>1)options.push(["split:open","Split Screen öffnen"],["split:close","Split Screen schließen"]);
  if(m.kind==="image"&&s.mediaRefs.length===1)options.push(["rotate:clockwise","Dezente Rotation rechts"],["rotate:counterclockwise","Dezente Rotation links"]);
  if(m.kind==="image"&&s.mediaRefs.length===1)options.push(["parallax:slide","3D Slide"],["parallax:crane","3D Crane"],["parallax:dolly","3D Dolly · hin und zurück"],["parallax:dolly-in","3D Dolly In"],["parallax:dolly-out","3D Dolly Out"],["parallax:orbit-clockwise","3D Orbit rechts"],["parallax:orbit-counterclockwise","3D Orbit links"],["parallax:combined","3D Kombiniert"]);
  for(const [v,label] of options)option($("scene-motion"),v,label);$("scene-motion").value=s.motion.type+":"+s.motion.direction;$("scene-intensity").value=String(s.motion.intensity*100);$("scene-depth").value=String((s.motion.depthIntensity??s.motion.intensity)*100);$("scene-curve").value=s.motion.curve??"smooth";$("scene-transition").value=s.transitionOut.type;
  $("scene-focus-x").value=String(s.layout.focusX);$("scene-focus-y").value=String(s.layout.focusY);$("scene-zoom").value=s.layout.zoom??1;$("scene-background").value=s.layout.background??"sg";$("scene-composition").value=s.layout.composition??"full";$("scene-mask").value=s.layout.mask??"none";$("scene-blur").checked=s.layout.motionBlur??false;
  const replacements=$("scene-replacements");replacements.replaceChildren();
  s.mediaRefs.forEach((ref,slot)=>{
   const old=current.project.media.find(m=>m.id===ref),label=document.createElement("label"),select=document.createElement("select"),apply=button("Medium "+(slot+1)+" austauschen",()=>task(()=>mutateScene(s.id,{type:"replace",slot,mediaId:select.value},"Medium ausgetauscht. Original bleibt erhalten.")));
   label.textContent="Medium "+(slot+1);select.setAttribute("aria-label","Ersatzmedium "+(slot+1));
   current.project.media.forEach((m,i)=>{if(m.kind===old.kind&&(m.id===ref||!s.mediaRefs.includes(m.id)))option(select,m.id,(m.kind==="image"?"Foto ":"Video ")+(i+1));});select.value=ref;label.append(select);replacements.append(label,apply);
  });
 }


 const dataTextFields=[["club","Vereinszeile",42],["headline","Überschrift",100],["matchup","Mannschaft / Gegner",46],["score","Spielstand",232],["clock","Spieluhr",74],["moment","Zeitmarker (gemeinsamer Stil)",60]];
 const flowKeyMomentCount=flow=>flowKeyMoments(flow).length;
 function populateDataText(scene){
  const select=$("data-text-select");select.replaceChildren();
  const flow=scene.dataView.snapshot?.flow??current.project.dataSnapshot?.flow;
  const moments=flow?.matchId===scene.dataView.key?flowKeyMoments(flow):[];
  const fields=scene.dataView.type==="match-flow"
   ?dataTextFields.concat(moments.map(m=>["moment-"+m.seconds,m.kind==="time"?"Zeitmarke · "+m.label:m.kind==="halftime"?"Halbzeit · "+Math.floor(m.seconds/60)+". Minute":"Endstand",60]))
   :scene.dataView.type==="standings-line"?dataTextFields.concat([["standing-team","SG-Mannschaft",48],["standing-league","Liga / Staffel",42],["standing-rank-label","Tabellenplatz Label",42],["standing-rank","Tabellenplatz",124],["standing-points","Punkte",66],["standing-final","Finale: Platzierung",49],["standing-status","Beobachtungsdatum",37]])
   :dataTextFields.concat(Array.from({length:60},(_,i)=>["text-"+(i+1),"Weiterer automatisch generierter Text "+(i+1),54]));
  for(const [key,label] of fields)option(select,key,label);
  select.value=fields[0][0];fillDataText();
 }
 function fillDataText(){
  const scene=current?.project.scenes.find(s=>s.id===sceneId),key=$("data-text-select").value,
   direct=scene?.dataTexts?.[key],override=direct??(key.startsWith("moment-")?scene?.dataTexts?.moment:null),
   defaultSize=dataTextFields.find(row=>row[0]===key)?.[2]??(key.startsWith("moment-")?60:54);
  $("data-text-value").value=override?.text??"";$("data-text-font").value=override?.font??(key==="headline"?"Edo":"Bebas Neue");
  $("data-text-size").value=override?.size??defaultSize;$("data-text-reset").disabled=!direct||busy;
 }
 $("data-text-select").onchange=fillDataText;
 $("data-text-form").onsubmit=e=>{e.preventDefault();task(async()=>{
  const scene=current.project.scenes.find(s=>s.id===sceneId);if(!scene?.dataView)throw Error("Keine Datenszene ausgewählt.");
  const key=$("data-text-select").value,value={font:$("data-text-font").value,size:Number($("data-text-size").value)};
  const custom=$("data-text-value").value;if(custom.trim())value.text=custom;
  await mutateScene(scene.id,{type:"data-text",key,value},"Beschriftung gespeichert.");$("data-text-select").value=key;fillDataText();
 });};
 $("data-text-reset").onclick=()=>task(async()=>{
  const scene=current.project.scenes.find(s=>s.id===sceneId),key=$("data-text-select").value;if(!scene?.dataView)return;
  await mutateScene(scene.id,{type:"data-text",key,value:null},"Automatische Beschriftung wiederhergestellt.");$("data-text-select").value=key;fillDataText();
 });
 $("annotation-text-source").onchange=controls;
 $("annotation-text-add").onclick=()=>task(async()=>{const s=current.project.scenes.find(s=>s.id===sceneId),ref=$("annotation-text-source").value;if(!s||s.locked||!s.mediaRefs.includes(ref)||s.textOverlays.length>=20)throw Error("Beschriftung kann nicht übernommen werden.");const text=mediaAnnotationText(current.project,ref);if(!text)throw Error("Keine Medienbeschriftung vorhanden.");const o={id:uid(),text,font:"Edo",x:.5,y:.62,size:.065,fill:"#FFFFFF",stroke:"#000000",wrap:true};await mutateScene(s.id,{type:"text",overlays:[...s.textOverlays,o]},"Medienbeschriftung als Szenentext übernommen.");$("text-select").value=o.id;fillText();});
 function populateText(overlays){
  const sel=$("text-select");sel.replaceChildren();option(sel,"new","Neuer Text");for(const o of overlays)option(sel,o.id,o.text.replace(/\s+/g," ").slice(0,40));sel.value="new";fillText();
 }
 function positionMarker(){const marker=$("text-position-marker");marker.hidden=!positioning;$("preview").classList.toggle("position-mode",positioning);$("text-position").setAttribute("aria-pressed",String(positioning));if(positioning){marker.style.left=Number($("text-x").value)*100+"%";marker.style.top=Number($("text-y").value)*100+"%";}}
 const textPresets={top:[.5,.28],center:[.5,.5],bottom:[.5,.72]};
 function detectTextPreset(x,y){for(const [key,[px,py]] of Object.entries(textPresets))if(Math.abs(x-px)<.001&&Math.abs(y-py)<.001)return key;return "custom";}
 function fillText(){
  const o=current?.project.scenes.find(s=>s.id===sceneId)?.textOverlays.find(o=>o.id===$("text-select").value),x=o?.x??.5,y=o?.y??.72;
  $("text-value").value=o?.text??"";$("text-font").value=o?.font??"Edo";$("text-x").value=x;$("text-y").value=y;$("text-position-preset").value=detectTextPreset(x,y);$("text-size").value=(o?.size??.08)*100;$("text-animation").value=o?.animation??"static";$("text-fill").value=o?.fill??"#FFFFFF";$("text-stroke").value=o?.stroke??"#000000";$("text-delete").disabled=!o||busy;$("text-size-slider").value=$("text-size").value;enforceEdo();positionMarker();
 }
 function enforceEdo(){const edo=$("text-font").value==="Edo";if(edo){$("text-fill").value="#ffffff";$("text-stroke").value="#000000";}$("text-fill").disabled=$("text-stroke").disabled=edo||busy;}
 $("text-size-slider").oninput=()=>{$("text-size").value=$("text-size-slider").value;};$("text-size").oninput=()=>{$("text-size-slider").value=$("text-size").value;};
 $("text-position-preset").onchange=()=>{const p=textPresets[$("text-position-preset").value];if(p){$("text-x").value=p[0];$("text-y").value=p[1];positionMarker();}};
 $("text-x").oninput=$("text-y").oninput=()=>{$("text-position-preset").value="custom";positionMarker();};
 $("text-position").onclick=()=>{if(positioning){positioning=false;positionMarker();return;}$("text-position-preset").value="custom";void rendering(async signal=>{const entry=compileTimeline(current.project).entries.find(e=>e.sceneId===sceneId);if(!entry)throw Error("Nur aktive Szenen positionieren.");const {createRenderer}=await import("./engine/render.js"),r=await createRenderer({...await snapshot(signal),signal});try{await r.draw(entry.startFrame);$("preview-empty").hidden=true;guides();frameLabel(entry.startFrame,r.timeline.totalFrames);positioning=true;positionMarker();status("Textposition im Vorschaubild wählen, danach Text speichern.");$("preview").scrollIntoView({block:"nearest"});}finally{await r.dispose();}});};
 function pointText(ev){if(!positioning||busy)return;const rect=$("preview").getBoundingClientRect(),clamp=v=>Math.round(Math.max(0,Math.min(1,v))*1000)/1000;$("text-x").value=clamp((ev.clientX-rect.left)/rect.width);$("text-y").value=clamp((ev.clientY-rect.top)/rect.height);$("text-position-preset").value="custom";positionMarker();}
 $("preview").onpointerdown=ev=>{if(!positioning||busy)return;ev.preventDefault();$("preview").setPointerCapture(ev.pointerId);pointText(ev);};$("preview").onpointermove=ev=>{if($("preview").hasPointerCapture(ev.pointerId))pointText(ev);};
 $("text-select").onchange=fillText;$("text-font").onchange=enforceEdo;
 $("text-form").onsubmit=e=>{e.preventDefault();task(async()=>{
  const s=current.project.scenes.find(s=>s.id===sceneId);if(!s)throw Error("Szene fehlt.");
  const key=$("text-select").value,id=key==="new"?uid():key,o={id,text:$("text-value").value.trim(),font:$("text-font").value,x:Number($("text-x").value),y:Number($("text-y").value),size:Number($("text-size").value)/100,fill:$("text-fill").value,stroke:$("text-stroke").value,animation:$("text-animation").value,wrap:true};
  const overlays=key==="new"?[...s.textOverlays,o]:s.textOverlays.map(x=>x.id===id?o:x);await mutateScene(s.id,{type:"text",overlays},"Text gespeichert.");
  $("text-select").value=id;fillText();
 });};
 $("text-delete").onclick=()=>task(async()=>{const s=current.project.scenes.find(s=>s.id===sceneId),id=$("text-select").value;if(!s||id==="new")return;await mutateScene(s.id,{type:"text",overlays:s.textOverlays.filter(o=>o.id!==id)},"Text entfernt.");});
 $("bookends-form").onsubmit=e=>{e.preventDefault();task(async()=>{
  if(!current)throw Error("Bitte zuerst ein Projekt anlegen.");
  const bookends={};
  for(const k of ["intro","outro"]){
   if(!$(k+"-enabled").checked)continue;
   const text=$(k+"-text").value.trim()||(k==="intro"?"SPIELTAG":"BIS ZUM NÄCHSTEN SPIEL");
   const frames=secondsToFrames($(k+"-seconds").value,k==="intro"?"Intro-Dauer":"Outro-Dauer");
   if(frames<6||frames>180)throw Error((k==="intro"?"Intro":"Outro")+" muss zwischen 0,2 und 6 Sekunden dauern.");
   bookends[k]={text,frames};
  }
  // Existing content cover remains on the same image when the intro adds
  // or removes frames at the front of the virtual scene timeline.
  const p=current.project,before=p.bookends?.intro?.frames??0,after=bookends.intro?.frames??0;
  const total=p.scenes.reduce((n,scene)=>n+(scene.enabled?scene.durationFrames:0),0)+after+(bookends.outro?.frames??0);
  const frame=p.cover.frame===null?null:Math.max(0,Math.min(total-1,p.cover.frame+after-before));
  await save({...p,bookends,cover:{...p.cover,frame}});
  status("Intro und Outro als eigene Szenen gespeichert.");
 });};
 async function localBrandLogo(kind){
  const file=$("brand-"+kind+"-file").files[0];
  if(!file)return $("brand-"+kind+"-remove").checked?null:current.project.branding?.[kind+"Logo"]??null;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>8*1024*1024)throw Error("Logo benötigt PNG, JPEG oder WebP bis 8 MiB.");
  const url=URL.createObjectURL(file),im=new Image();try{im.src=url;await im.decode();const w=im.naturalWidth,h=im.naturalHeight;if(!w||!h||w*h>16000000)throw Error("Logo zu groß.");
   const c=document.createElement("canvas"),scale=Math.min(1,128/Math.max(w,h));c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));c.getContext("2d").drawImage(im,0,0,c.width,c.height);const data=c.toDataURL("image/png");c.width=1;c.height=1;return data;
  }finally{im.removeAttribute("src");URL.revokeObjectURL(url);}
 }
 $("brand-form").onsubmit=e=>{e.preventDefault();task(async()=>{const opponentLogo=await localBrandLogo("opponent"),sponsorLogo=await localBrandLogo("sponsor");await save({...current.project,branding:{logo:$("brand-logo").checked,...(opponentLogo?{opponentLogo}:{}),...(sponsorLogo?{sponsorLogo}:{}),team:$("brand-team").value.trim(),claim:$("brand-claim").value.trim(),sponsor:$("brand-sponsor").value.trim(),opponent:$("brand-opponent").value.trim(),x:Number($("brand-x").value),y:Number($("brand-y").value),scale:Number($("brand-scale").value),background:$("brand-background").value,accent:$("brand-accent").value}});status("Branding gespeichert.");});};
 $("profile-form").onsubmit=e=>{e.preventDefault();task(async()=>{await save({...current.project,output:{...current.project.output,quality:$("export-quality").value,codecPreference:$("export-codec").value}});status("Exportprofil gespeichert.");});};
 function guides(){const mode=$("safe-zone").value,z=SAFE_ZONES[mode],el=$("safe-guide"),previewReady=$("preview-empty").hidden;el.hidden=!z||!previewReady;el.style.display=z&&previewReady?"block":"none";el.dataset.zone=mode;if(!z)return;const x=z.left,y=z.top,w=1080-z.left-z.right,h=1920-z.top-z.bottom,r=$("safe-outline");for(const [k,v] of Object.entries({x,y,width:w,height:h}))r.setAttribute(k,String(v));$("safe-mask").setAttribute("d","M0 0H1080V1920H0Z M"+x+" "+y+"H"+(x+w)+"V"+(y+h)+"H"+x+"Z");}
 $("safe-zone").onchange=guides;
 $("cover-design-save").onclick=()=>task(async()=>{
  if(!$("cover-x").checkValidity()||!$("cover-y").checkValidity()||!$("cover-size").checkValidity())throw Error("Ungültige Coverposition oder Größe.");
  const text=$("cover-text").value.trim();if(!text)throw Error("Bitte Covertext eingeben.");
  const o={id:"cover-title",text,font:$("cover-font").value,x:Number($("cover-x").value),y:Number($("cover-y").value),size:Number($("cover-size").value)/100,fill:"#FFFFFF",stroke:"#000000",wrap:true};
  await save({...current.project,cover:{type:"designed",frame:current.project.cover.frame,overlays:[o]}});status("Covergestaltung gespeichert.");
 });
 $("cover-design-remove").onclick=()=>task(async()=>{await save({...current.project,cover:{type:"frame",frame:current.project.cover.frame}});status("Covergestaltung entfernt.");});
 $("cover-preview").onclick=()=>rendering(async signal=>{
  const {createRenderer}=await import("./engine/render.js"),r=await createRenderer({...await snapshot(signal),signal});
  try{await r.draw(current.project.cover.frame);r.drawCoverDesign();$("preview-empty").hidden=true;guides();showWarnings(r);$("preview-quality").textContent="Cover-Vorschau: Full HD.";status("Cover-Vorschau bereit.");}finally{await r.dispose();}
 });
 function showWarnings(r){$("design-warnings").textContent=r.warnings().join(" · ")||"Keine Text- oder Auflösungswarnungen erkannt.";}

 $("global-motion-form").onsubmit=e=>{e.preventDefault();task(async()=>{await save(setGlobalMotion(current.project,Number($("global-motion").value)/100));status("Globale Bewegungsintensität gespeichert.");});};
 $("timing-mode").onchange=controls;
 $("timing-form").onsubmit=e=>{e.preventDefault();task(async()=>{
  const mode=$("timing-mode").value,frames=mode==="fixed"?Number($("timing-frames").value):null;
  await save(setTiming(current.project,mode,frames));status(mode==="fixed"?"Feste Gesamtlänge gespeichert.":"Flexible Gesamtlänge gespeichert.");
 });};
 async function regenerate(id){await task(async()=>{
  const result=regenerateMotion(current.project,id);
  if(!result.changed){status("Keine automatisch änderbaren Bewegungen. Sperren und manuelle Einstellungen bleiben erhalten.");return;}
  await save(result.project);status(result.changed+" Szenenbewegungen neu erzeugt.");
 });}
 $("motion-regenerate").onclick=()=>regenerate(null);$("scene-regenerate").onclick=()=>regenerate(sceneId);
 async function regenerateTransitionOrStaging(id,combined){await task(async()=>{
  const result=combined?regenerateStaging(current.project,id):regenerateTransitions(current.project,id),motions=combined?result.motions:0,transitions=combined?result.transitions:result.changed;
  if(!motions&&!transitions){status("Keine automatisch änderbaren Übergänge oder Bewegungen. Sperren und manuelle Einstellungen bleiben erhalten.");return;}
  await save(result.project);status(combined?motions+" Bewegungen und "+transitions+" Übergänge neu erzeugt.":transitions+" Szenenübergänge neu erzeugt.");
 });}
 $("transition-regenerate").onclick=()=>regenerateTransitionOrStaging(null,false);
 $("staging-regenerate").onclick=()=>regenerateTransitionOrStaging(null,true);
 $("scene-transition-regenerate").onclick=()=>regenerateTransitionOrStaging(sceneId,false);
 $("scene-staging-regenerate").onclick=()=>regenerateTransitionOrStaging(sceneId,true);
 async function arrangement(id){await task(async()=>{const result=regenerateArrangement(current.project,id);if(!result.changed){status("Keine automatisch änderbaren Szenen.");return;}await save(result.project);status(result.changed+" Szenen vollständig neu inszeniert.");});}
 $("arrangement-regenerate").onclick=()=>arrangement(null);$("scene-arrangement-regenerate").onclick=()=>arrangement(sceneId);
 $("sound-save").onclick=()=>task(async()=>{const type=$("sound-type").value;for(const id of ["sound-volume","sound-duck"])if(!$(id).checkValidity()||$(id).value==="")throw Error("Ungültige Audioeinstellung.");await mutateScene(sceneId,{type:"sound",effect:type==="none"?null:{type,volume:Number($("sound-volume").value)/100,duck:Number($("sound-duck").value)/100}},"Soundeffekt gespeichert.");});
 async function smartCrop(id){await rendering(async signal=>{
  const e=current,explicit=id!==null,eligible=e.project.scenes.filter(s=>(!explicit||s.id===id)&&cropEligible(e.project,s,{explicit}));
  if(!eligible.length)throw Error("Keine geeigneten Fotoszenen.");
  const {analyzePhoto}=await import("./media/person-client.js"),{applyCrop}=await import("./engine/smart-crop.js"),results=new Map();let project=e.project,covered=0,contained=0,persons=0;
  for(let i=0;i<eligible.length;i++){
   if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");
   const s=eligible[i],m=e.project.media.find(m=>m.id===s.mediaRefs[0]);
   status("Lokale Motivanalyse "+(i+1)+" / "+eligible.length+" …");
   if(!results.has(m.id)){
    const blob=await getOriginal(e.project.projectId,m.id,e.revision);
    results.set(m.id,await analyzePhoto(blob,m,{signal}));
   }
   const r=applyCrop(project,s.id,results.get(m.id).boxes,{explicit});project=r.project;
   persons+=r.personCount;if(r.layout==="cover")covered++;else contained++;
  }
  if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");
  await save(project);
  $("crop-report").textContent=eligible.length+" Szenen · "+persons+" erkannte Personenregionen · "+covered+" Vollbild · "+contained+" vollständiges Motiv. Bewegung deaktiviert; manuell änderbar.";
  status("Smart Crop gespeichert.");
 });}
 $("smart-crop-all").onclick=()=>smartCrop(null);
 $("smart-crop-scene").onclick=()=>smartCrop(sceneId);
 $("smart-crop-cancel").onclick=()=>controller?.abort();
 async function mutateScene(id,action,message){await save(editScene(current.project,id,action));status(message);}
 function currentVideoScene(){const s=current?.project.scenes.find(s=>s.id===sceneId);return s?.trim?s:null;}
 function clearTrimPreview(){trimPreviewToken++;if(trimPreviewUrl)URL.revokeObjectURL(trimPreviewUrl);trimPreviewUrl=null;const video=$("scene-trim-preview");video.pause();video.removeAttribute("src");video.load();}
 async function loadTrimPreview(s,m){
  clearTrimPreview();if(!s?.trim||!m?.id||!current)return;const token=trimPreviewToken,projectId=current.project.projectId,revision=current.revision;
  try{const blob=await getOriginal(projectId,m.id,revision);if(token!==trimPreviewToken||sceneId!==s.id)return;trimPreviewUrl=URL.createObjectURL(blob);const video=$("scene-trim-preview");video.onerror=()=>{if(token===trimPreviewToken)$("scene-source-duration").textContent="Videolänge: "+(m.sourceFrames/30).toLocaleString("de-DE",{maximumFractionDigits:1})+" s · Direkte Vorschau in diesem Browser nicht verfügbar.";};video.src=trimPreviewUrl;video.onloadedmetadata=()=>{if(token===trimPreviewToken)video.currentTime=Math.min(video.duration||Infinity,s.trim.startFrame/30);};}
  catch{if(token===trimPreviewToken)$("scene-source-duration").textContent+=" · Vorschau nicht verfügbar";}
 }
 function trimSeconds(frame){return (frame/30).toLocaleString("de-DE",{minimumFractionDigits:1,maximumFractionDigits:1})+" s";}
 function updateTrimUi(start,end,total){
  start=Math.max(0,Math.min(total-1,Math.round(start)));end=Math.max(start+1,Math.min(total,Math.round(end)));
  $("scene-trim-start").value=start;$("scene-trim-end").value=end;$("scene-trim-start-range").value=start;$("scene-trim-end-range").value=end;
  $("scene-trim-end").min=start+1;$("scene-trim-end-range").min=start+1;$("scene-frames").value=end-start;$("scene-frames").max=Math.min(MAX_FRAMES,total-start);
  $("scene-trim-summary").textContent="Gewählter Ausschnitt: "+trimSeconds(start)+" – "+trimSeconds(end)+" · Dauer "+trimSeconds(end-start);
 }
 function syncTrim(from){
  const s=currentVideoScene();if(!s)return;const m=current.project.media.find(m=>m.id===s.mediaRefs[0]);let start=Number($("scene-trim-start").value),end=Number($("scene-trim-end").value);
  if(from==="start-slider")start=Number($("scene-trim-start-range").value);else if(from==="end-slider")end=Number($("scene-trim-end-range").value);else if(from==="duration"){const d=Number($("scene-frames").value);if(Number.isSafeInteger(d)&&d>0)end=start+d;}
  updateTrimUi(start,end,m.sourceFrames);const preview=$("scene-trim-preview");if(preview.src&&(from==="start-slider"||from==="end-slider"))preview.currentTime=(from==="start-slider"?start:end)/30;
 }
 $("scene-trim-start").oninput=()=>syncTrim("start");$("scene-trim-end").oninput=()=>syncTrim("end");$("scene-trim-start-range").oninput=()=>syncTrim("start-slider");$("scene-trim-end-range").oninput=()=>syncTrim("end-slider");$("scene-frames").oninput=()=>syncTrim("duration");
 $("scene-trim-use-start").onclick=()=>{const s=currentVideoScene();if(!s)return;const m=current.project.media.find(m=>m.id===s.mediaRefs[0]),frame=Math.round($("scene-trim-preview").currentTime*30);updateTrimUi(frame,Number($("scene-trim-end").value),m.sourceFrames);};
 $("scene-trim-use-end").onclick=()=>{const s=currentVideoScene();if(!s)return;const m=current.project.media.find(m=>m.id===s.mediaRefs[0]),frame=Math.round($("scene-trim-preview").currentTime*30);updateTrimUi(Number($("scene-trim-start").value),frame,m.sourceFrames);};$("scene-motion").onchange=()=>{controls();renderDepthGuidance();};$("scene-intensity").oninput=$("scene-depth").oninput=renderDepthGuidance;$("scene-audio-enabled").onchange=controls;
 $("scene-form").onsubmit=e=>{e.preventDefault();task(async()=>{
  if(!sceneId)return;const selected=current.project.scenes.find(s=>s.id===sceneId);if(selected?.dataView){
   const view=selected.dataView.type==="manual-count"?readManual("scene-manual",$("scene-data-headline").value.trim(),selected.dataView):selected.dataView.type==="upcoming-opponent"?{type:selected.dataView.type,key:selected.dataView.key,upcoming:selected.dataView.upcoming,...($("scene-data-headline").value.trim()?{headline:$("scene-data-headline").value.trim()}:{})}:{...dataSceneView("scene-data"),...(selected.dataView.ranks&&$("scene-data-view").value===selected.dataView.type&&$("scene-data-key").value===selected.dataView.key?{ranks:selected.dataView.ranks}:{}),...(selected.dataView.snapshot?{snapshot:selected.dataView.snapshot}:{})};
   if(view.manual?.original&&JSON.stringify(view.manual)!==JSON.stringify(selected.dataView.manual)&&!confirm("Manuellen Wert dieser Szene ausdrücklich ändern?"))return;
   await mutateScene(sceneId,{type:"data-settings",durationFrames:secondsToFrames($("scene-data-seconds").value,"Dauer"),transition:$("scene-transition").value,dataView:view},"Szeneneinstellungen gespeichert.");return;}
  const [motionType,direction]=$("scene-motion").value.split(":"),s=currentVideoScene();
  const trimStart=s?Number($("scene-trim-start").value):null,durationFrames=Number($("scene-frames").value);
  if(s&&Number($("scene-trim-end").value)-trimStart!==durationFrames)throw Error("Trim und Szenendauer stimmen nicht überein.");
  const audio=s?{originalAudioEnabled:$("scene-audio-enabled").checked,audioSettings:{volume:Number($("scene-audio-volume").value)/100,fadeInFrames:Number($("scene-audio-fade-in").value),fadeOutFrames:Number($("scene-audio-fade-out").value)},trimStart}:{};
   const nextVideo=s&&!advancedMode?current.project.scenes.slice(current.project.scenes.findIndex(x=>x.id===sceneId)+1).find(x=>x.trim&&x.enabled):null;
   await mutateScene(sceneId,{type:"settings",durationFrames,...audio,layout:$("scene-layout").value,motionType,direction,intensity:Number($("scene-intensity").value)/100,depthIntensity:Number($("scene-depth").value)/100,focusX:Number($("scene-focus-x").value),focusY:Number($("scene-focus-y").value),zoom:Number($("scene-zoom").value),background:$("scene-background").value,composition:$("scene-composition").value,mask:$("scene-mask").value,motionBlur:$("scene-blur").checked,curve:$("scene-curve").value,transition:$("scene-transition").value},s&&!advancedMode?"Ausschnitt gespeichert.":"Szeneneinstellungen gespeichert.");
   if(s&&!advancedMode){if(nextVideo)openSceneEditor(nextVideo.id,"trim");else jump("scenes");}
 });};
 function fillAnnotation(){const a=current?.project.mediaAnnotations?.find(x=>x.mediaId===$("annotation-target").value);$("annotation-team").value=a?.team??"";$("annotation-caption").value=a?.caption??"";}
 $("annotation-target").onchange=fillAnnotation;
 $("annotation-form").onsubmit=e=>{e.preventDefault();task(async()=>{const id=$("annotation-target").value;await save(setMediaAnnotation(current.project,id,{team:$("annotation-team").value,caption:$("annotation-caption").value}));status("Medienbeschriftung gespeichert.");});};
 const photoKeys=Object.keys(NEUTRAL_PHOTO);
 function fillPhoto(){if(!current)return;const id=$("photo-target").value,settings=id==="all"?current.project.photoDefaults??NEUTRAL_PHOTO:photoSettings(current.project,id);for(const k of photoKeys)$("photo-"+k).value=Math.round(settings[k]*100);$("photo-hint").textContent=id==="all"?"Projektstandard für alle Fotos ohne individuellen Wert.":current.project.photoOverrides?.some(x=>x.mediaId===id)?"Individuelle Einstellungen aktiv.":"Verwendet den Projektstandard.";}
 $("photo-target").onchange=fillPhoto;
 async function updatePhoto(reset){const id=$("photo-target").value,settings=reset?null:Object.fromEntries(photoKeys.map(k=>[k,Number($("photo-"+k).value)/100]));await save(setPhotoSettings(current.project,id==="all"?null:id,settings));$("photo-target").value=id;fillPhoto();status(reset?"Bildoptimierung zurückgesetzt.":"Bildoptimierung gespeichert.");}
 $("photo-form").onsubmit=e=>{e.preventDefault();task(()=>updatePhoto(false));};$("photo-reset").onclick=()=>task(()=>updatePhoto(true));
 async function refreshPresets(){presets=await listPresets();const sel=$("preset-select"),previous=sel.value;sel.replaceChildren();option(sel,"","Preset auswählen");for(const p of presets)option(sel,p.id,p.name);if(presets.some(p=>p.id===previous))sel.value=previous;}
 $("preset-select").onchange=controls;
 $("preset-save").onclick=()=>task(async()=>{const name=$("preset-name").value.trim();const existing=presets.find(p=>p.name.toLocaleLowerCase()===name.toLocaleLowerCase());if(existing&&!confirm("Vorhandenes Preset überschreiben?"))return;const preset=makePreset(current.project,{id:existing?.id??uid(),name,updatedAt:Date.now()});await savePreset(preset);await refreshPresets();$("preset-select").value=preset.id;status("Preset lokal gespeichert.");});
 $("preset-apply").onclick=()=>task(async()=>{const p=presets.find(p=>p.id===$("preset-select").value);if(!p)throw Error("Preset nicht gefunden.");await save(applyPreset(current.project,p));status("Preset übernommen.");});
 $("preset-delete").onclick=()=>task(async()=>{const p=presets.find(p=>p.id===$("preset-select").value);if(!p||!confirm("Lokales Preset löschen?"))return;await deletePreset(p.id);await refreshPresets();status("Preset gelöscht.");});
 function renderHistory(){const h=current?.history??{past:[],future:[]},sel=$("history-target");sel.replaceChildren();option(sel,"","Historieneintrag wählen");for(const [direction,items] of [["undo",h.past],["redo",h.future]])[...items].reverse().forEach((e,i)=>option(sel,direction+":"+(i+1),(direction==="undo"?"Zurück":"Vorwärts")+" "+(i+1)+" · "+e.label));$("history-count").textContent=h.past.length+" rückgängig · "+h.future.length+" wiederholbar";}
 async function restoreHistory(direction,count=1){current=await restoreProjectHistory(current.project.projectId,current.revision,direction,count);render();await refresh();status(direction==="undo"?"Änderung rückgängig gemacht.":"Änderung wiederhergestellt.");}
 $("history-undo").onclick=()=>task(()=>restoreHistory("undo"));$("history-redo").onclick=()=>task(()=>restoreHistory("redo"));$("history-target").onchange=controls;$("history-jump").onclick=()=>task(()=>{const [direction,n]=$("history-target").value.split(":");return restoreHistory(direction,Number(n));});
 $("batch-mode").onchange=()=>{for(const panel of $("batch-form").querySelectorAll("[data-batch]"))panel.hidden=panel.dataset.batch!==$("batch-mode").value;};
 $("batch-clear").onclick=()=>{selection.clear();for(const box of $("scenes").querySelectorAll(".batch-select"))box.checked=false;controls();};
 $("batch-form").onsubmit=ev=>{ev.preventDefault();void task(async()=>{const type=$("batch-mode").value;for(const field of $("batch-form").querySelectorAll("[data-batch]:not([hidden]) input"))if(field.value===""||!field.checkValidity())throw Error("Ungültiger Wert für Mehrfachbearbeitung.");let action={type};if(type==="duration")action.frames=Number($("batch-frames").value);else if(type==="motion"){const [motion,direction]=$("batch-motion").value.split(":");action.motion={type:motion,direction,intensity:motion==="none"?0:Number($("batch-intensity").value)/100};}else if(type==="transition")action.transition=$("batch-transition").value;else if(type==="photo")action.settings=Object.fromEntries(photoKeys.map(k=>[k,Number($("batch-"+k).value)/100]));await save(editScenes(current.project,[...selection],action));status("Mehrfachbearbeitung gespeichert.");});};
 function render(){
  releaseStudioMedia();
  positioning=false;positionMarker();if(selectionProject!==current?.project.projectId){selection.clear();selectionProject=current?.project.projectId;}selection=new Set([...selection].filter(id=>current?.project.scenes.some(s=>s.id===id&&!s.locked)));renderHistory();
  clearDrafts();$("draft-seconds").value="";$("crop-report").textContent="";$("depth-report").textContent="";hideDepth();
  placeStatus(!!current);placeOffline(!!current);$("project-start-panel").hidden=!!current;$("editor").hidden=!current;workspace.dataset.studioOpen=String(!!current);fitStudioViewport();requestAnimationFrame(fitStudioViewport);if(!current){clearOutput();clearTrimPreview();sceneId=null;$("scene-form").hidden=true;$("text-form").hidden=true;return;}const p=current.project,t=compileTimeline(p);if(previewProject!==p.projectId){previewProject=p.projectId;previewSeen=false;previewStage=false;studioMode(p.template.id==="data-motion"?"story":"media");inspectorTab("scene");}setAdvanced(advancedMode);resetPreview(t);dataDisplay({teams:true});
  $("editor").dataset.content=p.template.id==="data-motion"?"data":"media";
  const dataSection=$("production-data"),mediaSection=$("production-media"),draftPanel=$("draft-title").closest(".draft-panel");
  if(dataSection.dataset.projectId!==p.projectId){dataSection.open=p.template.id==="data-motion";dataSection.dataset.projectId=p.projectId;}
  if(p.template.id==="data-motion"){if(dataSection.nextElementSibling!==mediaSection)mediaSection.before(dataSection);}
  else if(draftPanel.nextElementSibling!==dataSection)draftPanel.after(dataSection);
  workflowState(p,t);
  for(const button of $("editor").querySelectorAll("[data-jump]")){button.onclick=()=>{const id=button.dataset.jump;if(id==="data-kind")dataSection.open=true;const target=$(id==="drop-zone"&&p.template.id==="data-motion"?"data-kind":id);if(target?.closest("#production-data"))dataSection.open=true;if(button.dataset.step==="4"){previewStage=true;workflowState(p,t);}jump(target);};}
  $("project-title").textContent=p.title;$("rename").value=p.title;$("project-summary").textContent=p.media.length+" Medien · "+(p.scenes.length+(p.bookends?.intro?1:0)+(p.bookends?.outro?1:0))+" Szenen · "+(t.totalFrames/30).toLocaleString("de-DE",{maximumFractionDigits:2})+" s";
  $("duration").textContent="· "+(t.totalFrames/30).toLocaleString("de-DE")+" s";
  for(const k of ["intro","outro"]){
   $(k+"-enabled").checked=!!p.bookends?.[k];
   $(k+"-text").value=p.bookends?.[k]?.text??(k==="intro"?"SPIELTAG":"BIS ZUM NÄCHSTEN SPIEL");
   $(k+"-seconds").value=String((p.bookends?.[k]?.frames??(k==="intro"?60:75))/FPS);
  }
  $("brand-logo").checked=p.branding?.logo??false;$("brand-team").value=p.branding?.team??"";for(const k of ["opponent","sponsor"]){$("brand-"+k+"-file").value="";$("brand-"+k+"-remove").checked=false;$("brand-"+k+"-state").textContent=p.branding?.[k+"Logo"]?"Lokales Logo gespeichert.":"Kein Logo gespeichert.";}for(const k of ["claim","sponsor","opponent"])$("brand-"+k).value=p.branding?.[k]??"";$("brand-x").value=p.branding?.x??72/1080;$("brand-y").value=p.branding?.y??260/1920;$("brand-scale").value=p.branding?.scale??1;$("brand-background").value=p.branding?(p.branding.background??"#20385b"):"#001f44";$("brand-accent").value=p.branding?(p.branding.accent??"#cf3d48"):"#bf0b0f";$("export-quality").value=p.output.quality;$("export-codec").value=p.output.codecPreference;
  $("export-hevc").textContent=p.output.codecPreference==="hevc"?"MP4 H.265 (bevorzugt)":"MP4 H.265 (Alternative)";$("export-avc").textContent=p.output.codecPreference==="avc"?"MP4 H.264 (bevorzugt)":"MP4 H.264 (Alternative)";
  const co=p.cover.overlays?.[0];$("cover-text").value=co?.text??"";$("cover-font").value=co?.font??"Edo";$("cover-x").value=co?.x??.5;$("cover-y").value=co?.y??.55;$("cover-size").value=(co?.size??.12)*100;guides();
  $("global-motion").value=String(p.globalMotionIntensity*100);$("timing-mode").value=p.timingMode;$("timing-frames").value=p.fixedFrames??Math.max(1,t.totalFrames);dragged=null;
  $("draft-template").value=p.template.id;$("draft-hint").textContent=p.scenes.length?"Bestehende Szenen bleiben geschützt. Neue Entwürfe nur ohne Szenen.":p.template.id==="data-motion"?(dataViewOptions(p.dataSnapshot).length?"Datenszenen auch ohne Medien; importierte Fotos und Videos bleiben in Reihenfolge.":"Zuerst einen Datenstand mit verfügbarer Visualisierung einfrieren."):p.media.length?"Automatische Empfehlung oder eigene Zieldauer. Alle Medien bleiben in der gewählten Bibliotheksreihenfolge.":"Zuerst Medien importieren.";
  $("media").replaceChildren();$("scenes").classList.remove("scene-drag-active");$("scenes").replaceChildren();const previousPhoto=$("photo-target").value;$("photo-target").replaceChildren();option($("photo-target"),"all","Projektstandard");p.media.forEach((m,i)=>{if(m.kind==="image")option($("photo-target"),m.id,"Foto "+(i+1));});$("photo-target").value=p.media.some(m=>m.id===previousPhoto&&m.kind==="image")?previousPhoto:"all";fillPhoto();
  const ann=$("annotation-target"),previousAnnotation=ann.value;ann.replaceChildren();for(const [i,m] of p.media.entries())option(ann,m.id,(m.kind==="image"?"Foto ":"Video ")+(i+1));if(p.media.some(m=>m.id===previousAnnotation))ann.value=previousAnnotation;fillAnnotation();
  p.media.forEach((m,i)=>{
   const annotation=p.mediaAnnotations?.find(x=>x.mediaId===m.id),refs=p.scenes.filter(s=>s.mediaRefs.includes(m.id)).length,actions=[button("Szene hinzufügen",()=>task(async()=>{
    const available=current.project.timingMode==="fixed"?current.project.fixedFrames:MAX_FRAMES-compileTimeline(current.project).totalFrames,d=Math.min(90,available,m.kind==="video"?m.sourceFrames:90);if(d<1)throw Error("Maximale Reel-Länge erreicht.");
    const s=createScene({sceneId:uid(),mediaId:m.id,durationFrames:d,trim:m.kind==="video"?{startFrame:0,endFrameExclusive:d}:null});
    await save(appendScene(current.project,s));if(m.kind==="video")openSceneEditor(s.id,"trim");status("Szene hinzugefügt.");
   }))];
   if(!p.scenes.length){if(i>0)actions.push(button("Medium nach oben",()=>task(async()=>{await save(reorderDraftMedia(current.project,m.id,p.media[i-1].id));status("Medienreihenfolge gespeichert.");})));if(i<p.media.length-1)actions.push(button("Medium nach unten",()=>task(async()=>{await save(reorderDraftMedia(current.project,m.id,p.media[i+1].id));status("Medienreihenfolge gespeichert.");})));}
   if(!refs)actions.push(button("Medium entfernen",()=>task(async()=>{if(!confirm("Dieses lokale Medium endgültig entfernen? Die Änderungshistorie wird zurückgesetzt."))return;const next=m.kind==="image"?setPhotoSettings(current.project,m.id,null):current.project;const cleaned=setMediaAnnotation(next,m.id,null);await save({...cleaned,media:cleaned.media.filter(x=>x.id!==m.id)});status("Medium entfernt.");}),"danger"));
   const card=item($("media"),(m.kind==="image"?"Foto ":"Video ")+(i+1),m.width+" × "+m.height+" · "+size(m.bytes)+" · "+refs+" Szenen"+(annotation?" · "+[annotation.team,annotation.caption].filter(Boolean).join(" · "):""),actions);const thumb=document.createElement("div");thumb.className="studio-media-thumb";thumb.textContent=m.kind==="video"?"▶ Video":"Foto";card.prepend(thumb);void studioThumbnail(thumb,m,p,current.revision,studioMediaToken);
  });
  if(p.bookends?.intro)item($("scenes"),"Intro",p.bookends.intro.text+" · "+(p.bookends.intro.frames/FPS).toLocaleString("de-DE")+" s · SG-Layout mit Edo",[button("Intro bearbeiten",()=>{jump("bookends-form");$("intro-text").focus({preventScroll:true});})]);
  if(!sceneId&&p.scenes.length)sceneId=p.scenes[0].id;
   p.scenes.forEach((s,i)=>{
   const action=(label,a,message,cls="")=>button(label,()=>task(()=>mutateScene(s.id,a,message)),cls);
   const primaryLabel=s.trim?"Ausschnitt wählen":s.dataView?"Visualisierung":"Bild & Bewegung";
   const primaryActions=[button(primaryLabel,()=>openSceneEditor(s.id,s.trim?"trim":"scene"),"scene-primary"),button(s.dataView?"Beschriftung":"Text",()=>{if(!busy){sceneSettings(s.id);if(s.dataView){jump("data-text-form");$("data-text-value").focus({preventScroll:true});setMobilePanel("edit");}else{$("text-select").value="new";fillText();jump("text-form");$("text-value").focus({preventScroll:true});setMobilePanel("edit");}}},"scene-text")];
   const menuActions=[];
   if(i>0)menuActions.push(action("Nach oben",{type:"move",delta:-1},"Szene verschoben."));
   if(i<p.scenes.length-1)menuActions.push(action("Nach unten",{type:"move",delta:1},"Szene verschoben."));
   menuActions.push(button("Duplizieren",()=>task(()=>mutateScene(s.id,{type:"duplicate",newId:uid()},"Szene dupliziert."))),
    action(s.enabled?"Deaktivieren":"Aktivieren",{type:"toggle"},"Szenenstatus gespeichert."),
    action(s.locked?"Entsperren":"Sperren",{type:"lock"},"Szenensperre gespeichert."),
    action("Szene entfernen",{type:"remove"},"Szene entfernt. Originalmedium bleibt erhalten.","danger"));
   const names=s.dataView?DATA_VIEWS[s.dataView.type]:s.mediaRefs.map(id=>{const n=p.media.findIndex(m=>m.id===id);return (p.media[n].kind==="image"?"Foto ":"Video ")+(n+1);}).join(", ");
   const seconds=(s.durationFrames/30).toLocaleString("de-DE",{maximumFractionDigits:1}),clip=s.trim?" · Ausschnitt "+clipClock(s.trim.startFrame)+"–"+clipClock(s.trim.endFrameExclusive)+(s.originalAudioEnabled?" · Ton":""):"";
    const flow=s.dataView?.type==="match-flow"?(s.dataView.snapshot?.flow??p.dataSnapshot?.flow):null,flowShort=s.enabled&&!!flow&&flow.matchId===s.dataView?.key&&s.durationFrames/FPS<minimumReadableFlowSeconds(flow);
   const li=item($("scenes"),"Szene "+(i+1)+(s.enabled?"":" · deaktiviert")+(s.locked?" · gesperrt":""),names+" · "+seconds+" s"+(flowShort?" · ZU KURZ FÜR EXPORT":"")+clip,primaryActions);
   li.dataset.sceneId=s.id;li.classList.toggle("scene-selected",s.id===sceneId);
   const menu=document.createElement("details"),menuSummary=document.createElement("summary"),menuBody=document.createElement("div");menu.className="scene-menu";menuSummary.textContent="⋯";menuSummary.setAttribute("aria-label","Weitere Aktionen für Szene "+(i+1));menuSummary.title="Weitere Aktionen";menuBody.className="scene-menu-actions";menuBody.append(...menuActions);menu.append(menuSummary,menuBody);li.querySelector(".actions").append(menu);
   const thumb=document.createElement("div");thumb.className="studio-scene-thumb";thumb.dataset.kind=s.dataView?"data":s.trim?"video":"photo";thumb.textContent=s.dataView?"DATEN":s.trim?"▶ VIDEO":"FOTO";const firstMedia=s.mediaRefs.length?p.media.find(m=>m.id===s.mediaRefs[0]):null;if(firstMedia?.kind==="image")void studioThumbnail(thumb,firstMedia,p,current.revision,studioMediaToken);li.prepend(thumb);
   const pick=document.createElement("label"),check=document.createElement("input");pick.className="audio-toggle batch-picker";check.type="checkbox";check.className="batch-select";check.checked=selection.has(s.id);check.disabled=busy||s.locked;check.dataset.locked=String(s.locked);check.onchange=()=>{if(check.checked)selection.add(s.id);else selection.delete(s.id);controls();};pick.append(check,document.createTextNode("Szene "+(i+1)+" auswählen"));li.prepend(pick);
   const grip=document.createElement("span");grip.className="scene-grip";grip.textContent="↕";grip.setAttribute("aria-hidden","true");grip.draggable=true;grip.title="Ziehen zum Sortieren; Alternativen im Menü";li.prepend(grip);
   grip.ondragstart=e=>{if(busy){e.preventDefault();return;}dragged={id:s.id,revision:current.revision};e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",s.id);$("scenes").classList.add("scene-drag-active");};
   grip.ondragend=()=>{dragged=null;$("scenes").classList.remove("scene-drag-active");for(const x of $("scenes").children)x.classList.remove("scene-drop");};
   li.ondragover=e=>{if(busy||!dragged||dragged.id===s.id||dragged.revision!==current.revision)return;e.preventDefault();e.dataTransfer.dropEffect="move";li.classList.add("scene-drop");};
   li.ondragleave=()=>li.classList.remove("scene-drop");
   li.ondrop=e=>{if(!dragged||busy)return;e.preventDefault();$("scenes").classList.remove("scene-drag-active");li.classList.remove("scene-drop");const d=dragged;dragged=null;if(d.revision!==current.revision||d.id===s.id)return;void task(()=>mutateScene(d.id,{type:"move-to",targetId:s.id},"Szene verschoben."));};
  });
  if(p.bookends?.outro)item($("scenes"),"Outro",p.bookends.outro.text+" · "+(p.bookends.outro.frames/FPS).toLocaleString("de-DE")+" s · SG-Layout mit Edo",[button("Outro bearbeiten",()=>{jump("bookends-form");$("outro-text").focus({preventScroll:true});})]);
  studioTrack(p,t);sceneSettings(sceneId);
 }
 async function save(p,newMedia=new Map(),newDepth=new Map()){$("studio-save-state").textContent="Speichert …";try{current=await saveProject(p,{expectedRevision:current.revision,newMedia,newDepth});previewSeen=false;previewStage=false;render();await refresh();$("studio-save-state").textContent="Lokal gespeichert";}catch(e){$("studio-save-state").textContent="Nicht gespeichert";throw e;}}
 async function createLocal(templateId){const p=createProject({projectId:uid(),title:$("new-title").value.trim(),templateId,seed:crypto.getRandomValues(new Uint32Array(1))[0]});current=await saveProject(p);sceneId=null;$("import-errors").replaceChildren();render();await refresh();status("Projekt lokal angelegt.");}
 $("create-form").onsubmit=e=>{e.preventDefault();task(()=>createLocal($("template").value));};
 $("start-data-reel").onclick=()=>{if(busy||!$("new-title").reportValidity())return;task(async()=>{await createLocal("data-motion");$("production-data").open=true;$("data-kind").focus({preventScroll:true});$("production-data").scrollIntoView({block:"start"});status("Daten-Reel angelegt. Medien sind optional – wähle jetzt SG-Daten oder einen Themenvorschlag.");});};
 $("start-files").onchange=async()=>{const files=Array.from($("start-files").files);$("start-files").value="";if(!files.length||busy||!$("new-title").reportValidity())return;let created=false;await task(async()=>{await createLocal($("template").value);created=true;});if(created)await importFiles(files);};
 $("draft-template-save").onclick=()=>task(async()=>{await save(selectDraftTemplate(current.project,$("draft-template").value));status("Template für neue Entwürfe gespeichert.");});
 $("rename-form").onsubmit=e=>{e.preventDefault();task(async()=>{const title=$("rename").value.trim();if(!title)throw Error("Bitte einen Projektnamen eingeben.");await save({...current.project,title});status("Projektname gespeichert.");});};

 $("studio-projects").onclick=$("back-projects").onclick=()=>task(async()=>{current=null;sceneId=null;previewProject=null;render();await refresh();});$("studio-export").onclick=()=>studioMode("export");
 $("delete-project").onclick=()=>{if(!current)return;task(()=>removeProject(current.project.projectId,current.revision,current.project.title));};
 async function importFiles(files){if(!files.length||!current||busy)return;await task(async()=>{
  $("import-errors").replaceChildren();const project=current.project,metas=[],blobs=new Map();let archives=0;
  for(let i=0;i<files.length;i++){
   status("Prüfe Datei "+(i+1)+" / "+files.length+" …");
   const report=(label,e)=>{const li=document.createElement("li");li.textContent=label+": "+error(e);$("import-errors").append(li);};
   const inspect=async(file,label)=>{try{const {meta,blob}=await inspectMedia(file,project.projectId);metas.push(meta);blobs.set(meta.id,blob);}catch(e){report(label,e);}};
   try{
    if(await isZip(files[i])){archives++;
     const entries=await readZip(files[i]);if(!entries.length)throw Error("Archiv enthält keine Dateien.");
     for(const [j,entry] of entries.entries()){const label="Archiv "+(i+1)+", Eintrag "+(j+1);try{await inspect(await entry.extract(),label);}catch(e){report(label,e);}}
    }else await inspect(files[i],"Datei "+(i+1));
   }catch(e){report("Datei "+(i+1),e);}
  }
  if(metas.length){status("Speichere "+metas.length+" Originalmedien lokal …");try{await save({...project,media:[...project.media,...metas]},blobs);}catch(e){if(["QuotaExceededError","InvalidStateError"].includes(e.name))throw e;throw Error("Lokale Speicherung fehlgeschlagen: "+e.name+": "+e.message,{cause:e});}}
  status(archives?metas.length+" Medien aus "+files.length+" Eingabedateien lokal importiert.":metas.length+" von "+files.length+" Dateien lokal importiert.");
 });}
 // Precompute all selected 3D scenes before wall-clock playback; never infer during playback.
 // Saved projects keep frozen artifacts per immutable original; unadopted drafts stay in memory.
 async function prepareDepths(e,project,signal,{draft=false,only=null,force=false}={}){
  const scenes=project.scenes.filter(s=>s.enabled&&(sceneNeedsDepth(s)||(force&&only!==null&&s.id===only))&&(only===null||s.id===only));
  if(!scenes.length)return null;
  if(scenes.some(s=>s.motion.type==="parallax"&&s.layout.type!=="cover"))throw Error("Parallax benötigt Vollbild-Layout. Bitte Vollbild oder manuell eine 2D-Bewegung wählen.");
  const ids=[...new Set(scenes.map(s=>s.mediaRefs[0]))],loaded=new Map(project.media.map(m=>[m.id,m]));
  let calculated=0,reused=0;const qualities=new Set();
  for(let i=0;i<ids.length;i++){
   if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");
   const id=ids[i],m=loaded.get(id);let artifact=draft?draftDepth.get(id):null;
   if(!artifact)artifact=await getDepth(e.project.projectId,id,e.revision);
   if(artifact)reused++;
   else{
    status("Tiefenkarte "+(i+1)+" / "+ids.length+" · lokal vorbereiten …");
    const {inferDepth}=await import("./media/depth-client.js"),blob=await getOriginal(e.project.projectId,id,e.revision);
    artifact=await inferDepth(blob,m,{signal,progress:message=>status("Tiefenkarte "+(i+1)+" / "+ids.length+" · "+message)});
    if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");
    if(!draft)artifact=await storeDepth(e.project.projectId,id,e.revision,artifact);
    calculated++;
   }
   qualities.add(artifact.quality??"high");
   if(draft&&!draftDepth.has(id)){
    const used=[...draftDepth.values()].reduce((n,a)=>n+a.blob.size,0);
    if(used+artifact.blob.size>32*1024*1024)throw Error("Zu viele Tiefenkarten für ungespeicherte Vorschau. Entwurf übernehmen und Projekt vorbereiten.");
    draftDepth.set(id,artifact);
   }
  }
  $("depth-report").textContent=ids.length+" Tiefenkarten · "+calculated+" berechnet · "+reused+" wiederverwendet · Qualität "+[...qualities].map(depthQualityLabel).sort((a,b)=>a.localeCompare(b,"de")).join(" / ")+(draft?" (Entwurf noch ungespeichert).":".");
  return draft?id=>draftDepth.get(id):id=>getDepth(e.project.projectId,id,e.revision);
 }
 $("depth-prepare").onclick=()=>rendering(async signal=>{await prepareDepths(current,current.project,signal);status("Tiefenkarten lokal vorbereitet.");});
 $("depth-assess").onclick=()=>rendering(async signal=>{
  const e=current,s=e?.project.scenes.find(s=>s.id===sceneId),m=depthGuidanceEligible(e?.project,s);if(!m)throw Error("3D-Eignungsprüfung benötigt eine aktive Einzelfoto-Szene.");
  const alternative=recommend2DMotion(m);
  if(!webgl2Available()){depthGuidance={sceneId:s.id,mediaId:m.id,deviceAvailable:false,assessment:null,reason:"WebGL2 nicht verfügbar.",alternative};renderDepthGuidance();status("3D auf diesem Gerät nicht verfügbar. Szene unverändert.");return;}
  try{depthDimensions(m);}catch(err){depthGuidance={sceneId:s.id,mediaId:m.id,deviceAvailable:true,assessment:{rating:"unsuitable"},reason:String(err.message||err),alternative};renderDepthGuidance();status("Motiv für 3D nicht geeignet. Szene unverändert.");return;}
  const loader=await prepareDepths(e,e.project,signal,{only:s.id,force:true}),artifact=await loader(m.id),assessment=await assessDepthArtifact(artifact,m);
  depthGuidance={sceneId:s.id,mediaId:m.id,deviceAvailable:true,assessment,quality:artifact.quality??"high",reason:null,alternative};renderDepthGuidance();status("3D-Eignung lokal bewertet. Szene unverändert.");
 });
 $("depth-duration-apply").onclick=()=>{const frames=guidanceFrames();if(!frames)return;$("scene-frames").value=String(frames);$("scene-frames").dispatchEvent(new Event("input",{bubbles:true}));status("Empfohlene Dauer in den Editor übernommen. Noch nicht gespeichert.");};
 $("depth-2d").onclick=()=>{const s=current?.project.scenes.find(s=>s.id===sceneId),m=depthGuidanceEligible(current?.project,s);if(!m||!depthGuidance||depthGuidance.sceneId!==s.id||depthGuidance.mediaId!==m.id)return;if(!confirm("Empfohlene 2D-Bewegung in die Editorfelder übernehmen? Die Szene wird erst mit „Szeneneinstellungen speichern“ geändert."))return;const alt=depthGuidance.alternative,value=alt.type+":"+alt.direction;if(![...$("scene-motion").options].some(o=>o.value===value))throw Error("2D-Alternative ist in dieser Szene nicht verfügbar.");$("scene-motion").value=value;$("scene-intensity").value=String(alt.intensity*100);controls();renderDepthGuidance();status("2D-Alternative ausgewählt. Noch nicht gespeichert.");};
 $("depth-cancel").onclick=()=>controller?.abort();
 $("depth-view").onclick=()=>rendering(async signal=>{
  hideDepth();const e=current,s=e.project.scenes.find(s=>s.id===sceneId);if(!s)return;
  const loader=await prepareDepths(e,e.project,signal,{only:s.id}),m=e.project.media.find(m=>m.id===s.mediaRefs[0]),{depthCanvas}=await import("./engine/depth-artifact.js"),source=await depthCanvas(await loader(m.id),m);
  try{if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");const c=$("depth-preview");c.width=source.width;c.height=source.height;c.getContext("2d").drawImage(source,0,0);c.hidden=false;status("Tiefenkarte angezeigt.");}finally{source.width=1;source.height=1;}
 });
 async function snapshot(signal){const e=current,loadDepth=await prepareDepths(e,e.project,signal);return {project:e.project,canvas:$("preview"),loadOriginal:id=>getOriginal(e.project.projectId,id,e.revision),loadDepth};}
 function frameLabel(i,total){$("preview-frame").value=i;$("frame-label").textContent="Frame "+(i+1)+" / "+total;studioPlayhead(i,total);}
 async function rendering(fn){await task(async()=>{if(!current)return;positioning=false;positionMarker();controller=new AbortController();controls();try{await fn(controller.signal);}finally{controller=null;controls();}});}
 $("render-cancel").onclick=()=>controller?.abort();
 $("preview-show").onclick=()=>rendering(async signal=>{
  status("Vorschau wird erstellt …");const {createRenderer}=await import("./engine/render.js"),r=await createRenderer({...await snapshot(signal),signal});
  try{const i=Number($("preview-frame").value);await r.draw(i);$("preview-empty").hidden=true;guides();previewSeen=true;workflowState(current.project,r.timeline);frameLabel(i,r.timeline.totalFrames);showWarnings(r);$("preview-quality").textContent="Einzelbild und Export: Full HD.";status("Vorschau bereit.");}finally{await r.dispose();}
 });
 async function scrub(){if(busy||!current||!$("scrub-live").checked)return;scrubbing=true;try{await rendering(async signal=>{
  try{const {createRenderer}=await import("./engine/render.js"),r=await createRenderer({...await snapshot(signal),signal});try{let i;do{i=scrubWanted;await r.draw(i);if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");if(i===scrubWanted){$("preview-empty").hidden=true;guides();frameLabel(i,r.timeline.totalFrames);showWarnings(r);$("preview-quality").textContent="Einzelbild und Export: Full HD.";}}while(i!==scrubWanted);status("Direktvorschau bereit.");}finally{await r.dispose();}}finally{scrubbing=false;}
 });}finally{scrubbing=false;controls();}}
 $("preview-frame").oninput=()=>{positioning=false;positionMarker();scrubWanted=Number($("preview-frame").value);studioPlayhead(scrubWanted,compileTimeline(current.project).totalFrames);$("frame-label").textContent="Gewählt: Frame "+(scrubWanted+1);if(!$("scrub-live").checked||scrubbing||busy)return;clearTimeout(scrubTimer);scrubTimer=setTimeout(()=>void scrub(),120);};
 $("scrub-live").onchange=()=>{clearTimeout(scrubTimer);if($("scrub-live").checked){scrubWanted=Number($("preview-frame").value);scrubTimer=setTimeout(()=>void scrub(),120);}};
 $("scene-preview-play").onclick=()=>rendering(async signal=>{
  const t=compileTimeline(current.project),entry=t.entries.find(e=>e.sceneId===sceneId);if(!entry)throw Error("Nur aktive Szenen abspielen.");
  const {createRenderer}=await import("./engine/render.js"),options=await snapshot(signal);$("preview-empty").hidden=true;guides();
  await playAdaptive({canvas:options.canvas,create:async c=>{const r=await createRenderer({...options,canvas:c,signal,playback:true});return {draw:i=>r.draw(entry.startFrame+i),dispose:()=>r.dispose()};},totalFrames:entry.durationFrames,signal,onFrame:i=>frameLabel(entry.startFrame+i,t.totalFrames),onQuality:(w,h)=>$("preview-quality").textContent="Szenenvorschau: "+w+" × "+h+" (automatisch). Export: Full HD."});status("Stumme Szenenvorschau beendet.");
 });
 $("preview-play").onclick=()=>rendering(async signal=>{
  const {createRenderer}=await import("./engine/render.js"),options=await snapshot(signal);$("preview-empty").hidden=true;guides();
  await playAdaptive({canvas:options.canvas,create:c=>createRenderer({...options,canvas:c,signal,playback:true}),totalFrames:compileTimeline(options.project).totalFrames,signal,onFrame:frameLabel,onQuality:(w,h)=>$("preview-quality").textContent="Wiedergabe: "+w+" × "+h+" (automatisch). Export: Full HD."});previewSeen=true;workflowState(current.project,compileTimeline(current.project));status("Vorschau beendet.");
 });
 $("scenes-clear").onclick=()=>task(async()=>{if(!current||!confirm("Alle Szenen einschließlich Intro und Outro entfernen? Importierte Medien und Projektdaten bleiben erhalten. Rückgängig ist möglich."))return;await save(clearScenes(current.project));status("Alle Szenen entfernt. Medien bleiben erhalten.");});
 $("cover-frame").onclick=()=>task(async()=>{await save({...current.project,cover:{...current.project.cover,frame:Number($("preview-frame").value)}});status("Cover-Frame gespeichert.");});
 function filename(ext){const base=$("export-name").value.trim().replace(/\.(mp4|png|zip)$/i,"").replace(/[^a-zA-Z0-9_äöüÄÖÜß .-]/g,"_").replace(/^[. ]+|[. ]+$/g,"").slice(0,100);return (base||"sghnms-reel-"+current.project.template.id+"-"+new Date().toISOString().slice(0,10))+"."+ext;}
 function download(blob,name){if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl=URL.createObjectURL(blob);const a=$("export-download");a.href=downloadUrl;a.download=name;a.textContent="Herunterladen";a.title=name;a.hidden=false;}
 $("export-cover").onclick=()=>rendering(async signal=>{clearOutput();const {exportCover}=await import("./engine/export.js");const blob=await exportCover({...await snapshot(signal),signal});if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");download(blob,filename("png"));status("PNG-Cover bereit.");});
 async function video(kind,bundle=false){await rendering(async signal=>{
   clearOutput();
   const short=current.project.scenes.find(s=>{if(!s.enabled||s.dataView?.type!=="match-flow")return false;const flow=s.dataView.snapshot?.flow??current.project.dataSnapshot?.flow;return flow?.matchId===s.dataView.key&&s.durationFrames/FPS<minimumReadableFlowSeconds(flow);});
   if(short){const flow=short.dataView.snapshot?.flow??current.project.dataSnapshot?.flow;throw Error("Spielverlauf-Szene ist zu kurz ("+(short.durationFrames/FPS).toLocaleString("de-DE")+" s, mindestens "+minimumReadableFlowSeconds(flow).toLocaleString("de-DE")+" s). Bitte „Visualisierung bearbeiten“ und „Empfohlene Dauer übernehmen“ verwenden, dann die Datenszene speichern.");}
   const started=performance.now(),run={kind,status:"preparing",stage:"capability",quality:current.project.output.quality},totalFrames=compileTimeline(current.project).totalFrames;try{
  const {exportVideo,checkExportSupport,supportProblem}=await import("./engine/export.js");let tick=performance.now();run.capability=await checkExportSupport(current.project,kind);run.capabilityMs=Math.round(performance.now()-tick);if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");const problem=supportProblem(run.capability);if(problem)throw Error(problem);
  run.stage="depth";tick=performance.now();const options=await snapshot(signal);run.depthPreparationMs=Math.round(performance.now()-tick);run.stage="render";const blob=await exportVideo({...options,kind,signal,run,progress:(n,ms)=>{const total=totalFrames,remain=n?Math.max(0,(ms/n)*(total-n)/1000):0;status("Render "+n+" / "+total+" · "+Math.round(n/total*100)+" % · ca. "+Math.round(remain)+" s verbleibend");}});
  if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");if(bundle){run.stage="bundle";status("PNG-Cover und ZIP werden erstellt …");const {exportCover}=await import("./engine/export.js"),cover=await exportCover({...await snapshot(signal),signal});const name=filename("zip"),base=name.slice(0,-4),zip=await makeZip([{name:base+".mp4",blob},{name:base+".png",blob:cover}]);if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");download(zip,name);run.bundle={bytes:zip.size,entries:2};}else download(blob,filename("mp4"));$("design-warnings").textContent=run.warnings?.join(" · ")||"Keine Text- oder Auflösungswarnungen erkannt.";run.stage="complete";status(bundle?"MP4 und PNG als ZIP bereit.":"MP4 validiert und bereit.");
 }catch(e){run.status=signal.aborted?"cancelled":"failed";run.error=String(e?.message||e);throw e;}finally{run.wallMs=Math.round(performance.now()-started);$("export-report").textContent=JSON.stringify(run,null,2);}});}
 $("export-diagnostic").onclick=()=>{const report=exportDiagnostic(JSON.parse($("export-report").textContent)),url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),link=document.createElement("a");link.href=url;link.download="sghnms-reel-diagnose.json";link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};
 $("export-hevc").onclick=()=>video("hevc");$("export-avc").onclick=()=>video("avc");$("export-zip").onclick=()=>video(current.project.output.codecPreference,true);$("advanced-toggle").onclick=()=>setAdvanced(!advancedMode);
 $("files").onchange=()=>{const files=Array.from($("files").files);$("files").value="";void importFiles(files);};
 $("paste-zone").onpaste=e=>{if(busy||!current)return;const files=Array.from(e.clipboardData?.files||[]);if(files.length){e.preventDefault();void importFiles(files);}};
 const zone=$("drop-zone");zone.ondragover=e=>{e.preventDefault();if(!busy&&current)zone.classList.add("drag");};zone.ondragleave=()=>zone.classList.remove("drag");zone.ondrop=e=>{e.preventDefault();zone.classList.remove("drag");void importFiles(Array.from(e.dataTransfer.files));};
 $("locked").hidden=true;$("workspace").hidden=false;render();await task(async()=>{await refresh();status("Bereit. Projekte bleiben in diesem Browser.");});attachOffline({task,status,root,packVersion});dataDisplay({teams:true});void refreshData();
}
