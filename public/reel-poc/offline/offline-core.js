export const DB_NAME="sghnms-reel-offline-poc-v1",CACHE_PREFIX="sghnms-reel-offline-poc-",SCHEMA=1,MAX_PHOTO_BYTES=32*1024*1024;
export const modes=["slide","crane","dolly"];
export function projectRecord(p){
 if(!p||p.schema!==SCHEMA||typeof p.id!=="string"||!p.id||typeof p.title!=="string"||!p.title.trim()||p.title.length>80||!(p.photo instanceof Blob)||p.photo.size<1||p.photo.size>MAX_PHOTO_BYTES||!modes.includes(p.mode)||!Number.isFinite(p.strength)||p.strength<0||p.strength>100)throw Error("Ungültiges Projekt");
 if(p.depth!==null&&(!(p.depth instanceof Blob)||p.depth.size<1||p.depth.size>16*1024*1024))throw Error("Ungültige Tiefenkarte");
 let snapshot=null;
 if(p.snapshot){
  const m=p.snapshot.match;
  if(!m||!/^\d+$/.test(m.id)||!/^\d{4}-\d{2}-\d{2}$/.test(m.date)||!Number.isFinite(Date.parse(p.snapshot.generatedAt))||![m.own,m.other].every(v=>Number.isSafeInteger(v)&&v>=0)||typeof m.home!=="boolean"||![m.team,m.opponent,m.competition].every(s=>typeof s==="string"&&s.length<=100))throw Error("Ungültiger Ergebnis-Snapshot");
  snapshot={generatedAt:p.snapshot.generatedAt,match:{id:m.id,date:m.date,own:m.own,other:m.other,home:m.home,team:m.team,opponent:m.opponent,competition:m.competition}};
 }
 return {schema:SCHEMA,id:p.id,title:p.title.trim(),photo:p.photo,depth:p.depth,mode:p.mode,strength:p.strength,snapshot,updatedAt:Date.now()};
}
export const projectBytes=p=>p.photo.size+(p.depth?.size||0);
export const sceneCount=p=>p.snapshot?2:1;
