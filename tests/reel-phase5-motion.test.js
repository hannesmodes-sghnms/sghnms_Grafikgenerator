import test from "node:test";
import assert from "node:assert/strict";
import {MOTION_MODES,motionAt} from "../public/reel-poc/depth/motion-core.js";

const close=(actual,expected,epsilon=1e-12)=>assert.ok(Math.abs(actual-expected)<=epsilon,`${actual} != ${expected}`);

test("Phase 5 extends parallax modes without changing legacy slide, crane or dolly curves",()=>{
 assert.deepEqual(MOTION_MODES,["slide","crane","dolly","dolly-in","dolly-out","orbit-clockwise","orbit-counterclockwise","combined"]);
 const slide=motionAt("slide",.25,100,true),crane=motionAt("crane",.25,100,true),dolly=motionAt("dolly",.25,100,true);
 close(slide.x,.025);close(slide.dx,.025);close(slide.y,0);close(slide.dy,0);close(slide.dolly,0);close(slide.zoom,1.10);
 close(crane.y,.025);close(crane.dy,.025);close(crane.x,0);close(crane.dx,0);close(crane.dolly,0);close(crane.zoom,1.10);
 close(dolly.dolly,.0275);close(dolly.zoom,1.125);close(dolly.x,0);close(dolly.y,0);close(dolly.dx,0);close(dolly.dy,0);
});

test("explicit Dolly In and Out are opposite bounded monotonic camera paths",()=>{
 const din0=motionAt("dolly-in",0,100,true),din1=motionAt("dolly-in",1,100,true),dout0=motionAt("dolly-out",0,100,true),dout1=motionAt("dolly-out",1,100,true);
 close(din0.dolly,0);close(din0.zoom,1.10);close(din1.dolly,.045);close(din1.zoom,1.14);
 close(dout0.dolly,.045);close(dout0.zoom,1.14);close(dout1.dolly,0);close(dout1.zoom,1.10);
 for(const mode of ["dolly-in","dolly-out"]){
  const values=Array.from({length:11},(_,i)=>motionAt(mode,i/10,100,true));
  for(const v of values){assert.ok(v.dolly>=-1e-12&&v.dolly<=.045+1e-12);assert.ok(v.zoom>=1.10-1e-12&&v.zoom<=1.14+1e-12);}
  for(let i=1;i<values.length;i++)assert.ok(mode==="dolly-in"?values[i].dolly>=values[i-1].dolly:values[i].dolly<=values[i-1].dolly);
 }
});

test("orbit is a conservative two-axis depth path with reversible direction",()=>{
 const cw=motionAt("orbit-clockwise",.25,100,true),ccw=motionAt("orbit-counterclockwise",.25,100,true);
 close(cw.x,.018);close(ccw.x,-.018);close(cw.y,.005);close(ccw.y,.005);
 close(cw.dx,.018);close(ccw.dx,-.018);close(cw.dy,.005);close(ccw.dy,.005);
 for(const mode of ["orbit-clockwise","orbit-counterclockwise"]){
  const start=motionAt(mode,0,100,true),end=motionAt(mode,1,100,true);
  for(const key of ["x","y","dx","dy","dolly"])close(start[key],0),close(end[key],0);
  close(start.zoom,1.10);close(end.zoom,1.10);
 }
});

test("combined motion mixes bounded lateral, vertical and dolly depth movement",()=>{
 const v=motionAt("combined",.25,100,true);
 close(v.x,.016);close(v.y,-.008);close(v.dx,.016);close(v.dy,-.008);close(v.dolly,.0175);close(v.zoom,1.115);
 const flat=motionAt("combined",.25,100,false);
 close(flat.x,v.x);close(flat.y,v.y);close(flat.zoom,v.zoom);close(flat.dx,0);close(flat.dy,0);close(flat.dolly,0);
});

test("all Phase 5 motion outputs clamp phase and strength and stay finite",()=>{
 for(const mode of MOTION_MODES)for(const phase of [-2,0,.1,.25,.5,.75,.9,1,3])for(const strength of [-50,0,50,100,200]){
  const v=motionAt(mode,phase,strength,true);
  for(const x of Object.values(v))assert.ok(Number.isFinite(x));
  assert.ok(Math.abs(v.x)<=.025+1e-12);assert.ok(Math.abs(v.y)<=.025+1e-12);
  assert.ok(Math.abs(v.dx)<=.025+1e-12);assert.ok(Math.abs(v.dy)<=.025+1e-12);
  assert.ok(v.dolly>=0&&v.dolly<=.055+1e-12);assert.ok(v.zoom>=1.10&&v.zoom<=1.15+1e-12);
 }
 assert.deepEqual(motionAt("combined",-2,100,true),motionAt("combined",0,100,true));
 assert.deepEqual(motionAt("combined",3,100,true),motionAt("combined",1,100,true));
 assert.throws(()=>motionAt("unknown",.5,50,true));
});


test("depth strength is independent from camera radius and keeps the base camera path",()=>{
 const low=motionAt("combined",.25,80,true,25),high=motionAt("combined",.25,80,true,100),flat=motionAt("combined",.25,80,true,0);
 close(low.x,high.x);close(low.y,high.y);close(low.zoom,high.zoom);
 close(flat.x,low.x);close(flat.y,low.y);close(flat.zoom,low.zoom);
 assert.ok(Math.abs(low.dx)<Math.abs(high.dx));assert.ok(Math.abs(low.dy)<Math.abs(high.dy));assert.ok(low.dolly<high.dolly);
 close(flat.dx,0);close(flat.dy,0);close(flat.dolly,0);
 assert.deepEqual(motionAt("combined",.25,80,true),motionAt("combined",.25,80,true,80),"legacy caller must keep exact previous semantics");
 assert.throws(()=>motionAt("combined",.5,50,true,NaN));
});
