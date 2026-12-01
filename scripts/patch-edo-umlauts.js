import fs from "node:fs/promises";

const TARGETS=new Map([[98,36],[103,50],[104,56],[108,68],[124,82],[129,88]]);
const DIERESIS_INDEX=142,MARK_WIDTH=632;
const checksum=buf=>{let sum=0;for(let i=0;i<buf.length;i+=4){const a=buf[i]??0,b=buf[i+1]??0,c=buf[i+2]??0,d=buf[i+3]??0;sum=(sum+(((a<<24)|(b<<16)|(c<<8)|d)>>>0))>>>0;}return sum>>>0;};
const pad4=buf=>buf.length%4?Buffer.concat([buf,Buffer.alloc(4-buf.length%4)]):buf;
const pad2=buf=>buf.length%2?Buffer.concat([buf,Buffer.alloc(1)]):buf;

function simpleDieresis(){
 const points=[[60,1645],[190,1655],[180,1745],[48,1735],[442,1655],[572,1645],[584,1735],[452,1745]];
 const b=Buffer.alloc(10+4+2+8+points.length*4);let o=0;
 b.writeInt16BE(2,o);o+=2;b.writeInt16BE(48,o);o+=2;b.writeInt16BE(1645,o);o+=2;b.writeInt16BE(584,o);o+=2;b.writeInt16BE(1745,o);o+=2;
 b.writeUInt16BE(3,o);o+=2;b.writeUInt16BE(7,o);o+=2;b.writeUInt16BE(0,o);o+=2;
 for(let i=0;i<8;i++)b[o++]=1;
 let px=0;for(const [x] of points){b.writeInt16BE(x-px,o);o+=2;px=x;}
 let py=0;for(const [,y] of points){b.writeInt16BE(y-py,o);o+=2;py=y;}
 return b;
}
function compositeGlyph(baseIndex,baseGlyph,baseAdvance){
 const xMin=baseGlyph.readInt16BE(2),yMin=baseGlyph.readInt16BE(4),xMax=baseGlyph.readInt16BE(6),yMax=Math.max(baseGlyph.readInt16BE(8),1745),xoff=Math.round((baseAdvance-MARK_WIDTH)/2);
 const markMin=48+xoff,markMax=584+xoff,b=Buffer.alloc(26);let o=0;
 b.writeInt16BE(-1,o);o+=2;b.writeInt16BE(Math.min(xMin,markMin),o);o+=2;b.writeInt16BE(yMin,o);o+=2;b.writeInt16BE(Math.max(xMax,markMax),o);o+=2;b.writeInt16BE(yMax,o);o+=2;
 b.writeUInt16BE(0x23,o);o+=2;b.writeUInt16BE(baseIndex,o);o+=2;b.writeInt16BE(0,o);o+=2;b.writeInt16BE(0,o);o+=2;
 b.writeUInt16BE(0x03,o);o+=2;b.writeUInt16BE(DIERESIS_INDEX,o);o+=2;b.writeInt16BE(xoff,o);o+=2;b.writeInt16BE(0,o);o+=2;
 return b;
}
export async function patchEdoUmlauts(source,target){
 const original=await fs.readFile(source),numTables=original.readUInt16BE(4),records=[];
 for(let i=0;i<numTables;i++){const p=12+i*16,tag=original.toString("ascii",p,p+4),check=original.readUInt32BE(p+4),offset=original.readUInt32BE(p+8),length=original.readUInt32BE(p+12);records.push({tag,check,offset,length,data:Buffer.from(original.subarray(offset,offset+length))});}
 const byTag=new Map(records.map(r=>[r.tag,r])),head=byTag.get("head"),maxp=byTag.get("maxp"),hhea=byTag.get("hhea"),loca=byTag.get("loca"),glyf=byTag.get("glyf"),hmtx=byTag.get("hmtx");
 if(!head||!maxp||!hhea||!loca||!glyf||!hmtx)throw Error("Edo TTF tables missing");
 if(head.data.readInt16BE(50)!==0)throw Error("Edo patch expects short loca table");
 const numGlyphs=maxp.data.readUInt16BE(4),numHMetrics=hhea.data.readUInt16BE(34);
 if(numGlyphs!==653||numHMetrics!==652)throw Error("Unexpected Edo glyph metrics");
 const offsets=Array.from({length:numGlyphs+1},(_,i)=>loca.data.readUInt16BE(i*2)*2),glyphs=Array.from({length:numGlyphs},(_,i)=>Buffer.from(glyf.data.subarray(offsets[i],offsets[i+1]))),metric=idx=>({advance:hmtx.data.readUInt16BE(idx*4),lsb:hmtx.data.readInt16BE(idx*4+2)});
 glyphs[DIERESIS_INDEX]=simpleDieresis();
 for(const [targetIndex,baseIndex] of TARGETS){const m=metric(baseIndex);glyphs[targetIndex]=compositeGlyph(baseIndex,glyphs[baseIndex],m.advance);hmtx.data.writeUInt16BE(m.advance,targetIndex*4);hmtx.data.writeInt16BE(m.lsb,targetIndex*4+2);}
 let pos=0;const chunks=[];for(let i=0;i<numGlyphs;i++){offsets[i]=pos;const g=pad2(glyphs[i]);chunks.push(g);pos+=g.length;}offsets[numGlyphs]=pos;glyf.data=Buffer.concat(chunks);glyf.length=glyf.data.length;loca.data=Buffer.alloc((numGlyphs+1)*2);for(let i=0;i<offsets.length;i++)loca.data.writeUInt16BE(offsets[i]/2,i*2);loca.length=loca.data.length;
 head.data.writeUInt32BE(0,8);
 let offset=12+numTables*16;for(const r of records){offset=(offset+3)&~3;r.offset=offset;r.length=r.data.length;r.check=checksum(r.data);offset+=pad4(r.data).length;}
 const out=Buffer.alloc(offset);original.copy(out,0,0,12);for(let i=0;i<records.length;i++){const r=records[i],p=12+i*16;out.write(r.tag,p,4,"ascii");out.writeUInt32BE(r.check>>>0,p+4);out.writeUInt32BE(r.offset,p+8);out.writeUInt32BE(r.length,p+12);r.data.copy(out,r.offset);}
 const adjust=(0xB1B0AFBA-checksum(out))>>>0,headOffset=records.find(r=>r.tag==="head").offset;out.writeUInt32BE(adjust,headOffset+8);await fs.writeFile(target,out);return {bytes:out.length,adjustment:adjust};
}
