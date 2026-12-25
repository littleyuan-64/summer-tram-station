// 浮岛地形、小溪、植物、御神木
import * as THREE from 'three';
import { U, NOISE, Batch, Tri, toon, stone, shaderMat, depthMat, rnd, rr, pick, clamp, smooth, noise2, canvasTex, mat4, GR } from './core.js';

export const UP = 4.2; // 上层神社平台高度
export const R = a => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return Math.pow(Math.pow(c / 21, 2.5) + Math.pow(s / 18.6, 2.5), -1 / 2.5) * (1 + (noise2(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 4) - .5) * .1 + (noise2(Math.cos(a) * 9 + 3, Math.sin(a) * 9) - .5) * .05); };
export const edge = (x, z) => Math.hypot(x, z) / R(Math.atan2(z, x));
/** 三级台地，中央留出石阶坡道 */
export function level(x, z) {
  const e1 = 3.1 + (noise2(x * .3 + 5, 1) - .5) * 1.8 + .006 * x * x, e2 = -1.6 + (noise2(x * .3 + 40, 7) - .5) * 1.8 + .004 * x * x;
  const t = 2.1 * smooth(e1 + .5, e1 - .5, z) + 2.1 * smooth(e2 + .5, e2 - .5, z), ramp = clamp((6.0 - z) / 9.24) * UP;
  const w = smooth(3.7, 2.6, Math.abs(x)); return t * (1 - w) + ramp * w;
}
const SP = new THREE.CatmullRomCurve3([[15.4, -9.6], [14.7, -6], [15, -1.6], [14.6, 3], [12.9, 7.4], [9, 11.2], [4, 12.7], [-2, 12.5], [-8, 11.9], [-13, 12.9], [-16.4, 11.8], [-20.6, 12.2], [-23, 12.6]].map(p => new THREE.Vector3(p[0], 0, p[1])));
const SQ = SP.getSpacedPoints(150);
export const streamD = (x, z) => { let m = 1e9; for (const p of SQ) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
export function groundY(x, z) {
  const r = edge(x, z), flat = smooth(3.6, 5, Math.abs(x)); let y = level(x, z) + .22 * (noise2(x * .4, z * .4) - .5) * flat + .6 * Math.exp(-((x + 10.5) ** 2 + (z + 7.5) ** 2) / 9);
  y -= .85 * smooth(1.75, .75, streamD(x, z)); return y - 1.3 * smooth(.95, 1.01, r);
}
export const free = (x, z) => edge(x, z) < .93 && streamD(x, z) > 1.7 && !(Math.abs(x) < 3.3 && z > -4.5) && !(Math.abs(x) < 6.2 && z < -4.5) && !(Math.abs(x - 8.6) < 2.2 && Math.abs(z + 6) < 2) && !STALLS.some(s => Math.hypot(x - s[0], z - s[1]) < 2.1);
export const STALLS = [[5.9, 7.3, -.35], [9.7, 5.6, -.6], [-6.1, 7.3, .35], [-10, 5.7, .6]];

export function buildIsland(scene, low) {
  const N = low ? 1024 : 2048, k = N / GR, X = v => (v + GR / 2) * k;
  const tex = canvasTex(N, N, x => {
    x.fillStyle = '#3f7a56'; x.fillRect(0, 0, N, N); const G = ['#387252', '#46855a', '#548f58', '#316a50', '#64995a', '#3d7f63'];
    const dab = (px, pz, r, c, a = .5) => { x.globalAlpha = a; x.fillStyle = c; x.beginPath(); x.ellipse(X(px), X(pz), r * k, r * k * rr(.4, .75), rr(0, 3), 0, 7); x.fill(); };
    for (let i = 0; i < 8000; i++) { const a = rr(-23, 23), b = rr(-20, 20); dab(a, b, rr(.15, .65), G[Math.floor(clamp(noise2(a * .25 + 5, b * .25) * 1.1 + rr(-.25, .25), 0, .99) * 6)], .42); }
    // 被踩出来的土路：连接石阶、木桥、摊位、手水舍
    const dirt = (P, w) => P.forEach((p, i) => { const q = P[i + 1]; if (!q) return; const L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let t = 0; t < L; t += .12) for (let j = 0; j < 5; j++) dab(p[0] + (q[0] - p[0]) * t / L + rr(-w, w), p[1] + (q[1] - p[1]) * t / L + rr(-w, w), rr(.12, .4), pick(['#8b7a63', '#9a8a70', '#7a6c5a', '#a5957a']), .42); });
    dirt([[-11, 8.4], [-6, 9.4], [0, 8.6], [6, 9.4], [10.6, 7.8]], .8); dirt([[0, 18], [0, 6.4]], 1.3); dirt([[0, -3.4], [0, -6]], 2.6); dirt([[0, -4.4], [8.6, -4.8]], .7); dirt([[0, -4.4], [-7, -5.6]], .7);
    // 石板
    const slab = (px, pz, w, d) => { x.globalAlpha = 1; x.save(); x.translate(X(px), X(pz)); x.rotate(rr(-.06, .06)); x.fillStyle = '#39443f'; x.fillRect(-w * k / 2 - 3, -d * k / 2 - 3, w * k + 6, d * k + 6); x.fillStyle = pick(['#a3a69f', '#93978f', '#b0b1a8', '#868d86']); x.fillRect(-w * k / 2, -d * k / 2, w * k, d * k); x.globalAlpha = .4; x.fillStyle = '#5c8a55'; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(rr(-.5, .5) * w * k, rr(-.5, .5) * d * k, rr(3, 11), 0, 7); x.fill(); } x.restore(); };
    for (let z = 6.7; z < 18.4; z += .74) { const o = rr(-.2, .2); slab(-.86 + o * .3, z, 1.5 + o, .64); slab(.86 + o * .3, z, 1.5 - o, .64); } for (let z = -3.5; z > -5.6; z -= .74) for (const a of [-1.7, 0, 1.7]) slab(a, z, 1.55, .64);
    for (let i = 0; i < 9; i++) slab(1.9 + i * .72, -4.6 + rr(-.12, .12), .55, .5);
    x.globalAlpha = 1;
  });
  // 地表 + 倒悬岩底
  const A = low ? 180 : 256, B = low ? 90 : 130, V = 26, pos = [], uv = [], idx = [];
  const row = (f) => { for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2, p = f(a); pos.push(...p); uv.push(p[0] / GR + .5, .5 - p[2] / GR); } };
  for (let j = 0; j <= B; j++) row(a => { const r = Math.max(.001, Math.pow(j / B, .8)) * R(a), x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, groundY(x, z), z]; });
  for (let j = 1; j <= V; j++) row(a => { const u = j / V, n = noise2(Math.cos(a) * 4 + 20, Math.sin(a) * 4 + u * 2) - .5, r0 = R(a), r = r0 * Math.pow(1 - u, .62) * (1 + n * .34 * Math.min(1, u * 5)) + .001, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, groundY(Math.cos(a) * r0, Math.sin(a) * r0) * (1 - u) ** 3 - 13.5 * Math.pow(u, .85) - 2.2 * noise2(x * .5 + 3, z * .5) * u, z]; });
  for (let j = 0; j < B + V; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i, q = p + A + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) if (Math.hypot(nr.getX(i), nr.getY(i), nr.getZ(i)) < .5) nr.setXYZ(i, 0, i < nr.count / 2 ? 1 : -1, 0);
  const m = new THREE.Mesh(g, toon({ map: tex }, { ground: 1, rim: .1 })); m.castShadow = m.receiveShadow = true; scene.add(m);

  // 岩石：台地崖脚、溪边、悬浮碎岩
  const b = new Batch(), rock = (x, y, z, s, c) => { const q = new THREE.IcosahedronGeometry(s, 1), p = q.attributes.position, o = rnd() * 50; for (let v = 0; v < p.count; v++) { const f = .76 + .48 * noise2(p.getX(v) * 2.1 / s + o, p.getY(v) * 2.1 / s + p.getZ(v) * 1.7 / s); p.setXYZ(v, p.getX(v) * f, p.getY(v) * f * .75, p.getZ(v) * f); } q.computeVertexNormals(); b.add(q, c || pick(['#737a86', '#646b7a', '#848a92', '#5a6272']), mat4(x, y, z, 0, rr(0, 6))); };
  for (const p of SQ) for (const s of [-1, 1]) if (rnd() < .42 && edge(p.x, p.z) < .96 && !(Math.abs(p.x) < 2.6)) { const x = p.x + rr(-.3, .3) + s * rr(1.1, 1.6) * (Math.abs(p.z) < 6 ? 1 : .2), z = p.z + s * rr(1.1, 1.6) * (Math.abs(p.z) < 6 ? .1 : 1); if (streamD(x, z) > .95) rock(x, groundY(x, z) + .02, z, rr(.18, .5)); }
  for (let i = 0; i < 70; i++) { const x = rr(-18, 18), z = rr(-2.6, 4.6), d = level(x, z + .5) - level(x, z - .5); if (Math.abs(d) < .8 || Math.abs(x) < 3.9 || edge(x, z) > .95 || streamD(x, z) < 1.4) continue; rock(x, groundY(x, z) + rr(-.2, .2), z, rr(.4, .95)); }
  for (let i = 0; i < 17; i++) { const a = rr(0, 6.28), r = R(a) * rr(1.05, 1.4); rock(Math.cos(a) * r, rr(-11, -2), Math.sin(a) * r, rr(.4, 1.5)); }
  scene.add(b.build({ mat: stone }));
}

export function buildStream(scene) {
  const P = SP.getSpacedPoints(260), pos = [], uv = [], fl = [], idx = []; let fall = 0;
  P.forEach((p, i) => { const q = P[Math.min(i + 1, 260)], o = P[Math.max(i - 1, 0)], tx = q.x - o.x, tz = q.z - o.z, l = Math.max(1e-4, Math.hypot(tx, tz)), nx = -tz / l, nz = tx / l, e = edge(p.x, p.z); let y = level(p.x, p.z) - .34; if (e > .965) { fall += .32; y -= fall * fall * .42; } const s = Math.abs(level(q.x, q.z) - level(o.x, o.z)) + (e > .965 ? .4 : 0), w = 1.5 * (e > .965 ? .62 : 1); for (const k of [-1, -.33, .33, 1]) { pos.push(p.x + nx * k * w, y, p.z + nz * k * w); uv.push(k * .5 + .5, i * .11); fl.push(Math.min(1, s * 2.2), e > .965 ? clamp(1 - fall / 5.4) : 1); } if (i < 260) for (let k = 0; k < 3; k++) { const a = i * 4 + k; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('fl', new THREE.Float32BufferAttribute(fl, 2)); g.setIndex(idx);
  const col = { deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() } };
  const m = new THREE.Mesh(g, shaderMat({ transparent: true, side: THREE.DoubleSide, uniforms: { ...U, ...col }, vertexShader: `attribute vec2 fl;varying vec2 v,f;varying vec3 w;void main(){v=uv;f=fl;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v,f;varying vec3 w;uniform float uR,uLamp;uniform vec3 deep,shal,uLampC,uFlash,uRim;uniform sampler2D uGlow;${NOISE}
    void main(){float sp=mix(.55,2.6,f.x);vec2 q=vec2(v.x*3.,v.y*2.2-uR*sp);float a=n2(q*vec2(1.6,1.))*.6+n2(q*vec2(4.,2.3)+3.)*.4;float ed=abs(v.x-.5)*2.;
     vec3 c=mix(deep,shal,ss(.35,1.,ed)*.7+ss(.55,.62,a)*.35);
     // 流光：细长亮纹
     float ln=ss(.66,.72,n2(vec2(v.x*7.+n2(q)*1.2,v.y*1.5-uR*sp*.9)));c+=mix(shal,uRim,.5)*ln*.55;
     // 灯火倒影，被水纹拉碎
     vec2 off=(vec2(n2(w.xz*2.3+uR*.8),n2(w.zx*2.1-uR*.7))-.5)*2.4;float gl=texture2D(uGlow,(w.xz+off)/${GR.toFixed(1)}+.5).r*2.;
     float gb=texture2D(uGlow,(w.xz+off*.4)/${GR.toFixed(1)}+.5).r*2.;c+=uLampC*uLamp*(gb*.10+ss(.5,.6,gl*(.4+a))*.36*gb);
     c+=uFlash*(.25+.5*ss(.55,.6,a));
     float sk=ss(.86,.90,n2(w.xz*5.+vec2(uR*.7,-uR*.4)));c+=vec3(.75,.9,1.)*sk*.7;
     float fo=max(f.x*ss(.36,.52,a+f.x*.18),ss(.84,.93,ed+(a-.5)*.3)*.55);vec3 wh=uRim*.55+.32;float st=n2(vec2(v.x*10.,v.y*.9-uR*3.2))*.65+n2(vec2(v.x*23.,v.y*1.6-uR*4.4))*.35;c=mix(c,mix(shal,wh,mix(.6,.12+.72*ss(.3,.7,st),f.x)),fo*.85);
     gl_FragColor=vec4(c,f.y*mix(.94,.8,f.x));}` })); m.renderOrder = 1; scene.add(m); return col;
}

// ---------- 蓬松叶簇 ----------
const leafTex = canvasTex(256, 256, x => { for (let i = 0; i < 74; i++) { const f = i / 74, a = i * 2.4, r = 96 * Math.sqrt(1 - f), s = rr(17, 27), v = Math.round(rr(200, 255)); x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(a + rr(-.9, .9)); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * .62, s, 0); x.quadraticCurveTo(0, s * .62, -s, 0); x.fill(); x.restore(); } });
export function foliage(scene, blobs, { size = 1.2, density = 16, cols, sway = .3, core = '#1f4a45', coreK = .84, min = 0, cast = true }) {
  const P = []; for (const b of blobs) { const n = Math.max(min, Math.round(density * b.r * b.r)), sy = b.sy ?? .86; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + b.x, v = [q * Math.cos(a), y, q * Math.sin(a)], r = b.r * rr(.86, 1.04), p = [b.x + v[0] * r, b.y + v[1] * r * sy, b.z + v[2] * r]; if (blobs.length < 40 && blobs.some(o => o !== b && (p[0] - o.x) ** 2 + ((p[1] - o.y) / (o.sy ?? .86)) ** 2 + (p[2] - o.z) ** 2 < (o.r * .8) ** 2)) continue; P.push([p, v]); } }
  const m = toon({ map: leafTex, alphaTest: .42, color: '#fff' }, { leaf: sway, rim: .3 }); m.shadowSide = THREE.DoubleSide;
  const g = new THREE.PlaneGeometry(1, 1), I = new THREE.InstancedMesh(g, m, P.length), N = new Float32Array(P.length * 3), Ro = new Float32Array(P.length), c = new THREE.Color(), c2 = new THREE.Color(cols[cols.length - 1]);
  P.forEach(([p, n], i) => { I.setMatrixAt(i, mat4(p[0], p[1], p[2], 0, 0, 0, size * rr(.75, 1.25))); N.set(n, i * 3); Ro[i] = rr(0, 6.28); I.setColorAt(i, c.set(pick(cols)).lerp(c2, clamp(n[1] * .5 + rr(-.15, .15)))); });
  g.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 3)); g.setAttribute('aRot', new THREE.InstancedBufferAttribute(Ro, 1));
  I.customDepthMaterial = depthMat({ map: leafTex, alphaTest: .42 }, { leaf: sway }); I.castShadow = cast; I.frustumCulled = false; scene.add(I);
  if (core) { const b = new Batch(); for (const o of blobs) b.add(new THREE.IcosahedronGeometry(o.r * coreK, 1), core, mat4(o.x, o.y, o.z, 0, 0, 0, 1, o.sy ?? .86, 1)); scene.add(b.build({ outline: false, cast: false, receive: false })); }
}

export const TREE = { x: -10.6, z: -7.6 };
export function buildPlants(scene, low) {
  const q = low ? .55 : 1, col = new THREE.Color(), C = s => new THREE.Color(s), ty = groundY(TREE.x, TREE.z) - .2, Tx = TREE.x, Tz = TREE.z, b = new Batch(); TREE.y = ty;
  const limb = (P, r0, r1) => { const cv = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(Tx + p[0], ty + p[1], Tz + p[2]))), n = 9, g = new THREE.TubeGeometry(cv, n, 1, 10), p = g.attributes.position; for (let i = 0; i <= n; i++) { const o = cv.getPointAt(i / n), r = r0 + (r1 - r0) * Math.pow(i / n, .8); for (let j = 0; j <= 10; j++) { const k = i * 11 + j, f = r * (1 + .15 * Math.sin(j / 10 * 6.283 * 3 + i * .4)); p.setXYZ(k, o.x + (p.getX(k) - o.x) * f, o.y + (p.getY(k) - o.y) * f, o.z + (p.getZ(k) - o.z) * f); } } g.computeVertexNormals(); b.add(g, '#6d5a55'); };
  limb([[0, -.5, 0], [.12, 1.4, 0], [-.15, 3.4, .1], [.2, 5.6, 0]], 1.35, .8);
  for (const a of [.2, 1.2, 2.3, 3.4, 4.4, 5.5]) limb([[Math.cos(a) * 2.3, -.5, Math.sin(a) * 2.1], [Math.cos(a) * 1.35, .15, Math.sin(a) * 1.25], [Math.cos(a) * .7, 1.5, Math.sin(a) * .7]], .22, .62);
  limb([[.1, 4.6, 0], [1.9, 6.3, .5], [4.3, 7.6, 1]], .6, .18); limb([[0, 4.3, 0], [-2.1, 6, .5], [-4.3, 7.2, .4]], .55, .17); limb([[.1, 5.2, 0], [.2, 7.8, -.2], [.5, 11, -.2]], .6, .16); limb([[.1, 4.8, 0], [.7, 6.4, 1.8], [1, 7.6, 3.5]], .45, .14); limb([[0, 4.7, 0], [-.4, 6.6, -1.8], [-.9, 8.1, -3.3]], .45, .14);
  scene.add(b.build());
  const crown = [[0, 12.6, -.2, 3.2], [2.9, 11, .3, 2.9], [-2.9, 10.8, .2, 2.9], [.3, 10.4, 2.7, 2.8], [-.2, 10.4, -2.9, 2.7], [5.1, 8.7, 1, 2.5], [-5, 8.3, .4, 2.5], [3, 8.2, 3.2, 2.2], [-2.8, 8, 3.2, 2.2], [2.7, 8.5, -3, 2.2], [-3, 8.3, -2.8, 2.2], [6.7, 7.4, 1.5, 1.6], [-6.7, 6.9, .8, 1.6], [.9, 15, -.1, 2.1], [-1.4, 14.4, .3, 1.7], [.6, 7.6, 4.5, 1.5]].map(c => ({ x: Tx + c[0], y: ty + c[1], z: Tz + c[2], r: c[3] }));
  foliage(scene, crown, { size: 1.42, density: 15 * (low ? .7 : 1), cols: ['#1f6f5c', '#2b8663', '#3f9d66', '#79bf6c'], core: '#184a48' });
  // 灌木、小树
  const bl = [], bush = (x, z, r) => { if (edge(x, z) > .97 || streamD(x, z) < 1.3) return; const y = groundY(x, z); bl.push({ x, y: y + r * .45, z, r, sy: .8 }, { x: x + r * .8, y: y + r * .3, z: z + r * .2, r: r * .7, sy: .8 }, { x: x - r * .75, y: y + r * .28, z: z - r * .1, r: r * .66, sy: .8 }); };
  for (const [x, z, r] of [[-16.5, -3, 1.2], [-17.6, 2, 1], [-15.8, 8.2, 1], [-13.4, 1.2, 1], [-6.6, 1, .8], [6.4, .8, .8], [10.6, .4, 1], [17.6, 2, 1.1], [16.6, 8.6, 1], [11.8, -12, 1.3], [-6, -14.4, 1.2], [5.6, -14.6, 1.1], [-14.6, -11, 1.1], [6.5, 15.4, .8], [-6.5, 15.4, .9], [-11.6, 15, .7], [17.8, -4.6, 1]]) bush(x, z, r);
  foliage(scene, bl, { size: .74, density: 30 * q, cols: ['#1f6a5a', '#2c805c', '#56a56a'], sway: .14, core: '#184a48' });
  // 松柏背景：神社身后的杉木林
  const ced = [], tb = new Batch(); for (const [x, z, h] of [[-4.4, -16.2, 9], [-.6, -17, 10.5], [3.6, -16.4, 9.6], [7.4, -14.8, 8.2], [10.6, -13.6, 7], [-8.6, -14.6, 7.4]]) { const y = groundY(x, z); tb.cyl(.12, .28, h * .8, x, y + h * .4, z, '#5a4a4a', 8); for (let i = 0; i < 7; i++) { const f = i / 6; ced.push({ x: x + rr(-.15, .15), y: y + 1.6 + f * (h - 1.8), z: z + rr(-.15, .15), r: (1.55 - f * 1.1) * h / 9.5, sy: 1 }); } } scene.add(tb.build());
  foliage(scene, ced, { size: .92, density: 24 * q, min: 14, cols: ['#174f50', '#1d6257', '#357c62'], sway: .22, core: '#174a4c', coreK: .62 });
  // 竹林
  const bb = new Batch(), bf = []; for (let i = 0; i < 26; i++) { const x = rr(10.6, 13), z = rr(-10.8, -5.4) + (i % 3) * .3; if (streamD(x, z) < 1.5 || edge(x, z) > .93) continue; const h = rr(5, 7.6), y = groundY(x, z), l = [rr(-.5, .5), rr(-.5, .5)]; for (let s = 0; s < 7; s++) { const p = t => [x + l[0] * t * t, y + h * t, z + l[1] * t * t]; bb.rod(p(s / 7), p((s + 1) / 7), .06, s % 2 ? '#5d9a6a' : '#6cab74', 6, .055); } bf.push({ x: x + l[0], y: y + h, z: z + l[1], r: .62 }, { x: x + l[0] * .6 + rr(-.3, .3), y: y + h * .78, z: z + l[1] * .6 + rr(-.3, .3), r: .5 }); } scene.add(bb.build());
  foliage(scene, bf, { size: .7, density: 26, cols: ['#2f8a62', '#4aa36a', '#8fca7a'], sway: .55, core: null });
  // 草
  const Gt = new Tri(), g0 = C('#a8b4b0'), g1 = C('#ffffff'); for (let i = 0; i < 6; i++) { const a = i * 1.05 + rr(-.3, .3), r = rr(.02, .11), x = Math.cos(a * 2) * r, z = Math.sin(a * 2) * r, c = Math.cos(a) * .024, s = Math.sin(a) * .024, h = rr(.2, .38), n = [0, 1, .15]; Gt.v([x - c, 0, z - s], n, g0); Gt.v([x + c, 0, z + s], n, g0); Gt.v([x + rr(-.12, .12), h, z + rr(-.12, .12)], n, g1); }
  const NG = low ? 2600 : 6000, gm = new THREE.InstancedMesh(Gt.geo(), toon({ vertexColors: true, side: THREE.DoubleSide }, { wind: 1.1, rim: 0 }), NG); let gi = 0; const c2 = C('#fff');
  for (let t = 0; gi < NG && t < NG * 6; t++) { const x = rr(-21, 21), z = rr(-18, 18); if (!free(x, z)) continue; const y = groundY(x, z); if (Math.abs(groundY(x, z + .3) - y) > .3 || (z > 7.6 && z < 10.4 && Math.abs(x) < 11.5 && rnd() < .8)) continue; const s = rr(.7, 1.5); gm.setMatrixAt(gi, mat4(x, y - .02, z, 0, rr(0, 6), 0, s, s * rr(.8, 1.3), s)); gm.setColorAt(gi++, col.set('#43845a').lerp(c2.set(pick(['#6fa864', '#2f7558', '#5a9a5e'])), rnd())); }
  gm.count = gi; gm.receiveShadow = true; gm.frustumCulled = false; scene.add(gm);
  // 野花：桔梗与白花
  const W = new Tri(), fw = C('#fff'); W.quad([-.008, 0, 0], [.008, 0, 0], [.008, .32, 0], [-.008, .32, 0], [0, 1, .2], undefined, undefined, undefined, C('#4f8a5a')); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, p = (r, t, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; W.quad(p(.012, a, .32), p(.07, a - .5, .345), p(.11, a, .35), p(.07, a + .5, .345), [0, 1, .2], undefined, undefined, undefined, fw); }
  const NW = 360, wm = new THREE.InstancedMesh(W.geo(), toon({ vertexColors: true, side: THREE.DoubleSide }, { wind: 1, rim: 0 }), NW); let wi = 0; for (let t = 0; wi < NW && t < 6000; t++) { const x = rr(-20, 20), z = rr(-17, 17); if (noise2(x * .5 + 20, z * .5) < .5 || !free(x, z)) continue; wm.setMatrixAt(wi, mat4(x, groundY(x, z), z, rr(-.2, .2), rr(0, 6), rr(-.2, .2), rr(.9, 1.6))); wm.setColorAt(wi++, col.set(pick(['#a79bff', '#c9c2ff', '#ffffff', '#8f8bf0', '#ffc6dd']))); } wm.count = wi; wm.frustumCulled = false; scene.add(wm);
  return crown;
}
