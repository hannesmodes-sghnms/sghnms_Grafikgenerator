export const WIDTH=1080, HEIGHT=1920, FPS=30, SECONDS=15, FRAMES=FPS*SECONDS;
export const CODECS={
  hevc:{prefixes:["hvc1","hev1"],configs:["hvc1.1.6.L120.B0","hvc1.1.6.L123.B0","hev1.1.6.L120.B0"],bitrate:5000000},
  avc:{prefixes:["avc1","avc3"],configs:["avc1.640028","avc1.4d4028","avc1.420028","avc1.640033"],bitrate:8000000}
};
export const frameTime=i=>Math.round(i*1000000/FPS);
export function flagEnabled(search){const v=new URLSearchParams(search).getAll("reel");return v.length===1&&v[0]==="true";}
// Minimal ISO BMFF sample-entry inspection, not a full container validator.
export function inspectMp4(buffer){
  const v=new DataView(buffer);
  const ascii=(p,n)=>Array.from({length:n},(_,i)=>String.fromCharCode(v.getUint8(p+i))).join("");
  function boxes(begin,end){
    const out=[];
    for(let p=begin;p<end;){
      if(p+8>end)throw Error("Truncated MP4 header");
      let size=v.getUint32(p), h=8;const type=ascii(p+4,4);
      if(size===1){if(p+16>end)throw Error("Truncated extended box");size=Number(v.getBigUint64(p+8));h=16;}
      if(size===0)size=end-p;
      if(!Number.isSafeInteger(size)||size<h||p+size>end)throw Error("Invalid MP4 box "+type);
      out.push({type,start:p+h,end:p+size});p+=size;
    }
    return out;
  }
  const top=boxes(0,v.byteLength);
  if(!top.some(b=>b.type==="ftyp")||!top.some(b=>b.type==="moov")||!top.some(b=>b.type==="mdat"))throw Error("Missing ftyp, moov or mdat");
  const entries=[];
  function walk(list,depth=0){
    if(depth>8)throw Error("Excessive nesting");
    for(const b of list){
      if(["moov","trak","mdia","minf","stbl"].includes(b.type))walk(boxes(b.start,b.end),depth+1);
      if(b.type==="stsd"){
        if(b.start+8>b.end)throw Error("Truncated stsd");
        const e=boxes(b.start+8,b.end);
        if(e.length!==v.getUint32(b.start+4))throw Error("Invalid sample-entry count");
        entries.push(...e.map(x=>x.type));
      }
    }
  }
  walk(top);
  return {container:"mp4",sampleEntries:entries,videoCodecs:entries.filter(x=>["hvc1","hev1","avc1","avc3","vp09","av01"].includes(x)),fragmented:top.some(x=>x.type==="moof")};
}
