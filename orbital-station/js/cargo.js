// 小型货运飞船：对接环在原点，机头朝 −z；四片 X 形太阳翼与姿控喷口
import * as THREE from 'three';
import { Batch, hull, dark, foil, solar, canvasTex } from './core.js';

const PI = Math.PI;
export const JETS = [[.72, 0, 1.0, 1, 0, 0], [-.72, 0, 1.0, -1, 0, 0], [0, .72, 1.0, 0, 1, 0], [0, -.72, 1.0, 0, -1, 0], [.45, .45, .62, .3, .3, -1], [-.45, -.45, .62, -.3, -.3, -1], [0, 0, 4.1, 0, 0, 1]];
export function buildCargo(scene) {
  const G = new THREE.Group(); scene.add(G); const w = new Batch(), d = new Batch(), au = new Batch(), lathe = (b, p, c) => b.add(new THREE.LatheGeometry(p.map(([z, r]) => new THREE.Vector2(r, z)), 40), c, new THREE.Matrix4().makeRotationX(PI / 2), 4.5, 1);
  d.cyl(.52, .52, .16, 0, 0, .08, '#b9bec6', 32, PI / 2, 0, 0, true); d.tor(.50, .04, 0, 0, .02, '#8d939c'); d.cyl(.40, .40, .05, 0, 0, .14, '#1b1d22', 28, PI / 2); for (let i = 0; i < 3; i++) { const a = -PI / 2 + i * PI * 2 / 3; d.box(.18, .05, .22, Math.cos(a) * .44, Math.sin(a) * .44, -.02, '#c9ced6', -.25, 0, a - PI / 2); }
  lathe(w, [[.15, .52], [.55, .86], [.60, .88], [2.35, .88], [2.40, .82]], '#eceef1'); for (const z of [.60, 1.15, 1.75, 2.35]) d.cyl(.90, .90, .05, 0, 0, z, '#c3c8cf', 40, PI / 2);
  lathe(au, [[2.40, .80], [2.45, .84], [3.35, .84], [3.55, .60]], '#cf9440'); d.cyl(.86, .86, .06, 0, 0, 3.36, '#6e747d', 40, PI / 2); d.cyl(.24, .44, .52, 0, 0, 3.80, '#34383f', 28, -PI / 2, 0, 0, true); d.cyl(.18, .18, .2, 0, 0, 3.58, '#6e747d', 16, PI / 2);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2, x = Math.cos(a), y = Math.sin(a); d.box(.16, .16, .22, x * .92, y * .92, 1.0, '#e2e4e8', 0, 0, a); for (const s of [-1, 1]) d.cyl(.02, .045, .10, x * .92 - y * s * .12, y * .92 + x * s * .12, 1.0, '#2b2f36', 10, 0, 0, a + (s > 0 ? 0 : PI)); d.cyl(.05, .10, .18, Math.cos(a + .785) * .55, Math.sin(a + .785) * .55, 3.62, '#34383f', 12, -PI / 2, 0, 0, true); }
  for (let i = 0; i < 12; i++) { const a = i * .5236 + .2; w.box(.20, .05, .34, Math.cos(a) * .89, Math.sin(a) * .89, .9 + (i % 4) * .4, i % 3 ? '#dfe2e6' : '#8e949d', 0, 0, a - PI / 2); } d.rod([.3, .8, .7], [.3, 1.0, .35], .02, '#b9bec6'); d.box(.10, .10, .12, .3, 1.02, .32, '#1b1d22');
  const g = new THREE.PlaneGeometry(2.7, .95), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 14, u.getY(i) * 5); g.translate(1.35 + 1.05, 0, 0);
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, p = new THREE.Group(), m = new THREE.Mesh(g, solar); m.rotation.x = PI / 2 - .9; m.castShadow = m.receiveShadow = true; p.add(m); p.rotation.z = a; p.position.z = 2.9; G.add(p); d.rod([Math.cos(a) * .8, Math.sin(a) * .8, 2.9], [Math.cos(a) * 1.08, Math.sin(a) * 1.08, 2.9], .035, '#b9bec6'); }
  const tx = canvasTex(1024, 256, (x, W, H) => { x.fillStyle = '#1d3f7c'; x.font = '600 130px "Saira","Arial Narrow",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SWALLOW 7', W / 2, H / 2 + 6); }, true);
  for (const s of [-1, 1]) { const c = new THREE.CylinderGeometry(.915, .915, 1.5, 20, 1, true, -.24, .48); c.rotateZ(PI / 2); const q = c.attributes.uv; for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i); q.setXY(i, 1 - b, a); } const m = new THREE.Mesh(c, new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.set(0, s * PI / 2, 0); m.position.z = 1.45; const h = new THREE.Group(); h.rotation.z = s * .35; h.add(m); G.add(h); }
  G.add(w.build(), d.build(dark), au.build(foil));
  return { G, lamps: [{ p: [-.95, 0, .72], c: '#ff2a1c', s: .8, b: 1, ph: .2 }, { p: [.95, 0, .72], c: '#25ff6a', s: .8, b: 1, ph: .7 }, { p: [.3, 1.03, .22], c: '#eaf2ff', s: .9, b: 0, ph: 0 }, { p: [0, .9, 3.4], c: '#eaf2ff', s: .8, b: 2, ph: .5 }] };
}
