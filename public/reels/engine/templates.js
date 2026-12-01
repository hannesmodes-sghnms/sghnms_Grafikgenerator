// Deterministic, versioned scene planning only. No decoding, external data, or pixel analysis.
import {normalizeProject,createScene,createDataScene,MAX_FRAMES,FPS,TEMPLATE_IDS} from "./project.js";
import {defaultDataView} from "./data-motion.js";
const freeze=Object.freeze;
const profile=(id,label,photoFrames,videoFrames,group,motion,layout,intensity)=>freeze({id,label,version:1,photoFrames,videoFrames,group,motion:freeze(motion.map(x=>freeze(x))),layout,intensity});
export const TEMPLATE_PROFILES=freeze({
 "dynamic-sports":profile("dynamic-sports","Dynamic Sports",48,75,1,[["zoom","in"],["pan","left-to-right"],["zoom","out"],["pan","right-to-left"]],"cover",.9),
 "documentary":profile("documentary","Documentary",120,150,1,[["pan","left-to-right"],["zoom","in"],["pan","right-to-left"],["none","none"]],"contain",.35),
 "photo-collage":profile("photo-collage","Photo Collage",90,90,3,[["zoom","in"],["zoom","out"],["pan","up"],["pan","down"]],"cover",.55),
 "cinematic-parallax":profile("cinematic-parallax","Cinematic Parallax",150,120,1,[["parallax","slide"],["parallax","crane"],["parallax","dolly"]],"cover",.65),
 "editorial":profile("editorial","Editorial",105,120,1,[["pan","up"],["zoom","out"],["none","none"]],"cover",.35),
 "product-showcase":profile("product-showcase","Product Showcase",84,90,1,[["zoom","in"],["zoom","out"],["pan","left-to-right"]],"contain",.45),
 "data-motion":profile("data-motion","Data Motion",180,120,1,[["none","none"]],"contain",0)
});
const V2=freeze(Object.fromEntries(Object.entries(TEMPLATE_PROFILES).map(([id,cfg])=>[id,freeze({...cfg,version:2})])));
export function templateProfile(id,version=1){
 if(!TEMPLATE_IDS.includes(id)||![1,2].includes(version))throw Error("Unbekannte Template-Version.");
 return (version===1?TEMPLATE_PROFILES:V2)[id];
}
function random(seed){
 let x=seed>>>0;
 return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
}
function groupMedia(media,max){
 const groups=[];
 for(const m of media){
  const last=groups.at(-1);
  if(m.kind==="image"&&last&&last.every(x=>x.kind==="image")&&last.length<max)last.push(m);
  else groups.push([m]);
 }
 return groups;
}
// Weighted integer apportionment, bounded by actual source duration. The
// lower bound of 1 frame is technical only; reject targets below editorial
// minimum instead of silently turning an entire sequence into single frames.
function allocate(groups,desired,target,minimumTotal=FPS){
 const min=groups.map(g=>g[0].kind==="video"?Math.min(15,g[0].sourceFrames):15);
 const max=groups.map(g=>g[0].kind==="video"?Math.min(MAX_FRAMES,g[0].sourceFrames):MAX_FRAMES);
 const low=min.reduce((a,b)=>a+b,0),high=max.reduce((a,b)=>a+b,0);
 if(!Number.isSafeInteger(target)||target<Math.max(minimumTotal,low)||target>Math.min(MAX_FRAMES,high))throw Error("Zieldauer mit allen Medien nicht erreichbar. Bitte Dauer oder Medienauswahl ändern.");
 const frames=[...min];let remaining=target-low;
 // Greedy proportional allocation by lowest relative fulfillment; max 2700 iterations,
 // stable tie-break by source order, no floating remainder or frame loss.
 while(remaining>0){
  let best=-1,score=Infinity;
  for(let i=0;i<frames.length;i++)if(frames[i]<max[i]){
   const ratio=(frames[i]+1)/desired[i];
   if(ratio<score){score=ratio;best=i;}
  }
  if(best<0)throw Error("Zieldauer nicht erreichbar.");
  frames[best]++;remaining--;
 }
 return frames;
}
export function recommendFrames(raw){
 const p=normalizeProject(raw),cfg=templateProfile(p.template.id,p.template.version),groups=groupMedia(p.media,cfg.group);
 if(cfg.id==="data-motion"){if(!p.dataSnapshot)throw Error("Bitte zuerst einen Datenstand einfrieren.");const mediaFrames=p.media.length?recommendFrames({...p,template:{id:"documentary",version:p.template.version}}):0;return Math.min(MAX_FRAMES,180+mediaFrames);}
 if(!groups.length)throw Error("Bitte zuerst Medien importieren.");
 const desired=groups.map(g=>g[0].kind==="video"?Math.min(cfg.videoFrames,g[0].sourceFrames):cfg.photoFrames);
 const sum=desired.reduce((a,b)=>a+b,0),capacity=groups.reduce((n,g)=>n+(g[0].kind==="video"?Math.min(MAX_FRAMES,g[0].sourceFrames):MAX_FRAMES),0);
 return Math.min(MAX_FRAMES,capacity,Math.max(FPS,sum));
}
// Never overwrite existing scene plans, including disabled/locked/edited scenes.
// Next draft workflow will present candidates before explicit application.
export function planTemplate(raw,{targetFrames=null,minimumTotal=FPS}={}){
 const p=normalizeProject(raw);
 if(p.scenes.length)throw Error("Bestehende Szenen werden nicht automatisch überschrieben.");
 if(p.timingMode!=="flexible")throw Error("Neue Entwürfe benötigen ein flexibles Ausgangsprojekt.");
 const cfg=templateProfile(p.template.id,p.template.version),groups=groupMedia(p.media,cfg.group);
 if(cfg.id==="data-motion"){
  if(!p.dataSnapshot)throw Error("Bitte zuerst einen Datenstand einfrieren.");
  const target=targetFrames??recommendFrames(p),mediaMin=p.media.reduce((n,m)=>n+(m.kind==="video"?Math.min(15,m.sourceFrames):15),0),mediaMax=p.media.reduce((n,m)=>n+(m.kind==="video"?Math.min(MAX_FRAMES,m.sourceFrames):MAX_FRAMES),0);
  const minMedia=mediaMin;
  if(!Number.isSafeInteger(target)||target<Math.max(FPS,minMedia+15)||target>MAX_FRAMES)throw Error("Zieldauer mit Datenszene und allen Medien nicht erreichbar.");
  const dataFrames=p.media.length?Math.max(15,target-mediaMax,Math.min(180,Math.floor(target*.45),target-minMedia)):target;
  const data=createDataScene({sceneId:"data-1",dataView:defaultDataView(p.dataSnapshot,p.seed),durationFrames:dataFrames});
  const photos=p.media.length?planTemplate({...p,template:{id:"documentary",version:cfg.version}},{targetFrames:target-dataFrames,minimumTotal:1}).project.scenes:[];
  const project=normalizeProject({...p,scenes:[data,...photos],cover:{type:"frame",frame:0}});
  return {project,templateVersion:cfg.version,recommendedFrames:recommendFrames(p),totalFrames:target,requiresDepth:false,mediaCount:p.media.length};
 }
 if(!groups.length)throw Error("Bitte zuerst Medien importieren.");
 if(cfg.id==="cinematic-parallax"&&!p.media.some(m=>m.kind==="image"))throw Error("Cinematic Parallax benötigt mindestens ein Foto.");
 const desired=groups.map(g=>g[0].kind==="video"?Math.min(cfg.videoFrames,g[0].sourceFrames):cfg.photoFrames),target=targetFrames??recommendFrames(p);
 const durations=allocate(groups,desired,target,minimumTotal),next=random(p.seed),offset=Math.floor(next()*cfg.motion.length);
 const scenes=groups.map((g,i)=>{
  const m=g[0],video=m.kind==="video",durationFrames=durations[i],s=createScene({sceneId:"tpl-"+(i+1),mediaId:m.id,durationFrames,trim:video?{startFrame:0,endFrameExclusive:durationFrames}:null});
  // Video stays native, without synthetic parallax or animated crop.
  const [type,direction]=video?["none","none"]:cfg.version>=2&&g.length>1?["split",(offset+i)%2?"open":"close"]:cfg.motion[(offset+i)%cfg.motion.length];
  const layout=g.length>1?"collage":video||cfg.id==="documentary"?"contain":cfg.layout;
  // Only default to styled transitions between still-image groups, not across native clips.
  const next=groups[i+1],stillPair=!video&&next?.[0].kind==="image";
  const transition=cfg.version>=2&&stillPair?({"dynamic-sports":i%2?"motion-blur":"cut",documentary:"crossfade","photo-collage":"crossfade","cinematic-parallax":"crossfade",editorial:"crossfade","product-showcase":"motion-blur"})[cfg.id]:"cut";
  const creative=!video&&cfg.id==="editorial"?{composition:"editorial",mask:"reveal"}:!video&&cfg.id==="product-showcase"?{composition:"product",mask:"rounded",motionBlur:true}:{};
  return {...s,mediaRefs:g.map(m=>m.id),layout:{type:layout,focusX:.5,focusY:.5,...creative},motion:{type,direction,intensity:type==="none"?0:cfg.intensity},transitionOut:{type:transition}};
 });
 const project=normalizeProject({...p,scenes,cover:{type:"frame",frame:0}});
 return {project,templateVersion:cfg.version,recommendedFrames:recommendFrames(p),totalFrames:target,requiresDepth:scenes.some(s=>s.motion.type==="parallax"),mediaCount:p.media.length};
}
