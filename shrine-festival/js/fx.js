// 萤火虫、孔明灯、御神木微光、灯火光晕、烟花/火星、晨雾
import * as THREE from 'three';
import { U, NOISE, shaderMat, rr, rnd, pick, lamps, clamp } from './core.js';
import { groundY, edge, TREE } from './island.js';

export const K = { fire: { value: 1 }, sky: { value: 1 }, mote: { value: 1 }, mist: { value: 0 }, halo: { value: 1 } };
const NB = 10; // 同时存在的爆发数上限
const vec = (n, f) => Array.from({ length: n }, f);

export function buildFX(scene, low) {
  const px = { value: 1 }, add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, points = (attrs, mat) => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of attrs) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); const p = new THREE.Points(g, shaderMat({ ...add, ...mat })); p.frustumCulled = false; scene.add(p); return p; };

  // ---------- 萤火虫：绕栖息点漫游，明灭各有节奏 ----------
  const MAX = low ? 700 : 1400, fp = [], fs = [];
  for (let i = 0; i < MAX; i++) { let x, z, t = 0; do { x = rr(-21, 21); z = rr(-18, 18); } while (edge(x, z) > 1 && t++ < 20); fp.push(x, groundY(x, z) + .35 + rnd() * rnd() * 7, z); fs.push(rnd(), rnd()); }
  const fire = points([['position', fp, 3], ['s', fs, 2]], { uniforms: { uR: U.uR, uT: U.uT, uWind: U.uWind, k: K.fire, px },
    vertexShader: `attribute vec2 s;uniform float uR,uT,uWind,k,px;varying float a;void main(){vec3 p=position;float t=uR*(.22+s.y*.2)+s.x*60.;p+=vec3(sin(t*1.3+s.y*9.)+.5*sin(t*2.7),.5*sin(t*1.1+s.x*7.),cos(t*1.1+s.x*3.)+.5*cos(t*2.3))*(.8+s.y*1.3);
     p.x+=(sin(uT*.35+s.x*6.3)*.5+.5)*uWind*1.6*s.y;vec4 v=modelViewMatrix*vec4(p,1.);float d=max(-v.z,.1);float b=.5+.5*sin(uR*(.7+s.x*1.3)+s.y*40.);a=b*b*k*ss(.4,3.,d);gl_PointSize=clamp(px*(15.+s.x*9.)*24./d,0.,px*46.);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float g=exp(-d*d*6.)*.34+exp(-d*d*70.)*1.5;gl_FragColor=vec4(mix(vec3(.72,1.,.30),vec3(1.,1.,.72),exp(-d*d*60.))*g*a*ss(1.,.7,d),1.);}` });

  // ---------- 御神木飘落的微光 ----------
  const mp = [], ms = []; for (let i = 0; i < 150; i++) { const a = rr(0, 6.28), r = 6.5 * Math.sqrt(rnd()); mp.push(TREE.x + Math.cos(a) * r, 0, TREE.z + Math.sin(a) * r); ms.push(rnd(), rnd()); }
  points([['position', mp, 3], ['s', ms, 2]], { uniforms: { uR: U.uR, uT: U.uT, uWind: U.uWind, k: K.mote, px, y0: { value: TREE.y } }, vertexShader: `attribute vec2 s;uniform float uR,uT,uWind,k,px,y0;varying float a;varying float h;void main(){float t=fract(s.x+uR*(.035+s.y*.03));vec3 p=position;p.y=y0+13.*(1.-t);p.x+=sin(uT*.9+s.y*30.)*.9+t*2.2*uWind;p.z+=cos(uT*.7+s.x*30.)*.7;vec4 v=modelViewMatrix*vec4(p,1.);float d=max(-v.z,.1);h=s.y;a=k*ss(0.,.12,t)*ss(1.,.8,t)*(.55+.45*sin(uR*2.+s.x*50.));gl_PointSize=clamp(px*(9.+s.y*8.)*24./d,0.,px*34.);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying float a,h;void main(){float d=length(gl_PointCoord-.5)*2.;float g=exp(-d*d*7.)*.35+exp(-d*d*55.)*1.1;gl_FragColor=vec4(mix(vec3(.45,1.,.75),vec3(1.,.92,.55),step(.5,h))*g*a*ss(1.,.7,d),1.);}` });

  // ---------- 灯火光晕（所有灯一次绘制） ----------
  const L = lamps.filter(l => l.h > .02), hb = new Float32Array(L.length), hp = [], hh = []; L.forEach(l => { hp.push(l.x, l.y, l.z); hh.push(l.h, rnd()); });
  const halo = points([['position', hp, 3], ['h', hh, 2]], { uniforms: { uR: U.uR, uLamp: U.uLamp, uLampC: U.uLampC, k: K.halo, px }, vertexShader: `attribute vec2 h;attribute float bo;uniform float uR,px;varying float a;void main(){vec4 v=modelViewMatrix*vec4(position,1.);float d=max(-v.z,.1);a=(.92+.08*sin(uR*3.+h.y*40.))*(1.+bo*2.2)*ss(.6,4.,d);v.z+=.45;gl_PointSize=clamp(px*78.*h.x*(1.+bo*.5)*24./d,0.,px*300.);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying float a;uniform float k,uLamp;uniform vec3 uLampC;void main(){float d=length(gl_PointCoord-.5)*2.;float g=max(1.-d,0.);g=g*g*g*.34;gl_FragColor=vec4(mix(uLampC,vec3(1.,.72,.4),.3)*g*a*k*uLamp,1.);}` }); halo.geometry.setAttribute('bo', new THREE.BufferAttribute(hb, 1).setUsage(THREE.DynamicDrawUsage));

  // ---------- 孔明灯 ----------
  const NL = low ? 26 : 46, prof = [[0, -.5], [.3, -.5], [.36, -.2], [.42, .2], [.4, .45], [.26, .58], [0, .62]].map(p => new THREE.Vector2(...p)), sg = new THREE.InstancedBufferGeometry(), lathe = new THREE.LatheGeometry(prof, 10); sg.index = lathe.index; sg.setAttribute('position', lathe.attributes.position); sg.setAttribute('normal', lathe.attributes.normal); sg.instanceCount = NL;
  const so = [], sv = []; for (let i = 0; i < NL; i++) { const a = rr(-2.5, 2.5) * (rnd() < .75 ? .45 : 1) + .25, d = i < 7 ? rr(25, 40) : rr(48, 150); so.push(Math.sin(a) * d, 0, -Math.cos(a) * d); sv.push(rnd(), rnd()); }
  const RISE = `vec3 rise(vec3 o,vec2 s,out float f){float t=fract(s.x+uR*(.007+s.y*.005));f=ss(0.,.1,t)*ss(1.,.72,t);return o+vec3(sin(uR*.21+s.y*30.)*2.+t*9.,-16.+t*86.,cos(uR*.17+s.x*30.)*2.);}`;
  sg.setAttribute('o', new THREE.InstancedBufferAttribute(new Float32Array(so), 3)); sg.setAttribute('s', new THREE.InstancedBufferAttribute(new Float32Array(sv), 2));
  const lan = new THREE.Mesh(sg, shaderMat({ uniforms: { uR: U.uR, k: K.sky }, vertexShader: `attribute vec3 o;attribute vec2 s;uniform float uR,k;varying float y,f;varying vec3 n;${RISE} void main(){vec3 c=rise(o,s,f);f*=k;y=position.y;float a=sin(uR*.8+s.y*20.)*.12;vec3 p=position*(1.5+s.y*1.1)*step(.02,f);p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(c+p,1.);}`, fragmentShader: `varying float y,f;varying vec3 n;void main(){float g=exp(-(y+.42)*2.1);vec3 c=mix(vec3(.85,.26,.10),vec3(1.7,1.0,.42),clamp(g,0.,1.));c*=.62+.38*max(nz(n).z,0.);gl_FragColor=vec4(c*(.25+.75*f),1.);}` })); lan.frustumCulled = false; scene.add(lan);
  points([['position', so, 3], ["s", sv, 2]], { uniforms: { uR: U.uR, k: K.sky, px }, vertexShader: `attribute vec2 s;uniform float uR,k,px;varying float a;${RISE} void main(){float f;vec3 c=rise(position,s,f);vec4 v=modelViewMatrix*vec4(c,1.);a=f*k;gl_PointSize=clamp(px*150.*(1.+s.y*.7)*24./max(-v.z,.1),0.,px*220.);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float g=max(1.-d,0.);gl_FragColor=vec4(vec3(1.,.5,.18)*g*g*g*.42*a,1.);}` });

  // ---------- 烟花与火星：位置完全由显卡按时间推算，CPU 只写 uniform ----------
  const ST = low ? 90 : 150, GH = low ? 4 : 6, dir = [], id = []; for (let b = 0; b < NB; b++) for (let i = 0; i < ST; i++) { const y = 1 - 2 * (i + .5) / ST, q = Math.sqrt(1 - y * y), a = i * 2.39996 + b, v = rr(.86, 1.06) * (i % 5 === 0 ? .55 : 1); for (let g = 0; g < GH; g++) { dir.push(q * Math.cos(a) * v, y * v, q * Math.sin(a) * v); id.push(b, g / GH, i / ST, rnd()); } }
  const uO = { value: vec(NB, () => new THREE.Vector4(0, 0, 0, -999)) }, uC = { value: vec(NB, () => new THREE.Vector3(1, 1, 1)) }, uD = { value: vec(NB, () => new THREE.Vector3(1, 1, 1)) }, uP = { value: vec(NB, () => new THREE.Vector4(1, 1, 1, 1)) };
  points([['position', dir, 3], ['id', id, 4]], { uniforms: { uR: U.uR, uO, uC, uD, uP, px },
    vertexShader: `attribute vec4 id;uniform float uR,px;uniform vec4 uO[${NB}];uniform vec4 uP[${NB}];uniform vec3 uC[${NB}];uniform vec3 uD[${NB}];varying vec3 c;void main(){int i=int(id.x+.5);vec4 O=uO[i],P=uP[i];float t=uR-O.w-id.y*.34*min(P.x*.1,1.);vec3 p=O.xyz;float sz=0.;c=vec3(0.);float life=max(P.w,.1);
     if(t<0.&&P.x>8.&&t>-1.4&&id.z<.012){float u=-t/1.4;p.y-=u*u*(O.y+14.);p.x+=sin(t*22.)*.12;sz=P.z*.8*(1.-id.y);c=vec3(1.,.75,.4)*(1.-id.y)*.9;}
     else if(t>=0.&&t<life){float e=(1.-exp(-1.7*t))/1.7;p+=position*P.x*e;p.y-=P.y*t*t*.5;float q=t/life;float fd=(1.-q)*(1.-q*q);float tw=mix(1.,.35+.65*step(.4,fract(id.w*17.+uR*9.)),ss(.45,.7,q));sz=P.z*(1.-id.y*.75)*(.5+.5*fd);c=mix(mix(vec3(1.,.96,.85),uC[i],ss(0.,.16,q)),uD[i],ss(.35,.75,q))*fd*tw*(1.-id.y)*1.7*(P.x>8.?.06+.94*ss(.05,.26,q):1.);}
     vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(px*sz*24./max(-v.z,.1),0.,px*40.);gl_Position=sz>0.?projectionMatrix*v:vec4(2.,2.,2.,1.);}`,
    fragmentShader: `varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(exp(-d*d*5.)*.5+exp(-d*d*30.))*ss(1.,.7,d),1.);}` });
  let slot = 0; const flashes = [], COL = [['#ff5a3c', '#ffd25a'], ['#5ab4ff', '#d8f0ff'], ['#ffc83c', '#ff7a2a'], ['#ff7ac0', '#ffd6ec'], ['#7affb0', '#eaffc0'], ['#b18aff', '#ffb0e0'], ['#ffe9b0', '#ffb648']], c = new THREE.Color();
  const put = (x, y, z, delay, speed, grav, size, life, c1, c2) => { const i = slot; slot = (slot + 1) % NB; uO.value[i].set(x, y, z, U.uR.value + delay); uP.value[i].set(speed, grav, size, life); c.set(c1); uC.value[i].set(c.r, c.g, c.b); c.set(c2); uD.value[i].set(c.r, c.g, c.b); };
  return {
    px, max: MAX, setFire: f => fire.geometry.setDrawRange(0, Math.round(MAX * f)),
    /** 发射一枚烟花；onBoom 在绽放瞬间回调 */
    launch(big = 1, cam, onBoom) {
      // 总是朝当前视线方向的夜空发射，任何视角都看得到
      const v = cam.getWorldDirection(new THREE.Vector3()), h = Math.min(.6, Math.atan(Math.tan(cam.fov * .00873) * cam.aspect)), a = Math.atan2(v.x, -v.z) + rr(-.35, .9) * h, d = rr(130, 180), k = pick(COL), up = clamp(Math.asin(clamp(v.y, -1, 1)) * .8 + .2, .07, .32);
      put(cam.position.x + Math.sin(a) * d, Math.max(22, cam.position.y + d * (up + rr(-.045, .045))), cam.position.z - Math.cos(a) * d, 1.4, rr(17, 27) * big, rr(3.2, 4.6), rr(120, 170), rr(2.3, 3.1), k[0], k[1]); flashes.push({ t: U.uR.value + 1.4, c: new THREE.Color(k[0]).lerp(new THREE.Color('#fff'), .25), k: big, onBoom }); },
    spark(x, y, z, c1 = '#ffb84a', c2 = '#fff0a0', speed = 3.6) { put(x, y, z, 0, speed, -.35, 11, 1.9, c1, c2); },
    boost(l, v) { const i = L.indexOf(l); if (i >= 0) { hb[i] = v; halo.geometry.attributes.bo.needsUpdate = true; } },
    update() { const f = U.uFlash.value.setRGB(0, 0, 0), now = U.uR.value; for (let i = flashes.length - 1; i >= 0; i--) { const s = flashes[i], t = now - s.t; if (t < 0) continue; if (s.onBoom) { s.onBoom(); s.onBoom = null; } if (t > 2.4) { flashes.splice(i, 1); continue; } const e = Math.min(1, t * 14) * Math.exp(-t * 2.1) * .32 * s.k; f.r += s.c.r * e; f.g += s.c.g * e; f.b += s.c.b * e; } f.r = clamp(f.r, 0, .8); f.g = clamp(f.g, 0, .8); f.b = clamp(f.b, 0, .8); for (const m of mist) m.visible = K.mist.value > .01; },
  };
}

const mist = [];
export function buildMist(scene, fogC) { // 晨雾：缓慢漂移的低空雾带
  for (let i = 0; i < 13; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shaderMat({ transparent: true, depthWrite: false, uniforms: { uR: U.uR, k: K.mist, fogC, sd: { value: i * 1.7 } }, vertexShader: `varying vec2 v;uniform float uR,sd;void main(){v=uv;vec4 c=modelMatrix*vec4(0.,0.,0.,1.);c.x+=sin(uR*.05+sd)*3.;vec4 m=viewMatrix*c;m.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));gl_Position=projectionMatrix*m;}`, fragmentShader: `varying vec2 v;uniform float uR,k,sd;uniform vec3 fogC;${NOISE} void main(){vec2 p=v*2.-1.;float e=max(1.-dot(p,p),0.);float n=n2(v*vec2(4.,2.)+vec2(uR*.05+sd,sd))*.6+n2(v*vec2(9.,5.)-vec2(uR*.04,sd))*.4;gl_FragColor=vec4(fogC,e*e*ss(.25,.75,n)*k*.55);}` })); const a = i / 13 * 6.28, r = i < 5 ? rr(4, 12) : rr(17, 27); m.position.set(Math.cos(a) * r, i < 5 ? rr(1, 2.4) : rr(-7, .5), Math.sin(a) * r); m.scale.set(rr(16, 28), rr(4, 7), 1); m.renderOrder = 6; m.frustumCulled = false; mist.push(m); scene.add(m); }
}
