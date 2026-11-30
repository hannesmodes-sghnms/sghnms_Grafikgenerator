// Bounded ZIP32, stored/deflate entries, local only. No filesystem extraction.
const MiB=1048576,MAX_FILE=256*MiB,MAX_TOTAL=512*MiB,MAX_ENTRIES=1000;
const table=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i;});
function updateCRC(c,b){for(const x of b)c=table[(c^x)&255]^(c>>>8);return c;}
export function crc32(b){return (updateCRC(0xffffffff,b)^0xffffffff)>>>0;}
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength),enc=new TextEncoder(),dec=new TextDecoder();
function requireZip(ok,message){if(!ok)throw Error("ZIP: "+message);}
function validName(n){return n.length>0&&n.length<=1024&&!n.includes("\\")&&!n.includes("\0")&&!n.startsWith("/")&&!/^[a-z]:/i.test(n)&&!n.split("/").some(x=>x===".."||x===".");}
export async function makeZip(entries){
 requireZip(entries.length>0&&entries.length<=MAX_ENTRIES,"Ungültige Anzahl Einträge.");
 let offset=0,total=0;const local=[],central=[],names=new Set();
 for(const {name,blob} of entries){
  requireZip(validName(name)&&!name.endsWith("/")&&!names.has(name)&&blob instanceof Blob&&blob.size<=MAX_TOTAL,"Ungültiger Eintrag.");
  names.add(name);total+=blob.size;requireZip(total<=MAX_TOTAL,"Ausgabe zu groß.");
  const n=enc.encode(name);let crc=0xffffffff;
  for await(const chunk of blob.stream())crc=updateCRC(crc,chunk);
  crc=(crc^0xffffffff)>>>0;
  const h=new Uint8Array(30+n.length),v=view(h);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,blob.size,true);v.setUint32(22,blob.size,true);v.setUint16(26,n.length,true);h.set(n,30);
  const c=new Uint8Array(46+n.length),d=view(c);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,blob.size,true);d.setUint32(24,blob.size,true);d.setUint16(28,n.length,true);d.setUint32(42,offset,true);c.set(n,46);
  local.push(h,blob);central.push(c);offset+=h.length+blob.size;
 }
 const end=new Uint8Array(22),v=view(end);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,central.reduce((n,b)=>n+b.length,0),true);v.setUint32(16,offset,true);
 return new Blob([...local,...central,end],{type:"application/zip"});
}
export async function isZip(blob){const b=new Uint8Array(await blob.slice(0,4).arrayBuffer());return b.length===4&&b[0]===80&&b[1]===75&&((b[2]===3&&b[3]===4)||(b[2]===5&&b[3]===6))||/\.zip$/i.test(blob.name||"");}
export async function readZip(blob){
 requireZip(blob instanceof Blob&&blob.size>=22&&blob.size<=MAX_FILE,"Archiv leer, ungültig oder größer als 256 MiB.");
 const start=Math.max(0,blob.size-65557),tail=new Uint8Array(await blob.slice(start).arrayBuffer()),v=view(tail);let e=tail.length-22;
 while(e>=0&&(v.getUint32(e,true)!==0x06054b50||e+22+v.getUint16(e+20,true)!==tail.length))e--;
 requireZip(e>=0,"Endverzeichnis fehlt.");
 const count=v.getUint16(e+10,true),length=v.getUint32(e+12,true),offset=v.getUint32(e+16,true);
 requireZip(!v.getUint16(e+4,true)&&!v.getUint16(e+6,true)&&v.getUint16(e+8,true)===count&&count<=MAX_ENTRIES&&length<=8*MiB&&offset+length===start+e,"ZIP64, mehrteilige oder übergroße Archive werden nicht unterstützt.");
 const central=new Uint8Array(await blob.slice(offset,offset+length).arrayBuffer()),d=view(central),entries=[];let p=0,total=0;
 for(let i=0;i<count;i++){
  requireZip(p+46<=length&&d.getUint32(p,true)===0x02014b50,"Defektes Zentralverzeichnis.");
  const flags=d.getUint16(p+8,true),method=d.getUint16(p+10,true),crc=d.getUint32(p+16,true),compressed=d.getUint32(p+20,true),size=d.getUint32(p+24,true),n=d.getUint16(p+28,true),extra=d.getUint16(p+30,true),comment=d.getUint16(p+32,true),at=d.getUint32(p+42,true);
  requireZip(p+46+n+extra+comment<=length&&at+30<=offset&&!d.getUint16(p+34,true),"Ungültige Eintragsgrenzen.");
  const rawName=central.slice(p+46,p+46+n),name=dec.decode(rawName);p+=46+n+extra+comment;
  requireZip(validName(name),"Unsicherer oder ungültiger Pfad.");
  total+=size;requireZip(size<=MAX_FILE&&total<=MAX_TOTAL,"Entpackte Medien überschreiten 256 MiB je Datei oder 512 MiB gesamt.");
  if(name.endsWith("/"))continue;
  entries.push({name,async extract(){
   requireZip(!(flags&~0x080e)&&(method===0||method===8),"Verschlüsselter oder nicht unterstützter Eintrag.");
   const h=new Uint8Array(await blob.slice(at,at+30).arrayBuffer()),hv=view(h);
   requireZip(hv.getUint32(0,true)===0x04034b50&&hv.getUint16(6,true)===flags&&hv.getUint16(8,true)===method&&hv.getUint16(26,true)===n,"Abweichender lokaler Header.");
   const data=at+30+n+hv.getUint16(28,true);
   requireZip(data+compressed<=offset,"Eintrag außerhalb Archivdaten.");
   const localName=new Uint8Array(await blob.slice(at+30,at+30+n).arrayBuffer());
   requireZip(localName.every((x,j)=>x===rawName[j]),"Abweichender Dateiname.");
   let input=blob.slice(data,data+compressed);
   if(method===8){requireZip(typeof DecompressionStream==="function","Browser unterstützt ZIP-Deflate nicht.");input=input.stream().pipeThrough(new DecompressionStream("deflate-raw"));}
   else{requireZip(compressed===size,"Ungültige gespeicherte Länge.");input=input.stream();}
   const reader=input.getReader(),chunks=[];let received=0,c=0xffffffff;
   try{while(true){const {done,value}=await reader.read();if(done)break;received+=value.length;requireZip(received<=size,"Entpackte Länge überschritten.");c=updateCRC(c,value);chunks.push(value);}}
   catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
   requireZip(received===size&&((c^0xffffffff)>>>0)===crc,"Länge oder CRC-Prüfsumme falsch.");
   return new Blob(chunks);
  }});
 }
 requireZip(p===length,"Unvollständiges Zentralverzeichnis.");
 return entries;
}
