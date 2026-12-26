// 悬崖海岛：轮廓、地面高度、岩壁、草甸、石板小径、野花与金色花丛
import * as THREE from 'three';
import { Batch, Tri, toon, stone, mat4, rr, rnd, pick, clamp, smooth, canvasTex, noise2, ink } from './core.js';
const C = s => new THREE.Color(s);

export const SEA = -7.6;                                    // 平均海面高度
export const LH = { x: -8.6, z: 1.2, y: 2.9 };              // 灯塔
export const BK = { x: 2.7, z: -2.3, y: .85, ry: -.2 };     // 面包房
const cs = Math.cos(BK.ry), sn = Math.sin(BK.ry);
export const toBake = (x, z) => { const a = x - BK.x, b = z - BK.z; return [a * cs - b * sn, a * sn + b * cs]; };
export const fromBake = (x, y, z) => new THREE.Vector3(BK.x + x * cs + z * sn, BK.y + y, BK.z - x * sn + z * cs);
export const GOLD = { x: 8.2, z: 5.1, rx: 3.1, rz: 1.9 };  // 金色花丛

const smin = (a, b) => Math.min(a, b);
/** 岛缘半径（极坐标） */
export const rad = t => { const c = Math.cos(t), s = Math.sin(t), e = 2.5, r = Math.pow(Math.pow(Math.abs(c) / 13.4, e) + Math.pow(Math.abs(s) / 9.8, e), -1 / e); return r + (noise2(c * 2.3 + 5, s * 2.3 + 5) - .5) * 2.2 + (noise2(c * 7 + 15, s * 7 + 5) - .5) * .8 - 1.3 * smooth(.5, .0, Math.abs(t - 2.02)); };
export const inside = (x, z, m = 0) => Math.hypot(x, z) < rad(Math.atan2(z, x)) - m;
const flare = (t, x) => .9 + 2.6 * smooth(4, 12, x);
const ROCKS = [[-15.8, 8.4, 1.5], [-12.6, 11.6, .85], [-17.6, 3.2, .8], [16.6, 8.2, 1.3], [18.8, -1.5, 1.1], [7.4, 13.8, .8], [-2.6, 13.2, .7], [13, 12.4, .6], [-14, -9.5, 1.5], [9, -14, 1.2]];
export const spraySites = ROCKS.map(r => [r[0], r[1], r[2]]);
/** 到岸线的距离（海里为正） */
export const shoreD = (x, z) => { const t = Math.atan2(z, x); let d = Math.hypot(x, z) - rad(t) - flare(t, Math.cos(t) * rad(t)); for (const [a, b, r] of ROCKS) d = smin(d, Math.hypot(x - a, z - b) - r); return d; };

// 石板小径：门口 → 崖前木牌；岔路 → 灯塔
const D0 = fromBake(-1.3, 0, 3.2), mk = P => new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], 0, p[1]))).getSpacedPoints(60);
export const PATH = [mk([[D0.x, D0.z], [.3, 3.2], [.9, 5.2], [2.8, 7.1], [4.6, 7.9]]), mk([[.2, 3.4], [-1.8, 3.9], [-4.2, 3.2], [-6, 2.4], [LH.x + 1.5, LH.z + .5]])];
const pathD = (x, z) => { let m = 99; for (const P of PATH) for (const p of P) m = Math.min(m, Math.hypot(p.x - x, p.z - z)); return m; };

export function ground(x, z) {
  let y = .55 + 2.2 * smooth(-1.5, -8, x) - 1.25 * smooth(5, 13, x) + .5 * smooth(-2, -8, z) + (noise2(x * .28 + 3, z * .28) - .5) * .7;
  const [u, v] = toBake(x, z), q = Math.hypot(Math.max(0, Math.abs(u - .4) - 4.3), Math.max(0, v - 5.4, -2.5 - v)); y += (BK.y - y) * smooth(1.7, .05, q);
  y += (LH.y - y) * smooth(3.2, 1.7, Math.hypot(x - LH.x, z - LH.z));
  const e = rad(Math.atan2(z, x)) - Math.hypot(x, z); return y - .55 * Math.pow(clamp(1 - e / 1.1), 2);
}

const rockCol = (x, y, z) => { const st = noise2(x * .22 + z * .18 + 3, y * 1.25 + noise2(x * .3, z * .3) * 2), k = noise2(x * .9 + 7, z * .9 + y * .7), c = C('#e2cfb4').lerp(C(st > .5 ? '#f7ead0' : '#b39c92'), Math.abs(st - .5) * 1.7); if (k > .68) c.lerp(C('#b9a08e'), .6); const w = smooth(SEA + 1.3, SEA + .1, y + (k - .5) * .7); c.lerp(C('#6d7672'), w * .8); return c; };

function rockGeo(r, k) { const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = .72 + .55 * noise2(x / r * 1.6 + k * 3 + y / r, z / r * 1.6 + k) + .16 * noise2(x / r * 5 + k, z / r * 5 + y / r * 4); p.setXYZ(i, x * n, y * n * (y > 0 ? 1.5 : 1), z * n); } g.computeVertexNormals(); return g; }

export function buildLand(scene, low) {
  const N = low ? 180 : 260, TH = i => i / N * Math.PI * 2;
  // ---------- 草甸 ----------
  { const M = low ? 26 : 40, pos = [], idx = [], col = [], k = low ? 34 : 56, W = 30, D = 24, uv = [];
    const map = canvasTex(W * k, D * k, x => { x.scale(k, k); x.translate(W / 2, D / 2); x.fillStyle = '#6cc163'; x.fillRect(-W / 2, -D / 2, W, D); const dab = (a, b, r, c, al, q = .6) => { x.globalAlpha = al; x.fillStyle = c; x.beginPath(); x.ellipse(a, b, r, r * q, rr(0, 3), 0, 7); x.fill(); };
      for (let i = 0; i < 6400; i++) { const a = rr(-15, 15), b = rr(-12, 12), n = clamp(noise2(a * .33 + 9, b * .33 + 4) + rr(-.2, .2), 0, .99); dab(a, b, rr(.12, .5), ['#3f9f58', '#55b35c', '#6fc463', '#8bd06a', '#aedd78'][Math.floor(n * 5)], .42); }
      for (const P of PATH) for (const p of P) for (let i = 0; i < 7; i++) dab(p.x + rr(-.55, .55), p.z + rr(-.5, .5), rr(.12, .3), pick(['#d8c79c', '#cdbb8e', '#b9c488']), .4);
      x.globalAlpha = 1; const q = (u, v) => { const w = fromBake(u, 0, v); return [w.x, w.z]; }; for (let i = 0; i < 1500; i++) { const [a, b] = q(rr(-3.6, 5), rr(1.9, 5.5) - rnd() * .3); dab(a, b, rr(.12, .34), pick(['#e2d2ab', '#d9c79c', '#ece0c0', '#cdbd92']), .5); } });
    for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const f = Math.pow(j / M, .8), t = TH(i), R = rad(t) * f, x = Math.cos(t) * R, z = Math.sin(t) * R; pos.push(x, ground(x, z), z); uv.push((x + W / 2) / W, 1 - (z + D / 2) / D); if (j < M) { const b = (i + 1) % N; idx.push(j * N + i, j * N + b, j * N + b + N, j * N + i, j * N + b + N, j * N + i + N); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(N * 20) < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]]; g.computeVertexNormals(); } const n = g.attributes.normal; for (let i = 0; i < N; i++) n.setXYZ(i, 0, 1, 0);
    const m = new THREE.Mesh(g, toon({ map }, { rim: 0, wave: .2 })); m.receiveShadow = m.castShadow = true; scene.add(m); }
  // ---------- 岩壁：横向分层、竖向裂隙的块状海崖 ----------
  { const R = low ? 20 : 28, pos = [], idx = []; for (let j = 0; j <= R; j++) for (let i = 0; i < N; i++) { const f = j / R, t = TH(i), c = Math.cos(t), s = Math.sin(t), r0 = rad(t), x0 = c * r0, y0 = ground(x0, s * r0) - .02, y = y0 + (SEA - 2.2 - y0) * f, lay = Math.floor(j / 4.2 + noise2(c * 3 + 8, s * 3) * 2);
      let r = r0 - .02 - .5 * smooth(0, .06, f) + flare(t, x0) * Math.pow(f, 1.7) * 1.25; if (j > 1) r += (noise2(c * 12 + 30 + lay * 3.7, s * 12 + 30) - .5) * .95 + (noise2(c * 4.2 + 60 + lay * 1.9, s * 4.2 + 60) - .5) * 1.3 * f - .55 * 1.5 * smooth(.40, .5, Math.abs(noise2(c * 6 + 90, s * 6 + 90) - .5)); const e = j > 1 && j < R ? (noise2(i * .3, j * .9) - .5) * .3 : 0; pos.push(c * r, j ? y + e : y0, s * r); if (j < R) { const b = (i + 1) % N; idx.push(j * N + i, j * N + b, j * N + b + N, j * N + i, j * N + b + N, j * N + i + N); } }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, col = [];
    for (let i = 0; i < p.count; i += 3) { const v = q => (p[q](i) + p[q](i + 1) + p[q](i + 2)) / 3, x = v('getX'), y = v('getY'), z = v('getZ'), c = rockCol(x, y, z), up = n.getY(i); if (y > SEA + 2 && up > .72 && noise2(x * .5 + 11, z * .5 + y * .3) > .5) c.lerp(C('#8fbf70'), smooth(.72, .9, up) * .75); if (y > ground(x * .97, z * .97) - .3 - 1.5 * smooth(.5, .9, noise2(x * 1.3 + 20, z * 1.3))) c.lerp(C('#74b45e'), .6); for (let q = 0; q < 3; q++) col.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, toon({ vertexColors: true, side: THREE.DoubleSide }, { rim: .12 })); m.castShadow = m.receiveShadow = true; scene.add(m); }
  { const b = new Batch(); ROCKS.forEach(([x, z, r], i) => { b.add(rockGeo(r * 1.15, i), (a, y, c) => rockCol(a + x, y + SEA + .1, c + z), mat4(x, SEA + .1, z)); if (i % 2 === 0) b.add(rockGeo(r * .5, i + 20), (a, y, c) => rockCol(a, y + SEA, c), mat4(x + r * 1.5, SEA, z + r * .5)); }); for (let i = 0; i < 26; i++) { const t = rr(-.9, 1.4), R = rad(t) + flare(t, 12) * rr(.7, 1.15), r = rr(.3, .8); b.add(rockGeo(r, i + 40), (a, y, c) => rockCol(a + i, y + SEA + .2, c), mat4(Math.cos(t) * R, SEA + .15, Math.sin(t) * R)); } scene.add(b.build({ mat: stone })); }
  // ---------- 石板小径 ----------
  { const b = new Batch(), slab = (x, z, r) => { const n = 6 + Math.floor(rnd() * 3), s = new THREE.Shape(), a0 = rr(0, 6); for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, q = r * rr(.82, 1.1); i ? s.lineTo(Math.cos(a) * q * 1.2, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q * 1.2, Math.sin(a) * q); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .025, bevelThickness: .02, bevelSegments: 1 }); g.rotateX(-Math.PI / 2); const e = .3, tx = Math.atan((ground(x, z + e) - ground(x, z - e)) / (2 * e)), tz = Math.atan((ground(x + e, z) - ground(x - e, z)) / (2 * e)); b.add(g, pick(['#efe3cb', '#e0d2b8', '#d6cab6', '#f3ead6', '#cfc4b4']), mat4(x, ground(x, z) - .015, z, tx, 0, tz)); };
    const put = []; for (const P of PATH) for (let i = 0; i < P.length; i += 1) { const a = P[i], b2 = P[Math.min(i + 1, P.length - 1)], l = Math.hypot(b2.x - a.x, b2.z - a.z) || 1, nx = -(b2.z - a.z) / l, nz = (b2.x - a.x) / l; for (const o of [-.34, .32]) { const x = a.x + nx * (o + rr(-.08, .08)), z = a.z + nz * (o + rr(-.08, .08)), r = rr(.2, .32); if (put.every(p => Math.hypot(p[0] - x, p[1] - z) > (p[2] + r) * 1.02)) { put.push([x, z, r]); slab(x, z, r); } } } scene.add(b.build({ mat: stone })); }
  buildPlants(scene, low);
}

function buildPlants(scene, low) {
  const q = low ? .5 : 1, col = C('#fff'), c2 = C('#fff'), PD = new Map(), free = (x, z, m = .12) => { if (!inside(x, z, m)) return false; const [u, v] = toBake(x, z); if (u > -3.7 && u < 5.1 && v > -2.3 && v < 5.5) return false; if (Math.hypot(x - LH.x, z - LH.z) < 1.75) return false; const k = `${Math.round(x * 5)},${Math.round(z * 5)}`; let d = PD.get(k); if (d === undefined) PD.set(k, d = pathD(x, z)); return d > .72; };
  const field = (geo, n, cols, place, s0, s1, o, cast) => { const m = new THREE.InstancedMesh(geo, toon({ vertexColors: true, side: THREE.DoubleSide }, { rim: 0, ...o }), n); let i = 0, g = 0; while (i < n && g++ < n * 20) { const [x, z] = place(); if (!free(x, z)) continue; m.setMatrixAt(i, mat4(x, ground(x, z) - .03, z, 0, rr(0, 6), 0, rr(s0, s1))); m.setColorAt(i++, col.set(pick(cols)).lerp(c2.set(pick(cols)), rnd())); } m.count = i; m.receiveShadow = true; m.castShadow = !!cast; m.frustumCulled = false; scene.add(m); };
  const tuft = (n, h0, h1, w, spread, a, b2) => { const T = new Tri(), g0 = C(a), g1 = C(b2); for (let i = 0; i < n; i++) { const t = i * 2.4, r = rr(.02, .1), x = Math.cos(t) * r, z = Math.sin(t) * r, c = Math.cos(t * 1.7) * w, s = Math.sin(t * 1.7) * w, h = rr(h0, h1), k = [0, 1, .15], X = x + Math.cos(t) * spread * rr(.3, 1), Z = z + Math.sin(t) * spread * rr(.3, 1), mx = x + (X - x) * .35, mz = z + (Z - z) * .35; T.v([x - c, 0, z - s], k, g0); T.v([x + c, 0, z + s], k, g0); T.v([mx, h * .6, mz], k, g1); T.v([mx - c * .7, h * .55, mz - s * .7], k, g1); T.v([mx + c * .7, h * .55, mz + s * .7], k, g1); T.v([X, h, Z], k, g1); } return T.geo(); };
  const any = () => { const t = rr(0, 6.283), r = Math.sqrt(rnd()) * rad(t); return [Math.cos(t) * r, Math.sin(t) * r]; }, rim = () => { const t = rr(0, 6.283), r = rad(t) - .14 - rnd() * rnd() * 1.1; return [Math.cos(t) * r, Math.sin(t) * r]; };
  const GR = ['#4fae5a', '#66c062', '#86d06a', '#5cb860', '#a5db78'];
  field(tuft(6, .16, .36, .02, .13, '#a5c8a0', '#ffffff'), Math.round(5200 * q), GR, any, .75, 1.45, { wind: 1.3, wave: .3 });
  field(tuft(7, .3, .52, .022, .26, '#a5c8a0', '#ffffff'), Math.round(1300 * q), GR, rim, .8, 1.4, { wind: .8, wave: .3 });
  // 野花：五瓣小花、雏菊、矢车菊、虞美人
  const fl = (c, r, stem, k, core) => { const t = new Tri(), G = C('#6fb45e'), F = C(c), h = stem; t.quad([-.009, 0, 0], [.009, 0, 0], [.009, h, 0], [-.009, h, 0], [0, .6, 1], undefined, undefined, undefined, G); t.quad([0, h * .3, 0], [.05, h * .5, .02], [.09, h * .62, 0], [.03, h * .42, -.02], [0, 1, .2], undefined, undefined, undefined, G); for (let i = 0; i < k; i++) { const a = i / k * 6.283, p = (q, u, y) => [Math.cos(u) * q, h + y, Math.sin(u) * q]; t.quad([0, h, 0], p(r * .7, a - .5, .015), p(r, a, .025), p(r * .7, a + .5, .015), [0, 1, .2], undefined, undefined, undefined, F); } if (core) for (let i = 0; i < 5; i++) { const a = i * 1.257, b = a + 1.257, R = r * .34; t.v([0, h + .035, 0], [0, 1, 0], C(core)); t.v([Math.cos(a) * R, h + .02, Math.sin(a) * R], [0, 1, 0], C(core)); t.v([Math.cos(b) * R, h + .02, Math.sin(b) * R], [0, 1, 0], C(core)); } return t.geo(); };
  const drift = (n, s) => { const c = []; while (c.length < n) { const p = any(); if (free(p[0], p[1], .8)) c.push(p); } return () => { const p = pick(c); return [p[0] + (rnd() + rnd() - 1) * s, p[1] + (rnd() + rnd() - 1) * s * .8]; }; };
  field(fl('#fffdf4', .062, .3, 8, '#ffc93c'), Math.round(620 * q), ['#ffffff'], drift(15, 1.6), .7, 1.25, { wind: 1.2 }); field(fl('#ff7f9f', .058, .32, 5, '#fff1b8'), Math.round(330 * q), ['#ffffff', '#ffdbe8'], drift(9, 1.4), .7, 1.2, { wind: 1.2 }); field(fl('#6f8df0', .05, .3, 6, '#fff6d0'), Math.round(330 * q), ['#ffffff', '#dfe0ff'], drift(9, 1.3), .7, 1.2, { wind: 1.2 }); field(fl('#f2543f', .075, .38, 4, '#4a3038'), Math.round(170 * q), ['#ffffff', '#ffd0b0'], drift(6, 1.3), .8, 1.25, { wind: 1.1 });
  // 金色花丛：高高低低的小黄花和麦穗似的野草，是风最先吹到的地方
  const gold = () => { const a = rr(0, 6.283), r = Math.sqrt(rnd()) * rr(.75, 1.05); return [GOLD.x + Math.cos(a) * r * GOLD.rx, GOLD.z + Math.sin(a) * r * GOLD.rz]; };
  const ear = (() => { const t = new Tri(), a = C('#a9b25c'), b = C('#ffffff'); for (let i = 0; i < 4; i++) { const an = i * 1.6, x = Math.cos(an) * .05, z = Math.sin(an) * .05, h = rr(.62, .85), X = x * 2.6, Z = z * 2.6; t.quad([x - .008, 0, z], [x + .008, 0, z], [X + .006, h, Z], [X - .006, h, Z], [0, .8, .6], undefined, undefined, undefined, a); for (let k = 0; k < 5; k++) { const y = h - .03 + k * .05, w = .028 * (1 - k * .12); t.quad([X - w, y, Z], [X, y - .02, Z + w * .6], [X + w, y, Z], [X, y + .06, Z], [0, .8, .6], undefined, undefined, undefined, b); } } return t.geo(); })();
  field(ear, Math.round(620 * q), ['#f3c94e', '#ffdf7a', '#e9b63c'], gold, .7, 1.1, { wind: .62, wave: .3 }, true); field(fl('#ffd02e', .075, .6, 6, '#e88f1e'), Math.round(760 * q), ['#ffffff', '#fff0c0', '#ffe07a'], gold, .65, 1.15, { wind: .7, wave: .25 }, true);
  field(fl('#ffd02e', .07, .5, 6, '#e88f1e'), Math.round(260 * q), ['#ffffff', '#fff0c0'], () => { const t = pick([2.75, 1.95, 2.35, .25, -2.6]) + rr(-.13, .13), r = rad(t) - rr(.2, 1.1); return [Math.cos(t) * r, Math.sin(t) * r]; }, .7, 1.1, { wind: .8, wave: .25 });
}
