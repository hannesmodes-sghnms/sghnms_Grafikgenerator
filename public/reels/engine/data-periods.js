// Calendar arithmetic on local Berlin dates, not UTC timestamps of matches.
export const GROUPS=Object.freeze({senior:"Erwachsene",youth:"Jugend",women:"Frauen",men:"Herren",A:"A-Jugend",B:"B-Jugend",C:"C-Jugend",D:"D-Jugend",E:"E-Jugend",inclusion:"Inklusion"});
export function teamGroup(team,group){
 if(!group)return true;
 const label=String(team).trim().toUpperCase(),youth=/^[WM]J([A-E])(?:\s|$)/.exec(label);
 if(group==="senior")return /^(FRAUEN|HERREN)(?:\s|$)/.test(label);
 if(group==="youth")return !!youth;
 if(group==="women")return /^FRAUEN(?:\s|$)/.test(label);
 if(group==="men")return /^HERREN(?:\s|$)/.test(label);
 if(group==="inclusion")return /HANDIBALL|HANDBALLSPROTTEN/.test(label);
 return youth?.[1]===group;
}
const day=d=>Math.floor(Date.parse(d+"T00:00:00Z")/86400000);
const iso=d=>new Date(d*86400000).toISOString().slice(0,10);
export function periodBounds(type,anchor){
 const n=day(anchor);if(!Number.isFinite(n)||iso(n)!==anchor)throw Error("Ungültiges Bezugsdatum.");
 const d=new Date(n*86400000),year=d.getUTCFullYear(),month=d.getUTCMonth(),weekday=(d.getUTCDay()+6)%7;
 const start=(y,m)=>Date.UTC(y,m,1)/86400000;
 let from,to;
 switch(type){
 case "weekend":{const monday=n-weekday-(weekday<4?7:0);from=monday+4;to=monday+6;break;}
 case "week":from=n-weekday;to=from+6;break;
 case "month":from=start(year,month);to=start(year,month+1)-1;break;
 case "quarter":from=start(year,Math.floor(month/3)*3);to=from+90;to=start(year,Math.floor(month/3)*3+3)-1;break;
 case "year":from=start(year,0);to=start(year+1,0)-1;break;
 case "season":{const y=month>=6?year:year-1;from=start(y,6);to=start(y+1,6)-1;break;}
 default:throw Error("Unbekannter Zeitraum.");
 }
 return {from:iso(from),to:iso(to)};
}
