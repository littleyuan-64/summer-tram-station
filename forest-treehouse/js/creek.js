// 清澈的小溪：可见溪床的透明水面、岛缘瀑布、发光小鱼、漂流落叶
import * as THREE from 'three';
import { U, NOISE, shaderMat, mat4, rr, rnd, pick, toon, clamp } from './core.js';
import { SQ, LIP, level, tangent, ground } from './land.js';
export const W = { shal: { value: new THREE.Color() }, deep: { value: new THREE.Color() }, refl: { value: new THREE.Color() }, glit: { value: 1 }, fish: { value: .5 }, uF: { value: 0 } };

export function buildCreek(scene, low) {
  const NW = 12, HWD = 1.36, pos = [], dat = [], fl = [], idx = []; let len = 0, rows = 0;
  const row = (x, y, z, tx, tz, fall, hw) => { for (let k = 0; k <= NW; k++) { const q = k / NW * 2 - 1, X = x - tz * q * hw, Z = z + tx * q * hw; pos.push(X, y - (fall > 0 ? q * q * .1 : 0), Z); dat.push(q, len, fall > 0 ? 1 : clamp((y - ground(X, Z)) / .5, -1, 1)); fl.push(fall); if (rows && k < NW) { const a = (rows - 1) * (NW + 1) + k, b = a + NW + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } } rows++; };
  for (let i = 0; i <= LIP; i++) { const p = SQ[i]; if (i) len += p.distanceTo(SQ[i - 1]); const [tx, tz] = tangent(i); row(p.x, level(i), p.z, tx, tz, 0, HWD - .38 * clamp((i - LIP + 14) / 14)); }
  { const p = SQ[LIP], [tx, tz] = tangent(LIP), y = level(LIP), n = 22, H = 9.5; for (let i = 1; i <= n; i++) { const t = i / n, o = .1 + 1.5 * Math.pow(t, .5), d = H * t * t * .8 + H * t * .2; len += H / n; row(p.x + tx * o, y - d, p.z + tz * o, tx, tz, Math.max(t, .001), .98 + t * .5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('d', new THREE.Float32BufferAttribute(dat, 3)); g.setAttribute('f', new THREE.Float32BufferAttribute(fl, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shaderMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, ...W }, vertexShader: `attribute vec3 d;attribute float f;uniform float uR;varying vec3 v,w;varying float vf;void main(){v=d;vf=f;vec3 p=position;p.y+=(1.-step(.0005,f))*sin(d.y*2.6-uR*2.+d.x*2.)*.012;w=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 v,w;varying float vf;uniform float uF,uR,glit;uniform vec3 shal,deep,refl,uSunC,uSun;uniform vec4 uMu[10];uniform vec3 uMc[10];${NOISE}
    void main(){float q=v.x,s=v.y,dp=v.z;float sp=1.-q*q*.45;vec2 a=vec2(q*2.4+.5*sin(s*.9),s*1.05-uF*sp);
     float n=n2(a*vec2(1.6,1.))*.6+n2(a*vec2(3.7,2.3)+7.)*.4;vec3 V=nz(cameraPosition-w);
     vec3 c=mix(shal,deep,ss(.1,1.,dp)*.85);float al=mix(.30,.66,ss(0.,1.,dp));
     // 焦散：水底交织的亮纹
     vec2 k=w.xz*2.3+vec2(n*.9,uF*.22);float ca=1.-abs(n2(k)-n2(k*1.13+vec2(4.,-uF*.3)))*5.;ca=pw(max(ca,0.),4.)*ss(.05,.5,dp);c+=uSunC*ca*.20*glit;
     float fr=pw(1.-max(V.y,0.),2.2);c=mix(c,refl,clamp(fr*.55+ss(.60,.66,n)*.22,0.,.8));al=max(al,fr*.72);
     // 流线高光与岸边白沫
     float hl=ss(.67,.72,n)*(.35+.65*ss(.4,.7,n2(vec2(q*3.,s*.7-uF*.4))));c=mix(c,vec3(1.)*mix(refl,uSunC,.6)*1.12,hl*.62);al=max(al,hl*.8);
     float sk=pw(n2(vec2(q*14.+n*3.,s*9.-uF*2.6)),9.)*4.*ss(.55,.8,n2(w.xz*.8+uR*.15));c+=uSunC*sk*glit;al=max(al,min(sk*glit,1.));
     float fo=ss(.20,.05,dp+(n-.5)*.22)*ss(-.12,.02,dp);c=mix(c,mix(refl,vec3(1.),.55),fo*.6);al=max(al,fo*.62);
     for(int i=0;i<10;i++){vec3 e=w-uMu[i].xyz;c+=uMc[i]*exp(-min(dot(e.xz,e.xz)/max(uMu[i].w*uMu[i].w*1.9,1e-3),30.))*.42*(.6+n*.8);}
     if(vf>.0005){float st=n2(vec2(q*9.,s*.55-uF*1.9))*.55+n2(vec2(q*22.,s*1.1-uF*2.9))*.45;vec3 fc=mix(shal,mix(refl,vec3(1.),.6),ss(.35,.62,st));float fa=(.50+.45*ss(.35,.6,st))*ss(1.,.35,vf)*ss(1.,.8,abs(q)+(st-.5)*.3);float b=ss(0.,.05,vf);c=mix(c,fc,b);al=mix(al,fa,b);}
     al*=ss(-.10,.0,dp);gl_FragColor=vec4(c,clamp(al,0.,1.));}` })); m.renderOrder = 2; m.frustumCulled = false; scene.add(m);

  // ---------- 小鱼：水下游动的光点 ----------
  const NF = low ? 12 : 20, fg = new THREE.InstancedBufferGeometry(), sh = [[.13, 0], [.05, .05], [-.07, .022], [-.15, .06], [-.12, 0], [-.15, -.06], [-.07, -.022], [.05, -.05]]; fg.setAttribute('position', new THREE.Float32BufferAttribute(sh.map(p => [p[0], 0, p[1]]).flat(), 3)); fg.setIndex([0, 1, 7, 1, 2, 7, 2, 6, 7, 2, 3, 4, 2, 4, 6, 4, 5, 6]);
  const fishA = new THREE.InstancedBufferAttribute(new Float32Array(NF * 4), 4), fishC = new Float32Array(NF); fishA.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < NF; i++) fishC[i] = rnd(); fg.setAttribute('a', fishA); fg.setAttribute('h', new THREE.InstancedBufferAttribute(fishC, 1)); fg.instanceCount = NF;
  const body = new THREE.Mesh(fg, shaderMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, k: W.fish }, vertexShader: `attribute vec4 a;attribute float h;uniform float uR;varying float vh,vx;void main(){vec3 p=position*(1.+h*.5);vx=position.x*6.;p.z+=sin(uR*(7.+h*3.)+h*40.-p.x*16.)*.03*ss(.1,-.15,p.x);float c=cos(a.w),s=sin(a.w);p=vec3(c*p.x+s*p.z,0.,-s*p.x+c*p.z)+a.xyz;vh=h;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying float vh,vx;uniform float k;void main(){vec3 c=mix(vec3(.55,.95,1.),vec3(1.,.86,.50),step(.6,vh));gl_FragColor=vec4(c*(.62+k*.75)*(1.+vx*.25),.86);}` })); body.renderOrder = 3; body.frustumCulled = false; scene.add(body);
  const pg = new THREE.BufferGeometry(), pp = new THREE.BufferAttribute(new Float32Array(NF * 3), 3); pp.setUsage(THREE.DynamicDrawUsage); pg.setAttribute('position', pp); pg.setAttribute('h', new THREE.BufferAttribute(fishC, 1)); const px = { value: 1 };
  const halo = new THREE.Points(pg, shaderMat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uR: U.uR, k: W.fish, px }, vertexShader: `attribute float h;uniform float uR,k,px;varying float a,vh;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vh=h;a=k*(.7+.3*sin(uR*(1.+h)+h*30.));gl_PointSize=clamp(px*560./max(-v.z,.1),0.,px*110.);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying float a,vh;void main(){float d=length(gl_PointCoord-.5)*2.;vec3 c=mix(vec3(.35,.85,1.),vec3(1.,.72,.32),step(.6,vh));gl_FragColor=vec4(c*exp(-d*d*4.5)*ss(1.,.6,d)*a*.5,1.);}` })); halo.renderOrder = 4; halo.frustumCulled = false; scene.add(halo);
  const F = Array.from({ length: NF }, (_, i) => ({ s: rr(8, LIP - 10), v: (rnd() < .6 ? -1 : 1) * rr(1.6, 4), o: rr(-.6, .6), p: rr(0, 6), a: 0 }));

  // ---------- 漂浮的落叶 ----------
  const NL = low ? 10 : 18, ls = new THREE.Shape(); ls.moveTo(-.13, 0); ls.quadraticCurveTo(-.02, .1, .13, 0); ls.quadraticCurveTo(-.02, -.1, -.13, 0); const lg = new THREE.ShapeGeometry(ls, 5); lg.rotateX(-Math.PI / 2); { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.abs(p.getZ(i)) * .35 + p.getX(i) ** 2 * .9); lg.computeVertexNormals(); }
  const LV = new THREE.InstancedMesh(lg, toon({ side: THREE.DoubleSide }, { soft: 1, rim: 0 }), NL), c = new THREE.Color(), L = Array.from({ length: NL }, (_, i) => { LV.setColorAt(i, c.set(pick(['#a9d25c', '#d9cf55', '#e8a94c', '#7fbf56', '#d97f48']))); return { s: rr(0, LIP), o: rr(-.65, .65), v: rr(.7, 1.15), r: rr(0, 6), k: rr(.8, 1.4) }; }); LV.renderOrder = 5; LV.frustumCulled = false; scene.add(LV);
  const at = (s, o) => { const i = clamp(Math.floor(s), 0, LIP - 1), f = clamp(s - i), a = SQ[i], b = SQ[i + 1], [tx, tz] = tangent(i); return [a.x + (b.x - a.x) * f - tz * o, level(s), a.z + (b.z - a.z) * f + tx * o, tx, tz]; };
  return { px, scare: { value: 0 }, at, update(dt, t, w) {
    W.uF.value += dt * (1.1 + w * .5); const sc = 1 + this.scare.value * 3.5;
    F.forEach((f, i) => { const v = f.v * (.75 + .25 * Math.sin(t * .7 + f.p)) * sc; f.s += v * dt; if (f.s < 6) { f.s = 6; f.v = Math.abs(f.v); } if (f.s > LIP - 8) { f.s = LIP - 8; f.v = -Math.abs(f.v); } const o = f.o + .16 * Math.sin(t * .9 + f.p * 3), [x, y, z, tx, tz] = at(f.s, o), h = Math.atan2(-tz * Math.sign(f.v), tx * Math.sign(f.v)) + .22 * Math.cos(t * .9 + f.p * 3); let d = h - f.a; d -= Math.round(d / 6.2832) * 6.2832; f.a += d * Math.min(1, dt * 4); fishA.setXYZW(i, x, y - .10 - .05 * Math.sin(f.p), z, f.a); pp.setXYZ(i, x, y - .06, z); }); fishA.needsUpdate = pp.needsUpdate = true;
    L.forEach((l, i) => { l.s += dt * l.v * (5.2 + w * 2.5); if (l.s > LIP - 1) { l.s = 0; l.o = rr(-.6, .6); } const e = Math.min(1, l.s / 5, (LIP - 1 - l.s) / 4), [x, y, z] = at(l.s, l.o + .12 * Math.sin(t * .6 + l.r)); LV.setMatrixAt(i, mat4(x, y + .012, z, .05 * Math.sin(t * 2 + l.r), l.r + t * .25 * (l.v - .9) * 5, .05 * Math.cos(t * 1.7 + l.r), Math.max(.01, l.k * e))); }); LV.instanceMatrix.needsUpdate = true;
  } };
}
