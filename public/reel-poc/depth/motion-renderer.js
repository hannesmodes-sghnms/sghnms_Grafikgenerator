import {coverScale,motionAt} from "./motion-core.js";
const vertex=`#version 300 es
in vec2 aPos;
out vec2 uv;
void main(){gl_Position=vec4(aPos,0.,1.);uv=(aPos+1.)*.5;}`;
const fragment=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D photo;
uniform sampler2D depth;
uniform vec2 cover;
uniform vec2 center;
uniform vec2 shift;
uniform vec2 differential;
uniform float dolly;
uniform float zoom;
uniform vec2 depthPixel;
float smoothDepth(vec2 p){
  return .5*texture(depth,p).r+.125*(texture(depth,p+vec2(depthPixel.x,0.)).r+texture(depth,p-vec2(depthPixel.x,0.)).r+texture(depth,p+vec2(0.,depthPixel.y)).r+texture(depth,p-vec2(0.,depthPixel.y)).r);
}
void main(){
  vec2 base=(uv-.5)*cover/zoom+center+shift;
  vec2 p=base;
  // Inverse depth-dependent displacement; conservative, no invented background.
  for(int i=0;i<3;i++){
    float d=smoothDepth(p)-.5;
    p=base-differential*d-(base-.5)*dolly*d;
  }
  color=texture(photo,clamp(p,vec2(0.),vec2(1.)));
}`;
export function createMotionRenderer(canvas,photo,depth,{releaseContext=false}={}){
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false});
  if(!gl)throw Error("WebGL2 nicht verfügbar. Kein automatischer 2D-Fallback.");
  const max=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  if(Math.max(photo.width,photo.height,depth.width,depth.height)>max)throw Error("Textur überschreitet das GPU-Limit.");
  const shaders=[],textures=[];
  let program=null,buffer=null,disposed=false;
  function dispose(){
    if(disposed)return;disposed=true;
    for(const t of textures)gl.deleteTexture(t);
    for(const s of shaders)gl.deleteShader(s);
    if(buffer)gl.deleteBuffer(buffer);
    if(program)gl.deleteProgram(program);
    if(releaseContext)gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
  try{
    function shader(type,source){
      const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error("Shader: "+gl.getShaderInfoLog(s));
      return s;
    }
    program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("WebGL link: "+gl.getProgramInfoLog(program));
    gl.useProgram(program);
    buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const pos=gl.getAttribLocation(program,"aPos");gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    const loc=name=>gl.getUniformLocation(program,name);
    function texture(unit,source,name){
      const t=gl.createTexture();textures.push(t);gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      if(gl.getError()!==gl.NO_ERROR)throw Error("WebGL texture upload failed");
      gl.uniform1i(loc(name),unit);
    }
    texture(0,photo,"photo");texture(1,depth,"depth");
    const uniforms=Object.fromEntries(["cover","center","shift","differential","dolly","zoom","depthPixel"].map(n=>[n,loc(n)]));
    gl.uniform2f(uniforms.depthPixel,1/depth.width,1/depth.height);
    return {draw(phase,mode,strength,depthEnabled=true,focus=null,depthStrength=strength){
      if(disposed||gl.isContextLost())throw Error("WebGL-Kontext verloren");
      const m=motionAt(mode,phase,strength,depthEnabled,depthStrength);
      gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program);
      const cover=coverScale(photo.width,photo.height,canvas.width,canvas.height);
      gl.uniform2fv(uniforms.cover,cover);
      // Application only: base focus within conservative available crop travel;
      // reserve headroom for differential shift to avoid invented edge pixels.
      const clamp=v=>Math.max(0,Math.min(1,v));
      const center=focus?cover.map((v,i)=>{const s=clamp(Math.max(strength,depthEnabled?depthStrength:0)/100),half=v/(2*1.10),margin=Math.min(.5,half+.04*s);return margin+(1-2*margin)*clamp(i===0?focus.focusX:1-focus.focusY);}):[.5,.5];
      gl.uniform2fv(uniforms.center,center);
      gl.uniform2f(uniforms.shift,m.x,m.y);gl.uniform2f(uniforms.differential,m.dx,m.dy);
      gl.uniform1f(uniforms.dolly,m.dolly);gl.uniform1f(uniforms.zoom,m.zoom);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    },dispose};
  }catch(e){dispose();throw e;}
}
