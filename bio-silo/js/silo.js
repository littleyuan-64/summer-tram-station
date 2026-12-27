// 井筒：剖开的混凝土壁、岩土层、环形走廊、护栏、管道、灯带、井口舱盖与通风扇、各层设备与人
import * as THREE from 'three';
import { Batch, concrete, metal, paint, hazard, soil, surf, stripMat, glow, rr, rnd, pol, polar, sector, canvasTex, mat4, R, RO, LV, TOP, HOLE, CUT, FLOORS, LIFT_A, DEG, PI, U, clamp } from './core.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const A0 = CUT, A1 = 360 - CUT, G0 = LIFT_A - 11.2, G1 = LIFT_A + 11.2; // 井壁角度范围；电梯井在走廊上的缺口
const S = '#a9b2b8', G = '#6b747a', D = '#33393e', Y = '#e0a010', RI = 4.62, BR = 204, BL = [1, 3]; // RI 走廊内缘；BR/BL 栈桥的角度与楼层
export const NAMES = ['通风控制', '育苗间', '水培温室', '采收分拣', '循环水池'];

export function buildSilo(scene) {
  const G0_ = new THREE.Group(); scene.add(G0_); const con = new Batch(), m = new Batch(), p = new Batch(), hz = new Batch(), so = new Batch(), st = new Batch(), gl = new Batch();
  const rail = (y, a, b, r) => { const n = Math.max(1, Math.round((b - a) / 7)); for (let i = 0; i <= n; i++) m.at(a + (b - a) * i / n, r, y, q => q.box(.045, 1.05, .045, 0, .53, 0, Y)); m.arc(r - .028, r + .028, y + 1.05, y + 1.105, a, b, Y); for (const h of [.38, .72]) m.arc(r - .014, r + .014, y + h, y + h + .028, a, b, S); m.arc(r - .012, r + .012, y, y + .13, a, b, D); };

  // ---------- 混凝土井壁与底板 ----------
  con.arc(R, RO, 0, 16.4, A0, A1, '#9a9f9f', { n: 72 }); con.arc(0, RO + .15, -.9, 0, 0, 360, '#8d9292', { n: 72 }); con.arc(HOLE + .15, RO, 16.4, TOP, A0, A1, '#9a9f9f', { n: 72 });
  for (const a of [A0, A1]) { const s = a === A0 ? -1 : 1; for (const r of [R + .16, RO - .16]) for (let y = .3; y < 16.3; y += .42) m.at(a, r, y, q => q.cyl(.028, .028, .05, s * .02, 0, 0, '#7a4a30', 6, 0, 0, PI / 2)); m.at(a, R + .04, 0, q => q.box(.03, 16.4, .08, s * .012, 8.2, 0, Y)); } // 剖面上的钢筋头与黄色收边
  hz.arc(RO + .15, RO + .17, -.26, -.02, 0, 360, '#fff', { n: 72, noIn: true });

  // ---------- 岩土层：从表土到基岩，外缘不规则 ----------
  const LY = [[TOP - .05, 16.1, '#5d6b3c'], [16.1, 14.2, '#6d5740'], [14.2, 11.6, '#8a7355'], [11.6, 10.3, '#6a6a63'], [10.3, 7.2, '#94836a'], [7.2, 4.0, '#6e6c69'], [4.0, 2.7, '#7f7466'], [2.7, -.9, '#4f555b']], bumpR = (a, y) => 8.35 + .34 * Math.sin(a * 5.3 + y * .7) + .22 * Math.sin(a * 8.7 - y * 1.3) + .13 * Math.sin(a * 14.1 + y * 1.7) - Math.max(0, y - 14) * .05;
  LY.forEach(([t, b, c], i) => { const o = .10 * (i % 2 ? 1 : -1); so.add(sector(RO, 8.3, b, t, A0 - 1.2, A1 + 1.2, { n: 60, ny: Math.max(1, Math.round((t - b) / .8)), rf: (a, y) => bumpR(a, y) + o, noIn: true }), c); });
  for (let i = 0; i < 64; i++) { const a = i < 26 ? (i % 2 ? A0 - 1.2 : A1 + 1.2) : rr(A0 + 4, A1 - 4), y = rr(-.3, 14.6), r = i < 26 ? rr(RO + .25, 8.0) : bumpR(a * DEG, y) + .02, s = rr(.10, .34); const g = new THREE.IcosahedronGeometry(s, 0); so.add(g, ['#8b8a84', '#6f6d68', '#a09684'][i % 3], polar(a, r, y).multiply(mat4(0, 0, 0, rr(0, 6), rr(0, 6), 0, 1, rr(.6, .9), 1))); }
  // 地表：混凝土坪、草丛、灌木
  for (let i = 0; i < 150; i++) { const a = rr(A0 + 2, A1 - 2), r = rr(RO + .15, 8.15), s = rr(.10, .30); so.add(new THREE.ConeGeometry(s * .28, s * 1.7, 4), ['#6f8a45', '#84994f', '#587238'][i % 3], polar(a, r, TOP - .05 + s * .6)); }
  for (const a of [92, 137, 171, 226, 262]) for (let i = 0; i < 6; i++) so.add(new THREE.IcosahedronGeometry(rr(.16, .34), 1), ['#4e6b35', '#64803f'][i % 2], polar(a + rr(-3, 3), 7.65 + rr(-.25, .25), TOP + rr(.1, .4)));

  // ---------- 环形走廊 ----------
  for (const [k, y] of FLOORS.entries()) if (y > 0) {
    const spans = [[A0, G0], [G1, A1]]; for (const [a, b] of spans) {
      m.arc(RI, R, y - .12, y - .03, a, b, '#5e676d'); m.arc(RI + .05, R - .02, y - .03, y, a, b, '#7c868c'); hz.arc(RI - .012, RI, y - .17, y + .015, a, b, '#fff'); m.arc(RI, RI + .10, y - .24, y - .12, a, b, D);
      const n = Math.round((b - a) / 12); for (let i = 0; i <= n; i++) { const q0 = clamp(a + (b - a) * i / n, a + .6, b - .6); m.at(q0, 0, y, q => { q.box(.07, .13, R - RI, 0, -.19, (R + RI) / 2, G); q.rod([0, -.24, RI + .25], [0, -.95, R - .02], .035, G, 5); }); if (i < n) for (let j = 1; j < 4; j++) m.at(a + (b - a) * (i + j / 4) / n, 0, y, q => q.box(.02, .012, R - RI - .1, 0, .004, (R + RI) / 2, D)); }
    }
    if (BL.includes(k)) { rail(y, G1, BR - 5, RI + .06); rail(y, BR + 5, A1, RI + .06); } else rail(y, G1, A1, RI + .06); rail(y, A0, G0, RI + .06);
    for (const a of [A0 + .4, A1 - .4]) m.at(a, 0, y, q => { for (const h of [.4, .74, 1.08]) q.box(.03, .03, R - RI - .1, 0, h, (R + RI) / 2, h > 1 ? Y : S); });
  }
  // 灯带：走廊底面与顶板下
  for (const y of [...FLOORS.filter(v => v > 0).map(v => v - .26), 16.28]) for (let a = A0 + 3; a < A1 - 8; a += 10) { if (a + 8.4 > G0 && a < G1) continue; m.arc(5.26, 5.44, y, y + .07, a, a + 8.6, D, { n: 2 }); st.arc(5.28, 5.42, y - .025, y, a + .2, a + 8.4, '#fff', { n: 2 }); }
  // B5 地面：警示线、排水沟
  hz.arc(4.02, 4.20, .004, .012, 0, 360, '#fff', { n: 90 }); m.arc(5.72, 5.86, .003, .010, A0, A1, D); hz.arc(5.95, 6.88, .002, .008, A0 - 1.8, A0 - .2, '#fff', { n: 1 }); hz.arc(5.95, 6.88, .002, .008, A1 + .2, A1 + 1.8, '#fff', { n: 1 });

  // ---------- 栈桥与塔外维护环 ----------
  for (const k of BL) { const y = FLOORS[k]; m.arc(3.0, 3.52, y - .10, y, BR - 80, BR + 80, '#6d767c'); hz.arc(3.52, 3.53, y - .13, y + .015, BR - 80, BR + 80, '#fff'); m.at(BR, 0, y, q => { q.box(.9, .09, 1.24, 0, -.05, 4.06, '#747d83'); for (const s of [-1, 1]) { q.box(.05, .20, 1.24, s * .45, -.10, 4.06, D); for (const h of [.4, .74, 1.07]) q.box(.03, h > 1 ? .055 : .028, 1.20, s * .45, h, 4.06, h > 1 ? Y : S); for (const z of [3.5, 4.62]) q.box(.045, 1.06, .045, s * .45, .53, z, Y); } });
    rail(y, BR - 80, BR - 8.5, 3.48); rail(y, BR + 8.5, BR + 80, 3.48); for (let a = BR - 75; a < BR + 80; a += 50) m.at(a, 0, y, q => q.rod([0, -.08, 3.2], [0, -.55, 2.4], .03, G)); }

  // ---------- 通风管、管束、桥架、爬梯 ----------
  const flange = (a, r, y, w, c = S) => m.at(a, r, y, q => q.cyl(w, w, .05, 0, 0, 0, c, 20)); // 立管
  for (const [a, w, c] of [[242, .40, '#9aa4aa'], [255, .40, '#9aa4aa'], [160, .24, '#8b959b']]) { m.at(a, R - w - .06, 0, q => q.cyl(w, w, 16.3, 0, 8.2, 0, c, 22)); for (let y = .5; y < 16.2; y += 1.13) { flange(a, R - w - .06, y, w + .035); } for (let y = 1.5; y < 16; y += LV) m.at(a, R - w - .06, y + 1.0, q => { q.box(w * 1.5, .5, .10, 0, 0, -w - .01, G); for (let i = -3; i < 4; i++) q.box(w * 1.4, .02, .05, 0, i * .065, -w - .06, D, .5); }); }
  for (const y of FLOORS.filter(v => v > 0)) { m.arc(5.60, 5.94, y - .72, y - .40, G1 + 2, A1 - 3, '#87919799'.slice(0, 7), { n: 40 }); for (let a = G1 + 6; a < A1 - 6; a += 15) m.arc(5.57, 5.97, y - .75, y - .37, a, a + .7, S, { n: 1 }); }
  const cols = ['#b5642e', '#4d7f8f', '#c9ced0', '#c08a18', '#5b8a55']; cols.forEach((c, i) => { m.at(180 + i * 2.0, R - .10, 0, q => q.cyl(.058, .058, 16.3, 0, 8.2, 0, c, 9)); }); for (let y = 1; y < 16.3; y += 1.7) m.at(184, R - .09, y, q => q.box(1.05, .06, .20, 0, 0, 0, D));
  for (const [i, y] of [[1, 1.4], [3, 4.9], [0, 8.2], [4, 11.7], [2, 15.1]]) m.at(180 + i * 2, R - .30, y, q => { q.tor(.15, .02, 0, 0, 0, i % 2 ? '#c4321f' : Y, 0, 0, 0, 6, 18); q.box(.27, .018, .018, 0, 0, 0, D); q.box(.018, .27, .018, 0, 0, 0, D); q.cyl(.022, .022, .24, 0, 0, .12, S, 6, PI / 2); });
  for (const a of [268, 143]) { m.at(a, R - .05, 0, q => { q.box(.34, 16.2, .05, 0, 8.2, 0, '#4a5257'); for (let i = 0; i < 4; i++) q.cyl(.022, .022, 16.2, -.11 + i * .075, 8.2, -.045, ['#22272a', '#8c3b26', '#22272a', '#3d6a7a'][i], 5); }); } // 桥架
  m.at(275, R - .22, 0, q => { for (const s of [-.24, .24]) q.box(.05, 15.0, .05, s, 7.5, 0, Y); for (let y = .3; y < 14.9; y += .32) q.cyl(.016, .016, .48, 0, y, 0, S, 5, 0, 0, PI / 2); }); for (let y = 2.3; y < 14.6; y += .95) if (((y % LV) + LV) % LV > 1.4 && y % LV < 3) m.at(275, R - .22, y, q => q.add(new THREE.TorusGeometry(.40, .016, 4, 14, PI), S, mat4(0, 0, -.02, -PI / 2)));

  // ---------- 井口：钢环、扇叶、对开防爆舱盖 ----------
  m.arc(HOLE, HOLE + .30, 16.3, TOP + .28, 0, 360, '#7e888e', { n: 72 }); hz.arc(HOLE + .30, HOLE + .315, TOP - .12, TOP + .26, 0, 360, '#fff', { n: 72, noIn: true }); hz.arc(HOLE, HOLE + .30, TOP + .28, TOP + .29, 0, 360, '#fff', { n: 72 });
  for (let i = 0; i < 3; i++) m.add(new THREE.BoxGeometry(HOLE * 2, .16, .12), G, mat4(0, 16.42, 0, 0, i * PI / 3)); m.cyl(.42, .50, .55, 0, 16.55, 0, D, 24);
  for (let i = 0; i < 24; i++) m.at(i * 15, HOLE + .15, TOP + .31, q => q.cyl(.045, .045, .06, 0, 0, 0, S, 6));
  const fan = new THREE.Group(), fb = new Batch(); for (let i = 0; i < 7; i++) { const g = new THREE.BoxGeometry(2.45, .045, .82, 6, 1, 1), q = g.attributes.position; for (let j = 0; j < q.count; j++) { const x = q.getX(j), t = (x + 1.225) / 2.45, w = .62 + .38 * t, an = .62 - .30 * t, z = q.getZ(j) * w, y = q.getY(j); q.setXYZ(j, x + 1.68, y * Math.cos(an) + z * Math.sin(an), z * Math.cos(an) - y * Math.sin(an)); } g.computeVertexNormals(); fb.add(g, '#59636a', new THREE.Matrix4().makeRotationY(i * PI * 2 / 7), 2.4, .8); } fb.cyl(.46, .46, .34, 0, 0, 0, '#c98f12', 28); fb.sph(.46, 0, .16, 0, '#8d979d', 24, 1, .4, 1); fan.add(fb.build(metal)); fan.position.y = 16.95; G0_.add(fan);
  for (const s of [-1, 1]) { // 半圆舱盖，向两侧翻开
    const b = new Batch(), h = new Batch(), g = new THREE.Group(), a0 = s > 0 ? 0 : 180; b.arc(0, 3.42, 0, .34, a0, a0 + 180, '#8a9499', { n: 30 }); b.arc(3.42, 3.52, .05, .29, a0, a0 + 180, D, { n: 30 }); h.arc(2.95, 3.35, .345, .352, a0 + 1, a0 + 179, '#fff', { n: 30 }); h.arc(2.95, 3.35, -.012, -.004, a0 + 1, a0 + 179, '#fff', { n: 30 }); for (let i = 0; i < 5; i++) b.at(a0 + 18 + i * 36, 1.6, -.05, q => q.box(.14, .10, 2.7, 0, 0, 0, G)); b.arc(1.2, 1.34, -.12, 0, a0, a0 + 180, G, { n: 20 });
    const sh = mat4(-s * 3.5, 0, 0); for (const q of [b, h]) for (const z of q.g) z.applyMatrix4(sh); g.add(b.build(metal, false), h.build(hazard, false)); g.position.set(s * 3.86, TOP + .34, 0); g.rotation.z = -s * 2.62; G0_.add(g);
    for (const z of [-1.3, 1.3]) { m.box(.30, .40, .24, s * 3.86, TOP + .20, z, D); m.rod([s * 3.9, TOP + .05, z * 1.35], [s * 5.5, TOP + 1.15, z * 1.35], .06, S, 8); m.rod([s * 3.9, TOP + .05, z * 1.35], [s * 4.7, TOP + .60, z * 1.35], .10, Y, 8); }
  }
  m.at(200, 5.7, TOP, q => { q.box(1.5, 1.0, .8, 0, .5, 0, '#7f8a8c'); q.box(1.6, .06, .9, 0, 1.03, 0, D); for (let i = 0; i < 5; i++) q.box(.9, .05, .04, -.15, .25 + i * .13, -.41, D, .5); q.cyl(.03, .02, 2.6, .6, 2.3, .2, S, 6); q.cyl(.16, .02, .12, .6, 3.55, .2, S, 10); }); gl.at(200, 5.7, TOP, q => q.sph(.05, .6, 3.68, .2, '#ff3b20', 8));

  // ---------- 各层设备 ----------
  const crate = (q, x, y, z, c, veg) => { q.box(.52, .30, .38, x, y + .15, z, c); if (veg) for (let i = 0; i < 7; i++) p.g.push(...(() => { const t = new Batch(p.base); t.sph(rr(.06, .10), x + rr(-.19, .19), y + .31, z + rr(-.12, .12), ['#6fae3c', '#8cc653', '#4f8f35'][i % 3], 6); return t.g; })()); };
  // B1 控制台与屏幕
  for (const a of [150, 196, 232]) { p.at(a, 5.42, FLOORS[0], q => { q.box(1.5, .78, .55, 0, .39, .05, '#59646b'); q.box(1.56, .05, .66, 0, .80, 0, '#c4cbcd'); q.box(1.42, .72, .06, 0, 1.38, .30, '#2a3035'); }); gl.at(a, 5.42, FLOORS[0], q => { for (let i = 0; i < 3; i++) { q.box(.42, .60, .01, -.46 + i * .46, 1.38, .262, ['#12343c', '#123a26', '#33260c'][i]); for (let j = 0; j < 6; j++) q.box(rr(.08, .32), .022, .006, -.46 + i * .46, 1.16 + j * .085, .254, ['#58c7dc', '#6fd672', '#f0b040'][i]); } for (let i = 0; i < 9; i++) q.box(.05, .012, .05, -.6 + i * .15, .832, -.12, ['#6fd672', '#f0b040', '#58c7dc', '#e05038'][i % 4]); }); }
  // B2 育苗架
  for (const a of [140, 196, 232]) { p.at(a, 5.52, FLOORS[1], q => { for (const x of [-.72, .72]) for (const z of [-.24, .24]) q.box(.04, 1.7, .04, x, .85, z, '#c9cfd0'); for (let j = 0; j < 4; j++) { q.box(1.48, .05, .52, 0, .22 + j * .48, 0, '#d6dbda'); if (j < 3) for (let i = 0; i < 22; i++) q.box(.05, rr(.06, .14), .05, -.63 + (i % 11) * .126, .30 + j * .48, i < 11 ? -.12 : .12, ['#86c94a', '#a6dc66'][i % 2], 0, rr(0, 1)); } }); gl.at(a, 5.52, FLOORS[1], q => { for (let j = 1; j < 4; j++) q.box(1.3, .014, .05, 0, .188 + j * .48, 0, '#e8c8ff'); }); }
  // B3 营养液罐与仪表
  for (const a of [138, 148, 198]) p.at(a, 5.42, FLOORS[2], q => { q.cyl(.36, .36, 1.25, 0, .80, 0, '#cfd5d4', 22); q.sph(.36, 0, 1.42, 0, '#cfd5d4', 20, 1, .35, 1); for (const x of [-.22, .22]) q.box(.06, .22, .06, x, .10, 0, D); q.box(.10, .85, .02, 0, .85, -.362, '#3f7f57'); q.cyl(.03, .03, 1.2, .1, 2.1, 0, S, 6); }); p.at(233, 5.5, FLOORS[2], q => { q.box(1.1, 1.6, .5, 0, .8, 0, '#6a757b'); for (let i = 0; i < 3; i++) q.cyl(.11, .11, .03, -.3 + i * .3, 1.25, -.26, '#e8ecec', 16, PI / 2); });
  // B4 分拣箱与传送带
  for (const [a, n] of [[137, 4], [150, 3], [212, 4], [232, 5], [264, 3]]) p.at(a, 5.45, FLOORS[3], q => { for (let i = 0; i < n; i++) crate(q, (i % 2) * .56 - .28, Math.floor(i / 2) * .31, rr(-.04, .04), ['#c98b17', '#4f6f7a', '#5f7f45'][(i + a) % 3], i >= n - 2); }); p.at(186, 5.05, FLOORS[3], q => { q.box(2.1, .08, .5, 0, .74, 0, '#2c3236'); for (const x of [-.9, .9]) for (const z of [-.2, .2]) q.box(.06, .72, .06, x, .36, z, G); crate(q, -.55, .78, 0, '#5f7f45', true); crate(q, .4, .78, 0, '#c98b17', true); });
  // B5 水泵与循环管
  for (const a of [128, 216, 256]) { p.at(a, 5.0, 0, q => { q.box(1.0, .12, .7, 0, .06, 0, '#c98f12'); q.cyl(.24, .24, .62, .12, .42, 0, '#3f6d7b', 18, 0, 0, PI / 2); q.cyl(.30, .30, .10, -.24, .42, 0, '#58656c', 18, 0, 0, PI / 2); for (let i = 0; i < 6; i++) q.cyl(.265, .265, .02, -.05 + i * .08, .42, 0, '#33596a', 18, 0, 0, PI / 2); }); m.at(a, 0, 0, q => { q.cyl(.09, .09, 1.35, -.24, .42, 4.25, '#8fa0a5', 12, PI / 2); q.cyl(.13, .13, .06, -.24, .42, 4.0, S, 12, PI / 2); q.cyl(.09, .09, 1.5, -.24, 1.1, 5.05, '#8fa0a5', 12); }); }
  p.at(232, 5.1, 0, q => { q.box(.7, .9, .4, 1.5, .45, .3, '#5b676d'); });
  // 工作人员
  const man = (a, r, y, ry, c = '#d9822b') => p.at(a, r, y, q => { const b = q.base.clone(); q.base = b.clone().multiply(new THREE.Matrix4().makeRotationY(ry)); for (const x of [-.095, .095]) { q.cyl(.075, .065, .80, x, .42, 0, '#39434a', 8); q.box(.12, .08, .25, x, .04, .04, '#23282b'); } q.cyl(.17, .20, .60, 0, 1.08, 0, c, 12); q.sph(.17, 0, 1.38, 0, c, 12, 1, .5, .9); q.cyl(.202, .196, .045, 0, 1.02, 0, '#e8eebb', 12); for (const s of [-1, 1]) { q.rod([s * .20, 1.36, 0], [s * .27, 1.06, .07], .052, c, 7); q.rod([s * .27, 1.06, .07], [s * .16, .98, .27], .044, c, 7); q.sph(.05, s * .15, .98, .30, '#e8b48e', 7); } q.sph(.125, 0, 1.58, 0, '#e8b48e', 14); q.sph(.142, 0, 1.62, -.01, '#f2c22c', 14, 1, .78, 1.05); q.cyl(.175, .175, .02, 0, 1.615, .02, '#f2c22c', 16); q.box(.24, .17, .02, 0, 1.0, .33, '#dfe5e4', -.5); });
  man(126, 5.05, FLOORS[1], PI, '#d9822b'); man(212, 4.98, FLOORS[2], PI + .3, '#4f8f9a'); man(222, 4.95, FLOORS[0], -.2, '#d9822b'); man(196, 4.95, FLOORS[3], 0, '#e4e8e6'); man(150, 4.75, 0, PI - .4, '#4f8f9a');

  // ---------- 警示灯、楼层号 ----------
  const bcn = []; for (const y of FLOORS) for (const a of [168, 262]) { m.at(a, R - .09, y + 2.42, q => { q.box(.20, .22, .16, 0, -.16, 0, D); }); bcn.push(pol(a, R - .15, y + 2.42)); }
  const beaconM = new THREE.MeshBasicMaterial({ color: '#400' }), bg = mergeGeometries(bcn.map(v => new THREE.SphereGeometry(.085, 12, 8).translate(v.x, v.y, v.z))); G0_.add(new THREE.Mesh(bg, beaconM));
  const tex = canvasTex(1024, 1280, (x, W) => { x.fillStyle = 'rgba(0,0,0,0)'; FLOORS.forEach((_, i) => { x.save(); x.translate(0, i * 256); x.beginPath(); x.rect(0, 0, W, 256); x.clip(); x.fillStyle = '#e6eaea'; x.textBaseline = 'middle'; x.font = '700 220px Saira, "Noto Sans SC", sans-serif'; x.fillText('B' + (i + 1), 20, 140); const w = x.measureText('B' + (i + 1)).width; x.fillStyle = '#e9a90f'; x.fillRect(w + 56, 58, 16, 146); x.fillStyle = '#e6eaea'; x.font = '900 104px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif'; x.fillText(NAMES[i], w + 100, 136); x.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 260; k++) { x.globalAlpha = Math.random() * .7; x.fillRect(Math.random() * W, Math.random() * 256, 2 + Math.random() * 7, 1 + Math.random() * 3); } x.restore(); }); }, true);
  const dg = []; FLOORS.forEach((y, i) => { for (const [ac, w] of [[207, 3.5], [126.5, 0]]) { if (!w) continue; const half = w / 2 / R / DEG, n = 12, P = [], N = [], T = [], I = []; for (let j = 0; j <= n; j++) for (const v of [0, 1]) { const a = ac + half - 2 * half * j / n, q = pol(a, R - .012, y + 1.42 + v * .875), nn = pol(a, -1, 0); P.push(q.x, q.y, q.z); N.push(nn.x, 0, nn.z); T.push(j / n, 1 - (i + 1 - v) / 5); } for (let j = 0; j < n; j++) { const k = j * 2; I.push(k, k + 2, k + 1, k + 2, k + 3, k + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); dg.push(g); } });
  const decal = new THREE.Mesh(mergeGeometries(dg), surf('dec', { vertexColors: false, map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }, { bump: 0 })); decal.receiveShadow = true; G0_.add(decal);

  // 井壁外侧：横向联络通道的洞口、进风竖管与支架
  { const y = FLOORS[2] + 1.2, a = 180; con.at(a, 0, y, q => { q.add(new THREE.CylinderGeometry(1.75, 1.75, 1.6, 36, 1, true), '#9a9f9f', mat4(0, 0, 8.35, PI / 2), 11, 1.6); q.add(new THREE.RingGeometry(1.38, 1.75, 36), '#a4a9a9', mat4(0, 0, 9.15)); }); m.at(a, 0, y, q => { q.add(new THREE.CylinderGeometry(1.38, 1.38, .1, 36), '#59646a', mat4(0, 0, 9.0, PI / 2)); q.tor(.42, .05, 0, 0, 9.10, Y); for (let i = 0; i < 3; i++) q.box(.84, .05, .05, 0, 0, 9.10, Y, 0, 0, i * PI / 3); for (let i = 0; i < 12; i++) q.cyl(.05, .05, .08, Math.sin(i * PI / 6) * 1.22, Math.cos(i * PI / 6) * 1.22, 9.07, S, 8, PI / 2); }); hz.at(a, 0, y, q => q.add(new THREE.CylinderGeometry(1.77, 1.77, .22, 36, 1, true), '#fff', mat4(0, 0, 9.0, PI / 2), 11, .22));
    for (const [b, w] of [[216, .34], [223, .16], [146, .22]]) { m.at(b, 8.95, 0, q => { q.cyl(w, w, TOP + .6, 0, TOP / 2 - .3, 0, '#8e989e', 18); q.sph(w * 1.25, 0, TOP + .32, 0, '#e0a010', 16, 1, .6, 1); }); for (let k = .6; k < 17; k += 2.1) m.at(b, 8.95, k, q => { q.cyl(w + .05, w + .05, .10, 0, 0, 0, S, 18); q.box(.12, .12, .9, 0, 0, -.45, G); }); } }

  // 展台
  const base = new Batch(); base.arc(0, 9.6, -1.35, -.9, 0, 360, '#262c30', { n: 90 }); base.arc(9.6, 9.75, -1.35, -1.0, 0, 360, '#4a5359', { n: 90 }); G0_.add(base.build(metal, false));
  const strips = st.build(stripMat, false); strips.receiveShadow = false; G0_.add(con.build(concrete), m.build(metal), p.build(paint), hz.build(hazard, false), so.build(soil), strips, gl.build(glow(1.1), false));
  // 只参与阴影的遮光板：阳光只能从井口进入，剖开的一侧不会漏光
  const lid = new THREE.Mesh(sector(HOLE, 26, TOP - .35, TOP - .30, 0, 360, { n: 64 }), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); lid.castShadow = true; lid.renderOrder = -5; G0_.add(lid);
  return { G: G0_, fan, beaconM, bcn, lid };
}
