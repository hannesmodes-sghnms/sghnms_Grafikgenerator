import {standingAt} from "./standings-core.js";
export function drawStandings(canvas,phase,t){
 const ctx=canvas.getContext("2d",{alpha:false}),s=standingAt(phase,t),W=1080,H=1920;
 ctx.save();ctx.scale(canvas.width/W,canvas.height/H);
 const navy="#20385b",red="#cf3d48",white="#ffffff";ctx.fillStyle=navy;ctx.fillRect(0,0,W,H);ctx.fillStyle=red;ctx.fillRect(0,0,W,16);
 function label(v,x,y,size,color=white,max=900){ctx.fillStyle=color;ctx.font="700 "+size+"px Arial,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(v),x,y,max);}
 label("SG HANDBALL NEUMÜNSTER",540,315,38);label(phase.team,540,395,76);label("TABELLENVERLAUF",540,485,58);label(phase.phaseName,540,553,32,"#b8c6dc");
 label(s.current?"PLATZ "+s.current.position:"KEIN TABELLENSTAND",540,680,s.current?110:54);
 label("SPIELTAG "+s.round+(s.current?" · "+s.current.points+" PUNKTE":""),540,785,38,"#b8c6dc");
 const x0=156,x1=960,y0=880,y1=1380,last=phase.current.round;
 const X=r=>last===1?(x0+x1)/2:x0+(r-1)/(last-1)*(x1-x0),Y=p=>phase.teamCount===1?y0:y0+(p-1)/(phase.teamCount-1)*(y1-y0);
 for(let i=1;i<=phase.teamCount;i++){if(phase.teamCount>15&&i!==1&&i!==phase.teamCount&&i%5!==0)continue;const y=Y(i);ctx.strokeStyle="#ffffff24";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke();label(i,102,y,26,"#b8c6dc",60);}
 ctx.strokeStyle=red;ctx.lineWidth=10;ctx.lineCap="round";
 for(const [a,b] of s.segments){ctx.beginPath();ctx.moveTo(X(a.round),Y(a.position));ctx.lineTo(X(b.round),Y(b.position));ctx.stroke();}
 for(const p of s.visible){ctx.fillStyle=red;ctx.beginPath();ctx.arc(X(p.round),Y(p.position),p.round===s.round?16:9,0,Math.PI*2);ctx.fill();}
 const step=Math.max(1,Math.ceil(last/12));for(let r=1;r<=last;r++)if(r===1||r===last||(r%step===0&&last-r>=step)){label(r,X(r),1435,24,"#b8c6dc",65);}
 label("SPIELTAG",540,1490,30,"#b8c6dc");
 label("Nur veröffentlichte Tabellenstände",540,1560,30,"#b8c6dc");
 ctx.restore();
}
