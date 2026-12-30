import type { EchoSection, Ribbon } from "./echo-geometry";

/** Qualitative sector display. Scatterers follow the anatomical volume
 * or, in the fallback, the fixed schematic ribbons. No patient textures, autonomous clock or random frame noise. */
const scale=1.5, W=360*scale, H=300*scale, N=W*H;

function seedStream(seed:number) {
  return ()=>{
    seed=Math.imul(1664525,seed)+1013904223|0;
    return (seed>>>0)/4294967296;
  };
}

// Spread a point between neighbouring pixels before applying the footprint.
export function deposit(field:Float32Array,x:number,y:number,amp:number) {
  if(x<0 || y<0 || x>=W-1 || y>=H-1) return;
  const i=Math.floor(x),j=Math.floor(y),p=i+j*W;
  const u=x-i,v=y-j;
  field[p]+=amp*(1-u)*(1-v);
  field[p+1]+=amp*u*(1-v);
  field[p+W]+=amp*(1-u)*v;
  field[p+W+1]+=amp*u*v;
}

function scatter(field:Float32Array,band:Ribbon,index:number) {
  const {points,kind}=band, random=seedStream(61233+23*index);
  const muscle=kind==="lv" || kind==="rv";
  const count=kind==="lv"?95:kind==="rv"?47:kind==="papillary"?12:22;
  const strength=kind==="valve"?1.25:kind==="outline"?1.26:1;
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i];
    const dx=b.inner[0]-a.inner[0],dy=b.inner[1]-a.inner[1];
    const x=a.inner[0]-180,y=a.inner[1]+13;
    // Interfaces facing the probe reflect more than tangential surfaces.
    const incidence=Math.abs(x*dy-y*dx)/Math.max(1,Math.hypot(x,y)*Math.hypot(dx,dy));
    const edgeGain=.82+1.6*incidence;
    for(let j=0;j<count;j++) {
      const q=random(), depth=random(), reflection=muscle && q<.31;
      const u=random(),v=reflection ? (q<.17 ? .035 : .965)+.11*(depth-.5) : depth;
      const ix=a.inner[0]+dx*u, iy=a.inner[1]+dy*u;
      const ox=a.outer[0]+(b.outer[0]-a.outer[0])*u;
      const oy=a.outer[1]+(b.outer[1]-a.outer[1])*u;
      const power=(random()-.5)*strength*(reflection ? edgeGain : .84);
      deposit(field,scale*(ix+(ox-ix)*v),scale*(iy+(oy-iy)*v),power);
    }
  }
}

/** Two separable smoothing passes approximate poorer lateral than axial
 * resolution in this fixed view. The coordinates and gain are uncalibrated. */
function envelope(field:Float32Array,temp:Float32Array) {
  for(let i=2;i<N-2;i++) temp[i]=(field[i-2]+field[i+2]+2*(field[i-1]+field[i+1])+3*field[i])/9;
  for(let i=W;i<N-W;i++) field[i]=Math.abs((temp[i-W]+2*temp[i]+temp[i+W])*.25);
  for(let i=2;i<N-2;i++) temp[i]=.32*field[i]+.23*(field[i-1]+field[i+1])+.11*(field[i-2]+field[i+2]);
  for(let i=W;i<N-W;i++) field[i]=.54*temp[i]+.23*(temp[i-W]+temp[i+W]);
}

function contour(ctx:CanvasRenderingContext2D,bands:Ribbon[],reference:boolean) {
  ctx.beginPath();
  for(const {points} of bands) {
    let pen=false;
    for(const {inner,focus} of points) {
      if(focus<.5) { pen=false; continue; }
      if(pen) ctx.lineTo(...inner);
      else ctx.moveTo(...inner);
      pen=true;
    }
  }
  ctx.setLineDash(reference?[4,4]:[]);
  ctx.lineWidth=reference?1.75:2.6;
  ctx.strokeStyle=reference?"#edf3f3":"#ffbf50";
  ctx.stroke();
}

export function echoDisplay(canvas:HTMLCanvasElement) {
  canvas.width=W;
  canvas.height=H;
  const ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx) return null;
  const field=new Float32Array(N), temp=new Float32Array(N);
  const sector=new Float32Array(N), base=new Float32Array(N);
  const pixels=ctx.createImageData(W,H), random=seedStream(1397);
  const lookup=Uint8Array.from({length:2048},(_,i)=>Math.min(238,146*Math.log1p(i*.0045)));
  for(let i=0;i<N;i++) {
    const x=i%W/scale-180, y=Math.floor(i/W)/scale+13;
    const depth=Math.hypot(x,y);
    if(depth<306 && Math.abs(x)<y*1.07) {
      sector[i]=1.18-depth*.0013;
      base[i]=(random()-.5)*.082;
    }
    pixels.data[4*i+3]=255;
  }
  return (section:EchoSection, guides:boolean, reference?:EchoSection, volume?:Float32Array)=>{
    field.set(base);
    if(volume) {
      for(let i=0;i<N;i++) field[i]+=volume[i];
    } else section.bands.forEach((band,i)=>scatter(field,band,i));
    envelope(field,temp);
    for(let i=0,j=0;i<N;i++,j+=4) {
      const signal=sector[i]?lookup[Math.min(2047,Math.floor(field[i]*sector[i]*1850))]:0;
      pixels.data[j]=5+signal;
      pixels.data[j+1]=10+signal;
      pixels.data[j+2]=14+signal;
    }
    ctx.putImageData(pixels,0,0);
    if(!guides) return;
    ctx.save();
    ctx.scale(scale,scale);
    ctx.beginPath();
    ctx.moveTo(180,-13);
    const half=Math.atan(1.07);
    ctx.arc(180,-13,306,Math.PI/2-half,Math.PI/2+half);
    ctx.clip();
    ctx.shadowColor="#000";
    ctx.shadowBlur=3;
    if(reference) contour(ctx,reference.bands,true);
    contour(ctx,section.bands,false);
    ctx.font="600 14px system-ui";
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.fillStyle="#e1ebef";
    for(const [name,x,y] of section.labels) ctx.fillText(name,x,y);
    ctx.restore();
  };
}
