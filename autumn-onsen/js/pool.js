// 露天温泉：青白池水、涟漪、汤口；漂浮的红叶、柚子、木桶与泡汤的水豚
import * as THREE from 'three';
import { U, NOISE, Batch, shaderMat, mat4, rr, rnd, pick, toon, clamp } from './core.js';
import { WL, PC, pr, onPool, ground, SPOUT, mapleGeo, rock } from './land.js';
export const W = { shal: { value: new THREE.Color() }, deep: { value: new THREE.Color() }, refl: { value: new THREE.Color() }, leafC: { value: new THREE.Color() }, glit: { value: 1 }, uRp: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uSp: { value: new THREE.Vector2(SPOUT.x, SPOUT.z) } };
let slot = 0;
/** 在 (x,z) 激起一圈涟漪 */
export const ripple = (x, z, amp = 1, delay = 0) => { W.uRp.value[slot].set(x, z, U.uR.value + delay, amp); slot = (slot + 1) % 12; };
/** 下落的细水流 */
export function stream(r0, r1, h) { const g = new THREE.CylinderGeometry(r0, r1, h, 8, 8, true); g.translate(0, -h / 2, 0); const k = { value: 1 }; const m = new THREE.Mesh(g, shaderMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uR: U.uR, refl: W.refl, k }, vertexShader: `uniform float uR;varying vec2 v;void main(){v=uv;vec3 p=position;p.xz*=1.+.22*sin(p.y*17.+uR*21.)*(1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, fragmentShader: `varying vec2 v;uniform float uR,k;uniform vec3 refl;${NOISE}void main(){float n=n2(vec2(v.x*9.,v.y*5.+uR*7.));gl_FragColor=vec4(mix(refl,vec3(1.),.45+.4*n),(.5+.4*n)*k);}` })); m.renderOrder = 4; return { m, k }; }

export function buildPool(scene, low) {
  const A = 110, B = 16, pos = [], dp = [], idx = []; for (let j = 0; j <= B; j++) for (let i = 0; i < A; i++) { const t = i / A * 6.28318, f = Math.max(.001, j / B), r = pr(t) * f + .32 * f, x = PC.x + Math.cos(t) * r, z = PC.z + Math.sin(t) * r; pos.push(x, WL, z); dp.push(clamp((WL - ground(x, z)) / .8, -1, 1)); if (j < B) { const b = (i + 1) % A; idx.push(j * A + i, j * A + b + A, j * A + b, j * A + i, j * A + i + A, j * A + b + A); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('d', new THREE.Float32BufferAttribute(dp, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shaderMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, ...W }, vertexShader: `attribute float d;varying vec3 w;varying float dp;void main(){dp=d;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 w;varying float dp;uniform float uR,glit;uniform vec3 shal,deep,refl,leafC,uSunC;uniform vec2 uSp;uniform vec4 uRp[12],uLp[10];uniform vec3 uLc[10];${NOISE}
    void main(){vec2 p=w.xz;vec3 V=nz(cameraPosition-w);
     // 涟漪：每一圈都随时间外扩、衰减
     float h=0.;for(int i=0;i<12;i++){float a=uR-uRp[i].z;if(a>0.&&a<4.5){float d=length(p-uRp[i].xy),x=d-a*1.15;h+=sin(x*15.)*exp(-min(x*x*7.,30.))*exp(-a*.95)*uRp[i].w*ss(0.,.12,a);}}
     {float d=length(p-uSp);h+=sin(d*13.-uR*7.5)*exp(-d*1.5)*.55;}
     float n=n2(p*1.1+vec2(uR*.10,uR*.06))*.6+n2(p*2.7-vec2(uR*.13,-uR*.09))*.4;float s=n+h*.20;
     vec3 c=mix(shal,deep,ss(.05,1.,dp)*.8);c*=.95+.12*s;float al=mix(.42,.80,ss(0.,.9,dp));
     vec2 k=p*1.8+h*.35;float ca=1.-abs(n2(k+vec2(uR*.16,0.))-n2(k*1.13+vec2(4.,-uR*.13)))*5.;ca=pw(max(ca,0.),4.);c+=uSunC*ca*.15*glit*ss(.05,.4,dp);
     // 天光与红叶倒影，被水波揉碎
     float fr=pw(1.-max(V.y,0.),2.4);vec3 rf=mix(refl,leafC,ss(.44,.62,n2(p*.55+vec2(s*.9,h*.5))+ss(-.5,-3.,p.y-3.)*.18)*.75);c=mix(c,rf,clamp(.07+fr*.62+ss(.60,.68,s)*.10,0.,.85));
     float hl=ss(.72,.77,s)*ss(.42,.6,n2(p*.8+uR*.05));c=mix(c,mix(refl,vec3(1.),.6),hl*.24*min(glit+.3,1.));
     c+=mix(refl,vec3(1.),.5)*clamp(h,0.,1.)*.36-shal*clamp(-h,0.,1.)*.16;
     float sk=pw(n2(p*vec2(9.,15.)+vec2(uR*.7,-uR*.5)),10.)*5.*ss(.5,.75,n2(p*.7+uR*.08));c+=uSunC*sk*glit;
     for(int i=0;i<10;i++){vec2 e=p-uLp[i].xz;float q=max(uLp[i].w,.1);vec2 vd=nz(cameraPosition.xz-uLp[i].xz);float al2=dot(e,vd),ac=dot(e,vec2(-vd.y,vd.x));c+=uLc[i]*(exp(-min(dot(e,e)/(q*q*2.),30.))*.34+exp(-min(ac*ac*5.,30.))*ss(-.3,.4,al2)*exp(-max(al2,0.)*.34)*ss(.40,.62,n2(vec2(ac*2.,al2*5.-uR*.4))+h*.3)*.55);}
     float fo=ss(.16,.03,dp+(n-.5)*.16);c=mix(c,mix(refl,vec3(1.),.6),fo*.34);al=clamp(max(al+fr*.3,max(fo*.5,abs(h)*.6)),0.,.94)*ss(-.12,.0,dp);
     gl_FragColor=vec4(c,al);}` })); m.renderOrder = 2; m.frustumCulled = false; scene.add(m);

  // ---------- 汤口：木槽把热泉引进池里 ----------
  { const b = new Batch(), x = SPOUT.x, z = SPOUT.z, dx = .62, dz = -.62, a = Math.atan2(-dz, dx); for (const [o, w, h, y] of [[0, .3, .05, 0], [.15, .05, .16, .06], [-.15, .05, .16, .06]]) b.add(new THREE.BoxGeometry(1.5, h, w), '#9c7450', new THREE.Matrix4().makeTranslation(x + dx * .82, WL + .86 + y, z + dz * .82).multiply(mat4(0, 0, 0, 0, a, 0)).multiply(mat4(0, 0, o, 0, 0, .09))); rock(b, x + 1.45, WL + .55, z - 1.35, .62, 77, 1, 1.1, 1); rock(b, x + .8, WL + .25, z - .95, .42, 78, 1, 1, 1); scene.add(b.build()); const s = stream(.085, .11, .86); s.m.position.set(x + dx * .05, WL + .86, z + dz * .05); scene.add(s.m); const s2 = new THREE.Mesh(new THREE.PlaneGeometry(1.42, .24), new THREE.MeshBasicMaterial({ color: '#d5eeea' })); s2.rotation.set(-Math.PI / 2, 0, a); s2.position.set(x + dx * .84, WL + .93, z + dz * .84); scene.add(s2); W.trough = s2.material; }

  // ---------- 漂浮物 ----------
  const NL = low ? 26 : 54, lg = mapleGeo(); lg.rotateX(-Math.PI / 2); const LV = new THREE.InstancedMesh(lg, toon({ side: THREE.DoubleSide }, { soft: 1, rim: 0, mg: 1 }), NL), c = new THREE.Color(), L = Array.from({ length: NL }, (_, i) => { LV.setColorAt(i, c.set(pick(['#dc432c', '#ea6a30', '#f2a23c', '#f7c850', '#c23430']))); return { t: rr(0, 6.28), f: Math.sqrt(rr(.04, .9)) * .93, v: rr(.012, .03), r: rr(0, 6), s: rr(.11, .17) }; }); LV.renderOrder = 3; LV.receiveShadow = true; LV.frustumCulled = false; scene.add(LV);
  const YZ = [], yb = f => { const b = new Batch(); f(b); const o = b.build(); o.renderOrder = 3; scene.add(o); return o; }; for (let i = 0; i < 7; i++) { const o = yb(b => { b.sph(.15, 0, 0, 0, '#f6c12f', 1, .9, 1, 14); b.cyl(.012, .016, .04, 0, .14, 0, '#6f8a3c', 5); b.add(new THREE.SphereGeometry(.05, 6, 4), '#6f8a3c', mat4(.04, .145, 0, 0, 0, .2, 1, .15, .6)); }); YZ.push({ o, t: 1.0 + i * .16 + (i > 4 ? 2.2 : 0), f: rr(.5, .82), p: rr(0, 6) }); }
  // 浮在水上的汤桶
  const oke = yb(b => { b.cyl(.27, .235, .2, 0, .03, 0, '#c99a66', 16); b.cyl(.235, .235, .01, 0, .131, 0, '#8d6544', 16); for (const y of [-.02, .08]) b.torus(.262, .012, 0, y, 0, '#7a5a3e', Math.PI / 2); b.box(.2, .05, .13, .02, .16, 0, '#fff7ea', 0, .3); b.box(.19, .02, .03, .02, .188, .02, '#7fa6b8', 0, .3); });
  // 水豚：头顶一颗柚子
  const cap = new THREE.Group(), hd = new THREE.Group(); { const F = '#a87c56', F2 = '#8f6748', b = new Batch(), h = new Batch(); b.sph(.52, 0, -.12, -.42, F, .98, .62, 1.35, 18); b.sph(.36, 0, .02, .06, F, .95, .8, 1, 14); h.sph(.25, 0, .02, 0, F, 1, .92, 1.1, 16); h.sph(.215, 0, -.03, .22, F, 1, .86, 1, 16); h.sph(.17, 0, -.05, .33, F2, 1.05, .78, .7, 14); for (const s of [-1, 1]) { h.sph(.07, s * .19, .2, -.12, F2, .7, 1, .55, 10); h.sph(.018, s * .06, .0, .445, '#4a332a', 1, .8, .6, 6); h.add(new THREE.TorusGeometry(.042, .011, 5, 10, Math.PI), '#3a2a24', mat4(s * .195, .075, .16, 0, s * 1.05, 0)); h.sph(.03, s * .17, -.03, .29, '#e79a7c', .5, .6, 1, 8); } h.box(.09, .012, .01, 0, -.105, .445, '#4a332a'); h.sph(.13, 0, .33, -.02, '#f6c12f', 1, .88, 1, 14); h.sph(.045, .03, .445, -.02, '#6f8a3c', 1, .2, .6, 6); hd.add(h.build()); hd.position.set(0, .22, .3); cap.add(b.build(), hd); cap.scale.setScalar(1.18); scene.add(cap); }
  const CT = onPool(-1.05, .52); cap.position.set(CT[0], WL, CT[1]); cap.rotation.y = -.35;
  const hits = [], hit = (x, y, z, w, h, d, u) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); o.position.set(x, y, z); o.userData = { x, y, z, ...u }; o.updateMatrixWorld(true); hits.push(o); return o; }; hit(CT[0], WL + .3, CT[1], 1.1, .95, 1.7, { kind: 'capy' }); { const h = hit(PC.x, WL - .02, PC.z, 8.4, .04, 4.6, { kind: 'water' }); h.userData.surf = 1; } const okeH = hit(0, WL + .1, 0, .7, .45, .7, { kind: 'oke' }); hit(SPOUT.x + .4, WL + .6, SPOUT.z - .4, 1.3, 1.1, 1.3, { kind: 'spout' });
  let next = 1; return { hits, cap: hd, update(t, dt, fall) {
    L.forEach((l, i) => { l.t += dt * l.v; const f = l.f * (1 + .03 * Math.sin(t * .2 + l.r)), [x, z] = onPool(l.t, f); LV.setMatrixAt(i, mat4(x, WL + .018 + .006 * Math.sin(t * 1.3 + l.r), z, .06 * Math.sin(t + l.r), l.r + t * l.v * 3, .06 * Math.cos(t * .8 + l.r), l.s)); }); LV.instanceMatrix.needsUpdate = true;
    for (const y of YZ) { const [x, z] = onPool(y.t + .1 * Math.sin(t * .11 + y.p), y.f); y.o.position.set(x, WL + .03 + .012 * Math.sin(t * 1.2 + y.p), z); y.o.rotation.set(.12 * Math.sin(t * .9 + y.p), y.p, .12 * Math.cos(t * .7 + y.p)); }
    { const [x, z] = onPool(2.05 + .1 * Math.sin(t * .09), .62); oke.position.set(x, WL + .03 + .014 * Math.sin(t * 1.1), z); oke.rotation.set(.04 * Math.sin(t * .8), t * .05, .04 * Math.cos(t * .9)); okeH.position.set(x, WL + .1, z); okeH.updateMatrixWorld(true); Object.assign(okeH.userData, { x, z }); }
    cap.position.y = WL + .02 * Math.sin(t * .9); hd.rotation.x = .05 * Math.sin(t * .45); 
    if (t > next) { const [x, z] = onPool(rr(0, 6.28), rr(.1, .8)); ripple(x, z, rr(.2, .4)); next = t + rr(1, 2.6) / (.4 + fall); }
  } };
}
