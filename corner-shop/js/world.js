// 街角浮岛：地面与路面标线、湿润反射与水洼、植物
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { U, NOISE, Batch, Tri, toon, depthMat, stone, ink, mat4, rr, rnd, pick, clamp, canvasTex, safeShader, noise2, HAND, textTex } from './core.js';
import { S } from './sky.js';

export const B = { x: .5, z: .5, w: 12, d: 10, r: 2.8 }; // 浮岛：中心、半宽、半深、圆角
export const ROAD = { z0: 2.2, z1: 7.4, x0: 3.8, x1: 9 };  // 两条街
const C = s => new THREE.Color(s);
const outline = (() => { const p = [], { x, z, w, d, r } = B; for (const [cx, cz, a] of [[x + w - r, z + d - r, 0], [x - w + r, z + d - r, 1], [x - w + r, z - d + r, 2], [x + w - r, z - d + r, 3]]) for (let i = 0; i <= 12; i++) { const t = (a + i / 12) * Math.PI / 2; p.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .5)); for (let k = 0; k < n; k++) q.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return q; })();

// ---------- 路面贴图 ----------
function groundTex(low) {
  const k = low ? 80 : 128, W = B.w * 2 * k, H = B.d * 2 * k, X0 = B.x - B.w, Z0 = B.z - B.d, { z0, z1, x0, x1 } = ROAD;
  const t = canvasTex(W, H, x => {
    x.save(); x.scale(k, k); x.translate(-X0, -Z0);
    // 水泥人行地面
    x.fillStyle = '#c6c6bb'; x.fillRect(X0, Z0, 24, 20); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${pick(['120,128,120', '235,232,218', '150,150,140'])},${rr(.05, .16)})`; x.beginPath(); x.ellipse(rr(X0, X0 + 24), rr(Z0, Z0 + 20), rr(.15, .9), rr(.1, .5), rr(0, 3), 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(92,98,96,.55)'; x.lineWidth = .022; for (let i = X0; i < X0 + 24; i += 1.2) { x.beginPath(); x.moveTo(i, Z0); x.lineTo(i, Z0 + 20); x.stroke(); } for (let i = Z0; i < Z0 + 20; i += 1.2) { x.beginPath(); x.moveTo(X0, i); x.lineTo(X0 + 24, i); x.stroke(); }
    // 十字路面，四角倒圆
    const cross = g => { const R = 1.3, a = z0 - g, b = z1 + g, c = x0 - g, d = x1 + g; x.beginPath(); x.moveTo(X0, a); x.lineTo(c - R, a); x.arcTo(c, a, c, a - R, R); x.lineTo(c, Z0); x.lineTo(d, Z0); x.lineTo(d, a - R); x.arcTo(d, a, d + R, a, R); x.lineTo(X0 + 24, a); x.lineTo(X0 + 24, b); x.lineTo(d + R, b); x.arcTo(d, b, d, b + R, R); x.lineTo(d, Z0 + 20); x.lineTo(c, Z0 + 20); x.lineTo(c, b + R); x.arcTo(c, b, c - R, b, R); x.lineTo(X0, b); x.closePath(); };
    cross(.34); x.fillStyle = '#b3b7b2'; x.fill(); x.strokeStyle = '#7d8583'; x.lineWidth = .03; x.stroke();
    // 侧沟盖板
    x.save(); cross(.34); x.clip(); x.strokeStyle = 'rgba(96,104,104,.8)'; x.lineWidth = .02; for (let i = X0; i < X0 + 24; i += .5) { x.beginPath(); x.moveTo(i, Z0); x.lineTo(i, Z0 + 20); x.stroke(); } for (let i = Z0; i < Z0 + 20; i += .5) { x.beginPath(); x.moveTo(X0, i); x.lineTo(X0 + 24, i); x.stroke(); } x.restore();
    cross(0); x.fillStyle = '#8a949c'; x.fill(); x.strokeStyle = '#6c757c'; x.lineWidth = .035; x.stroke();
    x.save(); cross(0); x.clip(); for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(${pick(['70,80,92', '180,188,192', '110,120,130'])},${rr(.12, .4)})`; const s = rr(.012, .035); x.fillRect(rr(X0, X0 + 24), rr(Z0, Z0 + 20), s, s); }
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${pick(['84,96,108', '160,170,176'])},${rr(.08, .2)})`; x.beginPath(); x.ellipse(rr(X0, X0 + 24), rr(Z0, Z0 + 20), rr(.3, 1.8), rr(.2, .7), rr(0, 3), 0, 7); x.fill(); }
    x.fillStyle = '#7b858e'; x.fillRect(-7.4, 3, 2.6, 1.5); x.fillRect(6.9, -6.4, 1.3, 2.7); x.strokeStyle = 'rgba(58,68,78,.7)'; x.lineWidth = .025; for (const [a, b, n] of [[-4, 6.2, 8], [5.4, 5.6, 9], [8.2, -2.4, 6], [-9, 4, 6], [10, 6, 5]]) { x.beginPath(); let p = a, q = b; x.moveTo(p, q); for (let i = 0; i < n; i++) { p += rr(.05, .5); q += rr(-.28, .28); x.lineTo(p, q); } x.stroke(); }
    // 白线：斑马线、停止线、边线
    const wt = (a, b, w, h) => { x.fillStyle = '#f2f3ec'; x.fillRect(a, b, w, h); }; for (let i = 0; i < 6; i++) wt(.9, z0 + .3 + i * .84, 2, .44); for (let i = 0; i < 6; i++) wt(x0 + .3 + i * .84, -1.2, .44, 2); for (let i = 0; i < 6; i++) wt(10, z0 + .3 + i * .84, 1.9, .44);
    wt(.3, z0 + .12, .26, 2.4); wt(6.5, -1.75, 2.4, .26); for (let i = 0; i < 5; i++) wt(X0 + .4 + i * 2.2, 4.74, 1.2, .12); for (let i = 0; i < 4; i++) wt(6.34, Z0 + .3 + i * 2, .12, 1.1); wt(X0, z0 + .1, 11.2, .1); wt(X0, z1 - .2, 11.2, .1); wt(x0 + .12, Z0, .1, 6.6); wt(x1 - .22, Z0, .1, 6.6);
    x.save(); x.translate(7.7, -4.3); x.rotate(Math.PI); x.scale(1, 1.7); x.fillStyle = '#f2f3ec'; x.font = `400 .78px ${HAND}`; x.textAlign = 'center'; [...'止まれ'].forEach((c, i) => x.fillText(c, 0, .05 + i * .84)); x.restore();
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(120,130,138,${rr(.25, .7)})`; const s = rr(.015, .06); x.fillRect(rr(X0, X0 + 24), rr(Z0, Z0 + 20), s, s * rr(.4, 1.4)); } // 磨损
    x.restore();
    // 花纹井盖
    for (const [a, b, r] of [[5.3, 3.6, .36], [-2.9, 5.9, .3]]) { x.fillStyle = '#5f7078'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.lineWidth = .03; x.strokeStyle = '#94a7ab'; x.beginPath(); x.arc(a, b, r * .86, 0, 7); x.stroke(); for (let i = 0; i < 6; i++) { const t = i * 1.047; x.fillStyle = i % 2 ? '#8fb7c4' : '#c9a9c9'; x.beginPath(); x.ellipse(a + Math.cos(t) * r * .45, b + Math.sin(t) * r * .45, r * .26, r * .17, t, 0, 7); x.fill(); } x.fillStyle = '#e6d98a'; x.beginPath(); x.arc(a, b, r * .15, 0, 7); x.fill(); }
    x.restore();
  }); t.flipY = false; textTex.push(t); return t;
}

export function buildIsland(scene, low) {
  // 顶面
  const sh = new THREE.Shape(outline.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ShapeGeometry(sh), p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i); p.setXYZ(i, x, 0, z); n.setXYZ(i, 0, 1, 0); uv.setXY(i, (x - B.x + B.w) / (2 * B.w), (z - B.z + B.d) / (2 * B.d)); } { const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } }
  const top = new THREE.Mesh(g, toon({ map: groundTex(low) }, { road: 1, rim: 0 })); top.receiveShadow = true; scene.add(top);
  // 岛体：层状泥土与倒锥岩石
  const N = outline.length, R = 15, pos = [], idx = []; for (let j = 0; j <= R; j++) { const f = j / R, y = -Math.pow(f, 1.25) * 11.5, s = j < 2 ? 1 : Math.pow(1 - f, .62) * .97 + .03; for (let i = 0; i < N; i++) { const [a, b] = outline[i], w = noise2(a * .45 + 9, b * .45 + y * .5) - .5, q = j > 1 && j < R ? 1 + w * .3 * Math.min(1, f * 5) : 1; pos.push(B.x + (a - B.x) * s * q, y + (j > 2 && j < R ? (noise2(a * .7, b * .7 + 5) - .5) * 1.5 * f : 0), B.z + (b - B.z) * s * q); if (j < R) { const k = (i + 1) % N, A = j * N + i, D = j * N + k; idx.push(A, D, A + N, D, D + N, A + N); } } }
  let e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); e.setIndex(idx); e = e.toNonIndexed(); e.computeVertexNormals(); const body = new THREE.Mesh(e, toon({ side: THREE.DoubleSide }, { ground: 1, rim: .1 })); scene.add(body);
  // 漂浮的碎石
  const b = new Batch(); for (const [x, y, z, r] of [[-14.5, -3, 4, .9], [-13.6, -5.4, 7.5, .5], [15.2, -4, -3, 1], [14, -6.4, 6, .6], [6, -8.6, 11.5, .7], [-9, -8, 11, .8], [2, -5.8, -13, .9]]) { const k = new THREE.IcosahedronGeometry(r, 1), q = k.attributes.position; for (let i = 0; i < q.count; i++) { const f = .8 + .4 * noise2(q.getX(i) * 3 + x, q.getY(i) * 3 + q.getZ(i) * 2); q.setXYZ(i, q.getX(i) * f, q.getY(i) * f * .7, q.getZ(i) * f); } k.computeVertexNormals(); b.add(k, '#8f8a84', mat4(x, y, z)); }
  // 花坛路缘与草地
  const beds = new Batch(), kerb = (x0, z0, x1, z1, h = .16) => { const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; beds.box(w, h, d, cx, h / 2, cz, '#7fa35c'); for (const s of [-1, 1]) { b.box(w + .14, h + .05, .14, cx, h / 2 + .02, cz + s * d / 2, '#c9c9bf'); b.box(.14, h + .05, d, cx + s * w / 2, h / 2 + .02, cz, '#c9c9bf'); } };
  BEDS.forEach(q => kerb(...q)); scene.add(beds.build({ outline: false }), b.build({ mat: stone }));
}
export const BEDS = [[-10.6, -8.6, -6, 1], [-8.4, 8.35, 2.6, 9.9], [9.9, -8, 11.9, .9], [10, 8.3, 11.4, 9.4], [-5.9, -8.9, 3, -6.9]];

// ---------- 湿润地面与水洼：一次平面反射，水洼处清晰、其余地面是拉长的柔和倒影 ----------
export function buildWet(scene, low) {
  const sh = new THREE.Shape(outline.map(p => new THREE.Vector2(p[0], -p[1]))), g = new THREE.ShapeGeometry(sh);
  const basins = [[-2.2, 3.5, 1.9, .75], [5.7, 5.9, 1.7, .95], [2.9, 1.5, .9, .5], [7.6, 1.6, 1.1, .8], [-6.4, 5.6, 1.5, .7], [-3.1, 1.55, 1.2, .36], [4.6, -3.6, .55, 1.4], [8.1, -5.2, .7, 1.3], [1.6, 7.1, 1.3, .45], [10.9, 4.6, 1, .8], [5.6, 9, .9, .6]];
  const ref = new Reflector(g, { textureWidth: 64, textureHeight: 64, clipBias: .002, multisample: low ? 0 : 2, shader: safeShader({ name: 'WetGround', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, level: { value: .6 }, wet: { value: 1 }, uR: U.uR, rain: { value: 0 }, drip: { value: 1 }, sky: S.mid, uSun: U.uSun, uSunC: U.uSunC, spark: { value: 1 } },
    vertexShader: `uniform mat4 textureMatrix;varying vec4 u;varying vec3 w;void main(){u=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float level,wet,uR,rain,drip,spark;uniform vec3 sky,uSun,uSunC;varying vec4 u;varying vec3 w;${NOISE}
     vec3 rip(vec2 p,float s,float sp){vec2 i=floor(p*s),f=fract(p*s)-.5;float h=h21(i),t=fract(uR*sp+h*7.);vec2 c=(vec2(h21(i+3.),h21(i+8.))-.5)*.4;float d=length(f-c),r=sin((d-t*.42)*52.)*ss(.09,0.,abs(d-t*.42))*(1.-t);return vec3(nz(f-c+1e-4)*r,abs(r));}
     float basin(vec2 p){float m=0.;${basins.map(([x, z, a, b]) => `m=max(m,1.-length((p-vec2(${x.toFixed(2)},${z.toFixed(2)}))/vec2(${(a * 1.45).toFixed(2)},${(b * 1.5).toFixed(2)}))*.62);`).join('')}return max(m,0.);}
     void main(){vec2 p=w.xz;float n1=n2(p*.8+3.7),n3=n2(p*2.4+9.),n9=n2(p*7.);
      float f=basin(p)*.62+n1*.26+n3*.11+n9*.03;float th=mix(1.0,.36,level);float pd=ss(th,th+.022,f)*step(.01,level),dp=ss(th,th+.2,f);
      float dz=ss(.32,.05,abs(p.y-1.78))*ss(-5.4,-5.,p.x)*ss(1.8,1.4,p.x)*drip;
      vec3 r=rip(p,1.5,.62)*rain+rip(p+4.3,2.3,.8)*rain+rip(p*vec2(1.,1.)+1.7,2.6,.5)*dz*.8;
      vec3 V=nz(cameraPosition-w);float gz=1.-max(V.y,0.);
      vec2 o=r.xy*.016+(vec2(n2(p*3.+uR*.35),n2(p*3.-uR*.3+5.))-.5)*.004;
      vec2 q=u.xy/max(abs(u.w),1e-4);
      vec3 cp=texture2D(tDiffuse,clamp(q+o,.001,.999)).rgb;
      // 湿路面：沿纵向取样拉长，横向随颗粒抖动
      vec3 cf=vec3(0.);float j=h21(floor(p*42.))-.5,k2=n2(p*16.)-.5;for(int i=0;i<6;i++){float t=(float(i)+.5+j)/6.;cf+=texture2D(tDiffuse,clamp(q+vec2((j*.010+k2*.014)*(.4+t),(t-.32)*.085),.001,.999)).rgb;}cf/=6.;
      float grain=.72+.4*n2(p*11.)+.18*j;
      float af=wet*(.07+.62*pw(gz,2.1))*grain*(.72+.4*ss(.35,.7,n1));
      float ap=(.50+.46*pw(gz,1.7))*mix(.70,1.,ss(.1,.7,level));
      vec3 c=mix(cf,cp*vec3(.95,.99,1.03),pd);c=mix(c,sky,pd*.07);float a=mix(af,ap,pd);
      // 水面边缘的亮线与涟漪
      float rim=ss(th-.004,th+.006,f)*ss(th+.03,th+.012,f)*step(.01,level);c+=(sky*.22+uSunC*.14)*rim;a=max(a,rim*.4);
      c+=(uSunC*.25+sky*.3)*r.z*.8*mix(.5,1.,pd);a=max(a,r.z*.5*mix(.4,1.,pd));
      // 阳光碎光
      vec3 nn=nz(vec3((n2(p*5.+uR*.25)-.5)*.5+(n2(p*19.)-.5)*.55,1.,(n2(p*5.2-uR*.22+7.)-.5)*.5+(n2(p*18.+4.)-.5)*.55));
      float sp=max(dot(reflect(-V,nn),nz(vec3(-uSun.x*.7,uSun.y*.75,-abs(uSun.z)-.5))),0.);float gl=ss(.968,.996,sp)*step(.55,n2(p*23.+uR*.5))*spark*wet*(1.-pd*.5);
      c=mix(c,uSunC*1.2,gl*.6);a=max(a,gl*.6);
      gl_FragColor=vec4(c,a);}` }) });
  const draw = ref.onBeforeRender, hide = []; ref.onBeforeRender = function (...a) { const v = hide.map(o => o.visible); ink.visible = false; hide.forEach(o => o.visible = false); draw.apply(this, a); ink.visible = true; hide.forEach((o, i) => o.visible = v[i]); }; // 描边外壳从下方看会挡住倒影
  ref.material.transparent = true; ref.material.depthWrite = false; ref.rotation.x = -Math.PI / 2; ref.position.y = .012; ref.renderOrder = 2; scene.add(ref);
  return { mesh: ref, u: ref.material.uniforms, hide, size(w, h) { const s = Math.min(1, (low ? 640 : 1280) / Math.max(w, h)); ref.getRenderTarget().setSize(Math.max(8, Math.round(w * s)), Math.max(8, Math.round(h * s))); } };
}

// ---------- 蓬松叶簇 ----------
const leafTex = canvasTex(256, 256, x => { for (let i = 0; i < 74; i++) { const f = i / 74, a = i * 2.4, r = 96 * Math.sqrt(1 - f), s = rr(17, 27), v = Math.round(rr(200, 255)); x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(a + rr(-.9, .9)); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * .62, s, 0); x.quadraticCurveTo(0, s * .62, -s, 0); x.fill(); x.restore(); } });
export function foliage(scene, blobs, { size = 1.2, density = 16, cols, sway = .3, core = '#2f6f4c', cast = true, gloss = .3 }) {
  const P = []; for (const b of blobs) { const n = Math.max(8, Math.round(density * b.r * b.r)), sy = b.sy ?? .86; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + b.x, v = [q * Math.cos(a), y, q * Math.sin(a)], r = b.r * rr(.86, 1.04), p = [b.x + v[0] * r, b.y + v[1] * r * sy, b.z + v[2] * r]; if (blobs.length < 40 && blobs.some(o => o !== b && (p[0] - o.x) ** 2 + ((p[1] - o.y) / (o.sy ?? .86)) ** 2 + (p[2] - o.z) ** 2 < (o.r * .8) ** 2)) continue; P.push([p, v]); } }
  const m = toon({ map: leafTex, alphaTest: .42, color: '#fff' }, { leaf: sway, rim: .3, gloss }); m.shadowSide = THREE.DoubleSide;
  const g = new THREE.PlaneGeometry(1, 1), I = new THREE.InstancedMesh(g, m, P.length), N = new Float32Array(P.length * 3), Ro = new Float32Array(P.length), c = C('#fff'), c2 = C(cols[cols.length - 1]);
  P.forEach(([p, n], i) => { I.setMatrixAt(i, mat4(p[0], p[1], p[2], 0, 0, 0, size * rr(.75, 1.25))); N.set(n, i * 3); Ro[i] = rr(0, 6.28); I.setColorAt(i, c.set(pick(cols)).lerp(c2, clamp(n[1] * .5 + rr(-.15, .15)))); });
  g.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 3)); g.setAttribute('aRot', new THREE.InstancedBufferAttribute(Ro, 1));
  I.customDepthMaterial = depthMat({ map: leafTex, alphaTest: .42 }, { leaf: sway }); I.castShadow = cast; I.receiveShadow = true; I.frustumCulled = false; scene.add(I);
  if (core) { const b = new Batch(); for (const o of blobs) b.add(new THREE.IcosahedronGeometry(o.r * .82, 1), core, mat4(o.x, o.y, o.z, 0, 0, 0, 1, o.sy ?? .86, 1)); scene.add(b.build({ outline: false, cast: false, receive: false })); }
}

export function buildPlants(scene, low) {
  const q = low ? .6 : 1, col = C('#fff');
  // 院子里的大树，树影落在店门口
  const Tx = -8.5, Tz = -1.6, b = new Batch(); const limb = (P, r0, r1) => { const cv = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(Tx + p[0], p[1], Tz + p[2]))), g = new THREE.TubeGeometry(cv, 9, 1, 10), p = g.attributes.position; for (let i = 0; i <= 9; i++) { const o = cv.getPointAt(i / 9), r = r0 + (r1 - r0) * Math.pow(i / 9, .8); for (let j = 0; j <= 10; j++) { const k = i * 11 + j, f = r * (1 + .1 * Math.sin(j / 10 * 18.85 + i * .4)); p.setXYZ(k, o.x + (p.getX(k) - o.x) * f, o.y + (p.getY(k) - o.y) * f, o.z + (p.getZ(k) - o.z) * f); } } g.computeVertexNormals(); b.add(g, '#8d6f58'); };
  limb([[0, -.2, 0], [.1, 1.6, 0], [-.1, 3.2, .1], [.2, 5, 0]], .42, .24); for (const a of [.3, 1.8, 3.2, 4.8]) limb([[Math.cos(a) * .8, .02, Math.sin(a) * .8], [Math.cos(a) * .42, .22, Math.sin(a) * .42], [Math.cos(a) * .2, .9, Math.sin(a) * .2]], .08, .2); limb([[0, 3.2, 0], [1.3, 4.6, .6], [2.4, 5.4, .9]], .2, .07); limb([[0, 3, 0], [-1, 4.6, .3], [-1.9, 5.4, .2]], .2, .07); limb([[.1, 3.6, 0], [.2, 5, -1.1], [0, 6, -1.9]], .18, .06); scene.add(b.build());
  const crown = [[.1, 7.9, 0, 1.75], [1.6, 6.8, .5, 1.6], [-1.6, 6.7, .2, 1.6], [.2, 6.5, 1.6, 1.5], [0, 6.6, -1.7, 1.6], [2.7, 5.6, 1, 1.15], [-2.5, 5.5, .5, 1.1], [1.5, 5.5, 1.9, 1.05], [-1.2, 5.4, 1.7, 1], [1.6, 5.9, -1.2, 1.2]].map(c => ({ x: Tx + c[0], y: c[1], z: Tz + c[2], r: c[3] }));
  foliage(scene, crown, { size: .98, density: 22 * q, cols: ['#4f9e4c', '#6ab551', '#93cf5d', '#c4e673'], sway: .22, core: '#3a7d4a', gloss: .34 });
  // 绣球花
  const F = new Tri(), fw = C('#ffffff'), sh = C('#c4c8ec'); for (let i = 0; i < 32; i++) { const y = 1 - 1.45 * (i + .5) / 32, q2 = Math.sqrt(1 - y * y), a = i * 2.4, n = new THREE.Vector3(q2 * Math.cos(a), y, q2 * Math.sin(a)), u = new THREE.Vector3(-n.z, .01, n.x).normalize(), w = u.clone().cross(n), o = n.clone().multiplyScalar(rr(.94, 1.05)), ro = rr(0, 1.5); for (let k = 0; k < 4; k++) { const e = ro + k * Math.PI / 2, p = (r, t) => o.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r).addScaledVector(n, r * .15).toArray(); F.quad(o.toArray(), p(.24, e - .55), p(.35, e), p(.24, e + .55), n.toArray(), undefined, undefined, undefined, y < 0 ? sh : fw); } }
  const hb = [], hs = [], hy = (x, z, r, y = .14) => { hb.push({ x, y: y + r * .42, z, r, sy: .85 }); const n = Math.round(rr(7, 10)), hue = pick([0, 0, 0, 1, 1, 2, 3]); for (let i = 0; i < n; i++) { const a = i * 2.4 + rr(-.3, .3), e = .25 + .98 * Math.sqrt(i / n); hs.push([x + Math.cos(a) * Math.sin(e) * r, y + r * .42 + Math.cos(e) * r * .92, z + Math.sin(a) * Math.sin(e) * r, rr(.17, .24), hue]); } };
  for (let x = -7.9; x < 2.5; x += 1.12) hy(x + rr(-.1, .1), 9.1 + rr(-.25, .25), rr(.5, .68)); for (let z = -7.4; z < .7; z += 1.1) hy(10.6 + rr(-.15, .4), z, rr(.5, .7)); hy(10.6, 8.8, .6); for (const x of [-9.9, -6.6]) hy(x, .4, .55); hy(-9.8, -5.4, .7); hy(-7, -5.6, .6); for (const [x, z, r] of [[2.35, -4.5, .4], [2.4, -5.35, .46]]) hy(x, z, r, .3); hy(-5.75, .25, .36, .3);
  foliage(scene, hb, { size: .5, density: 46 * q, cols: ['#3f9a55', '#55ab55', '#7cc660'], sway: .08, core: '#2f7a4a', gloss: .38 });
  const HC = [['#6fb0ff', '#8cc4ff', '#5f98f2'], ['#a48df2', '#bba2ff', '#8f80ec'], ['#ffa6cc', '#ffbcd8', '#f090c0'], ['#f6fbff', '#e2f2ff', '#ffffff']];
  const hm = new THREE.InstancedMesh(F.geo(), toon({ vertexColors: true, side: THREE.DoubleSide }, { rim: .15, soft: 1 }), hs.length); hs.forEach((h, i) => { hm.setMatrixAt(i, mat4(h[0], h[1], h[2], rr(-.3, .3), rr(0, 6), rr(-.3, .3), h[3])); hm.setColorAt(i, col.set(pick(HC[h[4]]))); }); hm.castShadow = hm.receiveShadow = true; hm.frustumCulled = false; scene.add(hm);
  const h2 = new Batch(); for (const h of hs) h2.add(new THREE.IcosahedronGeometry(h[3] * .9, 1), HC[h[4]][2], mat4(h[0], h[1], h[2])); scene.add(h2.build({ outline: false, cast: false }));
  // 草
  const Gt = new Tri(), g0 = C('#b9c4b0'), g1 = C('#ffffff'); for (let i = 0; i < 6; i++) { const a = i * 1.05 + rr(-.3, .3), r = rr(.02, .1), x = Math.cos(a * 2) * r, z = Math.sin(a * 2) * r, c = Math.cos(a) * .022, s = Math.sin(a) * .022, h = rr(.18, .34), n = [0, 1, .15]; Gt.v([x - c, 0, z - s], n, g0); Gt.v([x + c, 0, z + s], n, g0); Gt.v([x + rr(-.1, .1), h, z + rr(-.1, .1)], n, g1); }
  const NG = low ? 1000 : 2400, gm = new THREE.InstancedMesh(Gt.geo(), toon({ vertexColors: true, side: THREE.DoubleSide }, { wind: 1.1, rim: 0 }), NG); let gi = 0; const c2 = C('#fff'), area = BEDS.map(k => (k[2] - k[0]) * (k[3] - k[1])), sum = area.reduce((a, c) => a + c); while (gi < NG) { let t = rnd() * sum, i = 0; while (t > area[i]) t -= area[i++]; const k = BEDS[i], s = rr(.7, 1.5); gm.setMatrixAt(gi, mat4(rr(k[0], k[2]), .15, rr(k[1], k[3]), 0, rr(0, 6), 0, s)); gm.setColorAt(gi++, col.set('#5aa552').lerp(c2.set(pick(['#a6d66a', '#6fb85a', '#8fca62'])), rnd())); } gm.receiveShadow = true; gm.frustumCulled = false; scene.add(gm);
  return crown;
}

/** 画面外的一片看不见的树冠，只负责在街面投下斑驳树影 */
export function buildDapple(scene, low) {
  const n = low ? 90 : 170, I = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, map: leafTex, alphaTest: .42 }), n), G = new THREE.Group(), c = []; I.castShadow = true; I.frustumCulled = false;
  for (let i = 0; i < 13; i++) c.push([rr(-8, 8), rr(-4.6, 4.6)]); for (let i = 0; i < n; i++) { const [x, y] = pick(c); I.setMatrixAt(i, mat4(x + rr(-1.5, 1.5), y + rr(-1.1, 1.1), rr(-1, 1), rr(-.6, .6), rr(-.6, .6), rr(0, 6), rr(.7, 1.35))); }
  G.add(I); scene.add(G); const P = new THREE.Vector3(-.5, 1.2, 3), q = new THREE.Vector3(), base = new THREE.Vector3();
  return { aim(d, k) { I.visible = k > .02; q.copy(d).multiplyScalar(15 + (1 - k) * 22).add(P); base.copy(q); base.x -= (1 - k) * 22; G.position.copy(base); G.lookAt(q.copy(d).multiplyScalar(60).add(base)); }, sway(t, w) { G.position.x = base.x + Math.sin(t * 1.1) * .10 * w; G.position.y = base.y + Math.sin(t * 1.7 + 1) * .06 * w; } };
}
