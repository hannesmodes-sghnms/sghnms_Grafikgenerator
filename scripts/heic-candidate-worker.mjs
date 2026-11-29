import createLibheif from "./decoder.mjs";
const libheif=await createLibheif();
self.onmessage=async e=>{
 const started=performance.now();let images=[],decoder=null;
 try{
  const bytes=new Uint8Array(e.data);
  if(!bytes.length||bytes.length>32*1024*1024)throw Error("File size limit");
  decoder=new libheif.HeifDecoder();images=decoder.decode(bytes);
  const primary=images.find(x=>x.is_primary());
  if(!primary)throw Error("Primary image missing");
  const width=primary.get_width(),height=primary.get_height();
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>16000000)throw Error("Image pixel limit");
  const pixels=new Uint8ClampedArray(width*height*4);
  await new Promise((resolve,reject)=>primary.display({data:pixels,width,height},r=>r?resolve():reject(Error("HEIC display failed"))));
  self.postMessage({width,height,count:images.length,ms:performance.now()-started,pixels},[pixels.buffer]);
 }catch(error){self.postMessage({error:String(error.message||error)});}
 finally{for(const image of images)image.free();if(decoder?.decoder)libheif.heif_context_free(decoder.decoder);}
};
