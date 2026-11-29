// Shared JS ABI for the isolated native bridge. No callback-based display.
export const EXPECTED_VERSION=0x01170700;
export function decodePrimary(module,bytes){
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>32*1024*1024)throw Error("File size limit");
 let input=0,result=0,output=0;
 try{
  input=module._malloc(bytes.length);result=module._malloc(28);
  if(!input||!result)throw Error("WASM allocation failed");
  module.HEAPU8.set(bytes,input);
  const rc=module._reel_decode(input,bytes.length,result);
  const [ptr,width,height,count,stage,code,subcode]=module.HEAPU32.slice(result/4,result/4+7);
  output=ptr;
  if(rc!==0)throw Error("HEIC stage "+stage+" code "+code+" subcode "+subcode);
  const size=width*height*4;
  if(!output||!width||!height||width*height>16000000||!Number.isSafeInteger(size)||output+size>module.HEAPU8.length)throw Error("Invalid decoded plane");
  return {width,height,count,pixels:new Uint8ClampedArray(module.HEAPU8.slice(output,output+size))};
 }finally{if(output)module._free(output);if(result)module._free(result);if(input)module._free(input);}
}
