import http from "node:http";
import fs from "node:fs/promises";
import {createReadStream} from "node:fs";
import path from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".wasm":"application/wasm",".onnx":"application/octet-stream",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".ttf":"font/ttf",".otf":"font/otf",".woff2":"font/woff2",".txt":"text/plain; charset=utf-8",".md":"text/plain; charset=utf-8"};
export async function createAcceptanceServer(){
 const root=await fs.realpath(path.join(repo,"dist"));
 const offline=path.join(root,"reel-poc","offline");
 const pack=JSON.parse(await fs.readFile(path.join(offline,"pack.json"),"utf8"));
 const worker=await fs.readFile(path.join(offline,"sw.js"),"utf8");
 if(!pack.version||!worker.includes(JSON.stringify(pack))||!pack.assets.some(x=>x.path==="reference.html"))throw Error("Run npm run prepare:static and npm run prepare:pages on this branch first.");
 // Do not accidentally serve an unauthorized HEIC decoder from a stale or modified build.
 try{await fs.access(path.join(root,"vendor","reel-heic"));throw Error("HEIC decoder present: distribution not cleared.");}catch(e){if(e.code!=="ENOENT")throw e;}
 return http.createServer(async(req,res)=>{
  res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
  const fail=(status,message)=>{res.statusCode=status;res.setHeader("Content-Type","text/plain; charset=utf-8");res.end(req.method==="HEAD"?undefined:message);};
  if(!["GET","HEAD"].includes(req.method)){res.setHeader("Allow","GET, HEAD");return fail(405,"Read only");}
  try{
   const url=new URL(req.url,"http://localhost"),pathname=decodeURIComponent(url.pathname);
   if(pathname.includes("\\")||pathname.includes("\0"))return fail(400,"Bad path");
   const inside=f=>f===root||f.startsWith(root+path.sep);
   let file=path.resolve(root,"."+pathname);if(!inside(file))return fail(403,"Forbidden");
   file=await fs.realpath(file);if(!inside(file))return fail(403,"Forbidden");
   let st=await fs.stat(file);
   if(st.isDirectory()){if(!url.pathname.endsWith("/")){res.statusCode=308;res.setHeader("Location",url.pathname+"/"+url.search);return res.end();}file=await fs.realpath(path.join(file,"index.html"));if(!inside(file))return fail(403,"Forbidden");st=await fs.stat(file);}
   if(!st.isFile())return fail(404,"Not found");
   res.setHeader("Content-Type",mime[path.extname(file).toLowerCase()]||"application/octet-stream");res.setHeader("Content-Length",st.size);
   if(req.method==="HEAD")return res.end();
   const stream=createReadStream(file);stream.on("error",()=>res.destroy());stream.pipe(res);
  }catch(e){return fail(e instanceof URIError?400:e.code==="ENOENT"||e.code==="ENOTDIR"?404:500,"File unavailable");}
 });
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const host=process.env.HOST||(process.env.CODESPACES==="true"?"0.0.0.0":"127.0.0.1"),port=Number(process.env.PORT||3000);
 if(!Number.isInteger(port)||port<0||port>65535)throw Error("Invalid PORT");
 const server=await createAcceptanceServer();server.listen(port,host,()=>console.log("Acceptance static server: http://"+host+":"+server.address().port+"/reel-poc/offline/?reel=true"));
}
