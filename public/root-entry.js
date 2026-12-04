const flags=new URLSearchParams(location.search).getAll("reel");
const reelMode=flags.length===1&&flags[0]==="true";

async function startReelRoot(){
 document.documentElement.classList.add("reel-root");
 document.body.classList.add("reel-root");
 document.title="SGHNMS Reel Studio";
 const theme=document.querySelector('meta[name="theme-color"]');
 if(theme)theme.content="#0b111a";
 const main=document.querySelector("main.page");
 main.replaceChildren();
 const host=document.createElement("div");
 host.id="reel-editor-host";
 host.className="reel-root-host";
 host.dataset.pageMode="true";
 const status=document.createElement("p");
 status.id="reel-root-status";
 status.setAttribute("role","status");
 status.textContent="Reel Studio wird geladen …";
 main.append(host,status);
 try{
  const {mount}=await import("./reels/mount.js");
  await mount(host,{page:true});
  status.remove();
 }catch(error){
  console.error(error);
  status.textContent="Reel Studio konnte nicht geladen werden. Online neu öffnen oder erneut versuchen.";
 }
}

async function startGraphics(){
 await import("./app.js");
 await import("./story-format.js");
}

if(reelMode)await startReelRoot();
else await startGraphics();

await import("./pwa.js");
