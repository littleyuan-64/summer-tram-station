// 浮岛地形、铁轨、植物
import * as THREE from 'three';
import { U, Batch, Tri, toon, depthMat, rnd, rr, pick, clamp, smooth, noise2, canvasTex, mat4 } from './core.js';

// ---------- 轨道曲线 ----------
export const trackZ = x => { const d = Math.max(0, Math.abs(x) - 10); return 4 - (Math.sqrt(d * d + 1600) - 40) * (x < 0 ? .45 : .8); };
export const trackY = x => 1.42 - .62 * smooth(21, 46, Math.abs(x)); // 轨面高度
const pts = []; for (let x = -300; x <= 300; x += 2) pts.push(new THREE.Vector3(x, trackY(x), trackZ(x)));
export const track = (() => { // 弧长参数化查表
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const s0 = L[150];
  return { s0, at(s, out = new THREE.Vector3()) { s = clamp(s + s0, 0, L[L.length - 1] - .001); let a = 0, b = L.length - 1; while (b - a > 1) { const m = a + b >> 1; L[m] <= s ? a = m : b = m; } return out.lerpVectors(pts[a], pts[b], (s - L[a]) / (L[b] - L[a])); } };
})();

// ---------- 地形 ----------
const BEACH = Math.atan2(-9.5, 22); // 右后方的沙滩方向
const path = new THREE.CatmullRomCurve3([[11.6, -.6], [13.6, -1.6], [15.2, -3.9], [17.6, -5.1], [19.4, -7.2], [22.4, -8.8], [25.2, -10.6]].map(p => new THREE.Vector3(p[0], 0, p[1])));
const path2 = new THREE.CatmullRomCurve3([[-11.6, -.4], [-13.2, -1.2], [-13.6, -4], [-11, -5.4], [-6.5, -5.2], [-3, -4.4], [3, -4.8], [9, -4.4], [13.4, -2.4]].map(p => new THREE.Vector3(p[0], 0, p[1])));
const PP = path.getSpacedPoints(60), PP2 = path2.getSpacedPoints(70);
const dist = (P, x, z) => { let m = 1e9; for (const p of P) m = Math.min(m, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(m); };
export const pathD = (x, z) => Math.min(dist(PP, x, z), dist(PP2, x, z));
export function R(a) { // 岛屿轮廓
  const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); const e = Math.pow(Math.pow(c / 25.5, 2.5) + Math.pow(s / 17.2, 2.5), -1 / 2.5);
  return e * (1 + (noise2(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 4) - .5) * .13 + (noise2(Math.cos(a) * 9 + 3, Math.sin(a) * 9) - .5) * .05);
}
const beachK = a => { let d = Math.abs(a - BEACH); if (d > Math.PI) d = 2 * Math.PI - d; return smooth(.42, .16, d); };
export const edge = (x, z) => Math.hypot(x, z) / R(Math.atan2(z, x));
export function groundY(x, z) {
  const a = Math.atan2(z, x), r = Math.hypot(x, z) / R(a), b = beachK(a);
  let y = 1.05 + 1.5 * Math.exp(-((x + 10) ** 2 / 34 + (z + 10.2) ** 2 / 14)) + .16 * (noise2(x * .35, z * .35) - .5) * smooth(3, 6, Math.abs(z - 1.5));
  y += .5 * smooth(9.5, 13, z) * smooth(12, 2, x);
  const cliff = smooth(.93, 1.03, r), sand = smooth(.62, 1.1, r);
  return (y * (1 - cliff) - 3 * cliff) * (1 - b) + (y * (1 - sand) - 1.6 * sand) * b;
}
export const inField = (x, z) => z > 7.8 && z < 15.6 && x > -21 && x < 8.6 && edge(x, z) < .9 && Math.abs(x + 4.4 - (z - 7) * .55) > .75;

export const RANGE = 44;
export function heightTexture() {
  const n = 256, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + .5) / n - .5) * RANGE * 2, z = ((j + .5) / n - .5) * RANGE * 2, v = clamp((groundY(x, z) + 3) / 6) * 255; const k = (j * n + i) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export function buildIsland(scene, low) {
  // 用笔触绘制的地面贴图
  const N = low ? 1024 : 2048, SP = 60, k = N / SP, X = v => (v + SP / 2) * k;
  const tex = canvasTex(N, N, (x) => {
    x.fillStyle = '#86bb4a'; x.fillRect(0, 0, N, N);
    const G = ['#79b145', '#93c653', '#a5d05e', '#6ca43f', '#b4d768', '#8cc04d'], SA = ['#f6e2b0', '#f0d79f', '#fbecc4', '#ead09a'];
    const dab = (px, pz, r, c, a = .5) => { x.globalAlpha = a; x.fillStyle = c; x.beginPath(); x.ellipse(X(px), X(pz), r * k, r * k * rr(.35, .7), rr(0, 3), 0, 7); x.fill(); };
    for (let i = 0; i < 9000; i++) {
      const px = rr(-28, 28), pz = rr(-20, 20), a = Math.atan2(pz, px), r = Math.hypot(px, pz) / R(a), b = beachK(a), s = b * smooth(.70, .80, r + (noise2(px, pz) - .5) * .12);
      dab(px, pz, rr(.18, .7), s > .5 ? pick(SA) : G[Math.floor(clamp(noise2(px * .22 + 5, pz * .22) * 1.1 + rr(-.25, .25), 0, .99) * 6)], s > .5 ? .8 : .42);
    }
    for (let i = 0; i < 1300; i++) { const px = rr(-22, 9), pz = rr(7, 16); if (inField(px, pz)) dab(px, pz, rr(.2, .5), pick(['#6d8f3c', '#7d7a42', '#5f8a3a']), .4); }
    const road = (P, w, C) => { P.forEach((p, i) => { if (edge(p.x, p.z) > .93) return; for (let j = 0; j < 16; j++) dab(p.x + rr(-w, w) * .8, p.z + rr(-w, w) * .8, rr(.14, .42), pick(C), .55); }); P.forEach(p => { if (edge(p.x, p.z) > .9) return; for (let j = 0; j < 22; j++) dab(p.x + rr(-w, w), p.z + rr(-w, w), rr(.04, .11), pick(['#fff4d8', '#cdb98f', '#a99a7e', '#e9dcbc']), .8); }); };
    road(PP2, .5, ['#d9c391', '#e3d0a2', '#cbb585']); road(PP, .72, ['#e2cd9b', '#ecdcb0', '#d3bd8b']);
    for (let i = -24; i < 26; i += .12) for (let j = 0; j < 4; j++) dab(i, trackZ(i) + rr(-2.1, 2.1), rr(.08, .3), pick(['#a08f78', '#b7a78c', '#8b7c69']), .5);
    x.globalAlpha = 1;
  });
  const A = 220, B = 90, pos = [], uv = [], idx = [];
  for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2, t = Math.pow(j / B, .72) * 1.13, r = t * R(a), x = Math.cos(a) * r, z = Math.sin(a) * r, y = groundY(x, z); const w = smooth(.95, 1.02, t) * (1 - beachK(a)) * (noise2(a * 14, y * .8) - .5) * 1.1; pos.push(x + Math.cos(a) * w, y, z + Math.sin(a) * w); uv.push(x / SP + .5, .5 - z / SP); if (j < B && i < A) { const p = j * (A + 1) + i, q = p + A + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); for (let i = 0; i <= A; i++) g.attributes.normal.setXYZ(i, 0, 1, 0); // 圆心处三角形退化，法线长度会是 0
  const m = new THREE.Mesh(g, toon({ map: tex }, { ground: 1, rim: .05 })); m.receiveShadow = m.castShadow = true; scene.add(m);

  // 岸边礁石
  const b = new Batch();
  for (let i = 0; i < 64; i++) { const a = rr(0, 6.283); if (beachK(a) > .3 && rnd() < .8) continue; const r = R(a) * rr(1, 1.1), s = rr(.35, 1.25), q = new THREE.IcosahedronGeometry(s, 1), p = q.attributes.position; for (let v = 0; v < p.count; v++) { const f = .78 + .44 * noise2(p.getX(v) * 2.1 / s + i, p.getY(v) * 2.1 / s + p.getZ(v) * 1.7 / s); p.setXYZ(v, p.getX(v) * f, p.getY(v) * f * .72, p.getZ(v) * f); } q.computeVertexNormals(); const X = Math.cos(a) * r, Z = Math.sin(a) * r; if (Math.abs(Z - trackZ(X)) < 3.4) continue; b.add(q, pick(['#a08a76', '#8d7a6a', '#b39c84', '#7f7265']), mat4(X, rr(-.3, .15), Z, 0, rr(0, 6))); }
  scene.add(b.build());
}

// ---------- 铁轨 ----------
function sweep(prof, s0, s1, step, col, close = true) { // prof: [横向偏移, 高度]
  const T = new Tri(), a = new THREE.Vector3(), t = new THREE.Vector3(), t0 = new THREE.Vector3(), rows = [], C = col && new THREE.Color(col);
  for (let s = s0; s <= s1 + .001; s += step) { track.at(s, a); track.at(s - .5, t0); track.at(s + .5, t); t.sub(t0).setY(0).normalize(); rows.push(prof.map(([o, y]) => [a.x - t.z * o, a.y + y, a.z + t.x * o])); }
  const n = prof.length, w = close ? n : n - 1;
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < w; j++) { const k = (j + 1) % n, P = rows[i][j], Q = rows[i][k], dx = Q[0] - P[0], dy = Q[1] - P[1], dz = Q[2] - P[2]; const tx = rows[i + 1][j][0] - P[0], ty = rows[i + 1][j][1] - P[1], tz = rows[i + 1][j][2] - P[2]; const N = new THREE.Vector3(dy * tz - dz * ty, dz * tx - dx * tz, dx * ty - dy * tx).normalize(); T.quad(P, Q, rows[i + 1][k], rows[i + 1][j], N.toArray(), undefined, undefined, undefined, C); }
  return T.geo();
}
export function buildTrack(scene) {
  const b = new Batch();
  b.add(sweep([[2.7, -2.6], [1.45, -.2], [-1.45, -.2], [-2.7, -2.6]], -315, 315, 1.5, null, false), '#b3a48e');
  for (const o of [-.56, .56]) { b.add(sweep([[o + .055, -.1], [o + .055, 0], [o - .055, 0], [o - .055, -.1]], -315, 315, 1.5), '#8d6b58'); b.add(sweep([[o + .035, .012], [o - .035, .012]], -315, 315, 1.5, null, false), '#e8e2da'); }
  scene.add(b.build({ outline: false, cast: false }));
  // 枕木与道砟
  const n = 860, sl = new THREE.InstancedMesh(new THREE.BoxGeometry(.26, .12, 1.95), toon({ color: '#fff' }), n), a = new THREE.Vector3(), c = new THREE.Vector3(), M = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < n; i++) { const s = (i - n / 2) * .72; track.at(s, a); track.at(s + .4, c); sl.setMatrixAt(i, mat4(a.x, a.y - .15, a.z, 0, -Math.atan2(c.z - a.z, c.x - a.x))); sl.setColorAt(i, col.set(pick(['#7d5a43', '#8a6750', '#6f5140', '#94705a']))); }
  sl.receiveShadow = true; scene.add(sl);
  const st = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.09, 0), toon({ color: '#fff' }), 2600);
  for (let i = 0; i < 2600; i++) { const s = rr(-42, 42), o = rr(-1.55, 1.55); track.at(s, a); track.at(s + .4, c); c.sub(a).normalize(); const q = rr(.5, 1.35); st.setMatrixAt(i, mat4(a.x - c.z * o, a.y - .19, a.z + c.x * o, rr(0, 6), rr(0, 6), 0, q, q * .7, q)); st.setColorAt(i, col.set(pick(['#c9baa2', '#a99a86', '#8f8275', '#d9ccb6']))); }
  st.receiveShadow = true; scene.add(st);
}

// ---------- 蓬松叶簇（法线取自树冠球面的公告板） ----------
const leafTex = canvasTex(256, 256, (x) => {
  for (let i = 0; i < 74; i++) { const f = i / 74, a = i * 2.4, r = 96 * Math.sqrt(1 - f), s = rr(17, 27), v = Math.round(rr(205, 255)); x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(a + rr(-.9, .9)); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * .62, s, 0); x.quadraticCurveTo(0, s * .62, -s, 0); x.fill(); x.restore(); }
}); 
export function foliage(scene, blobs, { size = 1.2, density = 16, cols, sway = .3, core = '#3f7a35', cast = true }) {
  const P = [];
  for (const b of blobs) { const n = Math.round(density * b.r * b.r); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + b.x, v = [q * Math.cos(a), y, q * Math.sin(a)], r = b.r * rr(.86, 1.04), p = [b.x + v[0] * r, b.y + v[1] * r * (b.sy ?? .86), b.z + v[2] * r]; if (blobs.some(o => o !== b && (p[0] - o.x) ** 2 + ((p[1] - o.y) / (o.sy ?? .86)) ** 2 + (p[2] - o.z) ** 2 < (o.r * .8) ** 2)) continue; P.push([p, v, b.r]); } }
  const m = toon({ map: leafTex, alphaTest: .42, color: '#fff' }, { leaf: sway, rim: .3 }); m.shadowSide = THREE.DoubleSide;
  const g = new THREE.PlaneGeometry(1, 1), I = new THREE.InstancedMesh(g, m, P.length), N = new Float32Array(P.length * 3), Ro = new Float32Array(P.length), c = new THREE.Color(), c2 = new THREE.Color();
  const cx = blobs.reduce((s, b) => s + b.x, 0) / blobs.length, cy = blobs.reduce((s, b) => s + b.y, 0) / blobs.length, cz = blobs.reduce((s, b) => s + b.z, 0) / blobs.length, v = new THREE.Vector3(), w = new THREE.Vector3();
  P.forEach(([p, n, r], i) => { const s = size * rr(.75, 1.25); I.setMatrixAt(i, mat4(p[0], p[1], p[2], 0, 0, 0, s)); v.set(...n); w.set(p[0] - cx, p[1] - cy, p[2] - cz).normalize(); v.multiplyScalar(.72).addScaledVector(w, .4).normalize().toArray(N, i * 3); Ro[i] = rr(0, 6.28); c.set(pick(cols)); c2.set(cols[cols.length - 1]); c.lerp(c2, clamp(n[1] * .55 + rr(-.15, .15))); I.setColorAt(i, c); });
  g.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 3)); g.setAttribute('aRot', new THREE.InstancedBufferAttribute(Ro, 1));
  I.customDepthMaterial = depthMat({ map: leafTex, alphaTest: .42 }, { leaf: sway }); I.castShadow = cast; I.frustumCulled = false; scene.add(I);
  if (core) { const b = new Batch(); for (const o of blobs) b.add(new THREE.IcosahedronGeometry(o.r * .84, 2), core, mat4(o.x, o.y, o.z, 0, 0, 0, 1, o.sy ?? .86, 1)); scene.add(b.build({ outline: false, cast: false, receive: false })); }
  return P;
}

export const TREE = new THREE.Vector3(-9.6, 0, -9.2);
export function buildPlants(scene, low) {
  const q = low ? .55 : 1, col = new THREE.Color(), col2 = new THREE.Color();
  // ---- 香樟巨木 ----
  const ty = TREE.y = groundY(TREE.x, TREE.z) - .15, b = new Batch(), Tx = TREE.x, Tz = TREE.z;
  const limb = (P, r0, r1, c = '#7b5a45') => { const cv = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(Tx + p[0], ty + p[1], Tz + p[2]))), n = 9, g = new THREE.TubeGeometry(cv, n, 1, 9), p = g.attributes.position; for (let i = 0; i <= n; i++) { const o = cv.getPointAt(i / n), r = r0 + (r1 - r0) * Math.pow(i / n, .8); for (let j = 0; j <= 9; j++) { const k = i * 10 + j, f = r * (1 + .16 * Math.sin(j / 9 * 6.283 * 3 + i * .4)); p.setXYZ(k, o.x + (p.getX(k) - o.x) * f, o.y + (p.getY(k) - o.y) * f, o.z + (p.getZ(k) - o.z) * f); } } g.computeVertexNormals(); b.add(g, c); };
  limb([[0, -.4, 0], [.1, 1.2, 0], [-.12, 3, .1], [.2, 5, 0]], 1.05, .62);
  for (const a of [.3, 1.5, 2.7, 3.9, 5.2]) limb([[Math.cos(a) * 1.9, -.35, Math.sin(a) * 1.7], [Math.cos(a) * 1.05, .15, Math.sin(a) * .95], [Math.cos(a) * .5, 1.3, Math.sin(a) * .5]], .2, .5);
  limb([[.1, 4.2, 0], [1.6, 5.7, .4], [3.6, 6.9, .8]], .5, .16); limb([[0, 3.9, 0], [-1.8, 5.4, .5], [-3.8, 6.5, .4]], .46, .15); limb([[.1, 4.8, 0], [.2, 6.8, -.2], [.5, 9.4, -.2]], .5, .14); limb([[.1, 4.4, 0], [.6, 5.8, 1.6], [.9, 6.9, 3]], .38, .13); limb([[0, 4.3, 0], [-.4, 6, -1.6], [-.8, 7.3, -3]], .38, .13);
  // 注连绳
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; b.sph(.13, Tx + Math.cos(a) * .98, ty + 1.75 + Math.sin(a * 2) * .04, Tz + Math.sin(a) * .98, i % 2 ? '#e9d49a' : '#d9bf7f', 1, 1.2, 1, 8); }
  for (const a of [.5, 1.25, 2]) b.box(.18, .42, .02, Tx + Math.cos(a) * 1.1, ty + 1.42, Tz + Math.sin(a) * 1.1, '#ffffff', 0, Math.PI / 2 - a);
  scene.add(b.build());
  const crown = [[0, 10.6, -.2, 2.9], [2.5, 9.5, .3, 2.6], [-2.6, 9.4, .2, 2.6], [.3, 9, 2.4, 2.5], [-.2, 9, -2.6, 2.5], [4.5, 7.6, .9, 2.3], [-4.6, 7.3, .4, 2.3], [2.6, 7.2, 2.9, 2], [-2.5, 7.1, 2.8, 2], [2.4, 7.4, -2.7, 2], [-2.7, 7.3, -2.5, 2], [5.9, 6.4, 1.4, 1.45], [-6, 6, .9, 1.45], [.9, 12.4, -.1, 1.8], [-1.4, 11.9, .3, 1.5], [.5, 6.6, 3.9, 1.3]].map(c => ({ x: Tx + c[0], y: ty + c[1], z: Tz + c[2], r: c[3] }));
  const leaves = foliage(scene, crown, { size: 1.32, density: 17 * (low ? .7 : 1), cols: ['#3f8f3c', '#57a83f', '#74bd48', '#a7d957'], core: '#2f6b38' });
  // ---- 灌木 ----
  const bush = (x, z, r, cols) => { const y = groundY(x, z); foliageBlobs.push({ x, y: y + r * .45, z, r, sy: .8 }, { x: x + r * .8, y: y + r * .3, z: z + r * .2, r: r * .7, sy: .8 }, { x: x - r * .75, y: y + r * .28, z: z - r * .1, r: r * .66, sy: .8 }); }; let foliageBlobs = [];
  for (const [x, z, r] of [[-17.5, -7, 1.3], [-19.8, -3.2, 1.05], [-15.5, -10.6, 1.2], [-4.2, -12.6, 1.2], [1, -12.2, 1.35], [5.2, -11.2, 1], [8.4, -9.8, 1.25], [-21, 1, .9], [12.2, -9, .9], [21, 6.4, .9], [14.6, 11.4, .9]]) if (edge(x, z) < .97) bush(x, z, r);
  foliage(scene, foliageBlobs, { size: .72, density: 34 * q, cols: ['#3d8a45', '#4fa045', '#7cc255'], sway: .14, core: '#2f6b3c' });

  // ---- 向日葵 ----
  const T = new Tri(), C = s => new THREE.Color(s), stem = C('#5d9a3c'), stem2 = C('#7dbb4b'), lf = C('#4f9440'), lf2 = C('#86c354');
  const V = (T, p, n, c) => T.v(p, n, c), H = 1.72;
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, e = (i + 1) / 5 * 6.283, r = .032; const n = [Math.cos(a), .2, Math.sin(a)], m = [Math.cos(e), .2, Math.sin(e)]; T.quad([n[0] * r, 0, n[2] * r], [m[0] * r, 0, m[2] * r], [m[0] * r * .8, H, m[2] * r * .8], [n[0] * r * .8, H, n[2] * r * .8], n, m, m, n, stem); }
  for (const [y, a, l] of [[.45, .4, .5], [.72, 2.9, .52], [.98, 5, .44], [1.24, 1.5, .34]]) { const c = Math.cos(a), s = Math.sin(a), pt = (u, w, h) => [c * u - s * w, y + h, s * u + c * w], n = [c * -.2, .95, s * -.2]; for (const w of [-1, 1]) { T.quad(pt(.02, 0, 0), pt(l * .45, w * l * .3, .1), pt(l, 0, -.06), pt(l * .5, 0, .06), n, undefined, undefined, undefined, w > 0 ? lf : lf2); } }
  const cy = H + .02, tilt = .12, fz = .07; const hp = (x, y, z) => [x, cy + y * Math.cos(tilt) + z * Math.sin(tilt), fz + z * Math.cos(tilt) - y * Math.sin(tilt)];
  const in1 = C('#ff9d1c'), tip1 = C('#ffd52e'), in2 = C('#ffb01f'), tip2 = C('#ffe75a');
  for (let L = 0; L < 2; L++) for (let i = 0; i < 15; i++) {
    const a = (i + L * .5) / 15 * 6.283 + .1, c = Math.cos(a), sn = Math.sin(a), R0 = .13, R2 = (L ? .39 : .46) + (i % 3) * .012, z0 = L ? .05 : 0, n = [c * .28, .32 + sn * .25, .85], ca = L ? in2 : in1, cb = L ? tip2 : tip1;
    const row = (u, w, z) => { const r = R0 + (R2 - R0) * u, zz = z0 + z + (i % 2) * .008; return [hp(c * r - sn * w, sn * r + c * w, zz), hp(c * r + sn * w, sn * r - c * w, zz)]; }, rows = [row(0, .03, 0), row(.35, .058, .03), row(.68, .054, .03), row(.88, .03, .012), row(1, .003, -.015)];
    for (let k = 0; k < 4; k++) { const [p, q2] = rows[k], [r, t] = rows[k + 1], c0 = ca.clone().lerp(cb, [0, .35, .8, 1][k]), c1 = ca.clone().lerp(cb, [.35, .8, 1, 1][k]); V(T, p, n, c0); V(T, q2, n, c0); V(T, t, n, c1); V(T, p, n, c0); V(T, t, n, c1); V(T, r, n, c1); }
  }
  const d0 = C('#5b3417'), d1 = C('#8b4f1d'), d2 = C('#b8761f');
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, e = (i + 1) / 18 * 6.283; const ring = (r0, r1, z0, z1, c0, c1) => { const n = [0, .2, .95]; const p = (r, t, z) => hp(Math.cos(t) * r, Math.sin(t) * r, z); V(T, p(r0, a, z0), n, c0); V(T, p(r1, a, z1), [Math.cos(a) * .5, Math.sin(a) * .5 + .2, .7], c1); V(T, p(r1, e, z1), [Math.cos(e) * .5, Math.sin(e) * .5 + .2, .7], c1); if (r0 > 0) { V(T, p(r0, a, z0), n, c0); V(T, p(r1, e, z1), n, c1); V(T, p(r0, e, z0), n, c0); } }; ring(0, .095, .085, .08, d0, d1); ring(.095, .185, .08, .035, d2, d1); T.quad(hp(0, 0, -.02), hp(Math.cos(a) * .2, Math.sin(a) * .2, -.005), hp(Math.cos(e) * .2, Math.sin(e) * .2, -.005), hp(0, 0, -.021), [0, .3, -.95], undefined, undefined, undefined, stem); }
  const spots = []; const step = low ? .82 : .66;
  for (let z = 7.1; z < 15.6; z += step) for (let x = -21; x < 8.6; x += step) { const a = x + rr(-.25, .25), c = z + rr(-.25, .25); if (inField(a, c) && rnd() < .94) spots.push([a, c]); }
  for (let i = 0; i < 26; i++) { const a = rr(-20.5, -14), c = rr(-3.4, 1.2); if (edge(a, c) < .88 && pathD(a, c) > 1 && c < trackZ(a) - 2.6) spots.push([a, c]); }
  const sf = new THREE.InstancedMesh(T.geo(), toon({ vertexColors: true, side: THREE.DoubleSide }, { wind: .085, rim: .12, trans: .3 }), spots.length);
  spots.forEach(([x, z], i) => { const front = smooth(8, 13, z), s = rr(.8, 1.06) * (.72 + .36 * front) * (rnd() < .06 ? .7 : 1); sf.setMatrixAt(i, mat4(x, groundY(x, z) - .03, z, rr(-.06, .06), -.18 + rr(-.45, .45), rr(-.05, .05), s * rr(.95, 1.15), s, s * 1.05)); const w = rr(.93, 1.05); sf.setColorAt(i, col.setRGB(w, w * rr(.95, 1.02), w)); });
  sf.castShadow = sf.receiveShadow = true; sf.customDepthMaterial = depthMat({ side: THREE.DoubleSide }, { wind: .085 }); sf.frustumCulled = false; scene.add(sf);

  // ---- 绣球花 ----
  const F = new Tri(), fw = C('#ffffff'), fc = C('#f4f0c0'), sh = C('#c9c4ea');
  for (let i = 0; i < 46; i++) { const y = 1 - 1.5 * (i + .5) / 46, q2 = Math.sqrt(1 - y * y), a = i * 2.4, n = new THREE.Vector3(q2 * Math.cos(a), y, q2 * Math.sin(a)), u = new THREE.Vector3(-n.z, .01, n.x).normalize(), w = u.clone().cross(n), o = n.clone().multiplyScalar(rr(.94, 1.05)), ro = rr(0, 1.5), nn = n.toArray(); for (let k = 0; k < 4; k++) { const e = ro + k * Math.PI / 2, p = (r, t) => o.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r).addScaledVector(n, r * .15).toArray(), pc = y < 0 ? sh : fw; F.quad(o.toArray(), p(.2, e - .55), p(.29, e), p(.2, e + .55), nn, undefined, undefined, undefined, pc); } }
  const hb = [], hs = []; const hy = (x, z, r) => { const y = groundY(x, z); hb.push({ x, y: y + r * .42, z, r, sy: .85 }); const n = Math.round(rr(7, 11)), hue = pick([0, 0, 1, 1, 2, 3]); for (let i = 0; i < n; i++) { const a = i * 2.4 + rr(-.3, .3), e = .25 + .95 * Math.sqrt(i / n); hs.push([x + Math.cos(a) * Math.sin(e) * r, y + r * .42 + Math.cos(e) * r * .92, z + Math.sin(a) * Math.sin(e) * r, rr(.2, .29), hue]); } };
  for (let i = 0, t = 0; i < 26 && t < 900; t++) { const x = rr(9.8, 21), z = rr(6, 13); if (edge(x, z) > .88 || z < trackZ(x) + 2.7 || hb.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < 1.5)) continue; hy(x, z, rr(.6, .86)); i++; }
  for (let x = 3; x < 12; x += 1.35) hy(x + rr(-.2, .2), -2.75 + rr(-.15, .15), rr(.5, .66));
  for (const [u, o] of [[.3, 1.5], [.42, -1.45], [.55, 1.5], [.66, -1.4]]) { const p = path.getPointAt(u), t = path.getTangentAt(u); hy(p.x - t.z * o, p.z + t.x * o, rr(.55, .7)); }
  foliage(scene, hb, { size: .62, density: 44 * q, cols: ['#3f8f55', '#4fa253', '#74bb58'], sway: .08, core: '#2c6a44' });
  const HC = [['#6aa8ff', '#86bcff', '#5b8df0'], ['#a68bf5', '#bd9dff', '#8d7bef'], ['#ff9ecb', '#ffb5d6', '#f088c0'], ['#f6f3ff', '#e6ecff', '#ffffff']];
  const hm = new THREE.InstancedMesh(F.geo(), toon({ vertexColors: true, side: THREE.DoubleSide }, { rim: .15, soft: 1, trans: .12 }), hs.length); hs.forEach((h, i) => { hm.setMatrixAt(i, mat4(h[0], h[1], h[2], rr(-.3, .3), rr(0, 6), rr(-.3, .3), h[3])); hm.setColorAt(i, col.set(pick(HC[h[4]]))); }); hm.castShadow = hm.receiveShadow = true; scene.add(hm);
  const hb2 = new Batch(); // 花球内芯
  for (const h of hs) hb2.add(new THREE.IcosahedronGeometry(h[3] * .9, 1), HC[h[4]][2], mat4(h[0], h[1], h[2])); scene.add(hb2.build({ outline: false }));

  // ---- 草 ----
  const Gt = new Tri(), g0 = C('#c2c2c2'), g1 = C('#ffffff');
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + rr(-.3, .3), r = rr(.02, .11), x = Math.cos(a * 2) * r, z = Math.sin(a * 2) * r, c = Math.cos(a) * .024, s = Math.sin(a) * .024, h = rr(.22, .4), lx = rr(-.12, .12), lz = rr(-.12, .12), n = [0, 1, .15]; Gt.v([x - c, 0, z - s], n, g0); Gt.v([x + c, 0, z + s], n, g0); Gt.v([x + lx, h, z + lz], n, g1); }
  const NG = low ? 3200 : 7600, gm = new THREE.InstancedMesh(Gt.geo(), toon({ vertexColors: true, side: THREE.DoubleSide }, { wind: 1.1, rim: 0, trans: .12 }), NG); let gi = 0;
  for (let t = 0; gi < NG && t < NG * 8; t++) { const x = rr(-25, 25), z = rr(-17, 17), e = edge(x, z), a = Math.atan2(z, x); if (e > .96 || Math.abs(z - trackZ(x)) < 1.9 || (Math.abs(x) < 11.7 && z > -2 && z < 3) || pathD(x, z) < .75 + rnd() * .3 || (beachK(a) > .3 && e > .72)) continue; const s = rr(.7, 1.5); gm.setMatrixAt(gi, mat4(x, groundY(x, z) - .02, z, 0, rr(0, 6), 0, s, s * rr(.8, 1.3), s)); col.set('#8fc64f').lerp(col2.set(pick(['#c3e06c', '#6fae44', '#a9d45b'])), rnd()); gm.setColorAt(gi++, col); }
  gm.count = gi; gm.receiveShadow = true; gm.frustumCulled = false; scene.add(gm);
  // ---- 小野花 ----
  const W = new Tri(); W.quad([-.008, 0, 0], [.008, 0, 0], [.008, .3, 0], [-.008, .3, 0], [0, 1, .2], undefined, undefined, undefined, C('#79b04a')); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, p = (r, t, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; W.quad(p(.012, a, .3), p(.06, a - .4, .315), p(.095, a, .32), p(.06, a + .4, .315), [0, 1, .2], undefined, undefined, undefined, fw); } W.quad([-.02, .325, -.02], [.02, .325, -.02], [.02, .325, .02], [-.02, .325, .02], [0, 1, 0], undefined, undefined, undefined, C('#ffd23c'));
  const NW = 420, wm = new THREE.InstancedMesh(W.geo(), toon({ vertexColors: true, side: THREE.DoubleSide }, { wind: 1, rim: 0 }), NW); let wi = 0;
  for (let t = 0; wi < NW && t < 6000; t++) { const x = rr(-24, 24), z = rr(-16, 16); if (noise2(x * .5 + 20, z * .5) < .52 || edge(x, z) > .92 || Math.abs(z - trackZ(x)) < 2.2 || (Math.abs(x) < 12 && z > -2 && z < 3) || pathD(x, z) < .9 || inField(x, z)) continue; wm.setMatrixAt(wi, mat4(x, groundY(x, z), z, rr(-.2, .2), rr(0, 6), rr(-.2, .2), rr(.8, 1.5))); wm.setColorAt(wi++, col.set(pick(['#ffffff', '#ffd9ec', '#fff2a8', '#ffffff', '#ffb8d4']))); }
  wm.count = wi; scene.add(wm);
  // 路边碎石
  const pb = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.11, 0), toon({ color: '#fff' }), 520); let pi = 0;
  for (const [cv, w, n] of [[path, .8, 330], [path2, .55, 190]]) for (let i = 0; i < n; i++) { const p = cv.getPointAt(rnd()), x = p.x + rr(-w, w), z = p.z + rr(-w, w), s = rr(.35, 1.2); pb.setMatrixAt(pi, mat4(x, groundY(x, z) + .01, z, rr(0, 3), rr(0, 3), 0, s, s * .5, s)); pb.setColorAt(pi++, col.set(pick(['#efe2c4', '#cfc0a2', '#b5a78f', '#fff6e0']))); }
  pb.receiveShadow = pb.castShadow = true; scene.add(pb);
  return { crown, sunflowers: spots.length, leaves: leaves.length };
}
