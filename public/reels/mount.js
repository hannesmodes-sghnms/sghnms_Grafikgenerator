// Same document, same origin and project DB; scoped DOM/CSS, no iframe or second PWA.
import {start} from "./app.js";
const base=new URL("./",import.meta.url);
export async function mount(host,{page=false}={}){
 if(!host||host.shadowRoot)throw Error("Reel-Editor bereits eingebunden.");
 if(page)host.dataset.pageMode="true";
 const response=await fetch(new URL("index.html",base),{cache:"no-store",credentials:"same-origin"});
 if(!response.ok||response.redirected)throw Error("Reel-Oberfläche nicht verfügbar.");
 const doc=new DOMParser().parseFromString(await response.text(),"text/html"),workspace=doc.querySelector("#reel-app"),version=doc.querySelector('meta[name="reel-app-pack"]')?.content;
 if(!workspace||!version)throw Error("Reel-Oberfläche unvollständig.");
 const shadow=host.attachShadow({mode:"open"}),style=document.createElement("link");style.rel="stylesheet";style.href=new URL("app.css",base).href;
 const loaded=new Promise((resolve,reject)=>{style.onload=resolve;style.onerror=()=>reject(Error("Reel-Styles nicht verfügbar."));});
 const main=document.importNode(workspace,true);main.querySelector("header nav")?.remove();main.querySelector("#locked")?.replaceChildren(document.createTextNode("Reel-Editor wird geladen …"));
 shadow.append(style,main);await loaded;await start({root:shadow,packVersion:version});return shadow;
}
