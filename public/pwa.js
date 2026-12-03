if ("serviceWorker" in navigator && window.isSecureContext) {
  const wasControlledOnLoad = Boolean(navigator.serviceWorker.controller);
  let reloadingForUpdate = false;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!wasControlledOnLoad || reloadingForUpdate) return;

    reloadingForUpdate = true;
    // The Reel editor handles its explicitly requested activation and reload itself.
    if (document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("reel-update-banner") && document.querySelector("#reel-editor-host").shadowRoot.getElementById("reel-update-now")?.disabled) return;
    window.location.reload();
  });

  let registration, checking=false;
  const flags=new URLSearchParams(location.search).getAll("reel");
  const reel=flags.length===1&&flags[0]==="true";
  function activateGraphics(){
    if(!reel&&navigator.onLine&&registration?.waiting)
      registration.waiting.postMessage({type:"graphics-update-activate"});
  }
  async function check(){
    if(checking||!navigator.onLine)return;
    checking=true;
    try{
      if(!registration){
        registration=await navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"});
        registration.addEventListener("updatefound",()=>{
          const candidate=registration.installing;
          candidate?.addEventListener("statechange",activateGraphics);
        });
      }
      activateGraphics();
      if(!registration.installing&&!registration.waiting)await registration.update();
      activateGraphics();
    }catch(error){console.warn("SGHNMS PWA: Update konnte nicht geprüft werden.",error);}
    finally{checking=false;}
  }
  window.addEventListener("load",check);
  window.addEventListener("focus",check);
  window.addEventListener("online",check);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")void check();});
  setInterval(()=>{if(document.visibilityState==="visible")void check();},60000);
}
