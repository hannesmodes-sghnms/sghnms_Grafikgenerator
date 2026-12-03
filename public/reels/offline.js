const swUrl=new URL("../sw.js",import.meta.url).href,scope=new URL("../",import.meta.url).href;
const controller=()=>navigator.serviceWorker?.controller?.scriptURL===swUrl?navigator.serviceWorker.controller:null;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function request(type="reel-pack-status"){
 const c=controller();if(!c)return null;
 return new Promise((resolve,reject)=>{
  const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error("Offline-Status Zeitlimit."));},type==="reel-pack-provision"?120000:5000);
  channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();e.data?.error?reject(Error(e.data.error)):resolve(e.data);};
  c.postMessage({type},[channel.port2]);
 });
}
async function registration(){
 if(!navigator.serviceWorker)return null;
 const r=await navigator.serviceWorker.getRegistration(scope);
 return r?.scope===scope?r:null;
}
async function waitInstalled(worker){
 if(!worker)return;
 await new Promise((resolve,reject)=>{
  const done=()=>{clearTimeout(timer);worker.removeEventListener("statechange",check);};
  const check=()=>{if(["installed","activated","redundant"].includes(worker.state)){done();worker.state==="redundant"?reject(Error("Offline-Paket konnte nicht vollständig installiert werden.")):resolve();}};
  const timer=setTimeout(()=>{done();reject(Error("Offline-Bereitstellung Zeitlimit."));},120000);
  worker.addEventListener("statechange",check);check();
 });
}
export function attachOffline({task,status,root=document,packVersion}){
 const version=()=>packVersion;
 const text=root.getElementById("offline-state"),button=root.getElementById("offline-action");
 const banner=root.getElementById("reel-update-banner"),updateButton=root.getElementById("reel-update-now"),updateStatus=root.getElementById("reel-update-status");
 let watched=null,checking=0,activating=false;
 const notify=reg=>{banner.hidden=!(reg?.waiting&&reg.active);};
 function checkUpdates(){if(navigator.onLine)void registration().then(reg=>{watch(reg);if(reg&&!reg.waiting&&!reg.installing)return reg.update();}).catch(()=>{});}
 updateButton.onclick=()=>task(async()=>{
  const reg=await registration(),worker=reg?.waiting;
  if(!worker){await refresh();return;}
  if(!navigator.onLine){updateStatus.textContent="Bitte online gehen, um zu aktualisieren.";return;}
  if(!window.confirm("Reelgenerator jetzt aktualisieren? Gespeicherte Projekte bleiben erhalten. Nicht gespeicherte Eingaben gehen verloren."))return;
  activating=true;updateStatus.textContent="Aktualisierung wird aktiviert …";
  let timer,listener;
  try{
   await new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    listener=()=>resolve();
    navigator.serviceWorker.addEventListener("controllerchange",listener,{once:true});
    timer=setTimeout(()=>{channel.port1.close();reject(Error("Aktualisierung konnte nicht aktiviert werden. Bitte erneut versuchen."));},20000);
    channel.port1.onmessage=e=>{channel.port1.close();if(e.data?.error)reject(Error(e.data.error));};
    worker.postMessage({type:"reel-update-activate"},[channel.port2]);
   });
   try{sessionStorage.setItem("sghnms-reel-resume-update","1");}catch{}
   location.reload();
  }catch(e){updateStatus.textContent=String(e.message||e);activating=false;}
  finally{clearTimeout(timer);if(listener)navigator.serviceWorker.removeEventListener("controllerchange",listener);}
 });
 function watch(reg){
  if(!reg||watched===reg)return;watched=reg;
  const observe=w=>{if(w)w.addEventListener("statechange",()=>void refresh());};
  reg.addEventListener("updatefound",()=>{observe(reg.installing);void refresh();});observe(reg.installing);observe(reg.waiting);
 }
 async function refresh(){
  const ticket=++checking;
  try{
   if(!navigator.serviceWorker||!isSecureContext){if(ticket===checking)text.textContent="Offline-Bereitstellung in diesem Browser nicht verfügbar.";return;}
   if(version()==="development"){if(ticket===checking)text.textContent="Offline-Paket nicht gebaut. Online-Entwicklungsversion.";return;}
   const reg=await registration();watch(reg);const s=await request();
   if(ticket!==checking)return;
   notify(reg);
   if(reg?.waiting&&reg.active){text.textContent="Update bereit · oben manuell aktivieren.";button.textContent="Offline-Status prüfen";return;}
   if(s&&s.version!==version()){text.textContent="Versionswechsel · Reel-Seite neu öffnen, bevor Offlinebetrieb genutzt wird.";button.textContent="Offline-Status prüfen";return;}
   if(s?.complete){text.textContent="Offline-Paket vollständig · "+s.assets+" Ressourcen · "+(s.bytes/1048576).toFixed(2)+" MiB · "+s.version;button.textContent="Updates prüfen";return;}
   if(s?.provisioned){text.textContent="Offline-Paket unvollständig · online reparieren.";button.textContent="Offline-Paket reparieren";return;}
   text.textContent=reg?.installing?"Offline-Paket wird vorbereitet …":"Offline-Paket nicht bereitgestellt.";button.textContent="Offline-Paket bereitstellen";
  }catch(e){if(ticket===checking)text.textContent="Offline-Status nicht verfügbar: "+String(e.message||e);}
 }
 button.onclick=()=>task(async()=>{
  if(!navigator.serviceWorker||!isSecureContext||version()==="development")throw Error("Offline-Paket nicht verfügbar.");
  if(!navigator.onLine)throw Error("Offline-Ressourcen nur online bereitstellen oder aktualisieren.");
  status("Offline-Ressourcen werden geprüft …");
  let reg=await registration();
  if(!reg)reg=await navigator.serviceWorker.register(swUrl,{scope,updateViaCache:"none"});
  else if(!reg.installing&&!reg.waiting)await reg.update();
  watch(reg);await waitInstalled(reg.installing||reg.waiting);
  if(reg.waiting&&reg.active){await refresh();status("Update bereit. Über den Update-Hinweis aktivieren.");return;}
  for(let i=0;i<80;i++){
   const s=await request();
   if(s){
    if(s.version!==version()){await refresh();status("Offline-Version installiert. Bitte Reel-Seite neu öffnen.");return;}
    if(!s.complete)await request("reel-pack-provision");
    await refresh();status("Offline-Paket bereit.");return;
   }
   await delay(250);
  }
  await refresh();status("Bitte Reel-Seite neu öffnen, um die installierte Version zu aktivieren.");
 });
 root.getElementById("offline-persist").onclick=()=>task(async()=>{
  if(!navigator.storage?.persist)throw Error("Dauerhafter Speicher nicht verfügbar.");
  status(await navigator.storage.persist()?"Dauerhafter Speicher gewährt.":"Browser hat dauerhaften Speicher nicht gewährt. Lokale Projekte können durch den Browser entfernt werden.");
 });
 navigator.serviceWorker?.addEventListener("controllerchange",()=>{if(!activating)void refresh();});void refresh();
 window.addEventListener("focus",checkUpdates);window.addEventListener("online",checkUpdates);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")checkUpdates();});
 setInterval(()=>{if(document.visibilityState==="visible")checkUpdates();},60000);
 // The shared registration is updated on root navigation by pwa.js; direct Reel entry also checks it.
 if(navigator.onLine)void registration().then(reg=>{if(reg&&!reg.waiting&&!reg.installing)return reg.update();}).catch(()=>{});
}
