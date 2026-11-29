// YOLOX official ONNX release: 416x416, top-left letterbox, BGR 0..255, raw head.
export const SIZE=416, ROWS=3549, COLUMNS=85;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function letterbox(w,h){
 if(![w,h].every(n=>Number.isFinite(n)&&n>0))throw Error("Invalid image dimensions");
 const scale=Math.min(SIZE/w,SIZE/h);
 return {width:Math.max(1,Math.floor(w*scale)),height:Math.max(1,Math.floor(h*scale))};
}
export function bgrTensor(rgba){
 if(rgba.length!==SIZE*SIZE*4)throw Error("Invalid letterbox");
 const n=SIZE*SIZE,out=new Float32Array(n*3);
 for(let i=0;i<n;i++){out[i]=rgba[4*i+2];out[i+n]=rgba[4*i+1];out[i+2*n]=rgba[4*i];}
 return out;
}
function iou(a,b){
 const w=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)),h=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
 return w*h/(a.width*a.height+b.width*b.height-w*h);
}
export function decodePersons(data,box,threshold=.3){
 if(data.length!==ROWS*COLUMNS||![box.width,box.height].every(n=>Number.isInteger(n)&&n>0&&n<=SIZE))throw Error("Unexpected YOLOX shape");
 const candidates=[];let row=0;
 for(const stride of [8,16,32])for(let y=0;y<SIZE/stride;y++)for(let x=0;x<SIZE/stride;x++,row++){
  const i=row*COLUMNS,score=data[i+4]*data[i+5];
  if(!Number.isFinite(score)||score<threshold||score>1.001)continue;
  const cx=(data[i]+x)*stride,cy=(data[i+1]+y)*stride,w=Math.exp(data[i+2])*stride,h=Math.exp(data[i+3])*stride;
  if(![cx,cy,w,h].every(Number.isFinite)||w<=0||h<=0)continue;
  const left=clamp((cx-w/2)/box.width),top=clamp((cy-h/2)/box.height),right=clamp((cx+w/2)/box.width),bottom=clamp((cy+h/2)/box.height);
  if(right-left<.01||bottom-top<.01)continue;
  candidates.push({x:left,y:top,width:right-left,height:bottom-top,score});
 }
 const result=[];
 for(const p of candidates.sort((a,b)=>b.score-a.score)){if(!result.some(q=>iou(p,q)>.45))result.push(p);if(result.length>=64)break;}
 return result;
}
export function personPlan(boxes,axis,fraction,margin=.035){
 if(!["x","y"].includes(axis)||!Number.isFinite(fraction)||fraction<=0||fraction>1)throw Error("Invalid crop");
 const valid=boxes.filter(b=>[b.x,b.y,b.width,b.height,b.score].every(Number.isFinite)&&b.width>0&&b.height>0&&b.x>=0&&b.y>=0&&b.x+b.width<=1.00001&&b.y+b.height<=1.00001);
 const travel=1-fraction;
 if(!valid.length)return {position:.5,panStart:.5,panEnd:.5,fraction,regionCount:0,overflow:false,recommendation:"contain",reason:"no-person"};
 const starts=valid.map(b=>axis==="x"?b.x:b.y),ends=valid.map(b=>axis==="x"?b.x+b.width:b.y+b.height);
 const low=clamp(Math.min(...starts)-margin),high=clamp(Math.max(...ends)+margin);
 const overflow=high-low>fraction+1e-8;
 const position=travel>1e-8?clamp(((low+high)/2-fraction/2)/travel):.5;
 const left=travel>1e-8?clamp(low/travel):.5,right=travel>1e-8?clamp((high-fraction)/travel):.5;
 return {position,panStart:overflow?Math.min(left,right):position,panEnd:overflow?Math.max(left,right):position,fraction,regionCount:valid.length,overflow,recommendation:overflow?"contain-or-pan":"cover",reason:overflow?"people-exceed-frame":"people-fit"};
}
