// 参天古树：盘绕的主干与板根、枝干、层叠树冠、垂藤；岛边的小树与灌木
import * as THREE from 'three';
import { Batch, Tri, toon, depthMat, mat4, rr, rnd, pick, clamp, smooth, canvasTex, noise2 } from './core.js';
import { TR, soft, ground, stream, inside, FOOT } from './land.js';
const C = s => new THREE.Color(s), V = (x, y, z) => new THREE.Vector3(x, y, z);
const leafTex = canvasTex(256, 256, x => { for (let i = 0; i < 78; i++) { const f = i / 78, a = i * 2.4, r = 98 * Math.sqrt(1 - f), s = rr(15, 25), v = Math.round(rr(200, 255)); x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(a + rr(-.9, .9)); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * .72, s, 0); x.quadraticCurveTo(0, s * .72, -s, 0); x.fill(); x.restore(); } });
function layer(scene, blobs, { size, density, cols, top, sway, r0, r1, cast, trans }) {
  const P = []; for (const b of blobs) { const n = Math.max(10, Math.round(density * b.r * b.r / (b.s * b.s))); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + b.x * 3, v = [q * Math.cos(a), y, q * Math.sin(a)], r = b.r * rr(r0, r1), p = [b.x + v[0] * r, b.y + v[1] * r * b.sy, b.z + v[2] * r]; if (blobs.some(o => o !== b && o.t === b.t && (p[0] - o.x) ** 2 + ((p[1] - o.y) / o.sy) ** 2 + (p[2] - o.z) ** 2 < (o.r * .78) ** 2)) continue; P.push([p, v, b]); } }
  const m = toon({ map: leafTex, alphaTest: .42 }, { leaf: sway, rim: .3, ...(trans && { trans }) }); m.shadowSide = THREE.DoubleSide; const g = new THREE.PlaneGeometry(1, 1), I = new THREE.InstancedMesh(g, m, P.length), N = new Float32Array(P.length * 3), Ro = new Float32Array(P.length), c = C('#fff'), c2 = C(top), warm = C('#d9dc6a');
  P.forEach(([p, n, b], i) => { I.setMatrixAt(i, mat4(p[0], p[1], p[2], 0, 0, 0, size * b.s * rr(.75, 1.3))); N.set(n, i * 3); Ro[i] = rr(0, 6.28); I.setColorAt(i, c.set(pick(cols)).lerp(c2, clamp(n[1] * .6 + .12 + rr(-.2, .2))).lerp(warm, b.w || 0)); }); g.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 3)); g.setAttribute('aRot', new THREE.InstancedBufferAttribute(Ro, 1));
  if (cast) I.customDepthMaterial = depthMat({ map: leafTex, alphaTest: .42 }, { leaf: sway }); I.castShadow = !!cast; I.receiveShadow = true; I.frustumCulled = false; scene.add(I);
}
/** 沿曲线生成有树皮棱纹的枝干；R 为沿程半径函数 */
export function limb(b, P, R, col, seg = 14, rad = 10, ridge = .12) {
  const cv = new THREE.CatmullRomCurve3(P.map(p => p.isVector3 ? p : V(...p))), g = new THREE.TubeGeometry(cv, seg, 1, rad), p = g.attributes.position; for (let i = 0; i <= seg; i++) { const t = i / seg, o = cv.getPointAt(t), r = R(t); for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j, a = j / rad * 6.2832, f = r * (1 + ridge * Math.sin(a * 3 + i * .35 + P.length) + ridge * .6 * Math.sin(a * 5 - i * .6)); p.setXYZ(k, o.x + (p.getX(k) - o.x) * f, o.y + (p.getY(k) - o.y) * f, o.z + (p.getZ(k) - o.z) * f); } } g.computeVertexNormals(); b.add(g, col); return cv;
}
const bark = moss => soft((x, y, z) => { const n = noise2(x * 3.2 + z * 2.7, y * .8 + 5), c = C('#8a7054').lerp(C(n > .5 ? '#b0946e' : '#675240'), Math.abs(n - .5) * 1.7), k = noise2(x * 1.5 + 20, z * 1.5 + y * .75), h = smooth(6.5, .4, y); c.lerp(C('#6f9a49').lerp(C('#9abf5c'), n), .85 * smooth(.66 - moss, .84 - moss, k + h * .34)); return c; });

export function buildTree(scene, low) {
  const q = low ? .6 : 1, X = TR.x, Z = TR.z, b = new Batch(), G0 = ground(X, Z);
  // 主干核心
  limb(b, [[X, G0 - .6, Z], [X + .1, 3, Z], [X - .15, 6.4, Z - .1], [X + .1, 9.4, Z], [X, 12.4, Z - .1]], t => 1.62 - .95 * t + .8 * Math.pow(1 - t, 9), bark(0), 26, 16, .09);
  // 缠绕而上的粗藤状树干：从远处的板根出发，盘上主干，再舒展成枝
  const B = [[.35, 5.6, 12.3], [1.25, 4.6, 13.2], [2.2, 5.2, 11.8], [3.0, 5.7, 12.6], [3.85, 4.9, 11.7], [4.65, 5.1, 12.9], [5.5, 5.0, 11.9], [5.95, 3.4, 14.2]], ends = [];
  B.forEach(([a, R, H], i) => { const P = [], at = (r, an, y) => V(X + Math.cos(an) * r, y, Z + Math.sin(an) * r), L = i % 2 ? 3.7 : 4.6; for (const [r, d] of [[L, -.3], [L * .72, -.12], [2.25, .02]]) { const an = a + d, p = at(r, an, 0); p.y = ground(p.x, p.z) + (r > 3.4 ? -.14 : r > 2.4 ? .14 : .55); P.push(p); } P.push(at(1.5, a + .15, 2.1), at(1.18, a + .42, 4.6), at(1.02, a + .72, 7.1), at(1.25, a + .86, 9.1), at(R * .55, a + .9, H * .87), at(R, a + .98, H)); limb(b, P, t => t < .16 ? .13 + t * 2.4 : t < .55 ? .52 - (t - .16) * .22 : Math.max(.09, .435 - (t - .55) * .78), bark(.03), 40, 10); ends.push(P[8]);
    const f = P[7], e = P[8]; for (const s of [-1, 1]) { const an = Math.atan2(e.z - Z, e.x - X) + s * .55; limb(b, [f, [X + Math.cos(an) * R * .82, H * .93, Z + Math.sin(an) * R * .82], [X + Math.cos(an) * R * 1.05, H + .5, Z + Math.sin(an) * R * 1.05]], t => .17 - t * .12, bark(-.1), 7, 7); } });
  // 地表的细根
  for (let i = 0; i < 17; i++) { const a = i * .37 + rr(-.1, .1), L = rr(3.4, 5.6), P = []; for (let k = 0; k <= 5; k++) { const r = 1.7 + (L - 1.7) * k / 5, an = a + .22 * Math.sin(k * 1.3 + i), x = X + Math.cos(an) * r, z = Z + Math.sin(an) * r; if (k > 1 && (stream(x, z)[0] < 1.5 || Math.hypot(x - FOOT.x, z - FOOT.z) < .7)) break; P.push(V(x, ground(x, z) + (k === 5 ? -.12 : .05 + .1 * Math.sin(k * 2 + i)), z)); } if (P.length > 2) { P[P.length - 1].y -= .12; limb(b, P, t => .25 - t * .18, bark(.08), 12, 7); } }
  // 树屋下方的承重枝
  // 树洞
  { const g = new THREE.SphereGeometry(1, 14, 10); b.add(g, '#33261f', mat4(X - 1.32, 2.55, Z + .82, 0, -1.02, 0, .34, .52, .12)); b.torus(.42, .1, X - 1.36, 2.55, Z + .86, '#8c6c50', 0, -1.02); }
  // ---------- 树冠 ----------
  const blobs = [], bl = (x, y, z, r, o = {}) => blobs.push({ x: X + x, y, z: Z + z, r, sy: .8, t: 0, s: 1, w: rr(0, .16), ...o });
  ends.forEach((e, i) => bl(e.x - X, e.y + .5, e.z - Z, i === 7 ? 1.9 : rr(2, 2.4)));
  for (let i = 0; i < 9; i++) { const a = i * .698 + .3; bl(Math.cos(a) * 6.3, 12.4 + (i % 3) * .55 - (i % 2) * .5, Math.sin(a) * 5.9, rr(1.45, 1.95)); } for (let i = 0; i < 7; i++) { const a = i * .9 + .1; bl(Math.cos(a) * 3.5, 14.3 + (i % 2) * .5, Math.sin(a) * 3.4, rr(1.9, 2.3)); } bl(0, 15.9, 0, 2.3); bl(1.9, 15.6, -.8, 1.6); bl(-1.8, 15.7, .5, 1.6);
  for (const [x, y, z, r] of [[-6.9, 10.6, .4, 1.3], [-5.8, 10.3, -2.8, 1.35], [6.6, 10.9, -1.6, 1.3], [1.4, 10.2, -6, 1.4], [-3.4, 10.4, 4.6, 1.05]]) bl(x, y, z, r, { s: .85 });
  // 小树与灌木
  [[-9.2, -4.6, 1, 4.6], [8.9, -6.1, .9, 4.2], [10.4, .9, .72, 3.4], [-10.6, 3.4, .62, 2.9]].forEach(([x, z, s, h], t) => { if (!inside(x, z, .4)) { x *= .92; z *= .92; } const y = ground(x, z), P = [[x, y - .2, z], [x + .15 * s, y + h * .35, z + .05], [x - .1 * s, y + h * .7, z], [x + .05, y + h, z]]; limb(b, P, k => (.17 - k * .1) * s, (a, yy, c) => noise2(a * 5, yy * 5) > .66 ? C('#6f5d4e') : C('#b9a68a'), 9, 8, .05); for (const [a, u, r] of [[0, 1.05, 1.15], [.9, .86, .85], [2.9, .82, .9], [4.7, .8, .85], [1.8, .66, .6]]) blobs.push({ x: x + Math.cos(a) * r * .8 * s * (u < 1), y: y + h * u, z: z + Math.sin(a) * r * .8 * s * (u < 1), r: r * s, sy: .85, t: 10 + t, s: .7, w: rr(.1, .35) }); });
  let n = 0; for (const [x, z, r] of [[-7.6, -5.8, .8], [-11, -1.8, .6], [2.3, -8.6, .75], [9.6, -3.4, .6], [11.3, 2.2, .45], [-6.8, -7.2, .6], [8.9, 6.6, .5], [-10.4, 6, .45], [.6, 8.6, .42], [-.4, -8.9, .7], [4.1, -3.3, .5]]) { if (!inside(x, z, .2)) continue; const y = ground(x, z); n++; for (const [a, c, k] of [[0, 0, 1], [r * .95, r * .2, .7], [-r * .8, r * .35, .66]]) blobs.push({ x: x + a, y: y + r * k * .5, z: z + c, r: r * k, sy: .82, t: 30 + n, s: .55, w: rr(0, .12) }); }
  layer(scene, blobs, { size: 1.12, density: 14 * q, cols: ['#3c8f49', '#479c4d', '#358447'], top: '#62b353', sway: .16, r0: .74, r1: .9 });
  layer(scene, blobs, { size: .92, density: 21 * q, cols: ['#6cbd50', '#84cb56', '#5cb04e', '#9dd65c'], top: '#d3ee7c', sway: .22, trans: .34, r0: .93, r1: 1.1, cast: true });
  { const k = new Batch(); for (const o of blobs) k.add(new THREE.IcosahedronGeometry(o.r * .74, 1), '#38803f', mat4(o.x, o.y, o.z, 0, 0, 0, 1, o.sy, 1)); scene.add(k.build({ outline: false, cast: false, receive: false })); }
  // ---------- 垂藤 ----------
  { const T = new Tri(), g0 = C('#8fae78'), g1 = C('#ffffff'); for (const a of [0, 1.57]) T.quad([Math.cos(a) * -.012, 0, Math.sin(a) * -.012], [Math.cos(a) * .012, 0, Math.sin(a) * .012], [Math.cos(a) * .008, -1, Math.sin(a) * .008], [Math.cos(a) * -.008, -1, Math.sin(a) * -.008], [0, .3, 1], undefined, undefined, undefined, g0); for (let i = 0; i < 26; i++) { const y = -i / 26, a = i * 2.4, r = .11 * (1 - i / 40), p = (u, s, d) => [Math.cos(a + u) * r * s, y - d, Math.sin(a + u) * r * s]; T.quad([0, y, 0], p(-.5, .7, .02), p(0, 1.25, .055), p(.5, .7, .02), [Math.cos(a) * .4, .8, Math.sin(a) * .4], undefined, undefined, undefined, g1); }
    const n2 = low ? 26 : 46, I = new THREE.InstancedMesh(T.geo(), toon({ vertexColors: true, side: THREE.DoubleSide }, { hang: .1, soft: 1, rim: 0 }), n2), c = C('#fff'); let i = 0; while (i < n2) { const o = blobs[Math.floor(rnd() * 24)], a = rr(0, 6.28), x = o.x + Math.cos(a) * o.r * .75, z = o.z + Math.sin(a) * o.r * .75; if (o.t || (x > -4 && x < 3.6 && z > -.6)) { if (rnd() < .98) continue; } const L = rr(1.3, 3.8); I.setMatrixAt(i, mat4(x, o.y - o.r * .45, z, 0, rr(0, 6), 0, 1.25, L, 1.25)); I.setColorAt(i++, c.set(pick(['#5da24c', '#7dbb55', '#4a9148']))); } I.castShadow = true; I.frustumCulled = false; scene.add(I); }
  scene.add(b.build());
  return blobs.filter(o => o.t === 0);
}
