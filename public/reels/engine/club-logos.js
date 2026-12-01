const INDEX_URL=new URL("../../assets/club-logos/index.json",import.meta.url);
const ASSET=/^assets\/club-logos\/(?:overrides|raw)\/[A-Za-z0-9._-]+$/;
const CLUB=/^[A-Za-z0-9_-]+$/;
let loading=null;

const normalizeName=value=>String(value??"")
 .normalize("NFKD")
 .replace(/[\u0300-\u036f]/g,"")
 .replace(/[^A-Za-z0-9]+/g," ")
 .trim()
 .replace(/\s+/g," ")
 .toUpperCase();

export function normalizeClubLogoIndex(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||!raw.clubs||!raw.teams)throw Error("Ungültiger Vereinslogo-Index.");
 const clubs={};
 for(const [key,value] of Object.entries(raw.clubs)){
  if(!CLUB.test(key)||!value||typeof value!=="object"||value.clubId!==key)continue;
  const asset=typeof value.asset==="string"&&ASSET.test(value.asset)?value.asset:null;
  const names=Array.isArray(value.names)?value.names.filter(x=>typeof x==="string"&&x.trim()).slice(0,20):[];
  clubs[key]={clubId:key,asset,names};
 }
 const teams={};
 for(const [teamId,clubId] of Object.entries(raw.teams)){
  if(/^\d{1,20}$/.test(teamId)&&typeof clubId==="string"&&clubs[clubId])teams[teamId]=clubId;
 }
 const names=new Map();
 for(const club of Object.values(clubs))for(const name of club.names){const key=normalizeName(name);if(key&&!names.has(key))names.set(key,club.clubId);}
 return {clubs,teams,names};
}

export async function loadClubLogoIndex(){
 if(!loading)loading=fetch(INDEX_URL,{cache:"force-cache"}).then(async response=>{
  if(!response.ok)throw Error("Vereinslogos konnten nicht geladen werden.");
  return normalizeClubLogoIndex(await response.json());
 }).catch(error=>{loading=null;throw error;});
 return loading;
}

export function clubLogoUrl(index,{teamId="",name="",clubId=""}={}){
 if(!index)return null;
 let key=clubId&&index.clubs[clubId]?clubId:null;
 if(!key&&teamId)key=index.teams[String(teamId)]??null;
 if(!key&&name)key=index.names.get(normalizeName(name))??null;
 const asset=key?index.clubs[key]?.asset:null;
 return asset?new URL("../../"+asset,import.meta.url).href:null;
}

export function opponentIdentity(model){
 if(model?.match)return {teamId:model.match.opponentId??"",name:model.match.opponent??""};
 if(model?.pair){const row=model.pair.rows?.at?.(-1)??model.pair.rows?.[model.pair.rows?.length-1];return {teamId:row?.opponentId??"",name:model.pair.opponent??row?.opponent??""};}
 if(model?.upcoming)return {teamId:model.upcoming.opponentId??"",name:model.upcoming.opponent??""};
 return null;
}
