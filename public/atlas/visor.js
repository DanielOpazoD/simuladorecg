/* Adaptación del visor de MQ1995 para ECG Lab, 2026-12-29.
 * SPDX-License-Identifier: GPL-3.0-or-later
 * The atlas keeps MQ1995's controls and clock. Embedded scenes select
 * sinus frames or drive the original maps from separate chamber events. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const send = state => {
    // No case or personal data in either direction. This sandbox emits
    // only fixed status messages to the window that embeds it.
    if (parent !== window) parent.postMessage('mq:' + state, '*');
  };
  function failed() {
    send('failed');
    if (parent === window) document.body.textContent = 'Para ver el atlas se necesita WebGL 2.';
  }
  const settings = new URLSearchParams(location.hash.slice(1));
  const rhythmScene = settings.get('escena') === 'ritmo';
  const caseScene = rhythmScene || settings.get('escena') === 'caso';
  if (caseScene) document.documentElement.dataset.scene = 'case';
  if (rhythmScene) document.documentElement.style.opacity = '0';
  const themes = ['chiaro', 'scuro'];
  const theme = themes.includes(settings.get('tema')) ? settings.get('tema') : 'chiaro';
  const views = [
    ['cuore', 'Corazón', 'M12 21 4 13C-3 5 7-1 12 6c5-7 15-1 8 7z'],
    ['triangolo', 'Einthoven', 'M2 4h20L12 21z'],
    ['cerchio', 'Eje QRS', 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM1 12h22M12 1v22'],
    ['sezione', 'Precordiales', 'M2 12h4l3-8 5 16 3-8h5'],
  ];
  const modes = [['spaccato', 'Corte'], ['intero', 'Exterior'], ['trasparente', 'Transparente'], ['valvole', 'Válvulas']];
  const hints = {
    triangolo: 'Compara I, II y III en el mismo instante. La suma de I y III da II.',
    cerchio: 'Compara el vector instantáneo con el eje del QRS más cercano, estimado con I y aVF.',
    sezione: 'Sigue la progresión de R de V1 a V6. En este corte se proyectan los seis electrodos a la misma altura.',
  };
  const icon = d => '<svg viewBox="0 0 24 24" class="i" aria-hidden="true"><path d="' + d + '"/></svg>';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function mountOrbit() {
    const action = document.createElement('div');
    action.id = 'mq-orbit';
    action.append(byId('n-centro'), byId('b-eti'));
    document.querySelector('.stage').append(action);
  }

  // Use the original anatomical anchors and visibility checks. One group
  // per view keeps narrow case panels readable. Full labels stay in Atlas.
  function sceneLabels(engine) {
    const names = new Map([
      ['Nodo senoatriale', 'Nodo SA'], ['Nodo atrioventricolare', 'Nodo AV'],
      ['Fascio di Bachmann', 'Bachmann'], ['Fibre di Purkinje', 'Purkinje'],
      ['Branca destra', 'Rama der.'], ['Branca sinistra', 'Rama izq.'],
      ['Atrio destro', 'AD'], ['Atrio sinistro', 'AI'], ['Setto interventricolare', 'Tabique IV'],
      ['Ventricolo destro', 'VD'], ['Ventricolo sinistro', 'VI'],
      ['Auricola destra', 'Orejuela der.'], ['Auricola sinistra', 'Orejuela izq.'],
      ['Valvola mitrale', 'Mitral'], ['Valvola tricuspide', 'Tricúspide'],
      ['Valvola aortica', 'Aórtica'], ['Valvola polmonare', 'Pulmonar'],
      ['Coronaria destra', 'Coronaria derecha'], ['Circonflessa', 'Circunfleja'],
      ['Interventricolare anteriore', 'Descendente ant.'],
      ['Interventricolare posteriore', 'Descendente post.'],
    ]);
    for (const label of engine.ETIS) {
      // Keep the case view to major arteries. The unmodified full atlas
      // also labels veins and the common left main.
      if (label.g === 'coronarie' && !names.has(label.n)) label.g = '';
      if (!names.has(label.n)) continue;
      label.d.textContent = names.get(label.n);
      label.w = 0;
    }
    const button = byId('b-eti');
    let coronary = false;
    function show(enabled) {
      const mode = engine.st.mode;
      const group = mode === 'valvole' ? 'valvole' : coronary ? 'coronarie' :
        mode === 'intero' ? 'camere' : 'conduzione';
      engine.usaEti(enabled ? [group] : [], false);
    }
    button.onclick = () => show(!engine.etiOn.size);
    window.addEventListener('keydown', event => {
      if (event.code !== 'KeyL' || event.altKey || event.ctrlKey || event.metaKey) return;
      event.stopImmediatePropagation();
      if (!event.repeat) button.click();
    }, true);
    return (useCoronaries = false) => {
      coronary = useCoronaries;
      show(engine.etiOn.size > 0);
    };
  }

  const walls = ['none','anterior','inferior','lateral','posterior','rv','diffuse','posterolateral'];
  const arteries = ['none','lad','rca','lcx'];
  const phases = ['acute','chronic','risk'];
  function validPerfusion(p) {
    return p === undefined || !!p && walls.includes(p.wall) && arteries.includes(p.artery) &&
      ['both','wall','artery','off'].includes(p.layer) && phases.includes(p.phase) &&
      (p.motion === undefined || (typeof p.motion === 'string' && Object.hasOwn(excursion,p.motion))) &&
      Number.isSafeInteger(p.reset) && p.reset >= 0;
  }

  // Ship with the exact, pinned bca068e geometry. Its single arterial mesh
  // consists of 39 connected components (13 tubes and 26 end caps).
  // The regions below follow its topology, not a screen-space stroke.
  function coronaryGroups({ THREE }, geo) {
    const pos = geo.attributes.position;
    if (pos.count !== 5240 || geo.index.count !== 10012*3) throw Error('Malla arterial incompatible');
    const groups = new Float32Array(pos.count*3);
    // Half-open vertex spans by branch, including the separate end caps.
    // The first part of the anterior trunk is shared with the circumflex.
    // Leave this left main stem neutral up to the arterial bifurcation.
    const ranges = [
      [[2960,3688],[3704,3936],[4312,4544],[4552,4720],[5192,5200],[5216,5232]],
      [[1160,1456],[1464,2952],[3936,4312],[4544,4552],[4720,5192],[5200,5216],[5232,5240]],
      [[0,832],[840,1160],[1456,1464],[2952,2960]],
    ];
    ranges.forEach((spans,k) => {
      for (const [start,end] of spans) for (let i=start; i<end; i++) {
        if (k===0 && i>=2960 && i<3688 && pos.getX(i)<3.7) continue;
        groups[i*3+k] = 1;
      }
    });
    geo.setAttribute('aCoronary',new THREE.BufferAttribute(groups,3));
  }

  // Work in the undeformed cardiac frame of MQ model.js. Along the LV
  // axis, +s approaches the apex. In short axis +u faces the RV and +w
  // faces the diaphragm. The soft margins denote schematic regions only.
  const wallShader = `
    uniform vec2 uCaseWall;
    float wallSector(float theta,float center,float halfWidth) {
      float d=abs(mod(theta-center+540.,360.)-180.);
      return 1.-smoothstep(halfWidth-10.,halfWidth+10.,d);
    }
    float wallWeight(vec3 p,float id) {
      vec3 d=p-vec3(2.4,-.1,1.4);
      float s=dot(d,vec3(.4783832,-.6318089,.6098910));
      float u=dot(d,vec3(-.6653005,.1925524,.7213174));
      float w=dot(d,vec3(-.5731708,-.7508269,-.3282289));
      float theta=degrees(atan(w,u+1.e-5));
      float lv=length(vec3((s-1.)/7.8,u/3.4,w/3.4));
      float endo=length(vec3((s-1.)/6.95,u/2.35,w/2.35));
      float left=1.-smoothstep(1.02,1.15,lv);
      float apex=smoothstep(6.62,7.82,s);
      float base=smoothstep(.3,1.6,s);
      if(id==1.) return left*base*max(apex,wallSector(theta,299.,75.));
      if(id==2.) return left*smoothstep(1.9,3.1,s)*(1.-smoothstep(7.9,8.7,s))*wallSector(theta,91.,56.);
      if(id==3.) return left*base*(1.-apex)*wallSector(theta,202.,43.);
      if(id==4.) return left*base*(1.-smoothstep(4.1,5.7,s))*wallSector(theta,124.,37.);
      if(id==5.) return smoothstep(1.055,1.18,lv)*smoothstep(.6,2.,u)*base*(1.-smoothstep(5.8,6.7,s));
      if(id==6.) return left*base*(1.-smoothstep(1.04,1.21,endo));
      if(id==7.) return left*base*(1.-smoothstep(5.0,6.5,s))*wallSector(theta,166.,49.);
      return 0.;
    }
    void tintWall(vec3 p,vec3 state,float cover,inout vec3 col,inout vec3 em) {
      if(uCaseWall.x==0.)return;
      // Retain the advancing front and the recovery, mute the native orange
      // plateau to distinguish it from the case's amber territory.
      col=mix(col,vec3(.34,.047,.032),.80*state.x*(1.-state.z));
      float a=wallWeight(p,uCaseWall.x)*cover;
      float border=smoothstep(.18,.48,a)*(1.-smoothstep(.53,.83,a));
      float old=step(.5,uCaseWall.y)*(1.-step(1.5,uCaseWall.y));
      float risk=step(1.5,uCaseWall.y);
      vec3 ochre=mix(vec3(.94,.405,.026),vec3(.72,.50,.26),old);
      float grain=.82+.30*noise(p*4.);
      col=mix(col,ochre*grain,a*(.93-.36*risk));
      em=em*(1.-a*.48)+vec3(.34,.14,.018)*a*(1.-.45*risk)+vec3(.40,.26,.055)*border;
    }
  `;
  // One signed radial excursion relative to the atlas' unmodified beat.
  // Teaching gains only. Long-axis translation and torsion stay passive.
  const excursion = { normal:1, hypo:.4, akinetic:0, dyskinetic:-.35 };

  // Same rest frame and sector centres as the amber wall. Broader margins
  // than the colour: an abrupt radial step would fold the outer surface and
  // detach the vessels. Outside the centre, neighbouring tissue tethers it.
  const smooth = (a,b,x) => {
    const f = Math.min(1,Math.max(0,(x-a)/(b-a)));
    return f*f*(3-2*f);
  };
  function regionalWeight(name,x,y,z) {
    x-=2.4; y+=.1; z-=1.4;
    const s=.4783832*x-.6318089*y+.6098910*z;
    if (s<=.3) return 0;
    const u=-.6653005*x+.1925524*y+.7213174*z;
    const w=-.5731708*x-.7508269*y-.3282289*z;
    const lv=Math.sqrt(((s-1)/7.8)**2+(u*u+w*w)/(3.4*3.4));
    const base=smooth(.3,1.9,s);
    if (name==='rv') return smooth(1.055,1.29,lv)*smooth(.6,2,u)*base*(1-smooth(5.5,6.9,s));
    const left=1-smooth(1.04,1.67,lv);
    const theta=Math.atan2(w,u)*180/Math.PI;
    const sector=(center,half)=>1-smooth(half-20,half+20,Math.abs((theta-center+540)%360-180));
    const apex=smooth(6.45,7.95,s);
    switch (name) {
      case 'anterior': return left*base*Math.max(apex,sector(299,75));
      case 'inferior': return left*smooth(1.65,3.25,s)*(1-smooth(7.65,8.7,s))*sector(91,56);
      case 'lateral': return left*base*(1-apex)*sector(202,43);
      case 'posterior': return left*base*(1-smooth(4.1,5.8,s))*sector(124,37);
      case 'posterolateral': return left*base*(1-smooth(4.85,6.65,s))*sector(166,49);
      default: return 0;
    }
  }

  // The original shader computes normals by evaluating deform() at two
  // neighbouring points. Supply the local gradient for those samples too.
  function regionalField(geometry,name,THREE) {
    const pos=geometry.attributes.position, h=.025;
    const field=new Float32Array(4*pos.count);
    for (let i=0;i<pos.count;i++) {
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const a=regionalWeight(name,x,y,z);
      field[4*i]=a;
      if (a<=0 || a>=1) continue;
      field[4*i+1]=(regionalWeight(name,x+h,y,z)-regionalWeight(name,x-h,y,z))/(2*h);
      field[4*i+2]=(regionalWeight(name,x,y+h,z)-regionalWeight(name,x,y-h,z))/(2*h);
      field[4*i+3]=(regionalWeight(name,x,y,z+h)-regionalWeight(name,x,y,z-h))/(2*h);
    }
    const attr=geometry.attributes.aRegion;
    if (attr) { attr.array.set(field); attr.needsUpdate=true; }
    else geometry.setAttribute('aRegion',new THREE.BufferAttribute(field,4));
  }

  function regionalDriver(engine) {
    const { THREE, heart, cond, ETIS, defJ }=engine;
    const loss={value:0}, fields=new Map(), materials=new Set();
    const token='float f=q/max(r,1e-4)';
    function attach(node) {
      const mat=node.material;
      if (!mat) return;
      const key=mat.customProgramCacheKey();
      if (!['k0-territory','k3-territory','k4grasso-territory','k2-coronary','k2vena'].includes(key)
          && !mat.vertexShader?.includes(token)) return;
      fields.set(node.geometry,null);
      if (materials.has(mat)) return;
      materials.add(mat);
      const original=mat.onBeforeCompile;
      mat.customProgramCacheKey=()=>'regional-'+key;
      mat.onBeforeCompile=(shader,renderer)=>{
        original.call(mat,shader,renderer);
        if (!shader.vertexShader.includes(token)) throw Error('Geometría de MQ incompatible');
        shader.uniforms.uCaseLoss=loss;
        shader.vertexShader='attribute vec4 aRegion;uniform float uCaseLoss;\n'+
          shader.vertexShader.replace(token,`
            if (uCaseLoss!=0. && uK>0.) {
              float wt=clamp(aRegion.x+dot(aRegion.yzw,p0-position),0.,1.);
              q+=uCaseLoss*wt*(r-q);
            }
            ${token}`);
      };
      mat.needsUpdate=true;
    }
    heart.traverse(attach);
    cond.g.traverse(attach);

    // MQ projects a moving label as defJ(point)+point.t. Correct only the
    // offset of coronary anchors, in the already twisted radial direction.
    const axis=new THREE.Vector3(.4783832,-.6318089,.6098910).normalize();
    const radial=p=>{
      const d=new THREE.Vector3(p[0]-2.4,p[1]+.1,p[2]-1.4);
      return d.addScaledVector(axis,-d.dot(axis));
    };
    let name;
    for (const label of ETIS) if (label.g==='coronarie') for (const point of label.pt) {
      const {p,t}=point, rest=radial(p).length();
      Object.defineProperty(point,'t',{get() {
        if (!loss.value) return t;
        const k=loss.value*regionalWeight(name,...p);
        if (!k) return t;
        const d=radial(defJ(p)), r=d.length();
        d.multiplyScalar(k*(rest-r)/Math.max(r,1e-4));
        return [t[0]+d.x,t[1]+d.y,t[2]+d.z];
      }});
    }

    return p=>{
      name=p?.wall;
      loss.value=!p || p.phase==='risk' || name==='none' || name==='diffuse' ? 0 : 1-excursion[p.motion??'normal'];
      // The cross-section is tessellated lazily. Wait for its TAC attributes.
      for (const [geometry,previous] of fields) {
        if (previous===name || !geometry.attributes.aD) continue;
        regionalField(geometry,name,THREE);
        fields.set(geometry,name);
      }
    };
  }

  // In the pinned MQ model, positions are in cm. The apex is the pole of
  // lvEpi in model.js. The annular centres are RP.an in tac.punti.js.
  // Use the displayed, CT-adjusted landmarks rather than the solver axes.
  function sliceDriver({ THREE, heart, tac }, inverse) {
    const point = p => new THREE.Vector3(...p).add(new THREE.Vector3(...tac(p)));
    const apex = point([6.609772,-5.659918,6.767040]);
    const mitral = point([2.7823,-.7713,.9288]);
    const tricuspid = point([-.3257,-.3555,3.4156]);
    const aortic = point([1.6999,1.0319,2.3282]);
    const origin = apex.clone().lerp(mitral,.5);
    const base = mitral.clone().sub(apex).normalize();
    const cross = (a,b) => new THREE.Vector3().crossVectors(a,b).normalize();
    const anterior = cross(mitral.clone().sub(tricuspid),base);
    const lateral = cross(base,anterior);
    const radial = angle => lateral.clone().applyAxisAngle(base,-angle*Math.PI/180);
    const plax = cross(base,mitral.clone().sub(aortic));
    // Image axes, positive sweep, centre shift in the image and sheet size.
    const frames = {
      A4C: [lateral,base,anterior, -1.8,2.5,13.2,15.2],
      A2C: [radial(60),base,radial(150), 0,2.5,11,15.2],
      PLAX:[base,cross(plax,base),plax, 2.5,-1.7,15.2,13.2],
      PSAX:[radial(30),radial(-60),base.clone().negate(), -1.2,-1.6,12.6,12.4],
    };
    const style = { transparent:true, depthWrite:false, toneMapped:false };
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({
      ...style, color:0x32ddc6, opacity:.16, side:THREE.DoubleSide,
    }));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(panel.geometry),
      new THREE.LineBasicMaterial({ ...style, color:0x078d89, opacity:.9 }));
    panel.name = 'echo-plane';
    panel.renderOrder = 1;
    edges.renderOrder = 2;
    panel.add(edges);
    heart.add(panel);
    const stage = byId('stage');
    return slice => {
      if (!slice) {
        if (!panel.visible) return;
        panel.visible = false;
        panel.userData = {};
        inverse.makeTranslation(0,0,1000);
        delete stage.dataset.sliceView;
        delete stage.dataset.sliceOffset;
        return;
      }
      const { view, offset } = slice;
      if (panel.visible && view===panel.userData.view && offset===panel.userData.offset) return;
      const [right,down,normal,x,y,w,h] = frames[view];
      const center = origin.clone().addScaledVector(normal,offset*(view==='PSAX' ? 2.2 : 1.2));
      panel.visible = true;
      panel.position.copy(center).addScaledVector(right,x).addScaledVector(down,y);
      panel.scale.set(w,h,1);
      panel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,down,cross(right,down)));
      panel.updateMatrix();
      inverse.copy(panel.matrix).invert();
      panel.userData = { view, offset, center:center.toArray(), normal:normal.toArray() };
      stage.dataset.sliceView = view;
      stage.dataset.sliceOffset = String(offset);
    };
  }

  // Transform each *moving* vertex to the same unit rectangle that Three
  // draws. x,y limit the line to that rectangle, z is signed distance in cm.
  function sliceShader(shader, inverse) {
    shader.uniforms.uCaseSlice = inverse;
    shader.vertexShader = 'uniform mat4 uCaseSlice;varying vec3 vCaseSlice;\n'+
      shader.vertexShader.replace('#include <project_vertex>',`
        vCaseSlice=(uCaseSlice*vec4(transformed,1.)).xyz;
        #include <project_vertex>`);
    shader.fragmentShader = 'varying vec3 vCaseSlice;\n'+
      shader.fragmentShader.replace('#include <colorspace_fragment>',`
        float band=clamp(fwidth(vCaseSlice.z),.001,.14);
        if(max(abs(vCaseSlice.x),abs(vCaseSlice.y))<=.5){
          float rim=1.-smoothstep(.48*band,1.35*band,abs(vCaseSlice.z));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.407,1.,.863),rim);
        }
        #include <colorspace_fragment>`);
  }

  function perfusionDriver(engine) {
    const { THREE, heart, cam, ctl, st } = engine;
    const wall = { value:new THREE.Vector2() }, artery = { value:new THREE.Vector3() };
    const inverse = { value:new THREE.Matrix4().makeTranslation(0,0,1000) };
    const selected = heart.children.find(node=>node.geometry?.attributes.position.count===5240);
    if (!selected) throw Error('Faltan las coronarias de la escena');
    coronaryGroups(engine,selected.geometry);
    heart.traverse(node=>{
      const mat = node.material;
      if (!mat) return;
      const key = mat.customProgramCacheKey(), vessel = node===selected;
      const atrium = ['k1','k1foro','k3a'].includes(key);
      if (!vessel && !atrium && !['k0','k3','k4grasso'].includes(key)) return;
      const original = mat.onBeforeCompile;
      mat.customProgramCacheKey = () => key+(vessel?'-coronary':atrium?'-slice':'-territory');
      mat.onBeforeCompile = (shader, renderer) => {
        original.call(mat,shader,renderer);
        const token = 'float ao=mix(uVal';
        if (vessel) {
          shader.uniforms.uCaseArtery = artery;
          shader.vertexShader = 'attribute vec3 aCoronary;varying vec3 vCoronary;\n'+
            shader.vertexShader.replace('vRest=position;', 'vCoronary=aCoronary;vRest=position;');
          shader.fragmentShader = 'uniform vec3 uCaseArtery;varying vec3 vCoronary;\n'+
            shader.fragmentShader.replace('totalEmissiveRadiance+=elE;', `totalEmissiveRadiance+=elE;
            float ca=smoothstep(.03,.97,dot(vCoronary,uCaseArtery));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.005,.62,.43),ca);
            totalEmissiveRadiance+=vec3(.012,.53,.38)*ca;
            diffuseColor.a=mix(diffuseColor.a,1.,ca);`);
        } else {
          sliceShader(shader,inverse);
          if (atrium) return;
          shader.uniforms.uCaseWall = wall;
          const cover = key==='k3' ? '((fbr||fat||ves)?0.:1.)' : key==='k4grasso' ? '(1.-smoothstep(.03,.25,vE))' : '1.';
          shader.fragmentShader = shader.fragmentShader.replace('void main() {',wallShader+'\nvoid main() {')
            .replace(token,`tintWall(vRest,st,${cover},diffuseColor.rgb,elE);`+token);
        }
      };
      mat.needsUpdate = true;
    });

    const views = {
      anterior:[.85,.20,.75], inferior:[-.09,-.97,.32], lateral:[1,.02,-.11],
      posterior:[.53,-.72,-.91], rv:[-.64,-.18,.90], posterolateral:[.76,-.32,-.80],
    };
    const branches = { lad:views.anterior, rca:views.rv, lcx:views.lateral };
    const center = byId('n-centro'), normalCenter = center.onclick;
    let focus, previousReset, previousMode, regional, section;
    function orient() {
      if (!focus) return normalCenter();
      // Set the camera AND its goal together. No animated spin or brief
      // flash of the wrong wall before the first frame is acknowledged.
      // In the regional comparison, put the anterior free wall in profile.
      // Switching motion at a fixed ECG sample must never rotate the camera.
      const profile = focus.wall==='anterior' && focus.phase!=='risk' && focus.motion!==undefined;
      const dir = st.mode==='spaccato' ? [.24,.71,1.04] : profile ? [.42,.16,.99] :
        views[focus.wall] || branches[focus.artery] || [.3,.15,1];
      const front = focus.wall==='anterior' && st.mode!=='spaccato';
      const dist = (front ? 41 : 36) * Math.max(1,1/cam.aspect);
      const target = [1.6,front ? .4 : -.3,1.6];
      st.libera = true;
      engine.look(dir,dist,target);
      ctl.target.set(...target);
      cam.position.set(...dir).normalize().multiplyScalar(dist).add(ctl.target);
      ctl.update();
      engine.redraw();
    }
    center.onclick = orient;
    return (p,slice) => {
      if (p?.motion !== undefined) regional ??= regionalDriver(engine);
      regional?.(p);
      if (slice) section ??= sliceDriver(engine,inverse.value);
      section?.(slice);
      const showWall = p && (p.layer==='both' || p.layer==='wall');
      const showVessel = p && (p.layer==='both' || p.layer==='artery');
      wall.value.set(showWall ? walls.indexOf(p.wall) : 0, p ? phases.indexOf(p.phase) : 0);
      const branch = showVessel ? p.artery : 'none';
      artery.value.set(+(branch==='lad'),+(branch==='rca'),+(branch==='lcx'));
      engine.cond.g.visible = st.cond && !(p && st.mode==='intero' && p.layer!=='off');
      // The host already recentres both meshes and restores the active layers.
      if (!!focus!==!!p) {
        if (p && (p.wall!=='none' || p.artery!=='none')) center.style.setProperty('display','none','important');
        else center.style.removeProperty('display');
      }
      focus = p;
      if (focus && (previousReset!==p.reset || previousMode!==st.mode)) orient();
      previousReset=p?.reset;
      previousMode=st.mode;
    };
  }


  const profiles = {
    normal:null, rbbb:'bbd', lbbb:'bbs', pvc:'bev', vt:'tv',
    af:'fa', flutter:'fl2', vf:'fv', asystole:null, retrograde:'tpsv',
  };
  const inRange = (n, max) => Number.isFinite(n) && n >= 0 && n <= max;
  function validRhythm(m) {
    return m.type === 'mq:rhythm' && validPerfusion(m.perfusion) && m.mode !== 'valvole' && inRange(m.t, 10000) &&
      (m.slice===undefined || m.perfusion && ['A4C','A2C','PLAX','PSAX'].includes(m.slice?.view) &&
        Number.isFinite(m.slice.offset) && Math.abs(m.slice.offset)<=1) &&
      (m.a === null || inRange(m.a, m.atrial === 'flutter' ? 1 : 2)) &&
      (m.v === null || inRange(m.v, 2)) && (m.av === null || inRange(m.av, 1)) &&
      inRange(m.kick, 1) && inRange(m.squeeze, 1) &&
      ['sinus','ectopic','stimulated','retrograde','flutter','af','none'].includes(m.atrial) &&
      ['normal','pvc','ventricular','paced','vf','none'].includes(m.ventricular) &&
      ['normal','rbbb','lbbb','none'].includes(m.branch) &&
      ['conducted','blocked','independent','none'].includes(m.pathway) &&
      (m.ventricular !== 'vf' || m.atrial === 'none');
  }

  // Valve motion is outside this model. Identify the leaflets and chords
  // by the geometry updated by MQ's valve setters, independent of mesh order.
  function hideValves({ heart, valves }) {
    const versions = new Map();
    heart.traverse(node => {
      const position = node.geometry?.attributes.position;
      if (position) versions.set(node, position.version);
    });
    for (const valve of valves) valve.set(valve.last > .5 ? 0 : 1, 0);
    for (const [node, before] of versions) {
      if (node.geometry.attributes.position.version !== before) node.layers.disableAll();
    }
  }

  function rhythmDriver(engine, profile) {
    const { H, VO, NORM, cond, setScenario } = engine;
    const examples = new Map(), maps = new Map();
    function example(id) {
      if (!examples.has(id)) examples.set(id, VO.find(entry => entry.id === id).crea());
      return examples.get(id);
    }
    // Only prepare maps used by this case. The original event list is
    // never played: a PVC example contains sinus beats as well as ectopy.
    if (profiles[profile]) example(profiles[profile]);
    function mapFor(id, k) {
      const key = id + k;
      if (maps.has(key)) return maps.get(key);
      const { m, d } = id ? example(id).evs.find(e => e.k === k && (id !== 'bev' || e.bad)) : { m:H, d:0 };
      const min = id ? m.min : H[k + 'min'], max = id ? m.max : H[k + 'max'];
      // End the recovery after the latest native action potential, allowing
      // one decay constant for the tissue shader (ui.js, state/stA/stV).
      const type = k === 'a' ? 1 : 2;
      let end = max;
      for (const i of H.cells) {
        if (H.typ[i] === type && m.at[i] < 1e8) end = Math.max(end, m.at[i] + m.apd[i] + d);
      }
      end += k === 'a' ? 30 : cond.PAR.tau;
      const map = { m, d, time: phase => m.ciclo ? phase * m.ciclo
        : phase <= 1 ? min + phase * (max - min) : max + (phase - 1) * (end - max) };
      maps.set(key, map);
      return map;
    }

    hideValves(engine);
    // MQ takes t modulo the scenario length. Include both endpoints of the
    // 10 s strip. Its unused strip and vector receive no sinus samples.
    const silence = Object.fromEntries(Object.keys(NORM.S).map(key => [key, [0, 0]]));
    const emptyPhase = ['', '', ''];
    const off = -999; // MQ's inactive clock
    let events = { a:[], v:[] }, paths = Array(5).fill(off), mechanical = { v:1, c:0, a:0, m:0, p:0 };
    const scene = {
      id:'ritmo', L:10001, single:false, S:silence, PROJ:silence, marks:[], evs:[],
      ev:() => events, cond:() => paths, mech:() => mechanical, phase:() => emptyPhase,
    };
    setScenario(scene);
    return msg => {
      const { t, a, v, av, atrial, ventricular, branch, pathway } = msg;
      const chaos = atrial === 'af' ? example('fa') : ventricular === 'vf' ? example('fv') : null;
      scene.dynA = chaos?.dynA;
      scene.dynV = chaos?.dynV;
      scene.state = chaos && ((time, cell) => chaos.state(time % chaos.L, cell));
      events = { a:[], v:[] };
      function activate(k, id, phase) {
        const map = mapFor(id, k), age = map.time(phase);
        events[k].push({ k, m:map.m, d:map.d, o:t - age });
        return age;
      }
      let ta = off, tv = off;
      if (a !== null && atrial !== 'none' && atrial !== 'af') {
        ta = activate('a', atrial === 'flutter' ? 'fl2' : atrial === 'retrograde' ? 'tpsv' : null, a);
      }
      if (v !== null && ventricular !== 'none' && ventricular !== 'vf') {
        // Branch lighting stops at J. Keep the same tissue map through T.
        const bundle = branch === 'none' ? profile : branch;
        const id = ventricular === 'pvc' || ventricular === 'paced' ? 'bev'
          : ventricular === 'ventricular' ? 'tv'
          : bundle === 'rbbb' || bundle === 'lbbb' ? profiles[bundle] : null;
        tv = activate('v', id, v);
      }

      // Group order and timings in MQ ui.js and ritmi.js: atria, AV/His,
      // left and right branches, unused. A blocked P has no AV output.
      paths = [atrial === 'sinus' ? ta : off, off, off, off, off];
      if (av !== null && pathway === 'conducted') paths[1] = 40 + av * (220 - 40);
      const his = ventricular === 'normal' && branch !== 'none' && v !== null && v <= 1 ? tv : off;
      if (his !== off) {
        if (branch !== 'lbbb') paths[2] = his;
        if (branch !== 'rbbb') paths[3] = his;
      }
      cond.g.userData.sa.material.opacity = paths[0] >= 40 && paths[0] < 80 ? 1 : .26;
      cond.g.userData.av.material.opacity = paths[1] >= 112 && paths[1] < 186 ? 1 : .26;
      // Native relative mesh deformation limits from MQ ui.js (VK).
      // This represents shortening, never measured volume or pressure.
      mechanical = {
        v: 1 - .6 * (ventricular === 'vf' || ventricular === 'none' ? 0 : msg.squeeze),
        c: atrial === 'af' || atrial === 'flutter' || atrial === 'none' ? 0 : msg.kick,
        m:0, a:0, p:0,
      };
    };
  }

  // No waveform, measurements or case identifiers cross the frame boundary.
  // The renderer paints the latest requested paused frame on its next tick.
  function presentScene(engine) {
    const { st, SC, NORM, heart, cond, setView, setMode, setLead, redraw } = engine;
    if (SC !== NORM || SC.L !== 860 || settings.get('ritmo') !== 'normale') return failed();
    const leads = new Set(Array.from(byId('der').options, option => option.value));
    const validTime = t => Number.isFinite(t) && t >= 0 && t < SC.L;
    const stage = byId('stage');
    byId('app').dataset.map = 'cuore';
    const name = rhythmScene ? 'Corazón del caso. Activación ilustrativa.' : 'Corazón sinusal de referencia.';
    stage.setAttribute('aria-label', name + ' Arrastra para girar o usa las teclas Q y E.');
    stage.tabIndex = 0;
    mountOrbit();
    stage.addEventListener('webglcontextlost', failed);
    engine.play(false);
    engine.usaTema(theme);
    const profile = settings.get('perfil');
    if (rhythmScene && !Object.hasOwn(profiles, profile)) return failed();
    const drive = rhythmScene ? rhythmDriver(engine, profile) : null;
    let first = true, perfuse, coronary = false;
    // The synthetic vector, its projection and electrodes describe the
    // atlas ECG, not the case. Leave only anatomy, conduction and lighting.
    for (const layer of heart.parent.children) {
      if (layer !== heart && layer !== cond.g && !layer.isLight)
        layer.traverse(node => node.layers.disableAll());
    }
    const refreshLabels = sceneLabels(engine);
    function perspective(mode) {
      if (mode === 'intero' || mode === 'trasparente') setView('cuore');
      setMode(mode);
    }
    if (st.dis || st.body || st.eye || st.mode === 'intero' || st.mode === 'trasparente') setView('cuore');
    refreshLabels();
    if (!validTime(st.t)) st.t = 0;
    window.addEventListener('message', event => {
      if (parent === window || event.source !== parent || event.origin !== location.origin) return;
      const msg = event.data;
      if (!leads.has(msg?.lead) || !modes.some(([name]) => name === msg.mode)) return;
      if (drive ? !validRhythm(msg) : msg.type !== 'mq:scene' || !validTime(msg.t)) return;
      if (drive) {
        try { drive(msg); }
        catch (error) { console.error(error); return failed(); }
        stage.dataset.timeMs = String(msg.t);
      }
      const changedMode = st.mode !== msg.mode;
      if (changedMode) perspective(msg.mode);
      if (changedMode || coronary !== !!(drive && msg.perfusion)) {
        coronary = !!(drive && msg.perfusion);
        refreshLabels(coronary);
      }
      if (st.lead !== msg.lead) setLead(msg.lead);
      if (drive && (msg.perfusion || perfuse)) {
        try {
          perfuse ??= perfusionDriver(engine);
          perfuse(msg.perfusion,msg.slice);
        } catch (error) { console.error(error); return failed(); }
      }
      if (drive || st.t !== msg.t) {
        st.t = msg.t;
        redraw();
      }
      if (drive && first) {
        first = false;
        requestAnimationFrame(() => {
          document.documentElement.style.opacity = '';
          send('painted');
        });
      }
    });
    redraw();
    // Do not expose the old vector from MQ's initial, unfiltered paint.
    requestAnimationFrame(() => send('ready'));
  }

  function present(engine) {
    const { st, setLead, setMode, setView, play } = engine;
    const app = byId('app'), dock = byId('dock');
    const row = document.createElement('div');
    row.id = 'mq-views';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Vistas del atlas');
    row.innerHTML = views.map(([key, name, path]) =>
      '<button type="button" data-mq-view="' + key + '">' + icon(path) + name + '</button>').join('');
    app.prepend(row);

    const tools = document.createElement('div');
    tools.id = 'mq-tools';
    tools.innerHTML = '<div id="mq-modes" role="group" aria-label="Anatomía">' +
      modes.map(([key, name]) => '<button type="button" data-mq-mode="' + key + '">' + name + '</button>').join('') +
      '</div><div id="mq-key"><span>Frente eléctrico</span><span>Despolarización</span><span>Repolarización</span></div>';
    app.append(tools);
    mountOrbit();

    // Keep MQ's own controls and listeners, including the canvas timeline,
    // keyboard stepping, the original voltage and the original time scale.
    const controls = dock.querySelector('.ctl');
    const head = document.createElement('div');
    head.id = 'mq-head';
    head.innerHTML = '<select aria-label="Ritmo de ejemplo del atlas" id="mq-example"></select>';
    head.append(controls.querySelector('.deriva'));
    dock.prepend(head);
    const example = byId('mq-example');
    for (const b of document.querySelectorAll('#lista .voce')) {
      const option = new Option(b.querySelector('b').textContent, b.dataset.id);
      example.add(option);
      if (b.getAttribute('aria-pressed') === 'true') example.value = option.value;
    }
    const progress = document.createElement('div');
    progress.id = 'mq-time';
    progress.append(byId('time'), byId('ms'), byId('lead-v'));
    dock.append(progress, controls);
    const teaching = document.createElement('section');
    teaching.id = 'mq-teaching';
    teaching.setAttribute('aria-labelledby', 'mq-phase');
    teaching.innerHTML = '<button type="button" id="mq-toggle" aria-controls="mq-extra"></button><h3 id="mq-phase"></h3><p id="mq-detail"></p><p id="mq-extra"></p>';
    dock.append(teaching);
    const phase = byId('mq-phase'), detail = byId('mq-detail'), extra = byId('mq-extra');
    // MQ moves this element between phase rows. While replacing a rhythm
    // the node can be detached for a frame. Keep the original references.
    const [electrical, mechanical] = byId('fase').querySelectorAll('span');
    const valveState = byId('val'), toggle = byId('mq-toggle');
    toggle.onclick = () => {
      teaching.classList.toggle('alternate');
      teaching.scrollTop = 0;
      update();
    };
    const fits = (view, lead) => view === 'triangolo' ? ['D1','D2','D3'].includes(lead)
      : view === 'cerchio' ? !lead.startsWith('V') : view === 'sezione' ? lead.startsWith('V') : true;
    const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    const state = (el, active) => el.setAttribute('aria-pressed', String(active));
    let heartMode = st.dis ? 'spaccato' : st.mode, lastState = '', lastLabel = '';
    function update() {
      const view = st.dis || 'cuore';
      const key = [view, st.mode, st.play, st.lead, engine.SC.id].join('/');
      if (lastState !== key) {
        lastState = key;
        if (!st.dis) heartMode = st.mode;
        app.dataset.map = view;
        row.querySelectorAll('button').forEach(b => state(b, b.dataset.mqView === view));
        tools.querySelectorAll('button').forEach(b => state(b, b.dataset.mqMode === st.mode));
        for (const option of byId('der').options)
          option.hidden = option.disabled = !fits(view, option.value);
        byId('mq-modes').hidden = !!st.dis;
        byId('mq-key').hidden = !!st.dis || st.mode === 'valvole';
        byId('b-eti').hidden = !!st.dis;
        byId('play').setAttribute('aria-pressed', String(st.play));
      }
      const label = byId('b-leggi').firstElementChild.textContent;
      if (lastLabel !== label) {
        lastLabel = label;
        teaching.scrollTop = 0;
      }
      setText(phase, label || 'Ciclo cardíaco');
      const valves = !st.dis && st.mode === 'valvole';
      // MQ updates the explanation only on pause. Never carry an earlier
      // phase description into active playback.
      const liveHint = 'Pausa el trazado para leer qué ocurre en esta fase del ciclo.';
      setText(detail, hints[view] || (valves ? valveState.textContent : st.play ? liveHint : electrical.textContent));
      setText(extra, st.play ? '' : st.dis ? byId('lead-x').textContent : mechanical.textContent);
      toggle.hidden = !extra.textContent;
      if (toggle.hidden) teaching.classList.remove('alternate');
      const alternate = teaching.classList.contains('alternate');
      setText(toggle, alternate ? (st.dis ? 'Guía' : valves ? 'Válvulas' : 'Eléctrica')
        : (st.dis ? 'Polaridad' : 'Mecánica'));
      toggle.setAttribute('aria-expanded', String(alternate));
    }
    const observer = new MutationObserver(update);
    for (const id of ['ms', 'fase', 'b-leggi', 'lead-x']) {
      observer.observe(byId(id), { subtree:true, characterData:true, childList:true });
    }
    const toggleView = (view) => {
      if (view === 'cuore') {
        setView('cuore');
        setMode(heartMode);
      } else {
        if (!fits(view, st.lead)) setLead(view === 'sezione' ? 'V1' : 'D2');
        setView(view);
      }
      update();
    };
    row.querySelectorAll('button').forEach(b => b.onclick = () => toggleView(b.dataset.mqView));
    tools.querySelectorAll('button').forEach(b => b.onclick = () => {
      const mode = b.dataset.mqMode;
      if (mode === 'intero' || mode === 'trasparente') setView('cuore');
      setMode(mode);
      update();
    });
    example.onchange = async () => {
      example.disabled = true;
      play(false);
      try {
        await engine.scegli(example.value, false);
        if (!st.dis) toggleView('cuore');
        update();
      } catch { failed(); }
      finally { example.disabled = false; }
    };
    // The numeric shortcuts in the full-screen app switch to perspectives
    // outside this four-view layout. Keep the compact navigation consistent.
    window.addEventListener('keydown', event => {
      if (event.ctrlKey || event.altKey || event.metaKey || /INPUT|SELECT/.test(event.target.tagName)) return;
      if (/^\d$/.test(event.key)) {
        event.stopImmediatePropagation();
        const view = views[Number(event.key)-1];
        if (view) toggleView(view[0]);
      }
    }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) play(false); });
    reduced.addEventListener('change', () => { if (reduced.matches) play(false); });
    byId('stage').addEventListener('webglcontextlost', failed);
    engine.usaTema(theme);
    engine.redraw();
    update();
    send('ready');
  }

  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      send('back');
    } else if (caseScene && ((event.key === ' ' && event.target.tagName !== 'BUTTON') ||
               (!event.metaKey && !event.ctrlKey && !event.altKey &&
               (/^\d$/.test(event.key) || event.key.startsWith('Arrow'))))) {
      // The surrounding case owns playback, stepping and map selection.
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  }, true);
  if (caseScene) window.addEventListener('hashchange', event => event.stopImmediatePropagation(), true);
  // MQ installs its public viewer after the asynchronous mesh, shaders and
  // example are ready. Wait for its first draw before exposing the controls.
  function start() {
    if (byId('load-t')?.textContent.includes('WebGL')) return failed();
    if (byId('load') || !window.__ecg) return setTimeout(start, 80);
    try {
      if (caseScene) presentScene(window.__ecg);
      else present(window.__ecg);
    }
    catch (error) { console.error(error); failed(); }
  }
  start();
})();
