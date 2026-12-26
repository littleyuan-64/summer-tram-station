// 森林浮岛：轮廓、地面、溪床、岩底、卵石小径、苔藓、蕨类与林下花草
import * as THREE from 'three';
import { Batch, Tri, toon, stone, mat4, rr, rnd, pick, clamp, smooth, canvasTex, noise2 } from './core.js';
const C = s => new THREE.Color(s), mix = (a, b, t) => a + (b - a) * t;

export const TR = { x: -1.4, z: -2.2 };                                  // 古树
const RY = .25, HD = 2.75;
export const HS = { x: TR.x + Math.sin(RY) * HD, z: TR.z + Math.cos(RY) * HD, y: 4.3, ry: RY }; // 树屋平台中心
const hc = Math.cos(RY), hs = Math.sin(RY);
export const fromHouse = (x, y, z) => new THREE.Vector3(HS.x + x * hc + z * hs, HS.y + y, HS.z - x * hs + z * hc);
/** 岛缘半径（极坐标） */
export const rad = t => { const c = Math.cos(t), s = Math.sin(t), e = 2.4, r = Math.pow(Math.pow(Math.abs(c) / 13, e) + Math.pow(Math.abs(s) / 10.6, e), -1 / e); return r + (noise2(c * 2.4 + 9, s * 2.4 + 3) - .5) * 2 + (noise2(c * 7 + 11, s * 7 + 5) - .5) * .7; };
export const inside = (x, z, m = 0) => Math.hypot(x, z) < rad(Math.atan2(z, x)) - m;

// ---------- 小溪：从树后的泉眼绕过树屋，流到岛缘落下 ----------
const SP = new THREE.CatmullRomCurve3([[5, -7.6], [7, -6], [7.2, -3.4], [6.3, -1], [6.7, 1.8], [6.1, 4.5], [3.5, 6.1], [.2, 6.3], [-3, 6.5], [-5.6, 7.7], [-6.8, 9.6], [-7.4, 12.5]].map(p => new THREE.Vector3(p[0], 0, p[1])));
export const SQ = SP.getSpacedPoints(220), LIP = SQ.findIndex((p, i) => i > 90 && !inside(p.x, p.z, .02));
export const level = i => .44 - .55 * clamp(i / LIP);
export function stream(x, z) { let m = 1e9, k = 0; for (let i = 0; i < SQ.length; i++) { const p = SQ[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; k = i; } } return [Math.sqrt(m), k]; }
export const tangent = i => { const a = SQ[Math.max(0, i - 2)], b = SQ[Math.min(SQ.length - 1, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; };

export function ground(x, z) {
  const td = Math.hypot(x - TR.x, z - TR.z), [d, i] = stream(x, z), w = level(i);
  let y = .85 + (noise2(x * .3 + 3, z * .3 + 8) - .5) * .8 + (noise2(x * .9, z * .9 + 4) - .5) * .16 + .95 * smooth(5.4, 1.4, td) + .5 * smooth(-3, -9, z);
  y = mix(w + .2, y, smooth(1.15, 2.7, d)); y = mix(w - .5 - .1 * noise2(x * 2, z * 2), y, smooth(.42, 1.28, d));
  const e = rad(Math.atan2(z, x)) - Math.hypot(x, z); return y - .5 * Math.pow(clamp(1 - e / 1.1), 2) * smooth(.8, 1.5, d);
}

// 木桥横跨溪流；小径：岛缘 → 木桥 → 木梯 → 蘑菇丛
export const BR = (() => { let k = 0, m = 9; SQ.forEach((p, i) => { const d = Math.hypot(p.x - 6.6, p.z - 1.7); if (d < m) { m = d; k = i; } }); const [tx, tz] = tangent(k); return { x: SQ[k].x, z: SQ[k].z, i: k, ry: Math.atan2(tx, tz), L: 4 }; })();
export const fromBridge = (x, y, z) => { const c = Math.cos(BR.ry), s = Math.sin(BR.ry); return new THREE.Vector3(BR.x + x * c + z * s, level(BR.i) + y, BR.z - x * s + z * c); };
export const FOOT = fromHouse(4.95, 0, 1.95);
const b0 = fromBridge(2.1, 0, 0), b1 = fromBridge(-2.1, 0, 0), mk = P => new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], 0, p[1]))).getSpacedPoints(50);
export const PATH = [mk([[b0.x, b0.z], [9.8, 2.7], [11, 4.2], [11.4, 6]]), mk([[b1.x, b1.z], [FOOT.x - .1, FOOT.z + .3], [2.6, 3.3], [-.6, 4.2], [-3.6, 3.7], [-6.4, 2.6], [-8.6, .4]])];
const pathD = (x, z) => { let m = 99; for (const P of PATH) for (const p of P) m = Math.min(m, Math.hypot(p.x - x, p.z - z)); return m; };

export function rockGeo(r, k) { const g = new THREE.IcosahedronGeometry(r, r > .55 ? 3 : r > .2 ? 2 : 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, n = .74 + .5 * noise2(x * 1.6 + k * 3 + y, z * 1.6 + k) + .1 * noise2(x * 5 + k, z * 5 + y * 4); p.setXYZ(i, x * r * n, y * r * n, z * r * n); } g.computeVertexNormals(); return g; }
/** 标记为逐顶点取色，过渡更柔和 */
export const soft = f => { f.v = 1; return f; };
const rk = (x, y, z) => { const n = noise2(x * 1.3 + 5, z * 1.3 + y); return C('#8f938a').lerp(C(n > .5 ? '#b3b3a2' : '#6f776f'), Math.abs(n - .5) * 1.6); };

export function buildLand(scene, low) {
  const N = low ? 200 : 300, TH = i => i / N * Math.PI * 2;
  // ---------- 地面 ----------
  { const M = low ? 40 : 62, pos = [], idx = [], uv = [], k = low ? 36 : 64, W = 30, D = 25;
    const map = canvasTex(W * k, D * k, x => { x.scale(k, k); x.translate(W / 2, D / 2); x.fillStyle = '#5f9d4c'; x.fillRect(-W / 2, -D / 2, W, D); const dab = (a, b, r, c, al, q = .65) => { x.globalAlpha = al; x.fillStyle = c; x.beginPath(); x.ellipse(a, b, r, r * q, rr(0, 3), 0, 7); x.fill(); };
      for (let i = 0; i < 7000; i++) { const a = rr(-15, 15), b = rr(-12.5, 12.5), n = clamp(noise2(a * .36 + 9, b * .36 + 4) + rr(-.22, .22), 0, .99); dab(a, b, rr(.1, .45), ['#3f7f4a', '#4e9150', '#67a552', '#82b858', '#a3c964'][Math.floor(n * 5)], .42); }
      for (let i = 0; i < 1500; i++) { const a = rr(0, 6.28), r = 1.4 + Math.abs(rr(-1, 1) + rr(-1, 1)) * 2; dab(TR.x + Math.cos(a) * r, TR.z + Math.sin(a) * r, rr(.12, .34), pick(['#6d6a42', '#7b7a4a', '#5c7a44', '#577f48']), .3); }
      for (const P of PATH) for (const p of P) for (let i = 0; i < 9; i++) dab(p.x + rr(-.6, .6), p.z + rr(-.55, .55), rr(.1, .3), pick(['#a89a72', '#978a66', '#8a9a60', '#b7aa82']), .38);
      // 溪床：湿润的沙与圆石
      for (const p of SQ) for (let i = 0; i < 12; i++) dab(p.x + rr(-1, 1), p.z + rr(-1, 1), rr(.16, .36), pick(['#8b8f72', '#7d8a74', '#a09a7c', '#6f8272']), .5);
      for (const p of SQ) for (let i = 0; i < 13; i++) { const r = rr(.05, .17), a = p.x + rr(-1.05, 1.05), b = p.z + rr(-1.05, 1.05); dab(a + .02, b + .025, r, '#4f5f58', .55, .8); dab(a, b, r, pick(['#c9c6ae', '#a8b0a4', '#d9cfae', '#8fa09a', '#b9a98c', '#e2dcc4']), .95, .78); } x.globalAlpha = 1; });
    for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const f = Math.pow(j / M, .72), t = TH(i), R = Math.max(.002, rad(t) * f), x = Math.cos(t) * R, z = Math.sin(t) * R; pos.push(x, ground(x, z), z); uv.push((x + W / 2) / W, 1 - (z + D / 2) / D); if (j < M) { const b = (i + 1) % N; idx.push(j * N + i, j * N + b + N, j * N + b, j * N + i, j * N + i + N, j * N + b + N); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(N * 20) < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]]; g.computeVertexNormals(); } const n = g.attributes.normal; for (let i = 0; i < N; i++) n.setXYZ(i, 0, 1, 0);
    const m = new THREE.Mesh(g, toon({ map }, { rim: 0, wave: .1, mg: 1 })); m.receiveShadow = m.castShadow = true; scene.add(m); }
  // ---------- 倒悬的泥土与岩石 ----------
  { const R = low ? 20 : 30, pos = [], idx = []; for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) { const u = j / R, t = TH(i), c = Math.cos(t), s = Math.sin(t), r0 = rad(t), y0 = ground(c * r0, s * r0) - .01, lay = Math.floor(u * 7 + noise2(c * 3 + 8, s * 3) * 1.6);
      let r = r0 * Math.pow(1 - u, .55); if (j) r += (-.25 + (noise2(c * 9 + 30 + lay * 3.7, s * 9 + 30) - .5) * 1.3 + (noise2(c * 3.6 + 60 + lay, s * 3.6 + 60) - .5) * 1.9 * Math.min(1, u * 4)) * Math.pow(1 - u, .4); r = Math.max(.02, r); const x = c * r, z = s * r; pos.push(x, y0 * Math.pow(1 - u, 3) - 9.5 * Math.pow(u, .9) - 2.4 * (noise2(x * .5 + 3, z * .5) - .3) * u, z); if (j < R) { const b = (i + 1) % N; idx.push(j * N + i, j * N + b, j * N + b + N, j * N + i, j * N + b + N, j * N + i + N); } }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, col = [];
    for (let i = 0; i < p.count; i += 3) { const v = q => (p[q](i) + p[q](i + 1) + p[q](i + 2)) / 3, x = v('getX'), y = v('getY'), z = v('getZ'), st = noise2(x * .25 + z * .2 + 3, y * 1.1 + noise2(x * .3, z * .3) * 2), c = C('#8d7c68').lerp(C(st > .5 ? '#b5a184' : '#66605c'), Math.abs(st - .5) * 1.7); c.lerp(C('#6f5641'), smooth(-1.9, -.7, y + (st - .5)) * .85); c.lerp(C('#5d9350'), smooth(-1.1, .1, y + (noise2(x * 1.3 + 20, z * 1.3) - .5) * 2.6)); if (noise2(x * .6 + 11, z * .6 + y * .35) > .68) c.lerp(C('#6f9558'), .5); for (let q = 0; q < 3; q++) { col.push(c.r, c.g, c.b); if (!(Math.hypot(n.getX(i + q), n.getY(i + q), n.getZ(i + q)) > 1e-3)) n.setXYZ(i + q, 0, -1, 0); } } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, toon({ vertexColors: true, side: THREE.DoubleSide }, { rim: .15 })); m.castShadow = m.receiveShadow = true; scene.add(m); }
  // ---------- 岩石、溪石、苔丘、漂浮碎岩、倒木 ----------
  { const b = new Batch(), put = (x, z, r, k, sy = .8, dy = 0) => b.add(rockGeo(r, k), soft((a, y, c) => rk(a + x, y, c + z)), mat4(x, ground(x, z) + dy, z, 0, k, 0, 1, sy, 1));
    [[4.2, -8.2, 1.05], [5.2, -8.7, .9], [3.7, -7.2, .6], [6.3, -7.7, .7], [8.9, -5, .7], [-10.4, 1.6, .85], [-9.3, 5.2, .55], [9.6, 6, .7], [2.2, 8.2, .5], [-9, -5.4, .9], [10.9, -1.2, .6]].forEach(([x, z, r], i) => put(x, z, r, i, .85, r * .2));
    for (let i = 6; i < LIP - 2; i += 3) for (const s of [-1, 1]) if (rnd() < .62) { const p = SQ[i], [tx, tz] = tangent(i), o = s * rr(.9, 1.45), x = p.x - tz * o, z = p.z + tx * o; if (Math.hypot(x - BR.x, z - BR.z) > 1.6) put(x, z, rr(.12, .34), i + s, .7, .04); }
    for (const i of [30, 52, 104, 128, 150, 172]) { const p = SQ[i], [tx, tz] = tangent(i), o = rr(-.55, .55), x = p.x - tz * o, z = p.z + tx * o; b.add(rockGeo(rr(.2, .34), i), soft((a, y, c) => rk(a + x, y, c + z)), mat4(x, level(i) - .04, z, 0, i, 0, 1, .7, 1)); }
    for (const [x, y, z, r] of [[-13.6, -4.4, 5, 1], [13.4, -5.6, 3.6, 1.2], [14.6, -2.6, -3.6, .6], [-15.2, -1.8, 1, .5], [6, -10.6, 7.6, .7], [-7.4, -8.8, 7.4, .6]]) b.add(rockGeo(r, x), (a, yy, c) => yy > r * .25 ? C('#6fa054') : rk(a + x, yy, c), mat4(x, y, z, 0, 0, 0, 1, 1.25, 1));
    scene.add(b.build({ mat: stone }));
    const m = new Batch(); for (let i = 0, g = 0; i < 60 && g < 900; g++) { const t = rr(0, 6.28), q = Math.sqrt(rnd()) * rad(t) * .95, x = Math.cos(t) * q, z = Math.sin(t) * q, r = rr(.2, .46), dt = Math.hypot(x - TR.x, z - TR.z); if (!inside(x, z, .5) || stream(x, z)[0] < 1.5 || pathD(x, z) < .8 + r * .6 || dt < 2.6) continue; i++; const g2 = new THREE.SphereGeometry(r, 18, 10), p = g2.attributes.position; for (let j = 0; j < p.count; j++) { const n = 1 + .22 * (noise2(p.getX(j) * 4 + i, p.getZ(j) * 4 + p.getY(j) * 3) - .5); p.setXYZ(j, p.getX(j) * n, p.getY(j) * n, p.getZ(j) * n); } g2.computeVertexNormals(); m.add(g2, soft((a, y, c) => C('#5f9a4a').lerp(C('#9cc65f'), clamp(noise2(a * 5 + i, c * 5) * .8 + y / r * .35))), mat4(x, ground(x, z) - r * .1, z, 0, rr(0, 6), 0, 1, .55, 1)); }
    scene.add(m.build({ outline: false, cast: false, mat: toon({ vertexColors: true }, { rim: .3, mg: 1 }) }));
    // 长满青苔的倒木
    const lg = new Batch(), A = [-9.7, 0, -1.4], B = [-6.5, 0, -4.1]; A[1] = ground(A[0], A[2]) + .3; B[1] = ground(B[0], B[2]) + .34; const cv = new THREE.LineCurve3(new THREE.Vector3(...A), new THREE.Vector3(...B)); lg.add(new THREE.TubeGeometry(cv, 18, .44, 12), (x, y, z) => C('#7a5a42').lerp(C(y > A[1] + .14 + noise2(x * 3, z * 3) * .3 ? '#78a94f' : '#8f6d50'), .9)); for (const [p, s] of [[A, 1], [B, -1]]) { const d = new THREE.CircleGeometry(.43, 14); lg.add(d, (x, y) => Math.floor(Math.hypot(x, y) * 13) % 2 ? '#c49b6c' : '#dcb888', mat4(p[0] - s * .012, p[1], p[2] + s * .01, 0, Math.atan2(-(B[0] - A[0]) * s, -(B[2] - A[2]) * s), 0)); } scene.add(lg.build()); }
  // ---------- 卵石小径 ----------
  { const b = new Batch(), put = []; for (const P of PATH) for (let i = 0; i < P.length; i++) for (let q = 0; q < 6; q++) { const x = P[i].x + rr(-.52, .52), z = P[i].z + rr(-.52, .52), r = rr(.1, .23); if (!inside(x, z, .3) || stream(x, z)[0] < 1.55 || put.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + r) * .98)) continue; put.push([x, z, r]); const g = new THREE.SphereGeometry(r, 9, 6); b.add(g, pick(['#cfc8b2', '#b7b7a6', '#ded5b8', '#a5aba0', '#c3b295', '#94a08e']), mat4(x, ground(x, z) + .01, z, 0, rr(0, 6), 0, 1.1, .42, .9)); } scene.add(b.build({ mat: toon({ vertexColors: true }, { rim: .1, mg: 1 }), cast: false })); }
}

export function buildPlants(scene, low, keep) {
  const q = low ? .5 : 1, col = C('#fff'), c2 = C('#fff'), memo = new Map();
  const free = (x, z, m = .12, near = 1.12) => { if (!inside(x, z, m) || Math.hypot(x - TR.x, z - TR.z) < 1.9 || Math.hypot(x - FOOT.x, z - FOOT.z) < .45) return false; const k = `${Math.round(x * 6)},${Math.round(z * 6)}`; let v = memo.get(k); if (!v) memo.set(k, v = [pathD(x, z), stream(x, z)[0]]); return v[0] > .62 && v[1] > near; };
  const field = (geo, n, cols, place, s0, s1, o, cast, near) => { const m = new THREE.InstancedMesh(geo, toon({ vertexColors: true, side: THREE.DoubleSide }, { rim: 0, mg: 1, ...o }), n); let i = 0, g = 0; while (i < n && g++ < n * 20) { const [x, z] = place(); if (!free(x, z, .12, near)) continue; let s = rr(s0, s1); for (const k of keep) { const d = Math.hypot(x - k.x, z - k.z) / k.r; if (d < 1) s *= .55 + .4 * d; } m.setMatrixAt(i, mat4(x, ground(x, z) - .03, z, 0, rr(0, 6), 0, s)); m.setColorAt(i++, col.set(pick(cols)).lerp(c2.set(pick(cols)), rnd())); } m.count = i; m.receiveShadow = true; m.castShadow = !!cast; m.frustumCulled = false; scene.add(m); };
  const any = () => { const t = rr(0, 6.283), r = Math.sqrt(rnd()) * rad(t); return [Math.cos(t) * r, Math.sin(t) * r]; }, rim = () => { const t = rr(0, 6.283), r = rad(t) - .14 - rnd() * rnd(); return [Math.cos(t) * r, Math.sin(t) * r]; }, bank = () => { const i = Math.floor(rr(3, LIP - 3)), p = SQ[i], [tx, tz] = tangent(i), o = (rnd() < .5 ? -1 : 1) * rr(1.15, 1.9); return [p.x - tz * o, p.z + tx * o]; };
  const drift = (n, s) => { const c = []; while (c.length < n) { const p = any(); if (free(p[0], p[1], .8)) c.push(p); } return () => { const p = pick(c); return [p[0] + (rnd() + rnd() - 1) * s, p[1] + (rnd() + rnd() - 1) * s]; }; };
  const tuft = (n, h0, h1, w, spread) => { const T = new Tri(), g0 = C('#9dc08e'), g1 = C('#ffffff'); for (let i = 0; i < n; i++) { const t = i * 2.4, r = rr(.02, .1), x = Math.cos(t) * r, z = Math.sin(t) * r, c = Math.cos(t * 1.7) * w, s = Math.sin(t * 1.7) * w, h = rr(h0, h1), k = [0, 1, .15], X = x + Math.cos(t) * spread * rr(.3, 1), Z = z + Math.sin(t) * spread * rr(.3, 1), mx = x + (X - x) * .35, mz = z + (Z - z) * .35; T.v([x - c, 0, z - s], k, g0); T.v([x + c, 0, z + s], k, g0); T.v([mx, h * .6, mz], k, g1); T.v([mx - c * .7, h * .55, mz - s * .7], k, g1); T.v([mx + c * .7, h * .55, mz + s * .7], k, g1); T.v([X, h, Z], k, g1); } return T.geo(); };
  const GR = ['#4d9a4c', '#6bb252', '#8cc75a', '#5aa650', '#aed767'];
  field(tuft(6, .1, .24, .022, .12), Math.round(6200 * q), GR, any, .7, 1.4, { wind: 1.4, wave: .15 }); field(tuft(7, .28, .5, .02, .24), Math.round(1100 * q), GR, rim, .8, 1.35, { wind: .8, wave: .15 }); field(tuft(8, .3, .62, .018, .3), Math.round(420 * q), ['#5fa65a', '#86c264', '#a7cf6b'], bank, .7, 1.25, { wind: .7 }, false, 1.0);
  // 蕨：拱形羽叶，左右成对小叶
  const fern = (() => { const T = new Tri(), a = C('#8fb884'), b = C('#ffffff'), m = C(); for (let f = 0; f < 8; f++) { const an = f * .785 + rr(-.2, .2), L = rr(.7, 1.05), ca = Math.cos(an), sa = Math.sin(an), P = t => { const r = L * (t * .95), y = L * (.95 * t - .78 * t * t) + .02; return [ca * r, y, sa * r]; }, n = 9; for (let i = 1; i <= n; i++) { const t = i / (n + .4), p = P(t), p2 = P(t + .07), w = L * .30 * Math.sin(Math.min(1, t * 1.15 + .12) * Math.PI) + .015; m.copy(a).lerp(b, t); for (const s of [-1, 1]) { const o = [p[0] - sa * s * w + ca * w * .35, p[1] - w * .28, p[2] + ca * s * w + sa * w * .35], N = [ca * .25 - sa * s * .15, 1, sa * .25 + ca * s * .15]; T.v(p, N, m); T.v(o, N, m); T.v(p2, N, m); } } T.v(P(0), [0, 1, 0], a); T.v([P(.5)[0] - sa * .012, P(.5)[1], P(.5)[2] + ca * .012], [0, 1, 0], a); T.v(P(1), [0, 1, 0], b); } return T.geo(); })();
  const nearTree = () => { const a = rr(0, 6.28), r = rr(2.3, 5); return [TR.x + Math.cos(a) * r, TR.z + Math.sin(a) * r]; }, clump = drift(13, 1.1);
  field(fern, Math.round(250 * q), ['#4a9a4e', '#69b454', '#8cc85c', '#3f8c50'], () => { const k = rnd(); return k < .3 ? nearTree() : k < .5 ? bank() : k < .66 ? rim() : clump(); }, .5, 1.15, { wind: .22 }, true, 1.35);
  // 三叶草、铃兰、紫色小花
  const clover = (() => { const T = new Tri(), G = C('#a9cc90'), F = C('#ffffff'); for (let k = 0; k < 4; k++) { const x = rr(-.13, .13), z = rr(-.13, .13), h = rr(.06, .13); T.quad([x - .005, 0, z], [x + .005, 0, z], [x + .005, h, z], [x - .005, h, z], [0, .6, 1], undefined, undefined, undefined, G); for (let i = 0; i < 3; i++) { const a = i * 2.094 + k, p = (r, u) => [x + Math.cos(u) * r, h + r * .15, z + Math.sin(u) * r]; T.quad([x, h, z], p(.055, a - .55), p(.07, a), p(.055, a + .55), [0, 1, .1], undefined, undefined, undefined, F); } } return T.geo(); })();
  field(clover, Math.round(1100 * q), ['#6fbb5c', '#8fd06a', '#5aa856'], drift(16, 1.3), .8, 1.5, { wind: 1 });
  const fl = (c, r, stem, k, core) => { const t = new Tri(), G = C('#6fa858'), F = C(c), h = stem; t.quad([-.008, 0, 0], [.008, 0, 0], [.008, h, 0], [-.008, h, 0], [0, .6, 1], undefined, undefined, undefined, G); for (let i = 0; i < k; i++) { const a = i / k * 6.283, p = (q2, u, y) => [Math.cos(u) * q2, h + y, Math.sin(u) * q2]; t.quad([0, h, 0], p(r * .7, a - .5, .015), p(r, a, .025), p(r * .7, a + .5, .015), [0, 1, .2], undefined, undefined, undefined, F); } for (let i = 0; i < 5; i++) { const a = i * 1.257, b = a + 1.257, R = r * .32; t.v([0, h + .035, 0], [0, 1, 0], C(core)); t.v([Math.cos(a) * R, h + .02, Math.sin(a) * R], [0, 1, 0], C(core)); t.v([Math.cos(b) * R, h + .02, Math.sin(b) * R], [0, 1, 0], C(core)); } return t.geo(); };
  field(fl('#fffdf2', .055, .22, 5, '#f7d65a'), Math.round(380 * q), ['#ffffff'], drift(12, 1.3), .7, 1.2, { wind: 1.4 }); field(fl('#a99af0', .05, .26, 5, '#fff3c0'), Math.round(260 * q), ['#ffffff', '#e6dcff'], drift(8, 1.1), .7, 1.2, { wind: 1.3 });
  const bell = (() => { const T = new Tri(), G = C('#6fae5c'), F = C('#fffef6'); for (const s of [-1, 1]) T.quad([0, 0, 0], [s * .06, .12, .03], [s * .1, .3, 0], [s * .02, .14, -.02], [0, .8, .5], undefined, undefined, undefined, G); let p = [0, 0, 0]; for (let i = 1; i <= 7; i++) { const t = i / 7, n = [.13 * t * t, .34 * Math.sin(t * 1.75), 0]; T.quad([p[0], p[1], -.005], [n[0], n[1], -.005], [n[0], n[1], .005], [p[0], p[1], .005], [0, .5, 1], undefined, undefined, undefined, G); p = n; if (i > 2) for (let k = 0; k < 4; k++) { const a = k * 1.571, b = a + 1.571, y = n[1] - .02; T.quad([n[0], y, 0], [n[0] + Math.cos(a) * .024, y - .045, Math.sin(a) * .024], [n[0] + Math.cos((a + b) / 2) * .026, y - .05, Math.sin((a + b) / 2) * .026], [n[0] + Math.cos(b) * .024, y - .045, Math.sin(b) * .024], [Math.cos(a + .8), .4, Math.sin(a + .8)], undefined, undefined, undefined, F); } } return T.geo(); })();
  field(bell, Math.round(170 * q), ['#ffffff'], drift(7, .8), .8, 1.3, { wind: 1 });
}
