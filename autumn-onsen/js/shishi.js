// 添水（惊鹿）：竹筒接满水就低头倾倒，回身时在石上敲出一声
import * as THREE from 'three';
import gsap from 'gsap';
import { Batch, rr, pick } from './core.js';
import { SHI, ground, WL, rock } from './land.js';
import { ripple, stream } from './pool.js';
const BM = '#9fae5c', BM2 = '#b9b46a', BD = '#7d8a48', IN = '#e5d9a0';
export function buildShishi(scene, fx, audio) {
  const G = new THREE.Group(), y0 = ground(SHI.x, SHI.z); G.position.set(SHI.x, y0, SHI.z); G.rotation.y = -SHI.ry; scene.add(G); const c = Math.cos(SHI.ry), s = Math.sin(SHI.ry), W3 = (x, y, z) => new THREE.Vector3(SHI.x + x * c - z * s, y0 + y, SHI.z + x * s + z * c);
  const b = new Batch(), PV = .74; for (const z of [-.2, .2]) { b.cyl(.05, .055, 1.02, 0, .46, z, BD, 9); for (const y of [.3, .66]) b.torus(.055, .012, 0, y, z, '#6d7840', Math.PI / 2, 0, 0, 6.283, 12); } b.rod([0, PV, -.27], [0, PV, .27], .026, '#7a5a3e', 7);
  // 引水的竹笕
  b.cyl(.075, .08, 1.62, -.62, .78, -.62, BM, 10); for (const y of [.35, .85, 1.35]) b.torus(.08, .013, -.62, y, -.62, BD, Math.PI / 2, 0, 0, 6.283, 14); b.cyl(.082, .082, .04, -.62, 1.6, -.62, IN, 10); b.rod([-.72, 1.42, -.71], [.66, 1.2, .02], .058, BM2, 9, .052); for (const t of [.35, .7]) b.torus(.06, .011, -.72 + 1.38 * t, 1.42 - .22 * t, -.71 + .73 * t, BD, 0, 1.08, 0, 6.283, 12); b.torus(.075, .016, -.62, 1.4, -.65, '#4f3b2c', .7, 0, 0, 6.283, 12);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; b.sph(.09, -.62 + Math.cos(a) * .2, .04, -.62 + Math.sin(a) * .2, pick(['#8f8d88', '#aba79d', '#777a7c']), 1.2, .7, 1, 8); } rock(b, -.78, .16, 0, .22, 31, 1.1, .8, 1); rock(b, .35, .02, .52, .2, 32); rock(b, .3, .02, -.5, .18, 33); G.add(b.build());
  // 竹筒：支点略偏后，斜切的筒口朝向池水
  const T = new THREE.Group(); T.position.y = PV; G.add(T); const t = new Batch(); { const g = new THREE.CylinderGeometry(.105, .115, 1.72, 14, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + p.getX(i) * 1.5); g.computeVertexNormals(); const m = new THREE.Matrix4().makeTranslation(.14, 0, 0).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)); t.add(g, BM, m); const e = new THREE.CylinderGeometry(.082, .082, .01, 14), q = e.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + q.getX(i) * 1.5); e.computeVertexNormals(); t.add(e, IN, new THREE.Matrix4().makeTranslation(1.006, 0, 0).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2))); for (const x of [-.7, -.2, .42]) t.torus(.113, .014, x, 0, 0, BD, 0, Math.PI / 2, 0, 6.283, 16); } T.add(t.build()); const UP = .30, DN = -.52; T.rotation.z = UP;
  const s1 = stream(.02, .028, .36); s1.m.position.set(.68, 1.18, .02); G.add(s1.m); const s2 = stream(.035, .075, .62); s2.m.visible = false; G.add(s2.m);
  const land = W3(1.32, 0, 0), st = { busy: false, n: 0 }; let auto = 6;
  /** 倾倒一次；loud 表示由点击触发 */
  function tip(loud = true) { if (st.busy) return false; st.busy = true; st.n++; const R = T.rotation, tl = gsap.timeline({ onComplete() { st.busy = false; } }), drop = (k, a) => { ripple(land.x + rr(-.12, .12), land.z + rr(-.12, .12), a); if (loud) { audio.drip(k); fx.splash(land.x, WL + .03, land.z); } };
    tl.to(R, { z: DN, duration: loud ? .42 : .7, ease: 'power2.in' }).add(() => { s2.m.visible = true; s2.k.value = 0; const m = 1.0; s2.m.position.set(Math.cos(DN) * m, PV + Math.sin(DN) * m, 0); s2.m.scale.y = Math.max(.1, (y0 + PV + Math.sin(DN) * m - WL) / .62); audio.pour(loud); }).to(s2.k, { value: 1, duration: .1 }); for (let i = 0; i < 5; i++) tl.add(() => drop(i, 1.25 - i * .12), `>${i ? .13 : .02}`); tl.to(s2.k, { value: 0, duration: .22 }).add(() => { s2.m.visible = false; }).to(R, { z: UP + .04, duration: .34, ease: 'power3.in' }).add(() => audio.kon(loud)).to(R, { z: UP - .07, duration: .09 }).to(R, { z: UP, duration: .3, ease: 'bounce.out' }); if (loud) for (let i = 0; i < 4; i++) tl.add(() => drop(5 + i, .75 - i * .13), `>${i ? .16 : -.1}`); return true; }
  const h = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.7, 1.3)); h.position.set(.1, .85, -.15); G.add(h); G.remove(h); h.position.copy(W3(.1, .85, -.15)); h.rotation.y = -SHI.ry; h.userData = { kind: 'shishi', x: SHI.x, y: y0 + .9, z: SHI.z }; h.updateMatrixWorld(true);
  return { hits: [h], tip, st, land, W3, tube: T, update(now) { if (now > auto) { tip(false); auto = now + 11; } } };
}
