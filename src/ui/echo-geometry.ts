import { ECHO_VIEWS, type EchoView } from "./teaching-echo";
import { motionScale, type RegionalMotion } from "./wall-motion";

/** Transducer above (180,0). Screen x right, y down. Unitless drawing
 * coordinates, not mm. A ribbon links corresponding inner and outer points. */
export type Point = [number, number];
export interface Edge { inner:Point; outer:Point; focus:number }
export interface Ribbon {
  kind:"lv"|"rv"|"valve"|"outline"|"papillary";
  points:Edge[];
}
export interface EchoSection {
  bands:Ribbon[];
  labels:[string,number,number][];
}
export interface Region { affected:readonly number[]; rv:boolean }

const {sin,cos,PI}=Math;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
function smooth(x:number) { const t=clamp(x); return t*t*(3-2*t); }
function edge(inner:Point,outer:Point,focus=0):Edge { return {inner,outer,focus}; }
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

/** Smooth only the transition between adjacent segments. Wrap on the short
 * axis, but never blend across the mitral annulus or through the apex. */
function coverage(ids:readonly number[],at:number,region:Region,ring=false) {
  const i=Math.floor(at), n=ids.length;
  const weight=(j:number)=>Number(region.affected.includes(ids[ring?(j+n)%n:Math.max(0,Math.min(n-1,j))]));
  return mix(weight(i),weight(i+1),smooth((at-i-.22)/.56));
}

export function echoSection(view:EchoView, region:Region, motion:RegionalMotion, squeeze:number):EchoSection {
  const f=Number.isFinite(squeeze)?clamp(squeeze):0;
  const local=(weight:number,level=f)=>level*mix(1,motionScale[motion],weight);
  const bands:Ribbon[]=[], labels:EchoSection["labels"]=[];
  const walls=ECHO_VIEWS[view].walls;
  function ribbon(kind:Ribbon["kind"],count:number,draw:(t:number)=>Edge) {
    const points=Array.from({length:count+1},(_,i)=>draw(i/count));
    bands.push({kind,points});
    return points;
  }
  // A quadratic centreline with a finite width in its normal direction.
  function line(a:Point,b:Point,c:Point,width:number,kind:Ribbon["kind"]="outline") {
    ribbon(kind,40,t=>{
      const x=mix(mix(a[0],b[0],t),mix(b[0],c[0],t),t);
      const y=mix(mix(a[1],b[1],t),mix(b[1],c[1],t),t);
      const dx=mix(b[0]-a[0],c[0]-b[0],t),dy=mix(b[1]-a[1],c[1]-b[1],t);
      const d=.5*width/(Math.hypot(dx,dy)||1);
      return edge([x+d*dy,y-d*dx],[x-d*dy,y+d*dx]);
    });
  }
  // Context landmarks only. Leaflet positions illustrate the two phases,
  // without separate valve timings, pressure calculations or Doppler.
  function leaflets(a:Point,b:Point) {
    const closure=smooth(f*6);
    const [x,y]=a, dx=b[0]-x, dy=b[1]-y;
    const tip=(t:number,depth:number):Point=>[x+dx*t+dy*depth,y+dy*t-dx*depth];
    line(a,tip(.21,.12),tip(mix(.2,.54,closure),mix(.38,.07,closure)),3.4,"valve");
    line(b,tip(.82,.09),tip(mix(.83,.54,closure),mix(.27,.07,closure)),3,"valve");
  }

  if(view==="PSAX") {
    // Mid papillary level. Rotate the polar diagram 60 degrees clockwise:
    // anteroseptal at 12, anterior at 2, inferolateral at 6 o'clock.
    const ring=(sector:number,rest=false)=>{
      const a=(-30-60*sector)*PI/180;
      const focus=coverage(ECHO_VIEWS.PSAX.segments,sector,region,true);
      const k=rest?0:local(focus);
      const radius=65-17*k+2*cos(2*a);
      const pos=(r:number):Point=>[191+r*cos(a),163+r*sin(a)];
      return edge(pos(radius),pos(radius+18+7*k),focus);
    };
    ribbon("lv",144,t=>ring(t*6));
    // The two RV insertions follow the septum. Its free wall has a
    // separate motion field, with no LV segment number.
    const rv=ribbon("rv",88,t=>{
      const sector=.44+t*2.22, a=(-30-60*sector)*PI/180;
      const [sx,sy]=ring(sector).outer, [rx,ry]=ring(sector,true).outer;
      const arch=sin(PI*t), w=smooth(arch*1.65);
      // Separate radial excursion from septal translation. Otherwise
      // dyskinesis can still appear inward at the centre of the RV wall.
      const x=mix(sx,rx,w), y=mix(sy,ry,w);
      const focus=region.rv?w:0;
      const r=arch*(49-17*local(focus));
      const pos=(d:number):Point=>[x+d*cos(a),y+d*sin(a)];
      return edge(pos(r),pos(r+(8+3*local(focus))*w),focus);
    });
    for(const s of [5.37,3.14]) {
      const [x,y]=ring(s).inner;
      const a=(-30-60*s)*PI/180;
      line([x,y],[x-12*cos(a),y-12*sin(a)],[x-21*cos(a+.07),y-21*sin(a+.07)],15,"papillary");
    }
    const [vx,vy]=rv[44].inner, [sx,sy]=ring(1.55).outer;
    labels.push(["VI",191,163],["VD",(vx+sx)/2,(vy+sy)/2]);
  } else if(view==="PLAX") {
    // Only the basal and mid LV enter the parasternal long axis sector.
    // The apex extends beyond the left edge, the aorta exits on the right.
    const [septum,posterior]=walls.map((ids,side)=>ribbon("lv",64,t=>{
      const sign=side?1:-1, focus=coverage(ids,2*t-.5,region), k=local(focus);
      const x=(side?235:227)-t*240-10*f*(1-t);
      const centre=157+23*t-6*sin(PI*t);
      const y=centre+sign*(49+4*sin(PI*t)-24*t*t-14*k);
      return edge([x,y],[x+sign*3,y+sign*(15+6*k)],focus);
    }));
    const upper=septum[0].inner, lower=posterior[0].inner;
    const hinge:Point=[upper[0]+8,upper[1]+41];
    // RV outflow, proximal aorta, left atrium and the anterior mitral leaflet.
    line([85,79],[168,33],septum[0].outer,8);
    const root=upper[1]-8;
    line(upper,[267,root-4],[330,root-15],8);
    line(hinge,[293,root+37],[342,root+28],8);
    line(lower,[308,230],[335,root+30],9);
    const opening=smooth(f*3);
    line([243,root+2],[246,root+9],[246+15*opening,root+21-16*opening],3,"valve");
    line([249,root+44],[250,root+36],[246+17*opening,root+21+13*opening],3,"valve");
    leaflets(lower,hinge);
    labels.push(["VD",161,79],["VI",140,161],["Ao",279,root+18],["AI",281,182]);
  } else {
    const four=view==="A4C";
    const base=194-13*f;
    const wall=(side:number,t:number,level:number)=>{
      const sign=side?1:-1, focus=coverage(walls[side],3*t-.5,region);
      // Arc from annulus to apex. A common tip ensures continuity even
      // if only one of the apical segments has reduced contraction.
      const a=t*PI/2, c=cos(a);
      const k=local(focus,level), z=sin(a*(.76+.24*t));
      const mid=180+(four?27:5)*(1-z);
      const r=(four?42:47)+10*sin(PI*t)+16*sin(a)**4;
      const x=mid+sign*c*(r-14*k);
      const y=base-(base-44)*z;
      const h=(15+6*mix(k,level,smooth((t-.87)/.13)))*(.60+.40*smooth(t*9));
      const bend=smooth((t-.65)/.35)*PI/2;
      return edge([x,y],[x+sign*h*cos(bend),y-h*sin(bend)],focus);
    };
    const [left,right]=[0,1].map(side=>ribbon("lv",96,t=>wall(side,t,f)));
    const a=left[0].inner, b=right[0].inner;
    leaflets(a,b);
    const floor:Point=[(a[0]+b[0])/2,266];
    const junction:Point=[a[0]-4-f*7,244];
    line(a,[junction[0]-8,215],junction,7);
    line(junction,[junction[0]+4,266],floor,8);
    line(b,[b[0]+25,266],floor,9);
    labels.push(["VI",four?197:182,124],["AI",floor[0],228]);
    if(four) {
      const attach=left[67].outer, restX=wall(0,67/96,0).outer[0];
      const lateral=ribbon("rv",72,t=>{
        const w=1-smooth((t-.68)/.32);
        const focus=region.rv?w:0, k=local(focus);
        const x=mix(95,mix(attach[0],restX,w),t)-18*sin(PI*t)+14*k*w;
        const y=mix(base-12,attach[1],t)-7*sin(PI*t);
        const h=(8+3*k)*w;
        return edge([x,y],[x-h,y-.6*h*sin(PI*t)],focus);
      });
      const free=lateral[0].inner,septal=left[5].outer;
      leaflets(free,septal);
      line(free,[70,247],[116,252],8);
      line([116,252],[140,258],junction,8);
      line(septal,[a[0]-6,base+15],a,6);
      labels.push(["VD",(lateral[26].inner[0]+left[22].outer[0])/2,131],["AD",124,215]);
    }
  }
  return {bands,labels};
}
