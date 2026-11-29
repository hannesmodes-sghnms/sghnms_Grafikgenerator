export const DURATIONS=[15,30,60,90];
export const W=1080,H=1920,FPS=30;
export const ZONES={
 reel:{x:65,y:269,w:950,h:979,label:"Konservative Reels-Anzeigen-Safe-Zone"},
 story:{x:65,y:269,w:950,h:1267,label:"Story-Testreserve (eigene Annahme)"},
 feed:{x:0,y:285,w:1080,h:1350,label:"4:5 mittiger Feed-Testzuschnitt"},
 profile:{x:0,y:240,w:1080,h:1440,label:"3:4 mittiger Profil-Testzuschnitt"},
 square:{x:0,y:420,w:1080,h:1080,label:"1:1 mittiger Alternativzuschnitt"}
};
export function within(box,zone){return box.x>=zone.x&&box.y>=zone.y&&box.x+box.w<=zone.x+zone.w&&box.y+box.h<=zone.y+zone.h;}
export function frameState(i,seconds){
 if(!DURATIONS.includes(seconds)||!Number.isInteger(i)||i<0||i>=seconds*FPS)throw Error("Invalid reference frame");
 const time=i/FPS,scene=Math.floor(time/5),phase=(i%150)/149;
 return {time,scene,phase,seconds,frame:i,frames:seconds*FPS};
}
export function containerFlags(buffer){
 const v=new DataView(buffer);
 let moov=-1,mdat=-1,editList=false;
 const containers=new Set(["moov","trak","edts"]);
 function walk(start,end,depth){
  if(depth>4)throw Error("Unexpected nesting");
  for(let p=start;p<end;){
   if(p+8>end)throw Error("Truncated MP4");
   let size=v.getUint32(p),header=8;const type=String.fromCharCode(...new Uint8Array(buffer,p+4,4));
   if(size===1){if(p+16>end)throw Error("Truncated extended header");size=Number(v.getBigUint64(p+8));header=16;}
   if(size===0)size=end-p;
   if(!Number.isSafeInteger(size)||size<header||p+size>end)throw Error("Invalid MP4 box");
   if(depth===0&&type==="moov")moov=p;
   if(depth===0&&type==="mdat"&&mdat<0)mdat=p;
   if(type==="elst")editList=true;
   if(containers.has(type))walk(p+header,p+size,depth+1);
   p+=size;
  }
 }
 walk(0,v.byteLength,0);
 return {moovBeforeMdat:moov>=0&&mdat>=0&&moov<mdat,editList};
}
