import test from "node:test";
import assert from "node:assert/strict";
import {audioLayout,audioSpan,envelope,copyAudioChunk,assessAudio} from "../public/reel-poc/mixed/audio-core.js";
import {clipPlan} from "../public/reel-poc/mixed/mixed-core.js";
import {inspectMp4} from "../public/reel-poc/encoding/core.js";
test("PCM timeline includes silent photo scenes and negative source start",()=>{const p=clipPlan(-1,5,0,180),l=audioLayout(p,48000);assert.equal(l.length,576000);assert.equal(l.offset,144000);assert.equal(l.clipLength,288000);assert.deepEqual(audioSpan(l,-1-2/48000,5),{from:2,to:5,relative:-2});});
test("sample trim and gain preserve silence outside clip",()=>{const l=audioLayout(clipPlan(0,3,0,90),44100),t=new Float32Array(l.length);assert.equal(copyAudioChunk(t,new Float32Array([1,1,1,1]),l,-2/44100,.5,0),2);assert.equal(t[l.offset-1],0);assert.equal(t[l.offset],.5);assert.equal(t[l.offset+1],.5);assert.equal(copyAudioChunk(t,new Float32Array([1,1,1]),l,3-1/44100,1,0),1);assert.equal(t[l.offset+l.clipLength-1],1);assert.equal(t[l.offset+l.clipLength],0);});
test("fade envelope starts and ends at zero, no overshoot",()=>{assert.equal(envelope(0,48000,48000,.5,.15),0);assert.equal(envelope(24000,48000,48000,.5,.15),.5);assert.equal(envelope(47999,48000,48000,.5,.15),0);assert.equal(envelope(0,48000,48000,.5,0),.5);});
const baseTrack={codec:"aac",channels:1,sampleRate:48000,firstTimestamp:0,endTimestamp:15.033333,canDecode:true,edit:null};
const primingEdit={movieScale:48000,mediaScale:48000,mediaTime:3136,duration:721600,rate:1};
test("AAC timeline requires matching presentation edit for negative priming",()=>{
 const track={...baseTrack,firstTimestamp:-3136/48000,edit:primingEdit};
 assert.equal(assessAudio(baseTrack,15),true);
 assert.equal(assessAudio(track,15),true);
 for(const patch of [{edit:null},{firstTimestamp:.02},{firstTimestamp:-.021},{endTimestamp:15.2},{codec:"opus"},{canDecode:false},{edit:{...primingEdit,mediaTime:1000}},{edit:{...primingEdit,rate:0}},{edit:{...primingEdit,duration:720000}},{edit:{...primingEdit,movieScale:0}}])assert.equal(assessAudio({...track,...patch},15),false);
 assert.equal(assessAudio({...track,firstTimestamp:-5000/48000,edit:{...primingEdit,mediaTime:5000}},15),false);
});
const box=(type,...parts)=>{const p=Buffer.concat(parts),b=Buffer.alloc(8);b.writeUInt32BE(p.length+8);b.write(type,4,"ascii");return Buffer.concat([b,p]);};
function fixture(version=0,{edit=true,count=1,mediaTime=3136,rate=65536}={}){
 const mvhd=Buffer.alloc(32),mdhd=Buffer.alloc(32),hdlr=Buffer.alloc(24),stsd=Buffer.alloc(8);
 mvhd.writeUInt32BE(48000,12);mdhd.writeUInt32BE(48000,12);hdlr.write("soun",8,"ascii");stsd.writeUInt32BE(1,4);
 const n=version===1?8:4,elst=Buffer.alloc(8+2*n+4);
 elst.writeUInt8(version,0);elst.writeUInt32BE(count,4);
 if(version===1){elst.writeBigUInt64BE(721600n,8);elst.writeBigInt64BE(BigInt(mediaTime),16);}else{elst.writeUInt32BE(721600,8);elst.writeInt32BE(mediaTime,12);}
 elst.writeInt32BE(rate,8+2*n);
 const bytes=Buffer.concat([box("ftyp",Buffer.from("isom")),box("moov",box("mvhd",mvhd),box("trak",...(edit?[box("edts",box("elst",elst))]:[]),box("mdia",box("mdhd",mdhd),box("hdlr",hdlr),box("minf",box("stbl",box("stsd",stsd,box("mp4a"))))))),box("mdat",Buffer.from([1]))]);
 return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
}
test("MP4 audio edit is read in its real timescales for version 0 and 1",()=>{
 for(const version of [0,1])assert.deepEqual(inspectMp4(fixture(version),{audioEdit:true}).audioEdit,primingEdit);
 assert.equal(inspectMp4(fixture(0,{edit:false}),{audioEdit:true}).audioEdit,null);
 assert.throws(()=>inspectMp4(fixture(0,{count:2}),{audioEdit:true}));
 assert.equal(assessAudio({...baseTrack,firstTimestamp:-3136/48000,edit:inspectMp4(fixture(0,{mediaTime:12}),{audioEdit:true}).audioEdit},15),false);
});
