// 樱花坡道浮岛：草地、路面、台阶、扶手、青苔石墙、草花
import * as THREE from 'three';
import { Batch, Tri, toon, stone, mat4, rr, rnd, pick, clamp, smooth, canvasTex, noise2, HAND, JP, textTex } from './core.js';
import { H, at, near, ground, wallTop, outline, inside, toShop, SHOP, BENCH, S0, S1, HALF, yaw } from './path.js';
const C = s => new THREE.Color(s), PET = ['#fbd0de', '#ffe3ec', '#f7b9ce', '#fff2f5'];

const petal = (x, a, b, r, c, al = .9) => { x.save(); x.translate(a, b); x.rotate(rr(0, 6.3)); x.globalAlpha = al; x.fillStyle = c; x.beginPath(); x.moveTo(-r, 0); x.quadraticCurveTo(-r * .2, -r * .85, r * .9, -r * .28); x.lineTo(r * .68, 0); x.lineTo(r * .9, r * .28); x.quadraticCurveTo(-r * .2, r * .85, -r, 0); x.fill(); x.restore(); };

function groundTex(low) {
  const k = low ? 40 : 72, X0 = -13, Z0 = -15.5, W = 28, D = 30;
  const t = canvasTex(W * k, D * k, x => {
    x.save(); x.scale(k, k); x.translate(-X0, -Z0); const dab = (a, b, r, c, al, q = .6) => { x.globalAlpha = al; x.fillStyle = c; x.beginPath(); x.ellipse(a, b, r, r * q, rr(0, 3), 0, 7); x.fill(); };
    x.fillStyle = '#a9cc7c'; x.fillRect(X0, Z0, W, D); for (let i = 0; i < 5200; i++) { const a = rr(X0, X0 + W), b = rr(Z0, Z0 + D), n = clamp(noise2(a * .35, b * .35 + 4) + rr(-.2, .2), 0, .99); dab(a, b, rr(.12, .5), ['#86b562', '#98c26c', '#b0d180', '#c3dc92', '#d3e4a6'][Math.floor(n * 5)], .42); }
    // 书屋前庭：石板
    x.save(); x.translate(SHOP.x, SHOP.z); x.rotate(-SHOP.ry); x.globalAlpha = 1; x.fillStyle = '#cfc6b6'; x.fillRect(-3.8, -2.6, 7.6, 8.4); for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) { x.globalAlpha = .9; x.fillStyle = pick(['#dcd3c2', '#d3cab9', '#e4dccb', '#c9bfae', '#dccdbb']); const w = 1.02, u = -3.85 + i * w + (j % 2) * .5 - .5, v = -2.6 + j * .94; x.beginPath(); x.roundRect(clamp(u + .03, -3.8, 3.8), v + .03, Math.min(w - .06, 3.8 - clamp(u + .03, -3.8, 3.8)), .88, .07); x.fill(); } for (let i = 0; i < 90; i++) dab(rr(-3.7, 3.7), rr(1.5, 5.7), rr(.05, .3), pick(['#b9c39a', '#c8bfae', '#ece4d4']), .3); x.restore();
    // 长椅下的踩实小路
    for (let i = 0; i < 260; i++) { const q = rnd(); dab(-4.2 + (BENCH.x + 4.2) * q + rr(-.3, .3), BENCH.z + rr(-.9, .9) * (.4 + q), rr(.1, .4), pick(['#d9cba6', '#cdbf98', '#e2d6b4']), .4); }
    // 落花：树下最密
    for (const [cx, cz, r, n] of FALL) for (let i = 0; i < n * (low ? .5 : 1); i++) { const a = rr(0, 6.3), q = r * Math.sqrt(rnd()); petal(x, cx + Math.cos(a) * q, cz + Math.sin(a) * q, rr(.035, .075), pick(PET), rr(.6, 1)); }
    x.restore();
  }); t.flipY = false; return { t, X0, Z0, W, D };
}
export const FALL = [[5, 6.4, 4, 2600], [6.6, -.6, 3.6, 2000], [-8.6, 7, 3.6, 2300], [-5.9, 3.6, 2.6, 900], [-9.4, -5.4, 2.8, 1200], [2.6, -10.8, 3.4, 1700], [10.4, -10, 2.8, 1200], [-3, -5.6, 3, 700]];

function roadTex(low) { // u 横向，v 为里程；带防滑圆环的混凝土坡道
  const k = low ? 64 : 124, L = S1 - S0, W = HALF * 2;
  const t = canvasTex(Math.round(W * k), Math.round(L * k), x => {
    x.save(); x.scale(k, k); x.fillStyle = '#b3b0b4'; x.fillRect(0, 0, W, L); for (let i = 0; i < 700; i++) { x.globalAlpha = rr(.06, .2); x.fillStyle = pick(['#9b999f', '#cfcac8', '#a8a4a8', '#c4bcba']); x.beginPath(); x.ellipse(rr(0, W), rr(0, L), rr(.1, .7), rr(.1, .4), rr(0, 3), 0, 7); x.fill(); }
    x.globalAlpha = .5; x.lineWidth = .028; for (let j = 0; j < L / .36; j++) for (let i = 0; i < 9; i++) { const a = .3 + i * .4 + (j % 2) * .2, b = .2 + j * .36; if (a > W - .22) continue; x.strokeStyle = '#8f8c93'; x.beginPath(); x.arc(a, b, .115, 0, 7); x.stroke(); x.strokeStyle = 'rgba(255,252,246,.55)'; x.beginPath(); x.arc(a, b + .02, .115, .3, 2.8); x.stroke(); }
    x.globalAlpha = .6; x.strokeStyle = '#97928f'; x.lineWidth = .03; for (let i = 3; i < L; i += 4.4) { x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.stroke(); }
    x.lineWidth = .018; for (let i = 0; i < 7; i++) { x.beginPath(); let a = rr(.3, 3.4), b = rr(1, L - 2); x.moveTo(a, b); for (let j = 0; j < 8; j++) { a += rr(-.2, .2); b += rr(.05, .3); x.lineTo(a, b); } x.stroke(); }
    // 白线与限速标志：画布上方为坡底，文字朝坡底的人
    x.globalAlpha = .96; x.fillStyle = '#fffdf8'; x.fillRect(.16, 0, .11, L); x.fillRect(W - .27, 0, .11, L);
    const word = (s, s0, sc, f, st) => { x.save(); x.translate(W / 2, s0 - S0); x.scale(1, -st); x.textAlign = 'center'; x.font = `400 ${sc}px ${f}`; x.fillText(s, 0, 0); x.restore(); };
    word('20', 4.1, 1.62, JP, 1.55); x.lineWidth = .13; x.strokeStyle = '#fffdf8'; x.beginPath(); x.ellipse(W / 2, 5.05 - S0, 1.36, 1.62, 0, 0, 7); x.stroke(); word('徐', 10.2, 1.05, HAND, 1.5); word('行', 8.5, 1.05, HAND, 1.5); word('20', 22.4, 1.3, JP, 1.5);
    for (let i = 0; i < 4; i++) { x.fillRect(.5, 11.6 - S0 + i * .3, W - 1, .13); }
    x.globalAlpha = .8; for (let i = 0; i < 2600; i++) { const s = rr(.012, .05); x.fillStyle = '#b3b0b4'; x.fillRect(rr(0, W), rr(0, L), s, s); }
    for (let i = 0; i < (low ? 1300 : 2900); i++) { const e = rnd(), q = rnd() < .82 ? Math.pow(rnd(), 2.2) * 1.1 : rr(0, W); petal(x, e < .5 ? q : W - q, rr(0, L), rr(.03, .07), pick(PET), rr(.7, 1)); } x.restore();
  }); t.flipY = false; textTex.push(t); return t;
}
/** 沿坡道铺一条带厚度的带子 */
function strip(d0, d1, y0, y1, s0 = S0, s1 = S1, n = 90, skirt = .4) { const T = new Tri(); for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, P = (s, d, y) => at(s, d, y).toArray(); const u = [0, 1, 0], l = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw((a + b) / 2)).toArray(), r = l.map(v => -v); T.quad(P(a, d0, y0), P(b, d0, y0), P(b, d1, y1), P(a, d1, y1), u); T.quad(P(a, d0, y0), P(b, d0, y0), P(b, d0, y0 - skirt), P(a, d0, y0 - skirt), r); T.quad(P(a, d1, y1), P(b, d1, y1), P(b, d1, y1 - skirt), P(a, d1, y1 - skirt), l); } return T.geo(); }

export function buildTerrain(scene, low) {
  const { t, X0, Z0, W, D } = groundTex(low), N = outline.length;
  { const M = low ? 34 : 48, pos = [], uv = [], idx = []; for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) { const f = j / M, x = outline[i][0] * f, z = outline[i][1] * f; pos.push(x, ground(x, z), z); uv.push((x - X0) / W, (z - Z0) / D); if (j < M) { const k = (i + 1) % N, a = j * N + i, b = j * N + k; idx.push(a, b, b + N, a, b + N, a + N); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(N * 20) < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]]; g.computeVertexNormals(); }
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < .9) n.setXYZ(i, 0, 1, 0); const m = new THREE.Mesh(g, toon({ map: t }, { rim: 0 })); m.receiveShadow = true; scene.add(m); }
  { // 岛体：泥土层与倒锥岩石
    const R = 14, pos = [], idx = []; for (let j = 0; j <= R; j++) { const f = j / R; for (let i = 0; i < N; i++) { const [a, b] = outline[i], w = noise2(a * .45 + 9, b * .45 + j * .7) - .5, s = j < 2 ? 1 : Math.pow(1 - f, .6) * .97 + .03, q = j > 1 && j < R ? 1 + w * .3 * Math.min(1, f * 5) : 1; const { d } = near(a, b), y0 = ground(a, b); pos.push(a * s * q, y0 * (1 - f) - Math.pow(f, 1.2) * 9.5 + (j > 2 && j < R ? (noise2(a * .7, b * .7 + 5) - .5) * 1.5 * f : 0), b * s * q); if (j < R) { const k = (i + 1) % N, A = j * N + i, B = j * N + k; idx.push(A, B, A + N, B, B + N, A + N); } } }
    let e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); e.setIndex(idx); e = e.toNonIndexed(); e.computeVertexNormals(); const p = e.attributes.position, col = [], c = C('#fff'); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, r = Math.hypot(x, z), st = noise2(x * .4 + z * .3, y * 1.6); c.set(r > 11.2 && y > -1.6 ? '#b58c6a' : '#a08a80').lerp(C(st > .5 ? '#cbb09a' : '#7f6d6c'), Math.abs(st - .5) * 1.5); if (noise2(x * .6, z * .6 + y * .4) > .66) c.lerp(C('#86a868'), .55); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b); } e.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); scene.add(new THREE.Mesh(e, toon({ vertexColors: true, side: THREE.DoubleSide }, { rim: .1 }))); }
  // ---------- 路面 ----------
  { const n = 120, pos = [], uv = [], nor = [], idx = []; for (let i = 0; i <= n; i++) { const s = S0 + (S1 - S0) * i / n; for (let j = 0; j <= 6; j++) { const d = -HALF + HALF * 2 * j / 6, p = at(s, d, .015 + .03 * (1 - (d / HALF) ** 2)); pos.push(p.x, p.y, p.z); nor.push(0, 1, 0); uv.push(j / 6, i / n); if (i < n && j < 6) { const a = i * 7 + j; idx.push(a, a + 1, a + 8, a, a + 8, a + 7); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, toon({ map: roadTex(low), side: THREE.DoubleSide }, { rim: 0, soft: 1 })); m.receiveShadow = true; scene.add(m); }
  const b = new Batch(), k = new Batch();
  b.add(strip(-HALF - .3, -HALF + .02, .1, .1), '#c9c1b4'); b.add(strip(HALF - .02, HALF + .34, .1, .1), '#c9c1b4'); for (let s = S0 + .4; s < S1; s += .95) for (const d of [-HALF - .14, HALF + .16]) { const p = at(s, d, .104); b.box(.33, .012, .03, p.x, p.y, p.z, '#a49b8f', 0, yaw(s)); }
  // ---------- 台阶与扶手 ----------
  { const d0 = -HALF - .3, d1 = -HALF - 1.75, rise = .84; for (let i = 0; i < 14; i++) { const s = -.5 + i * rise; if (s > 11) break; const p = at(s + rise / 2, (d0 + d1) / 2), y = H(s + rise) + .01; b.box(d0 - d1, .7, rise, p.x, y - .35, p.z, pick(['#d8cfc0', '#cfc6b7', '#ddd5c7'])); b.box(d0 - d1 + .02, .06, .1, p.x, y + .005, p.z + rise / 2 - .04, '#ece5d8'); if (i % 3 === 1) k.box(.4, .02, .18, p.x + rr(-.4, .4), y + .01, p.z - .2, '#a9be82'); }
    // 老旧铁扶手：绿漆剥落、露出铁锈
    const P = '#7f9f92', RU = '#a9694a', d = d1 + .12, top = s => at(s, d, .98).toArray(), midd = s => at(s, d, .56).toArray(); let i = 0; for (let s = .1; s < 11.2; s += 1.36, i++) { const a = at(s, d, -.05), y = H(s); k.cyl(.036, .04, 1.06, a.x, y + .5, a.z, i % 3 === 1 ? RU : P, 8); k.cyl(.07, .08, .06, a.x, y + .1, a.z, '#9d9486', 10); k.cyl(.04, .04, .09, a.x, y + .56, a.z, RU, 8); if (s + 1.36 < 11.3) { k.rod(top(s), top(s + 1.36), .038, P, 8); k.rod(midd(s), midd(s + 1.36), .026, i % 4 === 2 ? RU : P, 7); if (i % 2) k.rod(at(s + .5, d, .98).toArray(), at(s + .74, d, .98).toArray(), .041, RU, 8); } k.sph(.05, a.x, y + .99, a.z, P, 1, 1, 1, 8); }
    k.rod(top(.1), at(-.25, d, .8).toArray(), .038, P, 8); k.rod(at(-.25, d, .8).toArray(), at(-.25, d, .3).toArray(), .038, RU, 8); }
  scene.add(b.build({ mat: stone }), k.build());
  // ---------- 青苔石墙 ----------
  { const w = new Batch(), cap = new Batch(), wallH = s => { const p = at(s, 3); return wallTop(p.x, p.z) - H(s); }; for (let s = S0; s < 17.4; s += .3) { const h = wallH(s + .15); if (h < .1) break; const p = at(s + .15, 2.62), rot = yaw(s), y = H(s + .15); w.box(.86, h + .3, .34, p.x, y + h / 2 - .2, p.z, '#968d82', 0, rot); }
    let row = 0; for (let y0 = 0; y0 < 1.7; y0 += .33, row++) for (let s = S0 + (row % 2) * .3; s < 17; ) { const L = rr(.45, .78), h = wallH(s + L / 2), hh = Math.min(.31, h - y0); if (hh > .1) { const p = at(s + L / 2, HALF + .36 + y0 * .05), g = new THREE.BoxGeometry(.24, hh - .03, L - .035, 1, 1, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) * (.9 + .2 * noise2(s * 3 + i, y0 * 5))); w.add(g, pick(['#b8afa2', '#a69c90', '#c6bdaf', '#9c958e', '#b3a698']), mat4(p.x, H(s + L / 2) + y0 + hh / 2, p.z, 0, yaw(s + L / 2), 0)); } s += L; }
    for (let s = S0; s < 16.6; s += .72) { const h = wallH(s + .35); if (h < .16) break; const p = at(s + .35, HALF + .52), e = new THREE.BoxGeometry(.56, .13, .7); cap.add(e, pick(['#d3cabb', '#c8bfb0', '#dcd4c6']), new THREE.Matrix4().makeTranslation(p.x, H(s + .35) + h + .04, p.z).multiply(new THREE.Matrix4().makeRotationY(yaw(s + .35))).multiply(new THREE.Matrix4().makeRotationX(s < 11.5 ? .168 : .06))); } scene.add(w.build({ mat: stone }), cap.build({ mat: stone })); }
  buildGrass(scene, low);
  { const b = new Batch(), f = new Batch(); for (const [x, z, r, c] of [[4.2, 10.6, .6, 0], [5.4, 11, .5, 1], [11.6, 7.2, .62, 1], [11.9, 5.7, .5, 0], [11.2, .6, .6, 0], [10, 2.2, .42, 2], [-10.2, -.4, .5, 1], [-5, 11.2, .5, 2]]) { const y = ground(x, z); b.sph(r, x, y + r * .5, z, '#6fa35c', 1.1, .8, 1, 14); for (let i = 0; i < 60 * r / .6; i++) { const v = rr(.0, 1), a = i * 2.4, q = Math.sqrt(1 - v * v); f.add(new THREE.IcosahedronGeometry(rr(.05, .085), 0), pick([['#e86a94', '#f28bac'], ['#fff3f6', '#ffd6e2'], ['#d868b0', '#ea94c8']][c]), mat4(x + Math.cos(a) * q * r * 1.1, y + r * .5 + v * r * .82, z + Math.sin(a) * q * r)); } } scene.add(b.build(), f.build({ outline: false })); }
}

function buildGrass(scene, low) {
  const q = low ? .5 : 1, col = C('#fff'), c2 = C('#fff'), free = (x, z) => { const { s, d } = near(x, z), [u, v] = toShop(x, z); return !(d > -3.9 && d < 3.1 && (s < 12 || d > -2.5)) && !(Math.abs(u) < 3.95 && v > -2.8 && v < 5) && Math.hypot(x - BENCH.x, z - BENCH.z) > 1.3 && inside(x, z, .3); };
  const T = new Tri(), g0 = C('#a9b89a'), g1 = C('#ffffff'); for (let i = 0; i < 7; i++) { const a = i * .9, r = rr(.02, .09), x = Math.cos(a * 2) * r, z = Math.sin(a * 2) * r, c = Math.cos(a) * .02, s = Math.sin(a) * .02, h = rr(.15, .32), n = [0, 1, .15]; T.v([x - c, 0, z - s], n, g0); T.v([x + c, 0, z + s], n, g0); T.v([x + rr(-.1, .1), h, z + rr(-.1, .1)], n, g1); }
  const field = (geo, N, cols, place, s0, s1, wind, cast) => { const m = new THREE.InstancedMesh(geo, toon({ vertexColors: true, side: THREE.DoubleSide }, { wind, rim: 0 }), N); let i = 0, g = 0; while (i < N && g++ < N * 30) { const [x, z] = place(); if (!free(x, z)) continue; m.setMatrixAt(i, mat4(x, ground(x, z) - .02, z, 0, rr(0, 6), 0, rr(s0, s1))); m.setColorAt(i++, col.set(pick(cols)).lerp(c2.set(pick(cols)), rnd())); } m.count = i; m.receiveShadow = true; m.castShadow = !!cast; m.frustumCulled = false; scene.add(m); };
  field(T.geo(), Math.round(3600 * q), ['#7fb45a', '#98c868', '#b4d67c', '#a4cf74'], () => [rr(-12, 13), rr(-14, 12)], .7, 1.4, 1.1);
  // 春天的小花：蒲公英、油菜花、紫花地丁
  const fl = (c, r, stem, k) => { const t = new Tri(), G = C('#8fbf6a'), F = C(c), h = .3; t.quad([-.008, 0, 0], [.008, 0, 0], [.008, h, 0], [-.008, h, 0], [0, .6, 1], undefined, undefined, undefined, G); for (let i = 0; i < k; i++) { const a = i / k * 6.283, p = (q, u, y) => [Math.cos(u) * q, h + y, Math.sin(u) * q]; t.quad([0, h, 0], p(r * .7, a - .5, .01), p(r, a, .02), p(r * .7, a + .5, .01), [0, 1, .2], undefined, undefined, undefined, F); } return t.geo(); };
  field(fl('#ffd84f', .055, 0, 7), Math.round(420 * q), ['#ffffff', '#fff3d0'], () => pick([[rr(-11, -4.6), rr(-3, 11)], [rr(2.2, 12), rr(-4, 11)], [rr(-11, 12), rr(-13.5, -8)]]), .7, 1.3, 1.1); field(fl('#b99be8', .045, 0, 5), Math.round(240 * q), ['#ffffff', '#eadcff'], () => [rr(-11, 12), rr(-13, 11)], .5, .9, 1.1); field(fl('#fff6fb', .05, 0, 6), Math.round(240 * q), ['#ffffff', '#ffe9f1'], () => [rr(-11, 12), rr(-13, 11)], .6, 1, 1.1);
  const clumps = [[-4.7, 9.6], [-4.8, 7.4], [-10, 1.6], [-9.9, 4.4], [-8.6, -2.2], [3.4, 9.4], [8.4, 8.9], [10.6, 3.4], [6.4, -9.2], [-8.3, -11.4]]; field(fl('#ffdc3f', .05, 0, 6), Math.round(640 * q), ['#ffffff', '#fff0b8'], () => { const [x, z] = pick(clumps); return [x + rr(-.9, .9), z + rr(-.7, .7)]; }, 1.5, 2.6, .5, true);
}
