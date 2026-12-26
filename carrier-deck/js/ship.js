// 切面式舰体：飞行甲板与标线、弹射轨道、挡焰板、升降机、剖开的机库、甲板人员与车辆
import * as THREE from 'three';
import { U, Batch, loft, facets, plate, steel, hullMat, canvasTex, mat4, STENCIL, rr, rnd } from './core.js';
import { buildJet } from './jet.js';
const H = '#77838d', HD = '#5b6670', HL = '#93a0a9', RED = '#8c3527', DK = '#262c32';
export const CAT = { x: -3.5, z0: 4, z1: -24.2 }, JBD = { x: -3.5, z: 11 }, ELEV = { x: 16, z: 14, y: -5.55 };
export const OUT = [[-13, 20], [-13, 3], [-10.6, -9], [-9.4, -23], [-7.6, -27], [7.6, -27], [9.6, -23], [11, -11], [12.5, -4], [12.5, 20]];
const X0 = -16, X1 = 20.5, Z0 = -28, Z1 = 20;

// ---------- 甲板标线贴图 ----------
const deckTex = canvasTex(1752, 2304, (x, W, Hh) => {
  const s = W / (X1 - X0), P = (a, b) => [(a - X0) * s, (b - Z0) * s], L = (a, b, c, d, w, col, dash) => { x.strokeStyle = col; x.lineWidth = w * s; x.setLineDash((dash || []).map(v => v * s)); x.beginPath(); x.moveTo(...P(a, b)); x.lineTo(...P(c, d)); x.stroke(); x.setLineDash([]); }, R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(...P(a, b), w * s, h * s); };
  x.fillStyle = '#474e55'; x.fillRect(0, 0, W, Hh); const WH = '#d5dad8', YL = '#d9a92c', RD = '#b5382a';
  // 钢板拼缝与系留孔
  for (let i = X0; i < X1; i += 3) L(i, Z0, i, Z1, .025, 'rgba(20,24,28,.55)'); for (let j = Z0; j < Z1; j += 4) L(X0, j, X1, j, .025, 'rgba(20,24,28,.5)');
  x.fillStyle = 'rgba(16,19,22,.75)'; for (let i = X0 + 1.5; i < X1; i += 1.5) for (let j = Z0 + 1; j < Z1; j += 2) { x.beginPath(); x.arc(...P(i, j), .075 * s, 0, 7); x.fill(); }
  // 弹射轨道：深槽、钢边、两侧标线
  for (const [cx, a, b] of [[CAT.x, CAT.z1 - .8, 5.4], [3.1, -25, -3]]) { R(cx - .42, a, .84, b - a, '#363c42'); R(cx - .30, a, .6, b - a, '#6e777d'); R(cx - .085, a, .17, b - a, '#090b0d'); for (const q of [-1, 1]) L(cx + q * .62, a, cx + q * .62, b, .11, WH); for (const q of [-1, 1]) L(cx + q * 4.3, a + 1, cx + q * 4.3, b - 1, .16, q > 0 && cx < 0 ? YL : WH, [1.4, .7]); for (let z = a + 2; z < b; z += 4.4) for (const q of [-1, 1]) { x.fillStyle = WH; x.fillRect(...P(cx + q * 1.0 - (q < 0 ? .5 : 0), z), .5 * s, .10 * s); } }
  // 挡焰板区域：红黄警示框、灼痕
  { const g = x.createRadialGradient(...P(JBD.x, 11), 0, ...P(JBD.x, 11), 4.6 * s); g.addColorStop(0, 'rgba(12,12,13,.85)'); g.addColorStop(1, 'rgba(12,12,13,0)'); x.fillStyle = g; x.fillRect(...P(-9, 5), 11 * s, 11 * s); } R(JBD.x - 2.9, 10.8, 5.8, 3.5, '#22272b');
  { const a = JBD.x - 3.3, w = 6.6, z = 10.45, h = 4.15; x.save(); x.beginPath(); x.rect(...P(a, z), w * s, h * s); x.rect(...P(a + .32, z + .32), (w - .64) * s, (h - .64) * s); x.clip('evenodd'); x.fillStyle = YL; x.fillRect(...P(a, z), w * s, h * s); for (let i = -6; i < 24; i++) L(a + i * .62, z - .2, a + i * .62 - 2, z + h + .2, .26, RD); x.restore(); }
  // 安全线与着陆区斜线
  L(5.2, 20, 8.1, 8, .2, RD); L(5.45, 20, 8.35, 8, .16, WH); L(8.1, 8, 7.3, -4, .2, RD); L(8.35, 8, 7.55, -4, .16, WH, [1, .5]); L(-11.4, 20, -11.4, 3.5, .2, WH); L(-11.4, 3.5, -9.2, -9, .2, WH); L(-9.2, -9, -8.1, -22.5, .2, WH); L(9.9, -11.2, 8.3, -22.5, .2, WH); L(-8.1, -22.5, -6.6, -26, .2, WH); L(8.3, -22.5, 6.6, -26, .2, WH);
  L(-.2, 19.8, -.2, -2, .2, YL, [2.2, 1.1]);
  // 舰艏编号、升降机警示格
  x.save(); x.translate(...P(-.2, -20.6)); x.scale(1, 1.25); x.fillStyle = WH; x.font = `${4.5 * s}px ${STENCIL}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('88', 0, 0); x.restore();
  { x.save(); x.beginPath(); x.rect(...P(12.55, 9.5), 7 * s, 9 * s); x.rect(...P(12.95, 9.9), 6.2 * s, 8.2 * s); x.clip('evenodd'); x.fillStyle = YL; x.fillRect(...P(12.4, 9.4), 8 * s, 10 * s); for (let i = -14; i < 26; i++) L(12.5 + i * .8, 9, 12.5 + i * .8 - 5, 19, .34, '#1b1f23'); x.restore(); }
  x.fillStyle = WH; x.font = `${.62 * s}px ${STENCIL}`; x.textAlign = 'center'; for (const [t, a, b, r] of [['BEWARE JET BLAST', JBD.x, 15.2, 0], ['CAT 1', CAT.x + 2.3, 2.4, 0], ['CAT 2', 5.2, -4.6, 0], ['ELEV 1', 11, 14.2, -Math.PI / 2]]) { x.save(); x.translate(...P(a, b)); x.rotate(r); x.fillText(t, 0, 0); x.restore(); }
  // 轮胎痕、油渍、冲刷痕
  for (let i = 0; i < 90; i++) { const a = rr(-12, 12), b = rr(-26, 19), l = rr(1.5, 6); L(a, b, a + rr(-.3, .3), b + l, rr(.05, .16), `rgba(14,16,18,${rr(.06, .22)})`); } for (let i = 0; i < 40; i++) { const [a, b] = P(rr(-12, 12), rr(-26, 19)), r = rr(.3, 1.3) * s, g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, 'rgba(14,16,20,.32)'); g.addColorStop(1, 'rgba(14,16,20,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, 2 * r, 2 * r); }
}, true);
/** 俯视平面 → 带贴图坐标的甲板面 */
const flat = pts => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - X0) / (X1 - X0), 1 - (p.getZ(i) - Z0) / (Z1 - Z0)); return g; };
export const REF = { uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefP: { value: new THREE.Vector2(1, 1) } };

export function buildShip(scene) {
  const deckMat = steel({ map: deckTex, roughness: .72, metalness: .05 }, { deck: 1, u: REF, spec: 1 }), add = o => { scene.add(o); return o; };
  const deck = new THREE.Mesh(flat(OUT), deckMat); deck.receiveShadow = true; add(deck);
  const b = new Batch(), n = OUT.length;
  // 甲板侧边与下沿
  { const t = []; for (let i = 0; i < n; i++) { const [a, c] = OUT[i], [d, e] = OUT[(i + 1) % n]; t.push([[a, 0, c], [a, -.95, c], [d, -.95, e]], [[a, 0, c], [d, -.95, e], [d, 0, e]]); } const g = facets(t); b.add(g, H); const u = flat(OUT); u.index.array.reverse(); u.computeVertexNormals(); b.add(u, HD, mat4(0, -.95, 0)); }
  // 舰体外壳：外飘的舰艏
  const LV = [[-.95, 10.8, -25.8], [-3.2, 10.3, -25.2], [-5.8, 9.2, -24.6], [-8.6, 8.3, -23.7], [-12.5, 6.4, -22]], NS = 26, hp = (l, i, s) => { const [y, w, zb] = LV[l], u = i / NS, z = 20 + (zb - 20) * u, k = Math.max(0, (2 - z) / (2 - zb)); return [s * w * Math.max(0, 1 - Math.pow(k, 2.3)), y, z]; };
  { const t = []; for (const s of [-1, 1]) for (let l = 0; l < 4; l++) for (let i = 0; i < NS; i++) { const A = hp(l, i, s), B = hp(l + 1, i, s), C = hp(l + 1, i + 1, s), D = hp(l, i + 1, s); s > 0 ? t.push([A, B, C], [A, C, D]) : t.push([A, C, B], [A, D, C]); } b.add(facets(t), (x, y, z) => y < -9.6 ? '#4a2320' : y < -8.2 ? '#171b1f' : H); }
  // 舷侧平台、走道、栏杆、救生筏、舷窗暖光
  const win = new Batch(), ED = (x, z0, z1, s) => { b.box(1.1, .12, z1 - z0, x, -1.25, (z0 + z1) / 2, HD); for (let z = z0; z <= z1; z += 1.6) b.rod([x + s * .52, -1.2, z], [x + s * .52, -.55, z], .025, HL, 4); b.rod([x + s * .52, -.55, z0], [x + s * .52, -.55, z1], .022, HL, 4); b.rod([x + s * .52, -.86, z0], [x + s * .52, -.86, z1], .018, HL, 4); };
  ED(-13.4, 3.5, 19.6, -1); for (let z = 5; z < 19; z += 2.9) for (const k of [0, .75]) b.cyl(.30, .30, .62, -12.2, -1.8, z + k, '#c9cdca', 10, Math.PI / 2, 0, 0);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const z = 17 - i * 3.6, k = Math.max(0, (2 - z) / 26.9), w = 9.75 * Math.max(0, 1 - Math.pow(k, 2.3)); if (w > 4 && !(s > 0 && z > 8)) win.box(.12, .17, .34, s * (w + .03), -4.4, z, i % 4 === 2 ? '#3a4a55' : '#ffbe72', 0, 0, s * .37); }
  for (const s of [-1, 1]) { b.add(loft([[[s * 9.8, -.95, 1], [s * 12.6, -.95, 1.5], [s * 12.6, -.95, 9], [s * 9.8, -.95, 10]], [[s * 9.7, -3.4, 2.4], [s * 10.3, -3.1, 2.8], [s * 10.3, -3.1, 7.8], [s * 9.7, -3.4, 8.6]]]), HD); b.add(loft([[[s * 6.5, -.95, -26], [s * 9, -.95, -22], [s * 9.6, -.95, -14], [s * 7, -.95, -14]], [[s * 3.8, -3.5, -22.8], [s * 5, -3.5, -21.5], [s * 7.4, -3.5, -14], [s * 6, -3.5, -14]]]), HD); }
  // 近防炮
  { b.box(1.7, .25, 1.9, -11.4, -.86, -3.2, HD); b.cyl(.42, .5, .5, -11.4, -.5, -3.2, H, 10); b.box(.62, .5, .7, -11.4, -.05, -3.2, H); b.sph(.34, -11.4, .42, -3.2, '#d6dbd9', 12, 1, 1.25, 1); b.rod([-11.6, .05, -3.5], [-12.6, .22, -4.7], .07, DK, 8); }

  // ---------- 剖面：红丹漆切口、机库、底舱 ----------
  { const sh = new THREE.Shape([[-13, 0], [-13, -.95], [-10.8, -.95], [-10.3, -3.2], [-9.2, -5.8], [-8.3, -8.6], [-6.4, -12.5], [6.4, -12.5], [8.3, -8.6], [9.2, -5.8], [10.3, -3.2], [10.8, -.95], [12.5, -.95], [12.5, 0]].map(p => new THREE.Vector2(...p)));
    const hole = p => sh.holes.push(new THREE.Path(p.map(q => new THREE.Vector2(...q)))); hole([[-9.7, -1.25], [9.7, -1.25], [9.5, -3.2], [8.75, -5.55], [-8.75, -5.55], [-9.5, -3.2]]);
    for (let i = 0; i < 6; i++) { const a = -7.9 + i * 2.66; hole([[a, -5.95], [a + 2.4, -5.95], [a + 2.4, -7.7], [a, -7.7]]); } for (let i = 0; i < 12; i++) hole([[-12.3 + i * 2.06, -.2], [-10.6 + i * 2.06, -.2], [-10.6 + i * 2.06, -.72], [-12.3 + i * 2.06, -.72]]);
    b.add(new THREE.ExtrudeGeometry(sh, { depth: .28, bevelEnabled: false }), (x, y) => y < -9.4 ? '#5e241c' : RED, mat4(0, .002, 19.78)); }
  const IW = '#7b7a72', q = (a, c, d, e, col) => b.add(facets([[a, c, d], [a, d, e]]), col), D = 3;
  q([-9.7, -1.25, 20], [9.7, -1.25, 20], [9.7, -1.25, D], [-9.7, -1.25, D], '#5f625f'); q([-8.75, -5.55, 20], [8.75, -5.55, 20], [8.75, -5.55, D], [-8.75, -5.55, D], '#6c675c'); b.g.at(-1).computeVertexNormals(); q([-9.7, -1.25, D], [9.7, -1.25, D], [8.75, -5.55, D], [-8.75, -5.55, D], IW);
  q([-9.7, -1.25, 20], [-9.7, -1.25, D], [-8.75, -5.55, D], [-8.75, -5.55, 20], IW); q([9.7, -1.25, D], [9.7, -1.25, 9.5], [8.75, -5.55, 9.5], [8.75, -5.55, D], IW); q([9.7, -1.25, 18.5], [9.7, -1.25, 20], [8.75, -5.55, 20], [8.75, -5.55, 18.5], IW);
  for (let i = 0; i < 5; i++) b.box(19.2, .22, .16, 0, -1.4, 5 + i * 3.4, '#494d4c'); for (let i = 0; i < 3; i++) b.rod([-9 + i * 9, -1.35, 19], [-9 + i * 9, -1.35, 3.2], .10, i % 2 ? '#a44a32' : '#4d6d78', 6);
  for (let i = 0; i < 6; i++) { const a = -6.7 + i * 2.66; b.box(2.4, 1.75, .1, a, -6.82, 17.6, i % 2 ? '#4b4a45' : '#565149'); b.box(2.4, .06, 2.2, a, -7.68, 18.7, '#3c3f40'); if (i % 3 === 0) { b.cyl(.45, .45, 1.4, a - .3, -6.95, 18.6, '#5b7078', 12, 0, 0, Math.PI / 2); } else if (i % 3 === 1) { for (let k = 0; k < 3; k++) b.box(.55, .5 + k * .25, .5, a - .7 + k * .7, -7.35 + k * .12, 18.5, ['#8a6a35', '#6a7358', '#7a4a35'][k]); } else b.rod([a - 1.1, -6.4, 18.8], [a + 1.1, -6.4, 18.8], .13, '#a44a32', 8); if (i % 2 === 0) win.box(.7, .06, .1, a, -6.02, 18.9, '#ffcf8c'); }
  for (let j = 0; j < 4; j++) for (const x of [-5.6, 0, 5.6]) win.box(1.7, .06, .2, x, -1.55, 6.6 + j * 3.5, '#ffd9a0');
  // 机库里的备用机、工具箱、牵引车
  { const j = buildJet({ fold: 1 }); j.G.position.set(-3.6, -5.55, 13.6); j.G.rotation.y = Math.PI + .28; j.G.scale.setScalar(.96); add(j.G); } for (const [x, z, c, h] of [[2.2, 5, '#8a6a35', 1], [3.4, 5.2, '#6a7358', 1.5], [4.6, 4.8, '#a44a32', .8], [7, 8, '#6a7358', 1.2], [-7.4, 6, '#8a6a35', 1.3]]) b.box(1, h, .9, x, -5.55 + h / 2, z, c);
  const tractor = (x, y, z, ry) => { const o = b.base; b.base = mat4(x, y, z, 0, ry); b.box(1.15, .36, 1.9, 0, .38, 0, '#c9992a'); b.box(1.0, .22, .7, 0, .64, .5, '#c9992a'); b.box(.5, .34, .12, -.2, .74, -.22, DK); for (const s of [-1, 1]) for (const k of [-.6, .6]) b.cyl(.23, .23, .16, s * .56, .23, k, '#14171a', 10, 0, 0, Math.PI / 2); b.base = o; }; tractor(2.6, -5.55, 15.4, .5); tractor(6.6, 0, -8.5, -.5); tractor(-10.6, 0, 9.5, .2);

  // ---------- 甲板人员：彩色马甲 ----------
  const crew = [], man = (x, z, ry, c, pose = 0, y = 0) => { const o = b.base; b.base = mat4(x, y, z, 0, ry); b.box(.13, .42, .15, -.09, .21, 0, '#2c3440'); b.box(.13, .42, .15, .09, .21, pose === 2 ? -.12 : 0, '#2c3440', pose === 2 ? .3 : 0); b.box(.36, .40, .22, 0, .62, 0, c); b.sph(.125, 0, .95, 0, c, 8); b.box(.17, .08, .06, 0, .95, -.105, '#14181c'); if (pose === 1) { b.rod([-.2, .76, 0], [-.42, 1.18, -.06], .05, c, 5); b.rod([.2, .76, 0], [.42, 1.18, -.06], .05, c, 5); } else if (pose !== 3) { b.rod([-.2, .76, 0], [-.27, .44, -.12], .05, c, 5); b.rod([.2, .76, 0], [.26, .46, -.16], .05, c, 5); } b.base = o; crew.push([x, y, z, ry]); };
  man(-8.6, 1.6, -1.9, '#d0a52c', 3); man(-8.9, 4.6, -1.5, '#4f8a4c'); man(.9, 2.2, 1.3, '#4f8a4c', 2); man(.6, -4.2, .6, '#c8cdca'); man(6.9, -1.6, .8, '#a83a2e'); man(4.4, 12.4, 1.1, '#d0a52c', 1); man(9.7, -19.2, .4, '#3f6ea5'); man(1.2, 17.2, 2.6, '#a83a2e', 0, -5.55); man(-6.5, 17.6, 1.2, '#3f6ea5', 0, -5.55);
  add(b.build(hullMat, { mirror: false })); add(win.build(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, color: new THREE.Color(1.5, 1.5, 1.5) }), { cast: false, receive: false, mirror: false }));
  // 弹射官的手臂：弹射时指向舰艏
  const arm = new THREE.Group(); { const a = new Batch(); a.rod([0, 0, 0], [0, .46, 0], .05, '#d0a52c', 5); arm.add(a.build()); arm.position.set(-8.5, .76, 1.5); arm.rotation.set(.2, 0, .4); add(arm); }

  // ---------- 挡焰板：三块，铰链在前缘 ----------
  const jbd = new THREE.Group(), struts = []; jbd.position.set(JBD.x, .02, JBD.z); { const p = new Batch(); for (let i = -1; i <= 1; i++) { p.box(1.72, .13, 3.0, i * 1.8, .065, 1.5, '#5d666c'); for (let k = 0; k < 6; k++) p.box(1.5, .05, .34, i * 1.8, .145, .4 + k * .45, k % 2 ? '#707a80' : '#828c91'); for (const s of [-1, 1]) p.box(.08, .07, 3.0, i * 1.8 + s * .83, .14, 1.5, '#b9402c'); p.box(1.72, .075, .13, i * 1.8, .14, 2.93, '#d9a92c'); } jbd.add(p.build()); add(jbd); for (let i = 0; i < 6; i++) { const s = new Batch(); s.cyl(.07, .07, 1, 0, .5, 0, '#a8b0b3', 7); const m = s.build(); m.visible = false; struts.push([m, JBD.x + (i - 2.5) * 1.0]); add(m); } }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), setJBD = k => { const a = k * .98; jbd.rotation.x = -a; for (const [m, x] of struts) { m.visible = k > .02; A.set(x, .0, JBD.z + 2.9); B.set(x, Math.sin(a) * 1.75, JBD.z + Math.cos(a) * 1.75); m.position.copy(A); B.sub(A); m.scale.y = Math.max(.01, B.length()); m.quaternion.setFromUnitVectors(Y, B.normalize()); } }; setJBD(0);

  // ---------- 舷侧升降机 ----------
  const elev = new THREE.Group(); { const e = [[12.56, 9.5], [19.5, 9.5], [19.5, 18.5], [12.56, 18.5]], f = new THREE.Mesh(flat(e), deckMat); f.receiveShadow = true; elev.add(f); const p = new Batch(); p.box(6.94, .7, 9, 16.03, -.36, 14, HD); for (const z of [10.2, 14, 17.8]) p.box(6.2, .4, .3, 15.7, -.85, z, H); elev.add(p.build(hullMat, { mirror: false })); add(elev); const g = new Batch(); for (const z of [9.9, 18.1]) g.box(.3, 6, .4, 10.6, -3.4, z, HL); add(g.build()); }
  // 弹射梭
  const shuttle = new THREE.Group(); { const p = new Batch(); p.box(.34, .16, .7, 0, .08, 0, '#b9bfbf'); p.box(.12, .24, .2, 0, .12, .1, '#d9a92c'); shuttle.add(p.build()); shuttle.position.set(CAT.x, 0, CAT.z0 - 3.05); add(shuttle); }

  // ---------- 三色甲板引导灯：蓝=边界，黄=弹射轨道，红=危险区 ----------
  const L = [], put = (x, z, c, s, o = {}) => L.push({ p: [x, .10, z], c, s, d: 1, ...o }), BL = '#2f6bff', AM = '#ffab2e', RE = '#ff2a1a';
  for (let i = 0; i < n - 1; i++) { const [a, c] = OUT[i], [d, e] = OUT[i + 1], l = Math.hypot(d - a, e - c), k = Math.max(1, Math.round(l / 2)); for (let j = 0; j < k; j++) { const t = (j + .5) / k, x = a + (d - a) * t, z = c + (e - c) * t; put(x * (1 - .45 / Math.max(1, Math.abs(x)) * (Math.abs(x) > 1 ? 1 : 0)), z + (i === 4 ? .5 : 0), i === 4 ? RE : BL, .62); } }
  for (let z = 7.5, i = 0; z > -25; z -= 2.1, i++) for (const s of [-1, 1]) put(CAT.x + s * 1.75, z, AM, .60, { b: 3, ph: i / 16 }); for (let z = -4; z > -25; z -= 2.1) for (const s of [-1, 1]) put(3.1 + s * 1.75, z, AM, .5);
  for (const s of [-1, 1]) for (let z = 10.6; z < 15; z += 1.3) put(JBD.x + s * 3.55, z, RE, .62); for (let x = -9.4; x < 6; x += 1.75) if (Math.abs(x - JBD.x) > 3.5) put(x, 16.6, RE, .5);
  for (const z of [9.7, 14, 18.3]) L.push({ p: [19.3, .1, z], c: RE, s: .6, b: 1 });
  { const f = new Batch(); for (const l of L) f.cyl(.085, .12, .07, l.p[0], .035, l.p[2], '#20252a', 8); add(f.build(hullMat, { cast: false })); }
  L.push({ p: [-8.05, 1.34, 1.55], c: '#ffd05a', s: .5 }, { p: [4.0, 1.24, 12.3], c: '#ff8a2a', s: .5 }, { p: [4.8, 1.24, 12.5], c: '#ff8a2a', s: .5 }, { p: [-11.4, -1, 9], c: '#ffbe72', s: .7 }, { p: [0, .35, -26.8], c: '#eaf4ff', s: .6 });
  return { deck, setJBD, elev, shuttle, arm, lamps: L };
}
