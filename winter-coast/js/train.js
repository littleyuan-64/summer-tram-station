// 两节编组的复古沿海电车：每往返一趟换一次涂装（红白 / 蓝白）
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Batch, Tri, toon, canvasTex, textTex, JP, panel, glow, glows, mat4 } from './core.js';
import { track } from './track.js';

const CREAM = '#fff6e2', DARK = '#5b4a44', ROOF = '#a9b9b4';
const HL = 5, HW = 1.2, CX = 4.2; // 半长、半宽、端部弧起点
const cap = (sgn, a0 = -90, a1 = 90, inset = 0, n = 14) => { const o = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); o.push([sgn * (CX - inset * .3 + (HL - CX - inset * .7) * Math.pow(Math.abs(c), .62)), Math.sign(s) * (HW - inset) * Math.pow(Math.abs(s), .55)]); } return o; };
function wall(poly, y0, y1, t = .07) { // 沿折线拉出带厚度的墙
  const T = new Tri(), n = poly.length, sn = []; for (let i = 0; i < n - 1; i++) { let x = poly[i + 1][1] - poly[i][1], z = -(poly[i + 1][0] - poly[i][0]); const l = Math.hypot(x, z) || 1; x /= l; z /= l; if (x * (poly[i][0] + poly[i + 1][0]) * .15 + z * (poly[i][1] + poly[i + 1][1]) < 0) { x = -x; z = -z; } sn.push([x, z]); }
  const vn = poly.map((_, i) => { const a = sn[Math.max(0, i - 1)], b = sn[Math.min(n - 2, i)], x = a[0] + b[0], z = a[1] + b[1], l = Math.hypot(x, z); return [x / l, 0, z / l]; }), I = poly.map((p, i) => [p[0] - vn[i][0] * t, p[1] - vn[i][2] * t]);
  for (let i = 0; i < n - 1; i++) { const [a, b, c, d] = [poly[i], poly[i + 1], I[i], I[i + 1]], q = vn[i], r = vn[i + 1], ng = v => [-v[0], 0, -v[2]]; T.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], q, r, r, q); T.quad([c[0], y0, c[1]], [d[0], y0, d[1]], [d[0], y1, d[1]], [c[0], y1, c[1]], ng(q), ng(r), ng(r), ng(q)); T.quad([a[0], y1, a[1]], [b[0], y1, b[1]], [d[0], y1, d[1]], [c[0], y1, c[1]], [0, 1, 0]); T.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [d[0], y0, d[1]], [c[0], y0, c[1]], [0, -1, 0]); }
  for (const [i, s] of [[0, -1], [n - 1, 1]]) { const j = i ? n - 2 : 1, x = poly[i][0] - poly[j][0], z = poly[i][1] - poly[j][1], l = Math.hypot(x, z); T.quad([poly[i][0], y0, poly[i][1]], [I[i][0], y0, I[i][1]], [I[i][0], y1, I[i][1]], [poly[i][0], y1, poly[i][1]], [x / l, 0, z / l]); }
  return T.geo();
}
const plan = i => [...cap(1, -90, 90, i), ...cap(-1, 90, -90, i)];
function loft(L) { // [高度, 内缩]
  const pos = [], idx = [], n = plan(0).length; for (const [y, i] of L) for (const p of plan(i)) pos.push(p[0], y, p[1]); for (let r = 0; r < L.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); }
  const top = pos.length / 3; pos.push(0, L[L.length - 1][0] + .01, 0); for (let i = 0; i < n; i++) idx.push((L.length - 1) * n + i, top, (L.length - 1) * n + (i + 1) % n);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(top) < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; g.computeVertexNormals(); } return g;
}

export const LIVERY = { red: '#dd5a45', blue: '#3f7fb4' };
export function buildTrain(scene, lamps) {
  const T = new THREE.Group(), b = new Batch(), lv = new Batch(), paint = toon({ vertexColors: true, color: LIVERY.red }, { gloss: .0 });
  const D = 2.95, DW = .56, yF = .78, y1 = 1.62, y2 = 2.56, y3 = 2.9; // 门位置、地板、窗下沿、窗上沿、檐口
  const spans = [[-CX, -D - DW], [-D + DW, D - DW], [D + DW, CX]];
  for (const z of [HW, -HW]) for (const [a, c] of spans) { lv.add(wall([[a, z], [c, z]], .5, 1.36), '#ffffff'); lv.add(wall([[a, z], [c, z]], 1.36, 1.46, .075), '#fffdf4'); b.add(wall([[a, z], [c, z]], 1.46, y1), '#ffffff'); }
  for (const s of [1, -1]) { lv.add(wall(cap(s), .5, 1.36), '#ffffff'); lv.add(wall(cap(s), 1.36, 1.46), '#fffdf4'); b.add(wall(cap(s), 1.46, y1), '#ffffff');
    for (const [a, c] of [[-90, -66], [-31, -24], [24, 31], [66, 90]]) b.add(wall(cap(s, a, c, 0, 5), y1, y2), CREAM); }
  // 窗间柱
  const wins = []; for (const z of [HW, -HW]) { for (const [a, c] of [[-CX, -4.08], [-3.6, -D - DW], [D + DW, 3.6], [4.08, CX]]) b.add(wall([[a, z], [c, z]], y1, y2), CREAM); const L = (D - DW) * 2, n = 5, w = L / n; for (let i = 0; i <= n; i++) { const x = -L / 2 + i * w; b.add(wall([[Math.max(-L / 2, x - .06), z], [Math.min(L / 2, x + .06), z]], y1, y2), CREAM); if (i < n) { wins.push([x + w / 2, z, w - .12]); b.box(w - .12, .035, .03, x + w / 2, 2.12, z * .985, '#d8c6a2'); } } }
  b.add(wall([...cap(1), ...cap(-1, 90, -90), cap(1)[0]], y2, y3), CREAM);
  b.add(loft([[y3 - .02, -.06], [y3 + .06, -.06], [y3 + .19, .12], [y3 + .28, .42], [y3 + .31, .8]]), ROOF);
  b.add(loft([[.42, .1], [yF, .08]]), DARK); b.add(loft([[yF, .08], [yF + .02, .08]]), '#b98a62');
  b.add(new THREE.BoxGeometry(HL * 1.9, .03, HW * 1.85), '#fff6df', mat4(0, y3 - .03, 0));
  // 座椅与吊环
  for (const s of [-1, 1]) { b.add(new RoundedBoxGeometry((D - DW) * 2 - .2, .16, .46, 2, .06), '#3f8f7b', mat4(0, yF + .42, s * .88)); b.add(new RoundedBoxGeometry((D - DW) * 2 - .2, .42, .12, 2, .05), '#4aa28b', mat4(0, yF + .68, s * 1.06)); b.box((D - DW) * 2 - .3, .34, .36, 0, yF + .17, s * .9, '#c79a6c'); b.rod([-4, 2.6, s * .55], [4, 2.6, s * .55], .018, '#d9dcdc'); for (let x = -2; x <= 2.01; x += .5) { b.rod([x, 2.6, s * .55], [x, 2.36, s * .55], .012, '#f4ead2', 4); b.torus(.06, .013, x, 2.3, s * .55, '#fffaf0', 0, Math.PI / 2, 0, 6.3, 12); } for (const x of [-D + DW + .05, D - DW - .05]) b.rod([x, yF, s * .66], [x, y3, s * .66], .02, '#e3e6e6'); }
  for (const s of [-1, 1]) { b.box(.4, .8, .9, s * 4.45, yF + .4, .2 * s, '#7c8f86'); b.box(.06, 1.75, .06, s * 3.75, yF + .9, .5, '#d8c6a2'); }
  // 车顶设备与集电弓
  const ry = y3 + .3; for (const x of [-3.4, -2.1, 3.5]) b.add(new RoundedBoxGeometry(.75, .2, .62, 2, .07), '#c3cfca', mat4(x, ry + .08, 0)); b.add(new RoundedBoxGeometry(1.7, .3, 1.25, 2, .1), '#d6dedb', mat4(2, ry + .12, 0)); for (let i = 0; i < 6; i++) b.box(.08, .02, .95, 1.4 + i * .24, ry + .275, 0, '#93a39e');
  for (const s of [-.75, .75]) b.box(8.6, .05, .1, 0, ry - .06, s, '#8fa09a');
  const PT = 5.02 - .02, px = -.35; for (const x of [-.5, .5]) for (const z of [-.42, .42]) b.cyl(.05, .06, .16, px + x, ry + .06, z, '#fff', 8); for (const z of [-.42, .42]) b.rod([px - .55, ry + .16, z], [px + .55, ry + .16, z], .025, '#6b5a55'); 
  const mid = (ry + PT) / 2 + .05; for (const z of [-1, 1]) { for (const s of [-1, 1]) { b.rod([px + s * .22, ry + .18, z * .4], [px + s * .86, mid, z * .34], .022, '#6b5a55'); b.rod([px + s * .86, mid, z * .34], [px + s * .08, PT - .06, z * .3], .017, '#6b5a55'); } } for (const s of [-1, 1]) { b.rod([px + s * .86, mid, -.34], [px + s * .86, mid, .34], .017, '#6b5a55'); b.rod([px + s * .1, PT - .03, -.62], [px + s * .1, PT - .03, .62], .025, '#a86d4a'); for (const z of [-1, 1]) b.rod([px + s * .1, PT - .03, z * .62], [px + s * .1, PT - .14, z * .8], .02, '#a86d4a'); }
  // 走行部
  b.box(8.6, .14, 1.5, 0, .47, 0, DARK); for (const s of [-1, 1]) { b.box(2.1, .16, 1.62, s * 3, .34, 0, '#6b5a55'); for (const z of [-.82, .82]) { b.box(2.2, .13, .09, s * 3, .33, z, '#7b6a63'); for (const x of [-.7, .7]) b.box(.24, .22, .12, s * 3 + x, .3, z, '#53443f'); for (const x of [-.2, .2]) b.cyl(.07, .07, .2, s * 3 + x, .3, z, '#a89a90', 8); } }
  b.box(1.7, .34, .5, -.7, .3, .75, '#7b6a63'); b.box(1.1, .3, .5, .9, .3, .75, '#6b5a55'); b.box(1.9, .34, .5, 0, .3, -.75, '#7b6a63');
  for (const s of [-1, 1]) { b.add(wall(cap(s, -62, 62, -.02, 10).map(p => [p[0] + s * .05, p[1]]), .22, .5, .05), '#8fa09a'); b.box(.42, .13, .16, s * 5.18, .5, 0, '#53443f'); b.box(.12, .22, .26, s * 5.38, .5, 0, '#53443f'); b.cyl(.17, .19, .1, s * 5.02, 1.13, 0, '#fffdf4', 20, 0, 0, Math.PI / 2); for (const z of [-.72, .72]) b.cyl(.075, .085, .07, s * 4.93, .82, z, '#fffdf4', 14, 0, 0, Math.PI / 2); b.rod([s * 5.03, 1.68, -.12], [s * 5.03, 2.1, .2], .01, '#4a4442', 4); b.box(.06, .3, 1.1, s * 5.01, 2.74, 0, '#4a4442'); }
  for (const s of [-1, 1]) for (const z of [-1, 1]) for (const x of [.72, -.72]) b.rod([s * D + x * .86, 1, z * 1.235], [s * D + x * .86, 1.9, z * 1.235], .016, '#e3e6e6', 5);
  T.add(b.build(), lv.build({ mat: paint }));
  // 车窗玻璃
  const gl = new THREE.MeshBasicMaterial({ color: '#cdeef5', transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }); lamps.glass = gl; const gt = [];
  for (const [x, z, w] of wins) { const m = new THREE.PlaneGeometry(w, y2 - y1); m.translate(x, (y1 + y2) / 2, z * .975); gt.push(m); } for (const s of [-1, 1]) for (const z of [-1, 1]) { const m = new THREE.PlaneGeometry(.48, y2 - y1); m.translate(s * 3.84, (y1 + y2) / 2, z * HW * .975); gt.push(m); }
  for (const m of gt) T.add(new THREE.Mesh(m, gl)); for (const s of [-1, 1]) { const g = wall(cap(s, -66, 66, .03, 14), y1, y2, .005); T.add(new THREE.Mesh(g, gl)); }
  // 斜向反光笔触
  { const t = new Tri(); for (const [x, z, w] of wins) if (z > 0) for (const [o, k] of [[-.12, .1], [.08, .04]]) t.quad([x + o - .1, y1 + .02, z * .99], [x + o - .1 + k, y1 + .02, z * .99], [x + o + .16 + k, y2 - .02, z * .99], [x + o + .16, y2 - .02, z * .99], [0, 0, 1]); T.add(new THREE.Mesh(t.geo(), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false }))); }
  // 车门
  for (const s of [-1, 1]) for (const z of [-1, 1]) for (const k of [-1, 1]) { const d = new Batch(), dl = new Batch(), w = DW - .01; dl.box(w, .86, .05, 0, .43, 0, '#ffffff'); d.box(w, .1, .055, 0, .63, 0, '#fffdf4'); d.box(w, .3, .05, 0, y2 - yF + .13, 0, CREAM); for (const q of [-1, 1]) d.box(.1, 1.78, .05, q * (w / 2 - .05), 1.05, 0, q === k ? CREAM : CREAM); const g = d.build(); g.add(dl.build({ mat: paint })); const m = new THREE.Mesh(new THREE.PlaneGeometry(w - .2, y2 - y1), gl); m.position.y = (y1 + y2) / 2 - yF; g.add(m); g.position.set(s * D + k * DW / 2, yF, z * (HW - .05)); T.add(g); }
  // 文字
  const sign = (w, h, f) => { const t = canvasTex(w, h, f); textTex.push(t); return t; };
  const dest = sign(384, 104, (x, W, H) => { x.fillStyle = '#fffbe8'; x.fillRect(0, 0, W, H); x.fillStyle = '#2f7fb0'; x.fillRect(0, 0, 74, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `400 44px ${JP}`; x.fillText('海', 37, 70); x.fillStyle = '#2d3a44'; x.font = `400 50px ${JP}`; x.fillText('しおかぜ', 232, 72); });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, .26), new THREE.MeshBasicMaterial({ map: dest })); m.position.set(s * 5.045, 2.74, 0); m.rotation.y = s * Math.PI / 2; T.add(m); lamps.dest.push(m.material); }
  const num = sign(256, 96, (x, W, H) => { x.fillStyle = '#fffdf4'; x.font = `400 66px ${JP}`; x.textAlign = 'center'; x.fillText('海 305', W / 2, 74); }); for (const s of [-1, 1]) { T.add(panel(.8, .3, num, 0, 1.02, s * 1.212, s > 0 ? 0 : Math.PI, { transparent: true })); }
  // 海浪徽章
  const deco = canvasTex(192, 192, (x) => { x.translate(96, 96); x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(0, 0, 90, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(0, 0, 80, 0, 7); x.clip(); x.fillStyle = '#bfe2ee'; x.fillRect(-90, -90, 180, 180); x.fillStyle = '#f7cf5e'; x.beginPath(); x.arc(24, -26, 24, 0, 7); x.fill(); for (const [y, c] of [[4, '#7fbcd8'], [28, '#3f86b8'], [54, '#2b6596']]) { x.fillStyle = c; x.beginPath(); x.moveTo(-90, 90); x.lineTo(-90, y); for (let i = 0; i < 6; i++) x.quadraticCurveTo(-75 + i * 36, y - 24, -54 + i * 36, y); x.lineTo(110, 90); x.fill(); } x.restore(); }); for (const s of [-1, 1]) for (const [x, w] of [[1.6, .5], [-1.6, .5]]) T.add(panel(w, w, deco, x, .92, s * 1.213, s > 0 ? 0 : Math.PI, { transparent: true, alphaTest: .4 }));
  // 灯：外侧端是前照灯，内侧端是连结面
  lamps.bulb(T, 5.08, 1.13, 0, .13, .35); const head = glow(3.2, '#ffe9b8', 5.25, 1.13, 0, .95); T.add(head); for (const z of [-.72, .72]) { lamps.bulb(T, 4.985, .82, z, .06, .4); }
  for (const x of [-2.6, 0, 2.6]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, .03, .18), lamps.mat); m.position.set(x, y3 - .06, 0); T.add(m); }
  // 车轮
  const wheels = []; for (const x of [-3.7, -2.3, 2.3, 3.7]) { const w = new Batch(); for (const z of [-.56, .56]) { w.cyl(.3, .3, .1, 0, 0, z, '#8b7d76', 20, Math.PI / 2); w.cyl(.2, .2, .13, 0, 0, z, '#5b4a44', 16, Math.PI / 2); for (let i = 0; i < 5; i++) w.box(.05, .34, .145, 0, 0, z, '#a89a90', 0, 0, i * .63); } const g = w.build(); g.position.set(x, .3, 0); g.name = 'wheel'; T.add(g); }

  // 第二节：几何共用，掉头挂在后面，中间用风挡相连
  const make = (g, k) => { const h = new THREE.Group(); h.rotation.order = 'YZX'; g.rotation.y = k ? Math.PI : 0; h.add(g); scene.add(h); return h; }, T2 = T.clone(true), cars = [make(T, 0), make(T2, 1)], wh = cars.map(c => { const o = []; c.traverse(m => m.name === 'wheel' && o.push(m)); return o; });
  { const g = new Batch(); for (let i = 0; i < 5; i++) g.box(.08, 1.75, 1, -5.12 - i * .1, 1.7, 0, i % 2 ? '#5d6469' : '#7a8288'); cars[0].add(g.build()); }
  T2.traverse(o => { if (o.isSprite) { const i = glows.findIndex(g => g === head); glows.push(o); o.userData.k = glows[i].userData.k; o.material = o.material.clone(); } });
  const A = new THREE.Vector3(), B = new THREE.Vector3(); let last = 0;
  return { cars, paint, heads: [head, glows[glows.length - 1]], set(s, bob, scale, showAll) {
    cars.forEach((T, i) => { const c = s + (i ? -5.4 : 5.4) * scale; track.at(c - 3 * scale, A); track.at(c + 3 * scale, B); T.position.addVectors(A, B).multiplyScalar(.5); T.position.y += bob * (i ? -1 : 1); T.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x); T.rotation.z = Math.atan2(B.y - A.y, Math.max(6 * scale, .01)); T.scale.setScalar(scale); T.visible = (showAll || c > -17.6) && scale > .03; for (const w of wh[i]) w.rotation.z -= (s - last) / .3 * (i ? -1 : 1); }); last = s;
  } };
}
