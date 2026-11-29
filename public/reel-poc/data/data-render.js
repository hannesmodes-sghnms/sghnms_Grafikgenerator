import {resultAt,clock,clubName} from "./data-core.js";
export function drawData(canvas,match,flow,phase){
 const ctx=canvas.getContext("2d",{alpha:false}),w=canvas.width,h=canvas.height;
 ctx.save();ctx.scale(w/1080,h/1920);
 const state=resultAt(match,flow,phase),navy="#20385b",red="#cf3d48",white="#ffffff";
 ctx.fillStyle=navy;ctx.fillRect(0,0,1080,1920);
 ctx.fillStyle=red;ctx.fillRect(0,0,24,1920);ctx.fillRect(1048,0,32,1920);
 function label(s,x,y,size,color=white,weight=700,max=900){
  ctx.fillStyle=color;ctx.textAlign="center";ctx.textBaseline="middle";
  let z=size;do{ctx.font=weight+" "+z+"px Arial, sans-serif";if(ctx.measureText(s).width<=max||z<=22)break;z-=2;}while(true);
  ctx.fillText(s,x,y,max);
 }
 label(clubName.toUpperCase(),540,190,40);label(flow?"SPIELVERLAUF":"ERGEBNIS",540,340,86);
 label(match.team,540,545,66);label(match.home?"HEIMSPIEL":"AUSWÄRTSSPIEL",540,650,32,"#b8c6dc");
 label(String(state.own),300,890,220);label(":",540,890,120);label(String(state.other),780,890,220);
 label(match.opponent,540,1110,50);label(flow?clock(state.seconds)+" MIN":(phase>=.65?"ENDSTAND · ":"ERGEBNIS-ANIMATION · ")+match.date.split("-").reverse().join("."),540,1240,34,"#c6d3e6");
 if(flow){
  const x=110,y=1370,width=860;
  ctx.fillStyle="#ffffff33";ctx.fillRect(x,y,width,15);ctx.fillStyle=red;ctx.fillRect(x,y,width*state.progress,15);
  for(const g of flow.goals){if(g.seconds>state.seconds)break;ctx.fillStyle="#b8c6dc";ctx.fillRect(x+width*g.seconds/flow.seconds,y-12,3,39);}
 }else{
  const sum=match.own+match.other;
  ctx.fillStyle="#ffffff33";ctx.fillRect(110,1370,860,28);
  if(sum){ctx.fillStyle=red;ctx.fillRect(110,1370,860*(match.own/sum)*state.progress,28);}
 }
 label(match.competition||"SG HANDBALL",540,1570,32,"#c6d3e6");
 label(flow?"TORFOLGE · ZEITRAFFER":"OFFIZIELLES SPIELERGEBNIS",540,1695,28);
 ctx.restore();
}
