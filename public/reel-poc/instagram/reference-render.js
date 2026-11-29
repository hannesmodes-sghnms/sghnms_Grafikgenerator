import {frameState,ZONES,W,H,syncActive} from "./reference-core.js";
import {drawEdo} from "../shared/edo.js";
export function drawReference(canvas,i,seconds,cover=false,audio=false){
 const s=frameState(i,seconds),c=canvas.getContext("2d",{alpha:false});
 c.save();c.scale(canvas.width/W,canvas.height/H);
 c.fillStyle="#20385b";c.fillRect(0,0,W,H);
 // The AAC timing fixture deliberately avoids high-motion full-frame complexity.
 // Keep the silent visual/cover stress reference unchanged.
 if(!audio||cover){
 const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,"#10263d");g.addColorStop(1,s.scene%2?"#4a263b":"#294c75");
 c.fillStyle=g;c.fillRect(0,0,W,H);
 // Reproducible animated geometry, not an actual sports workload.
 for(let j=0;j<20;j++){const y=(j*110+s.time*140)%2200-140;c.fillStyle=j%3===0?"#cf3d48":"#ffffff12";c.fillRect(0,y,1080,9);}
 for(let j=0;j<24;j++){const x=540+Math.sin(j*.7+s.time*1.7)*490,y=960+Math.cos(j*.8+s.time*1.2)*850;c.fillStyle=j%2?"#cf3d48aa":"#ffffff24";c.beginPath();c.arc(x,y,18+j*2,0,Math.PI*2);c.fill();}
 }else{
  c.fillStyle=s.scene%2?"#24334c":"#20385b";c.fillRect(0,0,W,H);
  c.fillStyle="#cf3d48";c.fillRect(0,1800,Math.round(W*(i+1)/s.frames),12);
 }
 c.fillStyle="#152d4b";c.fillRect(100,480,880,730);
 c.fillStyle="#cf3d48";c.fillRect(100,480,880,12);
 const label=(t,y,size,color="#ffffff")=>{c.font="700 "+size+"px Arial,sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillStyle=color;c.fillText(t,540,y,820);};
 label("SG HANDBALL NEUMÜNSTER",575,38);
 drawEdo(c,cover?"REFERENZ-COVER":"REFERENZ-REEL",540,690,65,820);
 label(seconds+" SEKUNDEN",820,86);
 label(cover?"9:16 · 30 FPS":"SZENE "+String(s.scene+1).padStart(2,"0"),980,48);
 label(cover?"TECHNISCHER TEST":"FRAME "+String(i+1).padStart(4,"0")+" / "+s.frames,1100,36);
 c.fillStyle="#ffffff33";c.fillRect(140,1160,800,12);c.fillStyle="#cf3d48";c.fillRect(140,1160,800*(cover?1:(i+1)/s.frames),12);
 if(audio&&!cover){c.fillStyle=syncActive(i)?"#ffffff":"#000000";c.fillRect(470,868,140,80);}
 c.restore();
}
export function drawOverlay(canvas,zoneName){
 const ctx=canvas.getContext("2d");ctx.clearRect(0,0,canvas.width,canvas.height);
 if(!zoneName)return;const z=ZONES[zoneName];if(!z)return;
 ctx.save();ctx.scale(canvas.width/W,canvas.height/H);
 ctx.fillStyle="rgba(0,0,0,.43)";
 ctx.fillRect(0,0,W,z.y);ctx.fillRect(0,z.y+z.h,W,H-z.y-z.h);ctx.fillRect(0,z.y,z.x,z.h);ctx.fillRect(z.x+z.w,z.y,W-z.x-z.w,z.h);
 ctx.strokeStyle="#39df85";ctx.lineWidth=7;ctx.setLineDash([25,15]);ctx.strokeRect(z.x+3,z.y+3,z.w-6,z.h-6);ctx.restore();
}
