import type { Perfusion } from "./coronary-case";
import type { EchoSlice } from "./echo-space";
import { coronaryTubes, coronaryView, wallMap } from "./heart-coronaries";
import { excursionLoss, motionField } from "./heart-motion";
import { cornerRadius, heartSlice, sliceField, sliceView } from "./heart-slice";
import type { MotionFrame } from "./lead-map-motion";
import type { RhythmState } from "./rhythm-clock";

type HeartFrame = MotionFrame | RhythmState | null;
type Plane = ReturnType<typeof heartSlice>;

// Shader modes: 0 silent, 1 timing only, 2 ordered, 3 fibrillation, 4 flutter.
const atrialMode: Record<RhythmState["atrial"], number> = {
  none: 0, ectopic: 1, retrograde: 1, stimulated: 1, sinus: 2, af: 3, flutter: 4,
};

// Mean adult anatomy in LPS millimetres. See public/anatomy/README.md.
// This is a teaching illustration. Neither activation nor mechanical
// displacement is fitted to a patient or passed to the ECG generator.
const vertex = `#version 300 es
precision highp float;
in vec3 point;
in vec3 normal;
in float region;
in float shade;
in float wall;
in vec4 mechanics;
uniform float loss;
uniform bool highlight;
out float territory;
uniform vec2 rotation;
uniform vec2 scale;
uniform highp int cutPass;
uniform vec3 cutCenter;
uniform mat3 cutBasis;
uniform vec2 cutHalf;
out vec3 cut;
uniform vec4 cycle;
// Case time in seconds (-1 for the single-beat view), atrial and ventricular
// display modes, and the mesh label of the ventricle activated later.
uniform vec4 rhythm;
uniform bool spatial;
out vec3 n;
out vec3 base;
out float occlusion;
out float front;
out float excitation;
mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec3 orient(vec3 p) {
  // Front of the patient towards the viewer.
  vec3 v = vec3(p.x, p.z, -p.y);
  v.xz = turn(rotation.x) * v.xz;
  v.yz = turn(rotation.y) * v.yz;
  return v;
}
vec4 projectHeart(vec3 p) {
  vec3 v = orient(p - vec3(-4.,0.,7.));
  return vec4(v.xy*scale,-v.z/170.,1.);
}
// Local shortening towards the two mean atrial vertex positions, with a
// continuous falloff near the vessels and AV plane on this single surface.
vec3 shorten(vec3 center) {
  vec3 offset = center-point;
  return offset*(1.-smoothstep(24.,45.,length(offset)));
}
void activity(int id, float progress, float delay) {
  front = excitation = 0.;
  if (id>4) return;
  float mode = id<=2 ? rhythm.z : rhythm.y;
  if (mode==0.) return;
  if (mode==3.) {
    // Fragmented light in the affected chambers, without a directed front.
    // Case time alone drives the pattern, including on pause and rewind.
    float t = rhythm.x;
    float patches = sin(.19*point.x+.11*point.y+19.*t)
                  + sin(.21*point.y-.16*point.z-27.*t)
                  + sin(.24*point.z-.17*point.x+35.*t);
    excitation = .14+.86*smoothstep(-1.4,1.4,patches);
    front = .7*smoothstep(1.2,2.6,patches);
    return;
  }
  if (progress<0.) return;
  if (mode==4.) {
    // One turn per F cycle, with no assertion about the circuit's location.
    float angle = atan(point.z-27.,point.x+30.) - 6.2831853*progress;
    excitation = .18+.82*smoothstep(-.8,.8,cos(angle+.8));
    front = .8*smoothstep(.72,1.,cos(angle));
    return;
  }
  float remaining = 1.-smoothstep(1.,2.,progress);
  if (mode==1.) {
    // Without a supported route, indicate timing only.
    excitation = smoothstep(0.,.8,progress)*remaining;
    return;
  }
  // Offset the order within this QRS only. The overlapping portions are
  // illustrative, not estimates of local conduction times or velocities.
  if (id<=2 && rhythm.w>0.) delay = .62*delay + (float(id)==rhythm.w ? .38 : 0.);
  float time = progress*1.36-.18-delay;
  front = 1.-smoothstep(.025,.16,abs(time));
  excitation = smoothstep(-.1,.06,time)*remaining;
}
void main() {
  if (cutPass==2) {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.-1.;
    cut = vec3(corner*cutHalf,0.);
    gl_Position = projectHeart(cutCenter + cutBasis*cut);
    return;
  }
  vec3 p = point;
  float contraction = cycle.w;
  // Radial shortening and opposed basal/apical rotation around the long
  // axis, attenuated above the AV plane. Avoid seams at chamber boundaries.
  vec3 apex = vec3(46., -35., -43.);
  vec3 axis = normalize(vec3(-58., 43., 59.));
  float height = dot(point-apex,axis);
  vec3 radial = point - (apex + axis*height);
  float weight = contraction*(1.-smoothstep(65.,124.,height));
  float twist = .14*weight*(1.-2.*smoothstep(8.,92.,height));
  p += weight*(axis*(7.-.11*height) - .135*radial) + twist*cross(axis,radial);
  vec3 localNormal = normal;
  if (loss>0. && mechanics.x>0. && weight>0.) {
    // Split the original radial scale + twist into its magnitude and angle.
    // Keep passive rotation, remove part (or more than all) of the active
    // radial and long-axis excursion, using the SAME sampled contraction.
    vec2 polar = vec2(1.-.135*weight,twist);
    vec3 contracted = polar.x*radial + twist*cross(axis,radial);
    vec3 excursion = contracted*(1./length(polar)-1.) - weight*axis*(7.-.11*height);
    p += loss*mechanics.x*excursion;
    localNormal -= loss*dot(normal,excursion)*mechanics.yzw;
  }
  if (rhythm.x>=0. && cycle.z>0.) {
    vec3 atria = shorten(vec3(-48.,1.,14.)) + shorten(vec3(-13.,33.,39.));
    p += .10*cycle.z*smoothstep(85.,105.,height)*atria;
  }
  gl_Position = projectHeart(p);
  // Interpolate signed plane distance on the displaced triangles in LPS.
  cut = cutPass==1 ? transpose(cutBasis)*(p-cutCenter) : vec3(0.);
  n = normalize(orient(localNormal + twist*cross(axis,localNormal)));
  occlusion = shade;
  territory = highlight ? wall : 0.;
  int id = int(region+.5);
  bool left = id==1 || id==3 || id==5 || id==7;
  bool chamber = id<=4;
  base = left ? vec3(.86,.43,.36) : vec3(.64,.32,.33);
  if (!chamber) base = left ? vec3(.89,.46,.38) : vec3(.39,.57,.65);
  // Schematic timing, not simulated cell-to-cell conduction. Progress
  // drives a moving front across the mesh; colour fades during recovery.
  float progress = id<=2 ? cycle.y : cycle.x;
  float delay = id<=2 ? clamp((height+point.y*.25)/94.,0.,1.)
                     : clamp(distance(point,vec3(-46.,10.,43.))/100.,0.,1.);
  if (rhythm.x>=0.) {
    activity(id,progress,delay);
    return;
  }
  // Outside the simple sinus scenario, colour the chamber as a whole.
  // Avoid suggesting a normal wavefront for an abnormal conduction pattern.
  if (!spatial) delay = .5;
  float time = progress*1.36-.18-delay;
  float recovery = smoothstep(.0,.7,cycle.z+.22*delay-.22);
  if (id>=3) recovery = smoothstep(0.,1.,cycle.y);
  front = chamber && spatial ? (1.-smoothstep(.025,.16,abs(time))) : 0.;
  excitation = chamber ? smoothstep(-.1,.06,time)*(1.-recovery) : 0.;
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 n;
in vec3 base;
in float occlusion;
in float front;
in float excitation;
in float territory;
uniform bool vessel;
in vec3 cut;
uniform vec2 cutHalf;
uniform float cutRatio;
uniform highp int cutPass;
// 0 = original activation, 1 = acute, 2 = old infarct, 3 = at risk.
uniform int overlay;
out vec4 pixel;
float edgeDistance() {
  const float radius = ${cornerRadius.toFixed(1)};
  vec2 d = abs(cut.xy)-cutHalf+radius;
  return length(max(d,0.)) + min(max(d.x,d.y),0.) - radius;
}
float mmPerPixel(float d) {
  return max(.001,length(vec2(dFdx(d),dFdy(d)))*cutRatio);
}
vec3 section(vec3 color) {
  if (cutPass==0) return color;
  float distancePx = abs(cut.z)/min(2.5,mmPerPixel(cut.z));
  if (edgeDistance()>0.) return color;
  color = mix(color,vec3(.01,.38,.36),.68*(1.-smoothstep(1.,2.,distancePx)));
  return mix(color,vec3(.67,1.,.94),1.-smoothstep(.55,1.25,distancePx));
}
void main() {
  if (cutPass==2) {
    float d = edgeDistance();
    float width = mmPerPixel(d);
    float inside = 1.-smoothstep(-.5*width,.5*width,d);
    float edge = smoothstep(-1.7*width,-.65*width,d);
    vec3 color = mix(vec3(.20,.86,.78),vec3(.03,.55,.54),edge);
    pixel = vec4(color,inside*mix(.16,.94,edge));
    return;
  }
  vec3 normal = normalize(n);
  vec3 light = normalize(vec3(-.45,.74,.68));
  float diffuse = max(0.,dot(light,normal));
  float bounce = max(0.,dot(normal,normalize(vec3(.8,-.3,.4))));
  float spec = pow(max(0.,dot(normal,normalize(light+vec3(0,0,1)))),24.);
  float rim = pow(1.-max(0.,normal.z),3.);
  if (vessel) {
    vec3 mint = mix(vec3(.0,.24,.21),vec3(.02,.82,.7),smoothstep(.18,.85,normal.z));
    pixel = vec4(mint+vec3(.28,.17,.21)*(diffuse+.6*spec),1.);
    return;
  }
  // Reserve gold and mint for anatomical marks. The electrical wavefront
  // remains visible as a lightness change, independent of local shortening.
  if (overlay!=0) {
    vec3 gold = overlay==2 ? vec3(.98,.79,.53) : vec3(1.,.68,.14);
    float strength = overlay==3 ? .74 : 1.;
    vec3 color=mix(base,gold,territory*strength);
    color *= (.59+.4*diffuse+.16*bounce+.16*excitation)*occlusion;
    color += vec3(.18,.15,.13)*(spec+rim*.65+front*.72);
    pixel = vec4(section(color),1.);
    return;
  }
  vec3 color = mix(base,vec3(.09,.65,.58),excitation*.92);
  color = color*(.57+.46*diffuse+.13*bounce)*occlusion;
  color += vec3(.19,.155,.13)*(spec+rim*.7);
  color = mix(color,vec3(1.,.87,.43),front*.91);
  pixel = vec4(section(color),1.);
}`;

let asset: Promise<ArrayBuffer> | undefined;
function fetchMesh() {
  asset ??= fetch(new URL("anatomy/heart.bin",document.baseURI)).then(async response => {
    if (!response.ok) throw new Error("Sin malla");
    const bytes = await response.arrayBuffer();
    const [vertices, count] = new Uint32Array(bytes,0,2);
    if (!vertices || !count || bytes.byteLength !== 8 + vertices*13 + count*4) throw new Error("Malla incompleta");
    return bytes;
  }).catch(error => { asset = undefined; throw error; });
  return asset;
}

// Area-weighted vertex normals and a soft crease shadow from local curvature.
function surface(positions: Float32Array, indices: Uint32Array) {
  const normals = new Float32Array(positions.length);
  const shade = new Float32Array(positions.length/3);
  for (let i=0; i<indices.length; i+=3) {
    const a=indices[i]*3, b=indices[i+1]*3, c=indices[i+2]*3;
    const x=positions[b]-positions[a], y=positions[b+1]-positions[a+1], z=positions[b+2]-positions[a+2];
    const u=positions[c]-positions[a], v=positions[c+1]-positions[a+1], w=positions[c+2]-positions[a+2];
    for (const j of [a,b,c]) {
      normals[j]+=y*w-z*v; normals[j+1]+=z*u-x*w; normals[j+2]+=x*v-y*u;
    }
  }
  for (let i=0; i<normals.length; i+=3) {
    const len = Math.hypot(normals[i],normals[i+1],normals[i+2]) || 1;
    for (let j=i; j<i+3; j++) normals[j]/=len;
  }
  for (let i=0; i<indices.length; i++) {
    const a=indices[i]*3,b=indices[i%3===2?i-2:i+1]*3;
    let depth=0;
    for (let k=0;k<3;k++) depth+=normals[a+k]*(positions[b+k]-positions[a+k]);
    shade[indices[i]]+=depth;
  }
  for (let i=0; i<shade.length; i++) shade[i]=1-Math.min(.37,Math.max(0,shade[i]*.12));
  return {normals,shade};
}

// Probe the same canvas and attributes the lightweight renderer will use.
// If WebGL is disabled, skip the large MQ bundle entirely.
export function webglAvailable(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>("canvas.lm-heart");
  const context = canvas?.getContext("webgl2",{antialias:true,alpha:true});
  return !!context && !context.isContextLost();
}

function renderer(canvas: HTMLCanvasElement, bytes: ArrayBuffer, spatial: boolean) {
  const context = canvas.getContext("webgl2",{antialias:true,alpha:true});
  if (!context) throw new Error("Sin WebGL");
  const gl = context;
  const [count, elements] = new Uint32Array(bytes,0,2);
  const points = new Float32Array(bytes,8,count*3);
  const indices = new Uint32Array(bytes,8+12*count,elements);
  const regions = new Uint8Array(bytes,8+12*count+4*elements,count);
  const {normals,shade}=surface(points,indices);
  const program=gl.createProgram()!;
  for (const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const) {
    const shader=gl.createShader(type)!;
    gl.shaderSource(shader,code); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader");
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error("Programa 3D");
  gl.useProgram(program);
  const buffers:WebGLBuffer[]=[];
  function buffer(target:number, data:BufferSource) {
    const b=gl.createBuffer()!;
    buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);
  }
  function attribute(name:string,data:Float32Array<ArrayBuffer>|Uint8Array<ArrayBuffer>,size:number) {
    buffer(gl.ARRAY_BUFFER,data);
    const loc=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,size,data instanceof Uint8Array?gl.UNSIGNED_BYTE:gl.FLOAT,false,0,0);
  }
  attribute("point",points,3);
  attribute("normal",normals,3);
  attribute("region",regions,1);
  attribute("shade",shade,1);
  buffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  const uniform = (key:string) => gl.getUniformLocation(program,key);
  const rotation=uniform("rotation"), scale=uniform("scale"), cycle=uniform("cycle"), rhythm=uniform("rhythm");
  const overlay=uniform("overlay"), vessel=uniform("vessel");
  const loss=uniform("loss"), highlight=uniform("highlight");
  const cutPass=uniform("cutPass"), cutRatio=uniform("cutRatio");
  const cutCenter=uniform("cutCenter"), cutBasis=uniform("cutBasis"), cutHalf=uniform("cutHalf");
  const vessels = new Map<string,{vao:WebGLVertexArrayObject;count:number}>();
  let shown:Perfusion["wall"] | null = null;
  let field:Float32Array | undefined;
  const wallBuffer=gl.createBuffer()!, motionBuffer=gl.createBuffer()!;
  buffers.push(wallBuffer,motionBuffer);
  function setField(name:string, buffer:WebGLBuffer, values:Float32Array<ArrayBuffer> | undefined, size:number) {
    const loc=gl.getAttribLocation(program,name);
    if (!values) { gl.disableVertexAttribArray(loc); return; }
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);
  }
  function drawOverlay(p:Perfusion|null) {
    const wall = p?.wall ?? "none";
    const artery = p && (p.layer==="artery" || p.layer==="both") ? p.artery : "none";
    if (wall!==shown) {
      shown=wall;
      const color=wall==="none" || wall==="diffuse"?undefined:wallMap(points,regions,wall);
      const motion=color?motionField(points,indices,color):undefined;
      field=motion;
      setField("wall",wallBuffer,color,1);
      setField("mechanics",motionBuffer,motion,4);
    }
    gl.uniform1f(loss,excursionLoss(p));
    gl.uniform1i(highlight,Number(p?.layer==="wall" || p?.layer==="both"));
    // Keep the electrical cue neutral when both anatomical layers are hidden.
    gl.uniform1i(overlay,!p?0:p.phase==="acute"?1:p.phase==="chronic"?2:3);
    gl.drawElements(gl.TRIANGLES,elements,gl.UNSIGNED_INT,0);
    if (artery==="none") return;
    const routeKey=wall+"/"+artery;
    let route = vessels.get(routeKey);
    if (!route) {
      const tubes=coronaryTubes(points,normals,artery,field);
      route={vao:gl.createVertexArray()!,count:tubes.indices.length};
      vessels.set(routeKey,route);
      gl.bindVertexArray(route.vao);
      attribute("point",tubes.points,3);
      attribute("normal",tubes.normals,3);
      if (tubes.motion) attribute("mechanics",tubes.motion,4);
      buffer(gl.ELEMENT_ARRAY_BUFFER,tubes.indices);
    } else gl.bindVertexArray(route.vao);
    gl.uniform1i(vessel,1);
    gl.drawElements(gl.TRIANGLES,route.count,gl.UNSIGNED_INT,0);
    gl.uniform1i(vessel,0);
    gl.bindVertexArray(null);
  }
  gl.uniform1i(uniform("spatial"), Number(spatial));
  gl.enable(gl.DEPTH_TEST);
  return {
    draw(yaw:number, pitch:number, frame:HeartFrame, perfusion:Perfusion|null, plane:Plane|null) {
      const ratio = Math.min(devicePixelRatio,2);
      const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);
      if (!w || !h) return;
      if (w!==canvas.width || h!==canvas.height) {canvas.width=w;canvas.height=h;}
      const dim=Math.min(w,h)/(plane?sliceField:81);
      gl.viewport(0,0,w,h);
      gl.uniform2f(rotation,yaw,pitch); gl.uniform2f(scale,dim/w,dim/h);
      if (frame && "squeeze" in frame) {
        const ventricles = frame.ventricular==="none" ? 0 : frame.ventricular==="vf" ? 3 :
          frame.ventricular==="normal" && frame.branch!=="none" ? 2 : 1;
        const delayed = frame.branch==="lbbb" ? 1 : frame.branch==="rbbb" ? 2 : 0;
        gl.uniform4f(rhythm,frame.t/1000,atrialMode[frame.atrial],ventricles,delayed);
        gl.uniform4f(cycle,frame.a??-1,frame.v??-1,frame.kick,frame.squeeze);
      } else {
        gl.uniform4f(rhythm,-1,0,0,0);
        gl.uniform4f(cycle,frame?.atrial??0,frame?.ventricular??0,frame?.repolarization??0,frame?.contraction??0);
      }
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(cutPass,plane?1:0);
      if (plane) {
        gl.uniform1f(cutRatio,ratio);
        gl.uniform3fv(cutCenter,plane.center);
        gl.uniformMatrix3fv(cutBasis,false,plane.basis);
        gl.uniform2fv(cutHalf,plane.half);
      }
      drawOverlay(perfusion);
      if (plane) {
        // Keep depth testing so tissue occludes the far side of the sheet.
        gl.uniform1i(cutPass,2);
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }
    },
    dispose() {
      for (const {vao} of vessels.values()) gl.deleteVertexArray(vao);
      for (const b of buffers) gl.deleteBuffer(b);
      gl.deleteProgram(program);
    },
  };
}

export function mountHeart(container:HTMLElement, spatial:boolean) {
  const canvas=container.querySelector<HTMLCanvasElement>(".lm-heart")!;
  const hint=container.querySelector<HTMLElement>(".lm-heart-hint")!;
  const reset=container.querySelector<HTMLButtonElement>("[data-heart-center]")!;
  let perfusion:Perfusion|null = null, start = coronaryView(null);
  let manual:typeof start|null = null, beforeEcho:typeof start|null = null;
  let last:HeartFrame=null, disposed=false;
  let gpu: ReturnType<typeof renderer> | undefined;
  let slice:EchoSlice|null = null, plane:Plane|null = null;
  const draw=()=>{
    const {yaw,pitch}=manual??start;
    gpu?.draw(yaw,pitch,last,perfusion,plane);
  };
  const observer=new ResizeObserver(draw);
  observer.observe(canvas);
  const unavailable=()=> {
    hint.textContent="Vista 3D no disponible. Puedes recorrer el ECG y los mapas.";
    canvas.hidden=reset.hidden=true;
  };
  fetchMesh().then(bytes=>{
    if (disposed) return;
    gpu=renderer(canvas,bytes,spatial);
    draw(); canvas.dataset.ready="true";
    hint.textContent=slice?"Gira con las flechas":"Arrastra para girar";
  }).catch(()=>{ if (!disposed) unavailable(); });
  canvas.addEventListener("webglcontextlost",unavailable);
  function rotate(x:number,y:number) {
    const {yaw,pitch}=manual??start;
    manual={yaw:yaw+x,pitch:Math.max(-1.4,Math.min(1.4,pitch+y))};
    draw();
  }
  let x=0,y=0;
  canvas.addEventListener("pointerdown",e=>{
    if (!e.isPrimary) return;
    x=e.clientX;y=e.clientY;canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove",e=>{
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    rotate((x-e.clientX)*.012,(e.clientY-y)*.012);
    x=e.clientX;y=e.clientY;
  });
  canvas.addEventListener("keydown",e=>{
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    rotate(e.key==="ArrowLeft"?.18:e.key==="ArrowRight"?-.18:0,e.key==="ArrowDown"?.18:e.key==="ArrowUp"?-.18:0);
  });
  reset.onclick=()=>{manual=null;draw();};
  return { update(frame:MotionFrame|null) { last=frame;draw(); },
    setSlice(next:EchoSlice|null) {
      if (next?.view===slice?.view && next?.offset===slice?.offset) return;
      if (next && !slice) {
        beforeEcho=manual;
        start=sliceView(coronaryView(perfusion));
      } else if (!next) {
        manual=beforeEcho;
        start=coronaryView(perfusion);
      }
      slice=next;
      plane=next?heartSlice(next):null;
      if(gpu && !canvas.hidden)hint.textContent=next?"Gira con las flechas":"Arrastra para girar";
      canvas.setAttribute("aria-label",next
        ?"Corazón en tres dimensiones con plano de corte. Usa las flechas para girar."
        :"Corazón en tres dimensiones. Arrastra o usa las flechas para girar.");
      draw();
    },
    setPerfusion(next:Perfusion|null) {
      const resetView = next?.reset!==perfusion?.reset || next?.wall!==perfusion?.wall;
      if (!resetView && next?.phase===perfusion?.phase && next?.layer===perfusion?.layer &&
          next?.artery===perfusion?.artery && next?.motion===perfusion?.motion) return;
      start=plane?sliceView(coronaryView(next)):coronaryView(next);
      if (resetView) manual=beforeEcho=null;
      perfusion=next;
      draw();
    },
    updateRhythm(frame:RhythmState) { last=frame;draw(); },
    dispose(){ disposed=true;observer.disconnect();gpu?.dispose(); } };
}
