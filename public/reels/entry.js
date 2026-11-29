const flags=new URLSearchParams(location.search).getAll("reel");
if(flags.length===1&&flags[0]==="true"){
 const manifest=document.createElement("link");manifest.rel="manifest";manifest.href="../manifest.json";document.head.append(manifest);
 const css=document.createElement("link");css.rel="stylesheet";css.href="./app.css";document.head.append(css);
 import("./app.js").then(m=>m.start()).catch(()=>{document.getElementById("locked").textContent="Reelgenerator konnte nicht geladen werden.";});
}
