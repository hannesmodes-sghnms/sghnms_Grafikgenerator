// Identify a bounded ISO BMFF file-type header without retaining filenames.
export function fileBrands(buffer){
  const v=new DataView(buffer);
  const ascii=(p,n)=>String.fromCharCode(...new Uint8Array(buffer,p,n));
  for(let p=0;p+8<=v.byteLength;){
    let size=v.getUint32(p),header=8;
    const type=ascii(p+4,4);
    if(size===1){if(p+16>v.byteLength)return null;size=Number(v.getBigUint64(p+8));header=16;}
    if(!Number.isSafeInteger(size)||size<header||p+size>v.byteLength)return null;
    if(type==="ftyp"){
      if(size<header+8)return null;
      const major=ascii(p+header,4),compatible=[];
      for(let q=p+header+8;q+4<=p+size;q+=4)compatible.push(ascii(q,4));
      return {major,compatible};
    }
    p+=size;
  }
  return null;
}
export function identifyFile(brands,extension){
  const all=brands?[brands.major,...brands.compatible]:[];
  if(all.some(b=>["heic","heix","hevc","hevx","heim","heis","hevm","hevs"].includes(b)))return "HEIC/HEIF (HEVC)";
  if(all.some(b=>["avif","avis"].includes(b)))return "AVIF";
  if(all.some(b=>["mif1","msf1"].includes(b)))return "HEIF";
  if(all.includes("qt  "))return "QuickTime/MOV";
  if(brands)return "ISO BMFF";
  return extension?extension.toUpperCase()+" (Dateiendung, nicht verifiziert)":"Unbekannt";
}
export function sampleTimes(first,end){
  if(!Number.isFinite(first)||!Number.isFinite(end)||end<=first)throw Error("Invalid track range");
  return [first,first+(end-first)*.5,first+(end-first)*.9];
}
