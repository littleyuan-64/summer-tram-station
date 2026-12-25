// 车站：站台、候车亭、长椅、贩卖机、站牌、电线杆、路灯、自行车、猫、风铃
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { U, Batch, toon, rr, pick, canvasTex, textTex, JP, panel, glow, mat4, clamp, noise2 } from './core.js';
import { groundY, trackZ, trackY, track } from './island.js';

export const PY = 2.05; // 站台面高度
const txt = (w, h, f) => { const t = canvasTex(w, h, f); textTex.push(t); return t; };

export function buildStation(scene, lamps) {
  const G = new THREE.Group(); scene.add(G); const sway = [], b = new Batch();
  // ---------- 站台 ----------
  b.box(23, 1.5, 4.3, 0, PY - .87, .5, '#c9bda9'); b.box(23.2, .16, 4.5, 0, PY - .08, .52, '#e6dcc8');
  b.box(23.2, .1, .34, 0, PY - .2, 2.66, '#f7f1e4');
  for (let x = -11.2; x < 11.4; x += 1.6) b.box(.05, 1.1, .05, x, PY - .8, 2.66, '#9c8f7c');
  for (let x = -11.3; x < 11.4; x += .46) b.box(.4, .03, .4, x + .06, PY + .01, 2.05, '#f7c83a');
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(.42, 1.6 - i * .26, 2.2, s * (11.75 + i * .4), PY - .99 - i * .13, -.35, '#d8ccb6');
  // 栏杆
  const rail = (x0, x1, z) => { const n = Math.round((x1 - x0) / 1.5); for (let i = 0; i <= n; i++) b.cyl(.045, .045, 1.05, x0 + (x1 - x0) * i / n, PY + .52, z, '#f3efe4', 8); for (const y of [.55, 1.02]) b.rod([x0, PY + y, z], [x1, PY + y, z], .035, '#f3efe4'); };
  rail(4.6, 11.4, -1.55); rail(-11.4, -9.3, -1.55);
  // ---------- 候车亭 x∈[-8.6,-3.2] ----------
  const x0 = -8.6, x1 = -3.2, zb = -1.35, zf = 1.05, W = '#9a6a48', W2 = '#b98259', W3 = '#7c5239';
  for (const x of [x0, x1]) for (const z of [zb, zf]) { b.box(.17, 2.62, .17, x, PY + 1.31, z, W3); b.box(.3, .14, .3, x, PY + .07, z, '#b8ac98'); }
  b.box(.14, 2.6, .14, -5.9, PY + 1.3, zb, W3);
  b.box(x1 - x0 + .5, .18, .16, (x0 + x1) / 2, PY + 2.62, zf, W3); b.box(x1 - x0 + .5, .18, .16, (x0 + x1) / 2, PY + 2.92, zb, W3);
  for (const x of [x0, x1, -5.9]) b.rod([x, PY + 2.94, zb - .35], [x, PY + 2.58, zf + .55], .07, W3);
  for (const s of [[x0, 1], [x1, -1]]) b.rod([s[0] + s[1] * .06, PY + 2.05, zf], [s[0] + s[1] * .6, PY + 2.58, zf], .05, W3);
  // 后墙木板（带窗）
  for (let i = 0, x = x0 + .16; x < x1 - .05; x += .3, i++) { const c = pick([W, W2, '#a8754f', '#8f6243']); const win = (x > -8.1 && x < -6.5) || (x > -5.3 && x < -3.7); if (win) { b.box(.285, 1.02, .07, x, PY + .56, zb, c); b.box(.285, .52, .07, x, PY + 2.56, zb, c); } else b.box(.285, 2.75, .07, x, PY + 1.42, zb, c); }
  for (const c of [-7.3, -4.5]) { b.box(1.75, .09, .14, c, PY + 1.1, zb, '#f1e6cf'); b.box(1.75, .09, .14, c, PY + 2.28, zb, '#f1e6cf'); b.box(.07, 1.2, .1, c, PY + 1.7, zb, '#f1e6cf'); b.box(1.6, .05, .08, c, PY + 1.7, zb, '#f1e6cf'); }
  for (const x of [x0, x1]) for (let z = zb + .2; z < zb + 1.6; z += .29) { b.box(.07, 1.05, .275, x, PY + .58, z, pick([W, W2, '#8f6243'])); } for (const x of [x0, x1]) b.box(.12, .08, 1.5, x, PY + 1.13, zb + .82, '#f1e6cf');
  // 长椅
  for (let i = 0; i < 4; i++) b.box(3.5, .055, .125, -6, PY + .5, -.98 + i * .145, i % 2 ? '#6fae9c' : '#7cbcaa'); for (let i = 0; i < 3; i++) b.box(3.5, .125, .045, -6, PY + .7 + i * .155, -1.13 - i * .02, i % 2 ? '#6fae9c' : '#7cbcaa');
  for (const x of [-7.5, -6, -4.5]) { b.box(.07, .48, .5, x, PY + .24, -.78, '#5a4a42'); b.box(.06, .6, .06, x, PY + .75, -1.17, '#5a4a42'); }
  // 坐垫、草帽、波子汽水
  b.add(new RoundedBoxGeometry(.5, .09, .46, 3, .04), '#e8705a', mat4(-7.2, PY + .575, -.76, 0, .1)); b.cyl(.27, .27, .025, -4.75, PY + .55, -.74, '#f2d78c', 24, .04); b.cyl(.12, .15, .13, -4.75, PY + .62, -.74, '#f2d78c', 18); b.cyl(.154, .156, .045, -4.75, PY + .585, -.74, '#d8493c', 18);
  b.cyl(.045, .05, .15, -5.22, PY + .605, -.7, '#9fe0ea', 10); b.cyl(.026, .04, .08, -5.22, PY + .715, -.7, '#9fe0ea', 10); b.cyl(.03, .03, .03, -5.22, PY + .765, -.7, '#3f8fd0', 10);
  // 消防桶、花盆、竹筐
  for (const [x, z, c] of [[-2.86, .55, '#c98458'], [-2.88, .05, '#b8734b'], [-9, .8, '#c98458'], [10.6, -1.1, '#b8734b'], [9.9, -1.15, '#c98458']]) { b.cyl(.19, .14, .3, x, PY + .15, z, c, 14); b.cyl(.21, .21, .06, x, PY + .3, z, c, 14); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .045 * Math.sqrt(i) * 1.5; b.sph(.085, x + Math.cos(a) * r, PY + .46 + .05 * Math.cos(i), z + Math.sin(a) * r, i % 3 ? '#5da24a' : pick(['#ff7f8e', '#ffd24a', '#fff', '#ff9fc2']), 1, .9, 1, 7); } }
  // 灯柱
  const lampPost = (x, z, h = 3.9) => { b.cyl(.05, .075, h, x, PY + h / 2, z, '#4d6b62', 10); b.cyl(.13, .16, .22, x, PY + .11, z, '#4d6b62', 10); b.rod([x, PY + h - .1, z], [x, PY + h + .12, z + .75], .035, '#4d6b62'); b.cyl(.06, .34, .2, x, PY + h, z + .78, '#e9efe6', 18); b.cyl(.07, .07, .08, x, PY + h + .12, z + .78, '#4d6b62', 10); lamps.bulb(G, x, PY + h - .13, z + .78, .1); G.add(glow(3.2, '#ffcf87', x, PY + h - .16, z + .78, .85)); };
  lampPost(7.6, -1.2); lampPost(-10.4, -1.2);
  // 邮筒
  b.cyl(.2, .2, .95, 10.95, PY + .5, .1, '#d8412f', 18); b.sph(.21, 10.95, PY + .98, .1, '#d8412f', 1, .5, 1); b.cyl(.24, .24, .05, 10.95, PY + .95, .1, '#b93425', 18); b.cyl(.24, .24, .08, 10.95, PY + .04, .1, '#3f3a3a', 18); b.box(.2, .035, .03, 10.95, PY + .82, .3, '#3a2320'); b.box(.15, .18, .02, 10.95, PY + .6, .3, '#fff4e2');
  // 时刻表架
  for (const x of [4.95, 5.95]) b.cyl(.035, .035, 1.75, x, PY + .87, -1.05, '#4d6b62', 8); b.box(1.16, .94, .07, 5.45, PY + 1.35, -1.05, '#4d6b62');
  // 贩卖机机体
  for (const [x, c] of [[-1.95, '#e2513f'], [-.72, '#f4f6f4']]) { b.add(new RoundedBoxGeometry(1.08, 1.92, .78, 3, .05), c, mat4(x, PY + 1.03, -1.0)); b.box(.98, .1, .66, x, PY + .05, -1, '#4a4442'); }
  b.cyl(.17, .14, .52, .1, PY + .26, -1.1, '#5fa5c9', 14); b.cyl(.18, .18, .06, .1, PY + .53, -1.1, '#f4f6f4', 14);
  // 站牌
  for (const x of [1.35, 3.65]) b.box(.09, 2.25, .09, x, PY + 1.12, -.95, '#f4efe2'); b.box(2.56, 1.06, .08, 2.5, PY + 1.72, -.95, '#f7f4ea'); b.box(2.7, .07, .2, 2.5, PY + 2.29, -.95, '#4d6b62');
  G.add(b.build());

  // 波纹铁皮屋顶
  { const w = x1 - x0 + 1.3, d = 3.75, g = new THREE.PlaneGeometry(w, d, 150, 6); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 21) * .045); g.computeVertexNormals();
    const rust = canvasTex(1024, 512, (x, W, H) => { x.fillStyle = '#6fa59b'; x.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { x.globalAlpha = .22; x.fillStyle = pick(['#83b8ab', '#5d9489', '#92c4b4', '#6a9f98']); x.fillRect(rr(0, W), rr(0, H), rr(3, 14), rr(30, 200)); } for (let i = 0; i < 1900; i++) { const X = rr(0, W), Y = rr(0, H), n = noise2(X * .012, Y * .014) + .35 * (Y / H); if (n < .68) continue; x.globalAlpha = clamp((n - .62) * 2.4, 0, .75); x.fillStyle = pick(['#b5623a', '#c97a45', '#9a4f30', '#d78f55']); x.beginPath(); x.ellipse(X, Y, rr(3, 13), rr(6, 34), 0, 0, 7); x.fill(); } x.globalAlpha = .35; for (const Y of [170, 340]) { x.fillStyle = '#3f5f58'; x.fillRect(0, Y, W, 4); } x.globalAlpha = 1; });
    const m = new THREE.Mesh(g, toon({ map: rust, side: THREE.DoubleSide })); m.position.set((x0 + x1) / 2, PY + 2.87, -.05); m.rotation.x = .185; m.castShadow = m.receiveShadow = true; G.add(m);
    const e = new Batch(); e.box(w + .06, .13, .07, 0, -.03, d / 2, '#7c5239'); e.box(w + .06, .13, .07, 0, -.03, -d / 2, '#7c5239'); for (const s of [-1, 1]) e.box(.07, .13, d, s * w / 2, -.03, 0, '#7c5239'); const eg = e.build(); eg.position.copy(m.position); eg.rotation.copy(m.rotation); G.add(eg); }
  // 玻璃窗
  for (const c of [-7.3, -4.5]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), new THREE.MeshBasicMaterial({ color: '#d8f2f5', transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false })); g.position.set(c, PY + 1.7, zb); G.add(g); }
  // 候车亭檐下招牌
  const name = txt(1024, 160, (x, W, H) => { x.fillStyle = '#f7efd9'; x.fillRect(0, 0, W, H); x.strokeStyle = '#7c5239'; x.lineWidth = 14; x.strokeRect(7, 7, W - 14, H - 14); x.fillStyle = '#4a3328'; x.font = `700 92px ${JP}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ひまわり海岸駅', W / 2, H / 2 + 6); });
  { const s = new Batch(); s.box(2.6, .42, .06, 0, 0, 0, '#7c5239'); const g = s.build(); g.position.set(-5.9, PY + 2.52, zf + .16); g.add(panel(2.54, .37, name, 0, 0, .034)); G.add(g); }
  // 站牌面
  G.add(panel(2.44, .96, txt(976, 384, (x, W, H) => { x.fillStyle = '#fffdf5'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.fillStyle = '#2d3a44'; x.font = `700 118px ${JP}`; x.fillText('ひまわり海岸', W / 2, 142); x.font = `500 42px ${JP}`; x.fillText('Himawari-Kaigan', W / 2, 206); x.fillStyle = '#f6b52b'; x.fillRect(0, 236, W, 44); x.fillStyle = '#e2513f'; x.beginPath(); x.moveTo(W / 2 - 30, 226); x.lineTo(W / 2 + 14, 226); x.lineTo(W / 2 + 44, 258); x.lineTo(W / 2 + 14, 290); x.lineTo(W / 2 - 30, 290); x.fill(); x.fillStyle = '#2d3a44'; x.font = `500 46px ${JP}`; x.textAlign = 'left'; x.fillText('かぜのおか', 34, 348); x.textAlign = 'right'; x.fillText('しおさい', W - 34, 348); }), 2.5, PY + 1.72, -.897));
  G.add(panel(1.06, .84, txt(530, 420, (x, W, H) => { x.fillStyle = '#fffaf0'; x.fillRect(0, 0, W, H); x.fillStyle = '#e2513f'; x.fillRect(0, 0, W, 66); x.fillStyle = '#fff'; x.font = `700 40px ${JP}`; x.textAlign = 'center'; x.fillText('時刻表', W / 2, 47); x.font = `500 25px ${JP}`; for (let r = 0; r < 9; r++) { x.fillStyle = r % 2 ? '#fff' : '#fbeecb'; x.fillRect(20, 80 + r * 36, W - 40, 34); x.fillStyle = '#e2513f'; x.textAlign = 'left'; x.fillText(String(6 + r * 2), 36, 106 + r * 36); x.fillStyle = '#3a4650'; for (let k = 0; k < 4; k++) x.fillText(String((r * 7 + k * 14 + 3) % 60).padStart(2, '0'), 120 + k * 96, 106 + r * 36); } }), 5.45, PY + 1.35, -1.01));
  // 旧海报
  const poster = (c1, c2, t, x, y, w, h) => G.add(panel(w, h, txt(200, 280, (X, W, H) => { const g = X.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c1); g.addColorStop(1, c2); X.fillStyle = g; X.fillRect(0, 0, W, H); X.fillStyle = 'rgba(255,255,255,.9)'; X.beginPath(); X.arc(W * .62, H * .36, 34, 0, 7); X.fill(); X.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 4; i++) { X.beginPath(); X.ellipse(W / 2, H * .7 + i * 20, 130 - i * 14, 10, 0, 0, 7); X.fill(); } X.fillStyle = '#fff'; X.font = `700 40px ${JP}`; X.textAlign = 'center'; X.fillText(t, W / 2, H - 26); }), x, y, zb + .045));
  poster('#4fb3e8', '#1f6fb8', '夏祭り', -6.24, PY + 1.72, .42, .6); poster('#ffb35c', '#ef6f6c', '花火', -8.32, PY + 1.55, .3, .44);
  // 贩卖机正面
  const vend = (x, body, dark, label) => {
    const paint = (lit) => (X, W, H) => {
      X.fillStyle = lit ? '#000' : body; X.fillRect(0, 0, W, H); X.fillStyle = lit ? '#fff3d6' : '#eaf6f8'; X.fillRect(22, 26, W - 44, 330); const C = ['#e2513f', '#3f8fd0', '#f6b52b', '#4fae6a', '#fff', '#8d6bd0', '#ff8fb0', '#7a4a2c'];
      for (let r = 0; r < 3; r++) { X.fillStyle = lit ? '#c9a878' : '#a9bcc2'; X.fillRect(22, 122 + r * 108, W - 44, 7); for (let i = 0; i < 7; i++) { const cx = 38 + i * 45, y = 48 + r * 108, c = C[(i * 3 + r * 2 + (dark ? 1 : 0)) % 8]; X.globalAlpha = lit ? .8 : 1; X.fillStyle = c; X.fillRect(cx, y, 28, 66); X.fillStyle = 'rgba(255,255,255,.55)'; X.fillRect(cx + 4, y, 6, 66); X.fillStyle = '#ffffff'; X.fillRect(cx + 3, y + 22, 22, 18); X.globalAlpha = 1; X.fillStyle = lit ? (r < 2 ? '#8fd4ff' : '#ff9a6a') : (r < 2 ? '#3f8fd0' : '#e2513f'); X.fillRect(cx + 2, y + 84, 24, 9); } }
      if (lit) return; X.fillStyle = dark ? '#3f8fd0' : '#fff'; X.fillRect(22, 374, W - 44, 60); X.fillStyle = dark ? '#fff' : '#e2513f'; X.font = `700 38px ${JP}`; X.textAlign = 'center'; X.fillText(label, W / 2, 418);
      X.fillStyle = '#5a5f63'; X.fillRect(W - 96, 452, 56, 92); X.fillStyle = '#d6dadc'; X.fillRect(W - 86, 462, 36, 8); X.fillRect(W - 82, 486, 28, 34); X.fillStyle = '#33383b'; X.fillRect(40, 566, W - 80, 66); X.fillStyle = '#4d5357'; X.fillRect(48, 574, W - 96, 34); X.fillStyle = 'rgba(255,255,255,.35)'; X.fillRect(40, 460, 170, 70);
    };
    const m = panel(1, 1.82, txt(360, 660, paint(false)), x, PY + 1.03, -.605, 0, { emissive: '#ffffff', emissiveMap: canvasTex(360, 660, paint(true)), emissiveIntensity: .3 }); G.add(m); lamps.vend.push(m.material); G.add(glow(2.9, dark ? '#bfe6ff' : '#ffd9a0', x, PY + 1.4, -.4, .28));
  };
  vend(-1.95, '#e2513f', false, 'つめた〜い'); vend(-.72, '#f4f6f4', true, 'なつサイダー');

  // ---------- 可摇晃的物件 ----------
  const hang = (x, y, z, amp, sp, f) => { const g = new THREE.Group(); g.position.set(x, y, z); f(g); G.add(g); sway.push({ g, amp, sp, ph: rr(0, 6) }); return g; };
  const chime = (x, c) => hang(x, PY + 2.52, zf - .02, .2, 2.4, g => {
    const k = new Batch(); k.rod([0, 0, 0], [0, -.2, 0], .006, '#6b5a50', 4); k.torus(.075, .008, 0, -.33, 0, '#8fd0e6', Math.PI / 2); k.rod([0, -.2, 0], [0, -.5, 0], .004, '#6b5a50', 4); k.sph(.018, 0, -.33, 0, '#ffd24a', 1, 1, 1, 8); g.add(k.build());
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.105, 20, 12, 0, 6.3, 0, 2.2), toon({ color: '#bfeaf6', transparent: true, opacity: .55, side: THREE.DoubleSide }, { rim: 1.4 })); dome.position.y = -.28; g.add(dome); const d2 = new THREE.Mesh(new THREE.SphereGeometry(.107, 20, 6, 0, 6.3, 1.25, .35), toon({ color: c, transparent: true, opacity: .8 })); d2.position.y = -.28; g.add(d2);
    const s = new THREE.Group(); s.position.y = -.5; const t = panel(.085, .32, canvasTex(48, 180, (X, W, H) => { X.fillStyle = '#fffaf0'; X.fillRect(0, 0, W, H); X.fillStyle = c; X.fillRect(0, 0, W, 22); X.fillRect(0, H - 14, W, 14); X.beginPath(); X.arc(24, 78, 13, 0, 7); X.fill(); }), 0, -.16, 0, 0, { side: THREE.DoubleSide }); s.add(t); g.add(s); g.userData.strip = s;
  });
  chime(-4.1, '#e2513f'); chime(-7.75, '#3f8fd0');
  // 候车亭吊灯
  hang(-5.9, PY + 2.66, -.15, .05, 1.3, g => { const k = new Batch(); k.rod([0, .1, 0], [0, -.26, 0], .01, '#4a3f3a', 4); k.cyl(.05, .24, .15, 0, -.3, 0, '#4d6b62', 18); g.add(k.build()); lamps.bulb(g, 0, -.38, 0, .07); g.add(glow(3.4, '#ffc678', 0, -.4, 0, .8)); });
  // 小吊牌
  hang(-6, PY + 2.28, zf + .16, .1, 1.7, g => { const k = new Batch(); for (const s of [-.3, .3]) k.rod([s, .06, 0], [s, -.04, 0], .008, '#4a3f3a', 4); k.box(.86, .22, .03, 0, -.15, 0, '#f7efd9'); g.add(k.build()); g.add(panel(.82, .19, txt(328, 76, (X, W, H) => { X.fillStyle = '#f7efd9'; X.fillRect(0, 0, W, H); X.fillStyle = '#e2513f'; X.font = `700 44px ${JP}`; X.textAlign = 'center'; X.fillText('海ゆき のりば', W / 2, 54); }), 0, -.15, .017)); });
  // 站牌轻晃：灯柱上的圆形挂牌
  hang(7.6, PY + 3.25, -.95, .16, 1.9, g => { const k = new Batch(); k.rod([0, .02, -.25], [0, .02, .3], .02, '#4d6b62'); k.add(new THREE.CylinderGeometry(.33, .33, .04, 28), '#fffdf5', mat4(0, -.42, .05, Math.PI / 2)); k.rod([0, 0, .05], [0, -.1, .05], .01, '#4d6b62', 4); g.add(k.build()); const f = new THREE.Mesh(new THREE.CircleGeometry(.31, 30), toon({ map: txt(200, 200, (X) => { X.fillStyle = '#f6b52b'; X.fillRect(0, 0, 200, 200); X.fillStyle = '#fffdf5'; X.beginPath(); X.arc(100, 100, 80, 0, 7); X.fill(); X.fillStyle = '#e2513f'; X.font = `700 92px ${JP}`; X.textAlign = 'center'; X.fillText('夏', 100, 133); }) })); f.position.set(0, -.42, .072); g.add(f); });

  // ---------- 橘猫 ----------
  const cat = new THREE.Group(); { const k = new Batch(), O = '#f2a552', Wt = '#fff6e6', Dk = '#d98236'; k.sph(.2, 0, .14, 0, O, 1.35, .72, .9); k.sph(.15, .02, .08, .07, Wt, 1.35, .6, .75); k.sph(.13, -.27, .19, .04, O, 1.08, .92, 1); k.sph(.07, -.33, .155, .1, Wt, 1.05, .7, .9, 10); for (const s of [-.07, .07]) k.add(new THREE.ConeGeometry(.045, .09, 4), O, mat4(-.27 + s, .315, .02, 0, .7)); for (const s of [-.055, .045]) k.box(.04, .008, .01, -.29 + s, .2, .172, '#5a3a28', 0, 0, s < 0 ? .2 : -.2); k.sph(.013, -.3, .172, .175, '#e98a80', 1, 1, 1, 6); for (let i = 0; i < 3; i++) k.torus(.15, .012, .02 + i * .09, .14, 0, Dk, 0, Math.PI / 2, 0, Math.PI, 12); k.sph(.05, -.18, .04, .17, Wt, 1.5, .7, 1, 8); cat.add(k.build()); }
  const tail = new THREE.Group(); { const k = new Batch(), cv = new THREE.CatmullRomCurve3([[0, 0, 0], [.14, .02, .07], [.16, .01, .2], [.05, 0, .27]].map(p => new THREE.Vector3(...p))); k.add(new THREE.TubeGeometry(cv, 12, .035, 8), '#e8964a'); k.sph(.036, .05, 0, .27, '#fff6e6', 1, 1, 1, 8); tail.add(k.build()); tail.position.set(.22, .09, 0); cat.add(tail); } cat.position.set(-6.1, PY + .53, -.78); G.add(cat);

  // ---------- 自行车（树下） ----------
  { const k = new Batch(), F = '#3f9aa8', D = '#4a4442', rW = .34; for (const x of [-.54, .54]) { k.torus(rW, .026, x, rW + .02, 0, D); k.torus(rW - .035, .009, x, rW + .02, 0, '#e9ecec'); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.rod([x, rW + .02, 0], [x + Math.cos(a) * rW * .94, rW + .02 + Math.sin(a) * rW * .94, 0], .003, '#d6dadb', 3); } k.torus(rW + .045, .018, x, rW + .02, 0, F, 0, 0, x > 0 ? .1 : .7, 2.3, 16); k.cyl(.03, .03, .1, x, rW + .02, 0, '#b8bcbd', 8, Math.PI / 2); }
    const bb = [-.04, .3, 0], st = [-.2, .78, 0], hd = [.36, .76, 0], fr = [.54, .36, 0], rh = [-.54, .36, 0]; k.rod(bb, st, .02, F); k.rod([.35, .62, 0], bb, .024, F); k.rod([.36, .7, 0], [-.16, .52, 0], .02, F); k.rod(rh, bb, .013, F); k.rod(rh, [-.18, .7, 0], .012, F); k.rod(fr, hd, .018, F); k.rod(hd, [.33, .98, 0], .016, '#c9cdce'); k.rod([.33, .98, -.24], [.33, .98, .24], .014, '#c9cdce'); for (const s of [-1, 1]) { k.rod([.33, .98, s * .24], [.18, .95, s * .27], .02, '#8a5a3c'); } k.add(new RoundedBoxGeometry(.27, .07, .16, 3, .03), '#8a5a3c', mat4(-.22, .83, 0)); k.torus(.075, .012, -.04, .3, .04, '#c9cdce'); k.rod([-.04, .3, .05], [.03, .16, .09], .012, '#c9cdce'); k.box(.09, .025, .08, .03, .15, .12, D); k.box(.32, .02, .15, -.56, .76, 0, '#c9cdce'); k.rod([-.6, .76, .06], [-.54, .36, .05], .008, '#c9cdce', 4);
    for (let i = 0; i < 5; i++) { const y = .66 + i * .055, s = .8 + i * .05; for (const z of [-1, 1]) k.rod([.45, y, z * .15 * s], [.45 + .28 * s, y, z * .15 * s], .009, '#c79a62', 4); for (const x of [.45, .45 + .28 * s]) k.rod([x, y, -.15 * s], [x, y, .15 * s], .009, '#c79a62', 4); } for (let i = 0; i < 6; i++) { const x = .46 + i * .05; for (const z of [-1, 1]) k.rod([x, .65, z * .12], [x + .02, .9, z * .15], .007, '#c79a62', 4); } k.box(.27, .012, .26, .58, .655, 0, '#c79a62');
    for (let i = 0; i < 3; i++) { const x = .52 + i * .07, z = (i - 1) * .07; k.rod([x, .66, z], [x + .02, 1.08 + i * .03, z * 1.3], .009, '#5d9a3c', 4); for (let p = 0; p < 9; p++) { const a = p / 9 * 6.283; k.sph(.028, x + .02 + Math.cos(a) * .065, 1.08 + i * .03 + Math.sin(a) * .065, z * 1.3 + .02, '#ffcf2e', 1.1, 1.1, .5, 6); } k.sph(.045, x + .02, 1.08 + i * .03, z * 1.3 + .03, '#7a4519', 1, 1, .5, 8); }
    const g = k.build(), x = -6.2, z = -7.6; g.position.set(x, groundY(x, z), z); g.rotation.set(.06, -.35, 0, 'YXZ'); g.scale.setScalar(1.35); G.add(g); }

  // ---------- 电线杆、接触网与随风的电线 ----------
  const pb = new Batch(), seg = [], wireN = 14;
  const wire = (a, b, sag, o = 1) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b); let p = null; for (let i = 0; i <= wireN; i++) { const t = i / wireN, q = A.clone().lerp(B, t), w = 4 * t * (1 - t); q.y -= sag * w; q.w = w * sag * o; if (p) seg.push(p, q); p = q; } };
  const poles = [[-19.5, -1.6], [-11.9, -2.5], [1.2, -2.5], [13.6, -3.4], [21.8, -3.6]], H = 9.2, tops = [];
  poles.forEach(([x, z], i) => { const y = groundY(x, z); pb.cyl(.11, .17, H, x, y + H / 2, z, '#b7a99a', 10); const arms = [[H - .4, 1], [H - 1.15, .82]]; for (const [h, w] of arms) { pb.box(.1, .1, w * 2, x, y + h, z, '#8c7f74'); for (const o of [-.9, -.35, .35, .9]) { pb.cyl(.04, .05, .14, x, y + h + .12, z + o * w, '#f4f1ea', 8); } } if (i === 1 || i === 3) { pb.cyl(.24, .24, .66, x + .02, y + H - 2.15, z + .4, '#a9b4b2', 16); pb.cyl(.26, .26, .05, x + .02, y + H - 1.8, z + .4, '#8d9896', 16); } for (let k = 0; k < 7; k++) pb.box(.02, .02, .42, x, y + 2.3 + k * .55, z, '#8c7f74'); pb.box(.24, .55, .02, x, y + 1.75, z + .165, '#f6c93c'); tops.push([x, y, z]); });
  for (let i = 0; i < tops.length - 1; i++) { const A = tops[i], B = tops[i + 1]; for (const [h, w] of [[H - .4, 1], [H - 1.15, .82]]) for (const o of [-.9, -.35, .35, .9]) wire([A[0], A[1] + h + .2, A[2] + o * w], [B[0], B[1] + h + .2, B[2] + o * w], .55 + .12 * o, 1); wire([A[0], A[1] + H - 2.6, A[2]], [B[0], B[1] + H - 2.6, B[2]], .8); }
  wire([tops[1][0], tops[1][1] + H - 2.4, tops[1][2]], [-8.6, PY + 3, -1.4], .3); wire([tops[2][0], tops[2][1] + H - 2.4, tops[2][2]], [-.7, PY + 2, -1.3], .25); wire([tops[2][0], tops[2][1] + H - 2.6, tops[2][2]], [7.6, PY + 3.9, -1.2], .35);
  // 接触网立柱沿海上延伸
  const P = new THREE.Vector3(), Q = new THREE.Vector3(); let prev = null; const CW = 5.05;
  let ps = 0; for (let k = -13.5; k <= 13.5; k++) { const s = k * 22 + (k === -.5 ? -5.5 : 0); track.at(s, P); track.at(s + .5, Q); Q.sub(P).setY(0).normalize(); const o = 2.35, nx = -Q.z * o, nz = Q.x * o, px = P.x + nx, pz = P.z + nz; pb.cyl(.085, .12, 7.4, px, P.y + 2.7, pz, '#8c7f74', 8); pb.rod([px, P.y + CW + .75, pz], [P.x - nx * .12, P.y + CW + .62, P.z - nz * .12], .035, '#8c7f74', 6); pb.rod([px, P.y + CW + 1.25, pz], [P.x, P.y + CW + .65, P.z], .02, '#8c7f74', 5); pb.cyl(.045, .045, .2, P.x + nx * .3, P.y + CW + .68, P.z + nz * .3, '#f4f1ea', 8); const c = [P.x, P.y + CW, P.z], u = [P.x, P.y + CW + .6, P.z]; seg.push(Object.assign(new THREE.Vector3(...u), { w: 0 }), Object.assign(new THREE.Vector3(...c), { w: 0 }));
    if (prev) { let p = null, l = null; for (let i = 0; i <= 8; i++) { const t = i / 8; track.at(ps + (s - ps) * t, Q); const a = Object.assign(new THREE.Vector3(Q.x, Q.y + CW, Q.z), { w: 0 }), b2 = Object.assign(new THREE.Vector3(Q.x, Q.y + CW + .6 - 4 * t * (1 - t) * .42, Q.z), { w: t * (1 - t) * .5 }); if (p) { seg.push(p, a, l, b2); if (i % 2 === 0) seg.push(a, b2); } p = a; l = b2; } } prev = c; ps = s; }
  G.add(pb.build({ receive: false }));
  { const g = new THREE.BufferGeometry().setFromPoints(seg); g.setAttribute('w', new THREE.Float32BufferAttribute(seg.map(q => q.w), 1)); const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, uniforms: U, vertexShader: `attribute float w;uniform float uT,uWind;varying float vD;void main(){vec3 p=position;float s=sin(uT*1.6+position.x*.05+position.z*.3);p.z+=s*w*.28*uWind;p.y+=cos(uT*2.3+position.x*.07+position.z)*w*.09*uWind;vec4 v=modelViewMatrix*vec4(p,1.);vD=length(v.xyz);gl_Position=projectionMatrix*v;}`, fragmentShader: `uniform vec3 uInk,uFogC;varying float vD;void main(){gl_FragColor=vec4(uInk*.9,.8*(1.-smoothstep(40.,260.,vD)));}` })); m.frustumCulled = false; G.add(m); }

  return { update(t, wt, wind) {
    for (const s of sway) { s.g.rotation.x = (Math.sin(wt * s.sp + s.ph) * .7 + Math.sin(wt * s.sp * 1.7 + s.ph * 2) * .3) * s.amp * wind; s.g.rotation.z = Math.sin(wt * s.sp * .8 + s.ph) * s.amp * .5 * wind; const q = s.g.userData.strip; if (q) { q.rotation.x = Math.sin(wt * 3.4 + s.ph) * .5 * wind; q.rotation.y = Math.sin(wt * 1.2 + s.ph) * 1.1 * wind; } }
    const br = 1 + Math.sin(t * 1.5) * .025; cat.scale.set(1, br, 1); tail.rotation.y = Math.sin(t * .9) * .35 + Math.max(0, Math.sin(t * .31)) * .3;
  } };
}
