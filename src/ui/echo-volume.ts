import type { Perfusion } from "./coronary-case";
import { echoAxes, echoSpace, type EchoSlice, type XYZ } from "./echo-space";
import { echoTerritory } from "./echo-planes";
import { motionScale, type RegionalMotion } from "./wall-motion";
import { deposit } from "./echo-scan";
import type { EchoSection, Point, Ribbon } from "./echo-geometry";

// Rodero mean ED, voxel centres in LPS mm. See public/anatomy/README.md.
// Values 1–6 are myocardium and great vessel walls. Values 31–36 are
// lumina. Inlet caps and AV/arterial planes are not anatomical leaflets.
const nx=141, ny=120, nz=137, size=nx*ny*nz;
const origin=[-74.90449523925781,-62.416385650634766,-59.68150329589844];
const strides=[1,-1,nx,-nx,nx*ny,-nx*ny];
export function readHeartVolume(bytes:Uint8Array) {
  const labels=new Uint8Array(size);
  let count=0, at=0;
  while(at<bytes.length) {
    const tissue=bytes[at++];
    let length=0,shift=0;
    do {
      if(shift>21 || at>=bytes.length || tissue>36) throw Error("Volumen inválido");
      const b=bytes[at++];
      length+=(b&127)<<shift;
      if(b<128) break;
      shift+=7;
    } while(true);
    if(length<=0 || count+length>size) throw Error("Dimensiones del volumen inválidas");
    labels.fill(tissue,count,count+length);
    count+=length;
  }
  if(count!==size || !labels.includes(1) || !labels.includes(31)) throw Error("Volumen incompleto");
  return labels;
}

let pending:Promise<Uint8Array>|undefined;
export function loadHeartVolume() {
  return pending??=fetch(new URL("anatomy/rodero-mean.runs",document.baseURI)).then(async r=>{
    if(!r.ok) throw Error("No se pudo abrir el volumen");
    return readHeartVolume(new Uint8Array(await r.arrayBuffer()));
  }).catch(e=>{pending=undefined;throw e;});
}

function smooth(t:number) {
  t=Math.min(1,Math.max(0,t));
  return t*t*(3-2*t);
}
function dot(v:XYZ,x:number,y:number,z:number) { return v[0]*x+v[1]*y+v[2]*z; }

// Short-axis angle 0 is anterolateral, +60 anterior, +120
// anteroseptal. Transition only near adjacent sector boundaries.
function arc(angle:number,n:number,first:number,region:Uint8Array) {
  const i=Math.floor(angle), t=smooth((angle-i-.24)/.52);
  return (1-t)*region[first+(i+n)%n]+t*region[first+(i+1+n)%n];
}
function lvWeight(angle:number,h:number,region:Uint8Array) {
  const mid=arc(angle/60-1,6,7,region);
  const apex=arc((angle-60)/90,4,13,region);
  return mid+(apex-mid)*smooth((-h-10)/9);
}

// Each source point has a rest position, a reference displacement and a
// regional weight. A single cloud is shared by the four projections.
// No time, camera or slice coordinate participates in generating the tissue.
const stride=9;
export function heartCloud(labels:Uint8Array,wall:Perfusion["wall"]) {
  const region=new Uint8Array(17);
  for(const id of echoTerritory(wall)) region[id]=1;
  const {origin:c,lateral:R,anterior:F,base:D}=echoAxes;
  let seed=7519;
  const random=()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  let count=0;
  for(let i=0;i<size;i++) if(labels[i] && labels[i]<=6 || labels[i]>=31 && i%7===0)count++;
  const cloud=new Float32Array(stride*count);
  let k=0;
  for(let i=0;i<size;i++) {
    const id=labels[i], blood=id>=31;
    if(!id || (id>6 && !blood) || (blood && i%7!==0))continue;
    const x=i%nx+origin[0]+.5-c[0],y=Math.floor(i/nx)%ny+origin[1]+.5-c[1],z=Math.floor(i/(nx*ny))+origin[2]+.5-c[2];
    const h=dot(D,x,y,z),r=dot(R,x,y,z),a=dot(F,x,y,z);
    let edge=false, endo=false;
    if(!blood) for(const step of strides) {
      const n=labels[i+step];
      if(n!==id)edge=true;
      if((id===1 && n===31) || (id===2 && n===32))endo=true;
    }
    // Deterministic signed reflectors. Slight position jitter avoids a
    // lattice pattern when the probe approaches an axis of the voxel grid.
    cloud[k++]=x+.76*(random()-.5);
    cloud[k++]=y+.76*(random()-.5);
    cloud[k++]=z+.76*(random()-.5);
    const isLV=id===1||id===31, isRV=id===2||id===32;
    const taper=1-smooth((h-31)/21);
    let dr=0,da=0,local=0;
    if(isLV) {
      // Smaller inner radius contracts more than the outer shell. The tip
      // follows the longitudinal motion, without a separate apical-cap score.
      const u=r-4, radius=Math.hypot(u,a);
      const rate=.135+.15*(1-smooth((radius-22)/13));
      dr=-u*rate; da=-a*rate;
      if(wall!=="rv")
        local=lvWeight(Math.atan2(a,r)*180/Math.PI,h,region)*smooth((radius-6)/5);
    } else if(isRV) {
      // Free wall moves towards the septum, with little radial motion
      // at the insertions. Keep the LV and its septal surface independent.
      const away=Math.hypot(r-4,a);
      const free=smooth((away-32)/18);
      dr=(4-r)*.14*free;
      da=-a*.14*free;
      if(wall==="rv")local=free*smooth((-r-29)/11)*smooth((h+36)/14)*(1-smooth((h-18)/16));
    }
    const axial=taper*(3-.115*h);
    for(let j=0;j<3;j++)cloud[k++]=taper*(R[j]*dr+F[j]*da)+D[j]*axial;
    cloud[k++]=local;
    cloud[k++]=blood ? 0 : (random()-.5)*(edge?2.45:1.17);
    cloud[k++]=endo?-id:id;
  }
  return cloud;
}

// Position and scale are fixed within a sweep. The virtual probe is above
// the image. PLAX deliberately excludes the apex on the left.
const framing={
  A4C:[206,112,1.74],A2C:[176,112,1.74],PLAX:[84,187,2.5],PSAX:[204,164,2.08],
};
const chambers=["VI","VD","AI","AD","Ao"];
const halfBeam=1.9; // display slab in mm, not a calibrated beam profile

/** Sort adjacent endocardial returns by their direction from the cavity.
 * Break the outline where no tissue was seen, including on the far side of
 * the annulus. The contour is only a location guide. */
function guide(points:Point[],cx:number,cy:number):Ribbon[] {
  if(points.length<9) return [];
  const n=96, sums=new Float32Array(n*3);
  for(const [x,y] of points) {
    const j=3*Math.floor((Math.atan2(y-cy,x-cx)/Math.PI*.5+1)*n)% (3*n);
    sums[j]+=x; sums[j+1]+=y; sums[j+2]++;
  }
  const bands:Ribbon[]=[];
  let run:Ribbon|undefined,prev=-8;
  for(let j=0;j<n+1;j++){
    const i=3*(j%n), num=sums[i+2];
    if(!num)continue;
    const p:Point=[sums[i]/num,sums[i+1]/num];
    if(!run || j-prev>3 || gap(p,run.points.at(-1)!.inner)>13) {
      run={kind:"lv",points:[]};
      bands.push(run);
    }
    run.points.push({inner:p,outer:p,focus:1});
    prev=j;
  }
  return bands.filter(b=>b.points.length>2);
}
function gap(a:Point,b:Point) {return Math.hypot(a[0]-b[0],a[1]-b[1]);}

// Group voxels by the slabs they can reach over the *entire* contraction.
// Use both displacement bounds, including paradoxical motion. Neither
// seeking nor translating the plane needs to revisit the full volume.
type Slabs={view:EchoSlice["view"];bins:number[][]};
const indexByCloud=new WeakMap<Float32Array,Slabs>();
function candidates(cloud:Float32Array,view:EchoSlice["view"],normal:XYZ,distance:number) {
  let index=indexByCloud.get(cloud);
  if(!index || index.view!==view) {
    const bins=Array.from({length:12},():number[]=>[]);
    for(let k=0;k<cloud.length;k+=stride) {
      const d=dot(normal,cloud[k],cloud[k+1],cloud[k+2]);
      const delta=dot(normal,cloud[k+3],cloud[k+4],cloud[k+5]);
      const other=delta*motionScale.dyskinetic;
      const first=Math.max(0,Math.floor((d+Math.min(delta,other)-halfBeam+22)/4));
      const last=Math.min(11,Math.floor((d+Math.max(delta,other)+halfBeam+22)/4));
      for(let j=first;j<=last;j++) bins[j].push(k);
    }
    index={view,bins};
    indexByCloud.set(cloud,index);
  }
  return index.bins[Math.floor((distance+22)/4)];
}

function inside(x:number,y:number) {
  return x>0 && x<360 && Math.abs(x-180)<(y+13)*1.07 && Math.hypot(x-180,y+13)<306;
}

export function volumeSection(cloud:Float32Array,slice:EchoSlice,mode:RegionalMotion,
    squeeze:number,field:Float32Array,rv:boolean) {
  const {right,down,normal,center,distance}=echoSpace(slice);
  const [cx,cy,zoom]=framing[slice.view];
  const c=echoAxes.origin;
  const dx=c[0]-center[0],dy=c[1]-center[1],dz=c[2]-center[2];
  const loss=1-motionScale[mode], ref=squeeze>0 && loss>0;
  const sums=new Float32Array(15), target:Point[]=[], expected:Point[]=[];
  field.fill(0);
  // Project displaced 3D sources into the slice (not a warp of a frame).
  const slab=candidates(cloud,slice.view,normal,distance);
  for(let row=0;row<slab.length;row++) {
    const k=slab[row], weight=cloud[k+6], f=squeeze*(1-weight*loss);
    const x=cloud[k]+dx+f*cloud[k+3], y=cloud[k+1]+dy+f*cloud[k+4],z=cloud[k+2]+dz+f*cloud[k+5];
    const d=dot(normal,x,y,z), id=cloud[k+8];
    if(ref && id<0 && weight>=.5) {
      const rx=x+(squeeze-f)*cloud[k+3],ry=y+(squeeze-f)*cloud[k+4],rz=z+(squeeze-f)*cloud[k+5];
      if(Math.abs(dot(normal,rx,ry,rz))<halfBeam)
        expected.push([cx+zoom*dot(right,rx,ry,rz),cy+zoom*dot(down,rx,ry,rz)]);
    }
    if(Math.abs(d)>=halfBeam)continue;
    const u=cx+zoom*dot(right,x,y,z),v=cy+zoom*dot(down,x,y,z);
    if(id>=31) {
      if(id<=35) {
        const i=(id-31)*3;
        sums[i]+=u; sums[i+1]+=v; sums[i+2]++;
      }
      continue;
    }
    const w=1-(d/halfBeam)**2;
    deposit(field,u*1.5,v*1.5,cloud[k+7]*w*w);
    if(id<0 && weight>=.5 && inside(u,v))target.push([u,v]);
  }
  const labels:EchoSection["labels"]=[];
  for(let j=0;j<5;j++){
    const i=j*3,n=sums[i+2];
    if(n<145 || (j===4 && slice.view!=="PLAX")) continue;
    const u=sums[i]/n,v=sums[i+1]/n;
    if(v>26 && v<284 && u>20 && u<340 && Math.abs(u-180)<v-2)
      labels.push([chambers[j],u,v]);
  }
  const i=rv?3:0;
  const x=sums[i]/sums[i+2],y=sums[i+1]/sums[i+2];
  const bands=sums[i+2]>90?guide(target,x,y):[];
  const reference:EchoSection|undefined=ref && bands.length ? {bands:guide(expected,x,y),labels:[]} : undefined;
  return {section:{bands,labels},reference,counts:sums};
}
