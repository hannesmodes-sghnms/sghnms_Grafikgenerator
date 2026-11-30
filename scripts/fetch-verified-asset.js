// Build-time downloads only. Retry transient transport/HTTP failures, not integrity failures.
import {createHash} from "node:crypto";
import {setTimeout as sleep} from "node:timers/promises";
export async function fetchVerifiedAsset(url,expectedHash,{fetcher=fetch,wait=sleep,attempts=3,timeoutMs=60000,log=console.warn}={}){
 for(let attempt=1;attempt<=attempts;attempt++){
  let bytes,reason;
  try{
   const response=await fetcher(url,{signal:AbortSignal.timeout(timeoutMs)});
   if(!response.ok){
    if(![408,429].includes(response.status)&&!(response.status>=500&&response.status<=599))throw Object.assign(Error("Asset "+url+": HTTP "+response.status),{permanent:true});
    reason="HTTP "+response.status;
   }else bytes=Buffer.from(await response.arrayBuffer());
  }catch(error){
   if(error.permanent)throw error;
   if(!(error instanceof TypeError)&&!["TimeoutError","AbortError"].includes(error.name))throw error;
   reason=error.message+(error.cause?.code?" ("+error.cause.code+")":"");
  }
  if(bytes){
   if(!bytes.length||expectedHash&&createHash("sha256").update(bytes).digest("hex")!==expectedHash)throw Error("Asset integrity mismatch: "+url);
   return bytes;
  }
  if(attempt===attempts)throw Error("Asset "+url+" failed after "+attempts+" attempts: "+reason);
  log("Asset "+url+" attempt "+attempt+"/"+attempts+" failed: "+reason+"; retrying");
  await wait(1000*2**(attempt-1));
 }
}
