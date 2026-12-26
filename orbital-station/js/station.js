// 轨道空间站：桁架、舱段、观察窗、太阳翼、散热板、雷达、机械臂与航天员。前进方向 +z，地球在 −y
import * as THREE from 'three';
import { Batch, hull, dark, foil, solar, skin, rr, canvasTex, mat4 } from './core.js';

const skinCloth = skin({ roughness: .85, metalness: 0 }, { tex: .12, bump: .02 }), foilVisor = skin({ roughness: .12, metalness: .95 }, { tex: 0, refl: 2 });
const V = (...a) => new THREE.Vector3(...a), W = '#e9ebee', S = '#b9bec6', G = '#6e747d', D = '#2b2f36', AU = '#c98a35', PI = Math.PI;
export const PORT = V(0, 0, 8.55), CUP = V(-3.1, -1.02, -.8), TY = 2.05;

export function buildStation(scene) {
  const G0 = new THREE.Group(); scene.add(G0); const w = new Batch(), d = new Batch(), au = new Batch(), win = new Batch(), lamps = [];
  // 舱段：p 沿轴向的 [位置, 半径] 轮廓；ax 为 'z' 或 'x'
  const seg = 40, at = (ax, x, y, z) => ax === 'z' ? mat4(x, y, z, PI / 2) : mat4(x, y, z, 0, 0, -PI / 2);
  const shell = (ax, o, p, c = W, b = w) => { const g = new THREE.LatheGeometry(p.map(([t, r]) => new THREE.Vector2(r, t)), seg), L = p[p.length - 1][0] - p[0][0]; b.add(g, c, at(ax, ...o), PI * 2 * p[1][1], L); };
  const pt = (ax, o, t, r, a) => ax === 'z' ? [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r, o[2] + t] : [o[0] + t, o[1] + Math.sin(a) * r, o[2] + Math.cos(a) * r];
  const rail = (ax, o, t0, t1, r, a) => { const q = r + .07; d.rod(pt(ax, o, t0, q, a), pt(ax, o, t1, q, a), .014, '#d7b04a', 5); for (let t = t0; t <= t1 + .01; t += (t1 - t0) / Math.max(2, Math.round((t1 - t0) / .55))) d.rod(pt(ax, o, t, r - .02, a), pt(ax, o, t, q, a), .012, '#c8a244', 4); };
  const ring = (ax, o, t, r, h = .09, c = S) => (ax === 'z' ? d.cyl(r, r, h, o[0], o[1], o[2] + t, c, seg, PI / 2) : d.cyl(r, r, h, o[0] + t, o[1], o[2], c, seg, 0, 0, PI / 2));
  const greeble = (ax, o, t0, t1, r, n) => { for (let i = 0; i < n; i++) { const a = rr(0, 6.28), t = rr(t0 + .2, t1 - .2), p = pt(ax, o, t, r + .02, a), s = rr(.10, .30), h = rr(.05, .13), b = i % 4 === 0 ? d : w, c = i % 4 === 0 ? G : i % 7 === 0 ? AU : W; ax === 'z' ? b.box(s, h, s * rr(.8, 2.2), ...p, c, 0, 0, a - PI / 2) : b.box(s * rr(.8, 2.2), h, s, ...p, c, PI / 2 - a); } };
  const pane = (ax, o, t, r, a, R = .15) => { const p = pt(ax, o, t, r + .035, a), g = new THREE.CylinderGeometry(R, R, .04, 20), f = new THREE.TorusGeometry(R + .015, .035, 7, 24), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), ax === 'z' ? V(Math.cos(a), Math.sin(a), 0) : V(0, Math.sin(a), Math.cos(a))), m = new THREE.Matrix4().compose(V(...p), q, V(1, 1, 1)); win.add(g, '#ffd9a0', m, .1); d.add(f, S, m.clone().multiply(new THREE.Matrix4().makeRotationX(PI / 2))); };
  const module = (ax, o, L, r, { n = 14, rails = 4, bands = 2, cone = .32 } = {}) => {
    shell(ax, o, [[0, .62], [cone, r * .985], [cone + .02, r], [L - cone - .02, r], [L - cone, r * .985], [L, .62]]); ring(ax, o, 0, .70, .12); ring(ax, o, L, .70, .12); ring(ax, o, cone, r + .025, .06); ring(ax, o, L - cone, r + .025, .06); for (let i = 1; i <= bands; i++) ring(ax, o, cone + (L - cone * 2) * i / (bands + 1), r + .018, .035, W);
    for (let i = 0; i < rails; i++) { const a = PI / 4 + i * PI / 2 * (4 / rails); rail(ax, o, cone + .15, L - cone - .15, r, a); } greeble(ax, o, cone, L - cone, r, n); };

  // ---------- 主舱列 ----------
  module('z', [0, 0, 4.7], 2.6, 1.05, { n: 16 }); module('z', [0, 0, .55], 4.0, 1.05, { n: 26, bands: 3 }); module('z', [0, 0, -2.0], 2.4, 1.05, { n: 12 });
  shell('z', [0, 0, 7.3], [[0, .80], [.10, .82], [.75, .60], [.98, .60]], '#4a4f58', d); ring('z', [0, 0, 7.3], .98, .66, .10); ring('z', [0, 0, 7.3], 1.13, .57, .20, '#8d939c'); // 对接适配器
  for (let i = 0; i < 3; i++) { const a = PI / 2 + i * PI * 2 / 3; d.box(.20, .05, .34, Math.cos(a) * .50, Math.sin(a) * .50, 8.60, '#c9ced6', .25, 0, a - PI / 2); } d.cyl(.43, .43, .06, 0, 0, 8.36, '#15171b', 28, PI / 2); d.box(.05, .30, .02, 0, 0, 8.40, '#e8e8e8'); d.box(.30, .05, .02, 0, 0, 8.40, '#e8e8e8');
  shell('z', [0, 0, -6.4], [[0, .55], [.4, .98], [.42, 1.0], [2.9, 1.0], [2.95, .80], [3.8, .80], [4.3, .60]], '#dcd9d0'); ring('z', [0, 0, -6.4], 2.92, 1.04, .08); greeble('z', [0, 0, -6.4], .4, 2.9, 1.0, 18); for (const a of [.8, 2.35, 3.9, 5.5]) rail('z', [0, 0, -6.4], .6, 2.7, 1.0, a);
  shell('z', [0, 0, -11.2], [[0, .70], [.3, 1.02], [2.2, 1.02], [2.6, .74], [4.1, .74], [4.4, .95], [4.8, .60]], '#d9d6cc'); greeble('z', [0, 0, -11.2], .3, 2.2, 1.02, 16); ring('z', [0, 0, -11.2], .1, .95, .2, G); ring('z', [0, 0, -11.2], 2.2, 1.05, .07); d.cyl(.30, .46, .5, 0, .3, -11.4, D, 20, -PI / 2, 0, 0, true); d.cyl(.30, .46, .5, 0, -.35, -11.4, D, 20, -PI / 2, 0, 0, true);
  for (const s of [-1, 1]) { d.rod([s * .9, 0, -9.9], [s * 1.6, 0, -9.9], .05, S); }
  // ---------- 侧舱 ----------
  const N2 = 5.95; module('x', [1.05, 0, N2], 3.4, 1.0, { n: 18 }); module('x', [-5.6, 0, N2], 4.55, 1.08, { n: 24, bands: 3 }); module('x', [1.05, 0, -.8], 2.5, .82, { n: 14 }); module('x', [-4.45, 0, -.8], 3.4, 1.0, { n: 14 });
  w.cyl(.98, .98, 1.7, -3.7, 1.75, N2, W, seg); d.cyl(1.0, 1.0, .08, -3.7, 1.0, N2, S, seg); d.cyl(.7, 1.0, .25, -3.7, 2.72, N2, S, seg); // 上置后勤舱
  w.box(2.5, .7, 2.0, -7.1, -.35, N2, W); d.box(2.3, .06, 1.8, -7.1, .04, N2, G); for (let i = 0; i < 5; i++) { (i % 2 ? w : au).box(.55, rr(.35, .7), .55, -7.9 + (i % 3) * .75, .32, N2 - .5 + (i > 2 ? 1 : 0), i % 2 ? W : AU); } // 暴露实验平台
  for (const [ax, o, t, r, a] of [['z', [0, 0, 4.7], 1.3, 1.05, 2.5], ['z', [0, 0, 4.7], 1.3, 1.05, .62], ['z', [0, 0, .55], 2.9, 1.05, 2.72], ['z', [0, 0, .55], 1.3, 1.05, .42], ['z', [0, 0, .55], 2.1, 1.05, -.5], ['z', [0, 0, .55], 2.1, 1.05, 3.65], ['x', [1.05, 0, N2], 2.4, 1.0, .35], ['x', [1.05, 0, N2], 1.2, 1.0, .35], ['x', [-5.6, 0, N2], .9, 1.08, .3], ['x', [-5.6, 0, N2], 1.7, 1.08, .3], ['x', [-5.6, 0, N2], 2.5, 1.08, .3], ['x', [-4.45, 0, -.8], 1.0, 1.0, .5], ['z', [0, 0, -6.4], 1.2, 1.0, 2.8], ['z', [0, 0, -6.4], 2.1, 1.0, 2.8], ['z', [0, 0, -6.4], 1.6, 1.0, .3], ['z', [0, 0, -11.2], 1.2, 1.02, 2.8], ['z', [0, 0, -11.2], .75, 1.02, .3], ['z', [0, 0, -11.2], 1.6, 1.02, .3]]) pane(ax, o, t, r, a);

  // ---------- 穹顶观察窗（朝向地球，六面斜窗 + 一面圆窗） ----------
  { const c = CUP, R0 = .80, R1 = .47, y0 = c.y - .06, y1 = c.y - .74, P = (r, y, i) => [c.x + Math.cos(i * PI / 3 + PI / 6) * r, y, c.z + Math.sin(i * PI / 3 + PI / 6) * r];
    d.cyl(.86, .86, .12, c.x, y0 + .06, c.z, S, 36, 0, 0, 0, true); d.tor(.83, .05, c.x, y0, c.z, S, PI / 2); d.cyl(.99, .86, .02, c.x, y0 + .13, c.z, '#1a1c20', 36);
    for (let i = 0; i < 6; i++) { d.rod(P(R0, y0, i), P(R1, y1, i), .040, '#7c828b', 6); d.rod(P(R0, y0 - .03, i), P(R0, y0 - .03, i + 1), .045, '#6d737c', 6); d.rod(P(R1, y1, i), P(R1, y1, i + 1), .040, '#7c828b', 6); d.rod(P(R1 + .03, y1 + .07, i), P(R1 + .03, y1 + .07, i + 1), .022, '#5b6068', 5); d.rod(P(R0 - .05, y0 - .12, i), P(R0 - .05, y0 - .12, i + 1), .022, '#5b6068', 5);
      const a = i * PI / 3 + PI / 3, x = c.x + Math.cos(a) * 1.02, z = c.z + Math.sin(a) * 1.02; w.box(.80, .05, .62, x, y0 - .13, z, W, 0, PI / 2 - a); } // 打开的防护盖
    d.tor(.33, .035, c.x, y1, c.z, '#c4c8ce', PI / 2); for (let i = 0; i < 6; i++) d.rod(P(R1, y1, i), [c.x + Math.cos(i * PI / 3 + PI / 6) * .34, y1, c.z + Math.sin(i * PI / 3 + PI / 6) * .34], .03, '#aab0b8', 5); }

  // ---------- 主桁架 ----------
  const X = 18.4, bay = 1.15, q = .52, n = 32, x0 = -n * bay / 2, c4 = [[TY - q, -q], [TY + q, -q], [TY + q, q], [TY - q, q]]; const T = new Batch();
  for (let k = 0; k < 4; k++) { const [y, z] = c4[k], [y2, z2] = c4[(k + 1) % 4]; T.rod([x0, y, z], [-x0, y, z], .045, '#cfd3d9', 6); for (let i = 0; i <= n; i++) { const x = x0 + i * bay; T.rod([x, y, z], [x, y2, z2], .030, '#bfc4cb', 5); if (i < n) { const f = (i + k) % 2; T.rod([x, f ? y : y2, f ? z : z2], [x + bay, f ? y2 : y, f ? z2 : z], .022, '#a9afb8', 5); } } }
  for (let i = 0; i < 46; i++) { const x = rr(-9.2, 9.2), k = i % 4, f = [[TY + q + .1, 0], [TY, q + .1], [TY - q - .1, 0], [TY, -q - .1]][k]; if (k === 2 && Math.abs(x) < 1.6) continue; const s = rr(.35, .95), h = rr(.12, .34), c = i % 5 === 0 ? AU : i % 3 ? W : S, b = i % 5 === 0 ? au : w; k % 2 ? b.box(s, rr(.3, .8), h, x, f[0], f[1], c) : b.box(s, h, rr(.3, .8), x, f[0], f[1], c); }
  for (const z of [-.18, .18]) d.box(17, .05, .06, 0, TY + q + .07, z, '#d8b248'); w.box(2.2, .8, .9, 0, TY - .15, 0, W); w.box(.9, 1.0, .9, 0, 1.35, 0, W); w.box(1.1, .5, 1.2, 2.6, TY + .82, 0, S);
  for (const s of [-1, 1]) { d.cyl(.86, .86, .34, s * 7.2, TY, 0, S, 32, 0, 0, PI / 2); d.cyl(.93, .93, .10, s * 7.2, TY, 0, AU, 32, 0, 0, PI / 2); }
  // 电缆：沿桁架与舱段松散弯曲
  for (let i = 0; i < 9; i++) { const x = rr(-6, 4), l = rr(2, 4.5), cu = new THREE.CatmullRomCurve3([V(x, TY + rr(-.5, .5), .58), V(x + l * .3, TY + rr(-.6, .6), .64), V(x + l * .7, TY + rr(-.6, .6), .62), V(x + l, TY + rr(-.5, .5), .57)]); d.add(new THREE.TubeGeometry(cu, 14, .022, 5), i % 2 ? '#d9d9d9' : '#3a3d44', null, 1); }

  // ---------- 散热板：手风琴式白色折板 ----------
  for (const [x, z0, s, ry] of [[-3.6, -.9, -1, 0], [-4.9, -.9, -1, 0], [3.6, -.9, -1, 0], [4.9, -.9, -1, 0], [-6.15, -.9, -1, 0], [6.15, -.9, -1, 0]]) { for (let i = 0; i < 7; i++) w.box(1.12, .035, .80, x, TY + .1 + (i % 2 ? .05 : -.05), z0 + s * (i * .80 + .4), '#f4f5f6', (i % 2 ? .13 : -.13)); for (const e of [-.42, .42]) d.rod([x + e, TY, z0], [x + e, TY, z0 + s * 5.6], .018, G, 4); d.box(1.1, .3, .25, x, TY, z0 + .1, S); }

  // ---------- 舱名贴字 ----------
  const label = (t, r, L, m) => { const tx = canvasTex(1024, 256, (x, W, H) => { x.fillStyle = '#23272e'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 150px "Saira","Arial Narrow",Arial,sans-serif'; x.fillText(t, W / 2, H / 2 + 8); }, true), g = new THREE.CylinderGeometry(r, r, L, 20, 1, true, -.28, .56); const e = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); g.rotateZ(PI / 2); { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const a = u.getX(i), b = u.getY(i); u.setXY(i, 1 - b, a); } } e.applyMatrix4(m); G0.add(e); };
  label('KIBOU 03', 1.10, 2.25, mat4(-3.2, 0, N2, .36)); label('ORBITAL 01', 1.10, 2.25, mat4(0, 0, 2.55, 0, -PI / 2)); 

  // ---------- 太阳翼：左右各四片，整组绕桁架转动，单翼再绕桅杆微调 ----------
  const wings = [], L = 9.6, wd = 1.55, bl = (() => { const g = new THREE.PlaneGeometry(wd, L, 1, 1), g2 = g.clone(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 8, u.getY(i) * 48); const u2 = g2.attributes.uv; for (let i = 0; i < u2.count; i++) u2.setXY(i, u2.getX(i) * 8 + 16, u2.getY(i) * 48); g.translate(-(wd / 2 + .17), L / 2 + .75, 0); g2.translate(wd / 2 + .17, L / 2 + .75, 0); const m = new THREE.BufferGeometry(), J = (k, s) => { const a = g.attributes[k].array, b = g2.attributes[k].array, r = new Float32Array(a.length * 2); r.set(a); r.set(b, a.length); m.setAttribute(k, new THREE.BufferAttribute(r, s)); }; J('position', 3); J('normal', 3); J('uv', 2); m.setIndex([...g.index.array, ...[...g.index.array].map(i => i + 4)]); return m; })();
  const mast = new Batch(); for (let i = 0; i < 24; i++) { const y = .6 + i * .41, h = .41, r = .085, P = k => [Math.cos(k * 2.094) * r, Math.sin(k * 2.094) * r]; for (let k = 0; k < 3; k++) { const a = P(k), b = P(k + 1); mast.rod([a[0], y, a[1]], [a[0], y + h, a[1]], .012, '#d5b26a', 4); mast.rod([a[0], y, a[1]], [b[0], y + h, b[1]], .008, '#b8b8b8', 3); } } mast.box(3.5, .10, .16, 0, .72, 0, '#d9dce0'); mast.box(3.5, .10, .16, 0, L + .80, 0, '#d9dce0'); mast.cyl(.24, .24, .7, 0, .35, 0, S, 16); for (const s of [-1, 1]) for (const e of [.17, wd + .17]) mast.rod([s * e, .75, 0], [s * e, L + .75, 0], .012, '#cfa95a', 4); const mastM = mast.build(dark);
  const alpha = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(0, TY, 0); G0.add(g); for (const x of [10.2, 15.6]) for (const e of [-1, 1]) { const b = new THREE.Group(); b.position.set(s * x, 0, 0); if (e < 0) b.rotation.z = PI; const r = new THREE.Group(), p = new THREE.Mesh(bl, solar); p.castShadow = p.receiveShadow = true; const m = mastM.clone(); r.add(p, m); b.add(r); g.add(b); wings.push(r); } return g; });
  const j = new Batch(); for (const s of [-1, 1]) for (const x of [10.2, 15.6]) { j.box(1.0, 1.0, 1.0, s * x, 0, 0, W); j.box(1.2, .3, 1.2, s * x, 0, 0, S); } { const m = j.build(); m.position.y = TY; G0.add(m); }
  // 尾舱自带的小太阳翼
  const sm = new THREE.PlaneGeometry(3.2, 1.3), su = sm.attributes.uv; for (let i = 0; i < 4; i++) su.setXY(i, su.getX(i) * 16, su.getY(i) * 8); for (const s of [-1, 1]) { const p = new THREE.Mesh(sm, solar); p.position.set(s * 3.2, 0, -9.9); p.rotation.x = -PI / 2 + .35; p.castShadow = true; G0.add(p); }

  // ---------- 旋转雷达 ----------
  const dish = (R, o) => { const g = new THREE.Group(); g.position.set(...o); const b = new Batch(), pr = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pr.push(new THREE.Vector2(.03 + t * R, t * t * R * .36)); } for (let i = 10; i >= 0; i--) { const t = i / 10; pr.push(new THREE.Vector2(.03 + t * R, t * t * R * .36 - .035)); } const a = new THREE.Group(); b.add(new THREE.LatheGeometry(pr, 40), '#f1f2f4', null, 1); for (let i = 0; i < 3; i++) { const q = i * 2.094; b.rod([Math.cos(q) * R * .8, R * .24, Math.sin(q) * R * .8], [0, R * .85, 0], .018, G, 5); } b.cyl(.07, .11, .18, 0, R * .85, 0, S, 12); b.cyl(.16, .10, .22, 0, -.12, 0, S, 14); a.add(b.build(dark)); a.rotation.x = PI / 2 - .5; a.position.y = R * .75; g.add(a); const f = new Batch(); f.cyl(.10, .16, R * .6, 0, R * .25, 0, S, 14); f.box(.34, .22, .34, 0, .05, 0, AU); f.box(.10, .3, .3, 0, R * .62, -.08, S); g.add(f.build(dark)); G0.add(g); return g; };
  const radars = [dish(1.05, [-1.7, TY + .62, .1]), dish(.62, [5.4, TY + .62, .1])]; d.rod([1.2, TY + .5, -.2], [1.2, TY + 2.7, -.2], .028, S); d.rod([1.2, TY + 2.2, -.2], [1.75, TY + 2.5, -.2], .014, S); d.rod([1.2, TY + 1.9, -.2], [.65, TY + 2.2, -.2], .014, S);
  for (const [x, y, z, a] of [[1.9, 1.1, 5.2, .4], [-.7, 1.0, -9.4, -.3], [.6, 1.0, -5, .2]]) { d.rod([x, y - .15, z], [x + a, y + .9, z], .014, S, 4); }

  // ---------- 机械臂与航天员 ----------
  const arm = new THREE.Group(), A = new Batch(); arm.position.set(2.3, TY + .75, .9); A.cyl(.17, .17, .4, 0, .1, 0, W, 16); const a1 = new THREE.Group(), a2 = new THREE.Group(); arm.add(A.build(), a1); a1.position.y = .3; a1.add(a2);
  { const b = new Batch(); b.cyl(.10, .10, 3.6, 0, 1.8, 0, W, 16); for (const y of [.1, 1.0, 1.9, 2.8, 3.55]) b.cyl(.12, .12, .10, 0, y, 0, S, 16); b.sph(.17, 0, 0, 0, S); a1.add(b.build()); a2.position.y = 3.6; const e = new Batch(); e.sph(.17, 0, 0, 0, S); e.cyl(.10, .10, 3.4, 0, 1.7, 0, W, 16); for (const y of [.5, 1.6, 2.7]) e.cyl(.12, .12, .10, 0, y, 0, S, 16); e.cyl(.14, .16, .34, 0, 3.5, 0, S, 16); e.box(.5, .04, .4, 0, 3.72, 0, G); a2.add(e.build()); }
  const evaG = new THREE.Group(); { const b = new Batch(), w2 = '#f3f4f6'; b.sph(.15, 0, .60, 0, w2, 16); b.box(.34, .42, .24, 0, .28, 0, w2); b.box(.36, .50, .20, 0, .32, -.20, '#e2e4e8'); b.box(.16, .12, .06, 0, .26, .15, G); for (const s of [-1, 1]) { b.rod([s * .19, .42, 0], [s * .33, .20, .14], .062, w2, 8); b.rod([s * .33, .20, .14], [s * .22, .12, .36], .055, w2, 8); b.sph(.062, s * .22, .12, .37, '#c9ccd2', 8); b.rod([s * .09, .08, 0], [s * .12, -.20, .07], .078, w2, 8); b.rod([s * .12, -.20, .07], [s * .11, -.48, -.05], .068, w2, 8); b.box(.10, .08, .18, s * .11, -.52, 0, '#c9ccd2'); b.cyl(.081, .081, .05, s * .12, -.16, .055, '#c4452f', 10); } evaG.add(b.build(skinCloth)); const v = new Batch(); v.sph(.118, 0, .605, .055, '#d79a35', 16, 1, .95, 1); evaG.add(v.build(foilVisor)); }
  evaG.position.set(0, 4.28, .05); a2.add(evaG); G0.add(arm);

  // ---------- 合并与灯 ----------
  G0.add(w.build(), d.build(dark), au.build(foil), T.build(dark)); const wm = win.build(new THREE.MeshBasicMaterial({ vertexColors: true }), false); wm.receiveShadow = false; G0.add(wm);
  const RD = '#ff2a1c', GR = '#25ff6a', WH = '#eaf2ff', L1 = (x, y, z, c, s, b, p = 0) => lamps.push({ p: [x, y, z], c, s, b, ph: p });
  L1(-18.5, TY, .62, RD, 1.5, 1); L1(18.5, TY, .62, GR, 1.5, 1, .5); L1(-7.2, TY + 1.0, 0, RD, .9, 1, .25); L1(7.2, TY + 1.0, 0, GR, .9, 1, .75); L1(1.2, TY + 2.78, -.2, WH, 1.3, 2, .3); L1(0, .3, -11.8, WH, 1.2, 2, .7); L1(-8.4, -.3, N2 + .9, RD, .8, 1, .4); L1(4.6, .75, N2 + .3, GR, .8, 1, .1); L1(-.62, .5, 8.3, RD, .7, 3); L1(.62, .5, 8.3, GR, .7, 3); L1(-3.7, 2.95, N2, WH, .6, 0);
  return { G: G0, wings, alpha, radars, arm, a1, a2, eva: evaG, win: wm, lamps };
}
