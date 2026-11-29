export const TARGET_ASPECT=9/16;
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
export function cropGeometry(w,h,position=.5,aspect=TARGET_ASPECT){
  if(![w,h,aspect].every(x=>Number.isFinite(x)&&x>0)||!Number.isFinite(position))throw Error("Invalid crop");
  const width=Math.min(w,h*aspect),height=Math.min(h,w/aspect),p=clamp(position);
  return {x:(w-width)*p,y:(h-height)*p,width,height,axis:w/h>=aspect?"x":"y"};
}
export function activityProfile(rgba,w,h,axis){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||rgba.length!==w*h*4||!["x","y"].includes(axis))throw Error("Invalid image analysis");
  const l=new Float32Array(w*h),s=new Float32Array(w*h);
  let mean=0;
  for(let i=0;i<l.length;i++){const j=i*4,r=rgba[j],g=rgba[j+1],b=rgba[j+2];l[i]=.2126*r+.7152*g+.0722*b;s[i]=Math.max(r,g,b)-Math.min(r,g,b);mean+=l[i];}
  mean/=l.length;
  const p=new Float64Array(axis==="x"?w:h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,edge=(x?Math.abs(l[i]-l[i-1]):0)+(y?Math.abs(l[i]-l[i-w]):0);
    p[axis==="x"?x:y]+=edge+.12*Math.abs(l[i]-mean)+.08*s[i];
  }
  return p;
}
export function cropPlan(profile,fraction,regions=[]){
  if(!profile.length||!Number.isFinite(fraction)||fraction<=0||fraction>1||Array.from(profile).some(x=>!Number.isFinite(x)||x<0))throw Error("Invalid profile");
  const n=profile.length,span=Math.max(1,Math.min(n,Math.round(n*fraction))),travel=n-span;
  const total=Array.from(profile).reduce((a,b)=>a+b,0),weights=Float64Array.from(profile);
  const valid=regions.filter(r=>Number.isFinite(r.start)&&Number.isFinite(r.end)&&r.end>r.start&&r.start>=0&&r.end<=1);
  // Regions are optional anonymous face boxes or manually selected points. No identity data.
  for(const r of valid){const a=Math.floor(r.start*n),b=Math.min(n,Math.ceil(r.end*n));for(let i=a;i<b;i++)weights[i]+=Math.max(total/n,1)*8*n/Math.max(1,b-a);}
  let best=Math.round(travel/2),max=-1;
  for(let i=0;i<=travel;i++){
    let sum=0;for(let j=i;j<i+span;j++)sum+=weights[j];
    if(sum>max+1e-8||(Math.abs(sum-max)<1e-8&&Math.abs(i-travel/2)<Math.abs(best-travel/2))){best=i;max=sum;}
  }
  const position=travel?best/travel:.5;
  const mass=(start)=>total?Array.from(profile.slice(start,start+span)).reduce((a,b)=>a+b,0)/total:0;
  const center=mass(Math.round(travel/2)),smart=mass(best);
  const quantile=q=>{let sum=0;for(let i=0;i<n;i++){sum+=weights[i];if(sum>=q*weights.reduce((a,b)=>a+b,0))return (i+.5)/n;}return .5;};
  const bounds=valid.length?{lo:Math.min(...valid.map(r=>r.start)),hi:Math.max(...valid.map(r=>r.end))}:{lo:quantile(.10),hi:quantile(.90)};
  const overflow=bounds.hi-bounds.lo>fraction+.015;
  // Pan range covers region extent, clamped to image edges.
  const panStart=fraction<1?clamp(bounds.lo/(1-fraction)):.5;
  const panEnd=fraction<1?clamp((bounds.hi-fraction)/(1-fraction)):.5;
  return {position,centerMass:center,smartMass:smart,regionCount:valid.length,overflow,
    panStart:overflow?Math.min(panStart,panEnd):position,panEnd:overflow?Math.max(panStart,panEnd):position,
    recommendation:overflow&&valid.length>1?"contain-or-pan":"cover",fraction};
}
export function panAt(start,end,phase){
  if(![start,end,phase].every(Number.isFinite))throw Error("Invalid pan");
  const t=clamp(phase),ease=t*t*(3-2*t);
  return clamp(start+(end-start)*ease);
}
