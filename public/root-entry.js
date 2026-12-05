const flags=new URLSearchParams(location.search).getAll("reel");
const reelMode=flags.length===1&&flags[0]==="true";

function installReelRootStyles(){
 const style=document.createElement("style");
 style.dataset.reelRoot="true";
 style.textContent=`
html.reel-root,html.reel-root body{min-height:100%;margin:0;background:#0b111a}
body.reel-root{overflow-x:hidden}
body.reel-root main.page{width:100%;max-width:none;min-height:100dvh;margin:0;padding:0}
body.reel-root .reel-root-host{display:block;width:100%;min-height:100dvh}
@media(min-width:1021px){
 html.reel-root,html.reel-root body{width:100%;height:100%;min-height:0;overflow:hidden}
 body.reel-root main.page{height:100dvh;min-height:0;overflow:hidden}
 body.reel-root .reel-root-host{height:100dvh;min-height:0;overflow:hidden}
}
body.reel-root #reel-root-status{position:fixed;inset:auto 16px 16px 16px;z-index:20;margin:0;padding:10px 12px;border:1px solid #3a495e;border-radius:8px;background:#111a27;color:#e8eef8;font:600 14px/1.4 system-ui,sans-serif}
`;
 document.head.append(style);
}

async function startReelRoot(){
 installReelRootStyles();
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

