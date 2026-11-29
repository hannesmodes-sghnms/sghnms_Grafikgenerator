import {flagEnabled} from "../encoding/core.js";
import {reducedDimensions} from "../encoding/photo-core.js";
import {cropGeometry,activityProfile,cropPlan,panAt} from "./crop-core.js";
import {personPlan} from "./person-core.js";
if(flagEnabled(location.search))init();
function init(){
  const $=id=>document.getElementById(id);
  $("locked").hidden=true;$("lab").hidden=false;
  let image=null,plan=null,faces=[],report=null,busy=false,raf=0;
  const status=s=>$("status").textContent=s;
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;$("play").textContent="3-Sekunden-Schwenk abspielen";}
  function clear(){stop();image=null;plan=null;faces=[];report=null;$("results").hidden=true;for(const id of ["original","center","preview"]){const c=$(id);c.getContext("2d").clearRect(0,0,c.width,c.height);}status("Bereit");}
  function controls(){for(const id of ["photo","analyze","clear"])$(id).disabled=busy;}
  function cover(c,p){const ctx=c.getContext("2d",{alpha:false}),r=cropGeometry(image.width,image.height,p);ctx.drawImage(image,r.x,r.y,r.width,r.height,0,0,c.width,c.height);}
  function contain(c,blur){const ctx=c.getContext("2d",{alpha:false});ctx.fillStyle="#20385b";ctx.fillRect(0,0,c.width,c.height);if(blur){const r=cropGeometry(image.width,image.height,.5);ctx.save();ctx.filter="blur(22px)";ctx.drawImage(image,r.x,r.y,r.width,r.height,-20,-20,c.width+40,c.height+40);ctx.restore();}const scale=Math.min(c.width/image.width,c.height/image.height),w=image.width*scale,h=image.height*scale;ctx.drawImage(image,(c.width-w)/2,(c.height-h)/2,w,h);}
  function draw(){
    if(!image||!plan)return;
    const mode=$("mode").value,manual=Number($("position").value)/1000,phase=Number($("phase").value)/1000;
    const p=mode==="manual"?manual:mode==="pan"?panAt(plan.panStart,plan.panEnd,phase):plan.position;
    const full=mode==="contain"||mode==="blur";
    cover($("center"),.5);if(full)contain($("preview"),mode==="blur");else cover($("preview"),p);
    const c=$("original"),scale=Math.min(1,768/Math.max(image.width,image.height));c.width=Math.round(image.width*scale);c.height=Math.round(image.height*scale);
    const x=c.getContext("2d");x.drawImage(image,0,0,c.width,c.height);const sx=c.width/image.width,sy=c.height/image.height;
    x.lineWidth=2;x.strokeStyle="#37d46c";for(const f of faces)x.strokeRect(f.x*sx,f.y*sy,f.width*sx,f.height*sy);
    if(!full){const r=cropGeometry(image.width,image.height,p);x.strokeStyle="#cf3d48";x.lineWidth=3;x.strokeRect(r.x*sx,r.y*sy,r.width*sx,r.height*sy);}
    $("position").disabled=mode!=="manual";$("phase").disabled=mode!=="pan";$("play").disabled=mode!=="pan";
    report.selection={mode,position:p,phase,rating:$("rating").value};$("diagnostics").textContent=JSON.stringify(report,null,2);
  }
  $("photo").onchange=clear;$("clear").onclick=()=>{clear();$("photo").value="";};
  $("analyze").onclick=async()=>{
    if(busy)return;const f=$("photo").files[0];if(!f){status("Bitte Foto auswählen.");return;}clear();busy=true;controls();status("Analysiere Bild lokal …");const started=performance.now(),u=URL.createObjectURL(f);
    try{
      const img=new Image();img.src=u;await img.decode();
      const original={width:img.naturalWidth,height:img.naturalHeight};
      const dims=reducedDimensions(original.width,original.height);image=document.createElement("canvas");image.width=dims.width;image.height=dims.height;image.getContext("2d",{alpha:false}).drawImage(img,0,0,dims.width,dims.height);img.removeAttribute("src");
      const r=cropGeometry(image.width,image.height),axis=r.axis,fraction=axis==="x"?r.width/image.width:r.height/image.height;
      const c=document.createElement("canvas"),scale=Math.min(1,128/Math.max(image.width,image.height));c.width=Math.max(2,Math.round(image.width*scale));c.height=Math.max(2,Math.round(image.height*scale));
      const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(image,0,0,c.width,c.height);
      const profile=activityProfile(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,axis);
      const baseline=cropPlan(profile,fraction);
      let detector="yolox-nano",detected=[],timing=null;
      status("Lade lokale KI-Motivanalyse …");
      try{
        const {detectPersons}=await import("./person-client.js");
        const result=await detectPersons(image);detected=result.boxes;timing={loadMs:result.loadMs,inferenceMs:result.inferenceMs};
      }catch{detector="failed";}
      faces=detected.map(b=>({x:b.x*image.width,y:b.y*image.height,width:b.width*image.width,height:b.height*image.height}));
      plan=personPlan(detected,axis,fraction);
      report={test:"smart-crop-v2",userAgent:navigator.userAgent,original,texture:dims,analysis:{detector,personCount:detected.length,axis,...plan,timing,baseline:{position:baseline.position,centerMass:baseline.centerMass,smartMass:baseline.smartMass},ms:Math.round(performance.now()-started)}};
      $("mode").value=plan.recommendation==="cover"?"smart":"contain";$("position").value=String(Math.round(plan.position*1000));$("phase").value="0";$("rating").value="unrated";
      $("recommendation").textContent=detector==="failed"?"KI-Analyse nicht verfügbar. Ganzes Bild oder manuell korrigieren.":plan.reason==="no-person"?"Keine Person sicher erkannt. Ganzes Bild empfohlen.":plan.overflow?"Erkannte Personen passen nicht gleichzeitig ins Hochformat. Ganzes Bild oder Gruppen-Schwenk empfohlen.":"Personenbasierter Zuschnitt. Motiv und Bildränder visuell prüfen.";
      $("results").hidden=false;draw();status("Analyse abgeschlossen.");
    }catch(e){clear();status("Bild konnte nicht analysiert werden: "+String(e.message||e));}
    finally{URL.revokeObjectURL(u);busy=false;controls();}
  };
  $("mode").onchange=()=>{stop();$("rating").value="unrated";draw();};
  $("position").oninput=$("phase").oninput=()=>{stop();$("rating").value="unrated";draw();};
  $("rating").onchange=draw;
  $("play").onclick=()=>{if(raf){stop();return;}const start=performance.now();$("play").textContent="Schwenk stoppen";const tick=now=>{const t=Math.min(1,(now-start)/3000);$("phase").value=String(Math.round(t*1000));draw();if(t<1)raf=requestAnimationFrame(tick);else stop();};raf=requestAnimationFrame(tick);};
  $("report").onclick=()=>{if(!report)return;const u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="sghnms-smart-crop-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);};
  controls();
}
