// 橘猫：蜷在毛毯上打盹，呼吸起伏、尾巴轻摆；点一下会摇尾巴，再点会伸懒腰打哈欠
import * as THREE from 'three';
import gsap from 'gsap';
import { Batch, toon, mat4, canvasTex, txt, HAND } from './core.js';
import { BENCH } from './furniture.js';
const C = s => new THREE.Color(s), HP = Math.PI / 2, O = '#f4aa58', S = '#dc8238', W = '#fff8ea', PK = '#f39a92', INK = '#5a3a2c';
const vtx = f => { f.v = 1; return f; }, orange = C(O), stripe = C(S), white = C(W), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fur = (fr, off, top = -.1, belly = -.55) => vtx((x, y, z) => { const s = ss(.35, .6, Math.sin(x * fr + off + Math.abs(z) * 1.1)) * ss(top, top + .3, y); return orange.clone().lerp(stripe, s).lerp(white, ss(belly + .12, belly - .05, y)); });
export function buildCat(scene) {
  const G = new THREE.Group(), mat = toon({ vertexColors: true }, { rim: .32, mg: 1, soft: 1 }), part = (f, x = 0, y = 0, z = 0) => { const g = new THREE.Group(), b = new Batch(); f(b); if (b.g.length) g.add(b.build({ mat })); g.position.set(x, y, z); return g; }, ell = (b, x, y, z, a, c, d, col, seg = 30, ry = 0, rz = 0) => b.add(new THREE.SphereGeometry(1, seg, Math.ceil(seg * .7)), col, mat4(x, y, z, 0, ry, rz, a, c, d));
  G.position.set(BENCH.x + .06, BENCH.h + .045, BENCH.z + .62); G.rotation.y = HP - .22; scene.add(G);
  const body = part(b => { ell(b, 0, .335, 0, .55, .345, .41, fur(10, .4), 44); ell(b, -.33, .27, .06, .3, .27, .34, fur(9, 1.2, .1), 30); });
  const hip = part(b => { ell(b, 0, 0, 0, .29, .265, .2, fur(9, .8, -.2, -1.2), 28, -.25); ell(b, -.12, -.17, .1, .17, .068, .085, W, 18, -.15); }, .33, .255, .25);
  const paws = part(b => { for (const [z, x] of [[-.02, 0], [.17, .05]]) { ell(b, x, 0, z, .21, .07, .082, vtx((a, y) => orange.clone().lerp(white, ss(-.1, -.4, a))), 20, .12); for (const k of [-1, 0, 1]) b.rod([x - .195, .02, z + k * .028 + .02], [x - .212, -.02, z + k * .028 + .02], .0055, '#d9a78a', 4); } }, -.66, .075, .2);
  // 头
  const head = new THREE.Group(), face = vtx((x, y, z) => { const c = orange.clone(), f = ss(.25, .5, y) * ss(-.3, .2, z), k = Math.max(ss(.055, .03, Math.abs(x)), ss(.05, .028, Math.abs(Math.abs(x) - .24))) * f; c.lerp(stripe, k); const ch = ss(.62, .78, Math.abs(x)) * ss(.09, .05, Math.abs(Math.abs(y + .02) - .14)) * ss(-.3, .2, z); c.lerp(stripe, ch); return c.lerp(white, ss(.36, .26, Math.hypot(x * .8, y + .42)) * ss(.2, .5, z)); });
  head.add(part(b => { ell(b, 0, 0, 0, .3, .255, .265, face, 40); for (const s of [-1, 1]) { b.add(new THREE.ConeGeometry(.105, .19, 14), O, mat4(s * .175, .235, -.01, -.12, s * .25, -s * .38, 1, 1, .6)); b.add(new THREE.ConeGeometry(.062, .125, 10), PK, mat4(s * .172, .228, .045, -.12, s * .25, -s * .38, 1, 1, .35)); ell(b, s * .052, -.082, .232, .068, .052, .05, W, 14); ell(b, s * .185, -.055, .198, .042, .026, .02, '#f7a98e', 10, s * .6); for (const k of [-1, 0, 1]) b.rod([s * .1, -.075 + k * .014, .25], [s * .33, -.075 + k * .05, .2], .0035, '#fffdf6', 3); } ell(b, 0, -.043, .272, .025, .017, .016, '#e8777a', 10); }));
  const line = (r, a, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .0095, 6, 14, a), lm); m.position.set(x, y, z); m.rotation.set(0, ry, Math.PI + (Math.PI - a) / 2); return m; }, lm = new THREE.MeshBasicMaterial({ color: INK }), shut = new THREE.Group(), open = new THREE.Group(); for (const s of [-1, 1]) { shut.add(line(.05, 2.5, s * .118, .035, .247, s * .42)); const e = part(b => { ell(b, 0, 0, 0, .042, .05, .02, '#7c9a4c', 14); ell(b, 0, 0, .012, .023, .042, .014, '#2f2420', 12); ell(b, -.012, .018, .024, .011, .013, .006, '#ffffff', 8); }, s * .118, .02, .238); e.rotation.y = s * .42; open.add(e); head.add(line(.022, 2.6, s * .021, -.082, .282, 0)); } open.visible = false; head.add(shut, open);
  const mouth = part(b => { ell(b, 0, 0, 0, .05, .062, .03, '#a8484c', 14); ell(b, 0, -.022, .016, .032, .03, .02, '#f39a92', 10); }, 0, -.125, .245); mouth.visible = false; head.add(mouth);
  // 尾巴：八节关节，从身后绕到身前
  const tail = []; { let p = G; for (let i = 0; i < 9; i++) { const r = .078 - i * .003, g = part(b => ell(b, .062, 0, 0, .1, r, r, i === 8 ? W : i % 2 ? S : O, 14)); g.position.set(i ? .118 : .47, i ? 0 : .13, i ? 0 : .02); p.add(g); tail.push(g); p = g; } }
  G.add(body, hip, paws, head);
  // 梦里的 z z z
  const zt = txt(128, 128, (x, w) => { x.fillStyle = '#8a5f42'; x.strokeStyle = '#fffaf0'; x.lineWidth = 14; x.lineJoin = 'round'; x.font = `92px ${HAND}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('z', w / 2, w / 2); x.fillText('z', w / 2, w / 2); }), Zs = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zt, transparent: true, depthWrite: false, fog: false, opacity: 0 })); s.renderOrder = 9; G.add(s); return s; });
  const st = { s: 0, eye: 0, yawn: 0, wag: 0, tilt: 0, z: 1, busy: false, n: 0, last: '' };
  /** 点一下：摇尾巴与伸懒腰轮流来 */
  function pet() {
    if (st.busy) return ''; st.busy = true; const kind = st.n++ % 2 ? 'stretch' : 'wag', tl = gsap.timeline({ onComplete() { st.busy = false; } }); st.last = kind; tl.to(st, { z: 0, duration: .2 }, 0);
    if (kind === 'wag') tl.to(st, { wag: 1, duration: .35, ease: 'power2.out' }, 0).to(st, { tilt: 1, duration: .45, ease: 'back.out(2)' }, .1).to(st, { eye: 1, duration: .16 }, .35).to(st, { eye: 0, duration: .25 }, 2.5).to(st, { wag: 0, tilt: 0, duration: 1.1, ease: 'sine.inOut' }, 2.7);
    else tl.to(st, { eye: 1, duration: .15 }, .1).to(st, { s: 1, duration: 1.1, ease: 'power2.inOut' }, .2).to(st, { eye: 0, duration: .2 }, .8).to(st, { yawn: 1, duration: .5, ease: 'power2.out' }, .95).to(st, { wag: .45, duration: .5 }, .6).to(st, { yawn: 0, duration: .4 }, 2.2).to(st, { s: 0, wag: 0, duration: 1.3, ease: 'power2.inOut' }, 2.5);
    return tl.to(st, { z: 1, duration: 1 }, '>'), kind;
  }
  const h = new THREE.Mesh(new THREE.BoxGeometry(1.0, .85, 1.75)); h.position.copy(G.position).add({ x: .05, y: .34, z: .08 }); h.userData = { kind: 'cat', x: h.position.x, y: h.position.y + .3, z: h.position.z + .3 }; h.updateMatrixWorld(true);
  return { hits: [h], pet, st, G, update(t) {
    const br = Math.sin(t * 1.5), q = st.s, sh = q > .85 ? Math.sin(t * 38) * .004 : 0; body.scale.set(1 + .13 * q, 1 + .022 * br - .10 * q, 1 + .012 * br - .03 * q); hip.position.set(.33 + .07 * q, .255 + .10 * q, .25); hip.rotation.z = -.22 * q; hip.scale.setScalar(1 + .012 * br);
    paws.position.set(-.66 - .30 * q + sh, .075, .2 + .04 * q); paws.scale.x = 1 + .22 * q; head.position.set(-.56 - .15 * q, .285 + .012 * br + .10 * q + .05 * st.tilt, .20 + .02 * q); head.rotation.set(.16 - .42 * st.yawn - .10 * st.tilt, -.52 + .26 * st.tilt, -.10 + .16 * st.tilt);
    const op = st.eye > .5; open.visible = op; shut.visible = !op; mouth.visible = st.yawn > .05; mouth.scale.set(1, .2 + st.yawn, 1);
    tail.forEach((g, i) => { const w = st.wag, idle = .035 + .03 * Math.sin(t * .31); g.rotation.y = (i ? -.33 : -.62) * (1 - .55 * w - .3 * q) + Math.sin(t * (w > .02 ? 5.2 : 1.1) - i * .55) * (idle * (i / 9) + .17 * w); g.rotation.z = i ? w * .085 + (i > 5 ? .05 * Math.max(0, Math.sin(t * .8)) : 0) : w * .28; });
    Zs.forEach((s, i) => { const k = (t * .22 + i / 3) % 1; s.position.set(-.62 - k * .28 + .05 * Math.sin(k * 9 + i), .62 + k * .85, .3); s.scale.setScalar(.10 + k * .16); s.material.opacity = st.z * Math.min(1, k * 6) * Math.min(1, (1 - k) * 3) * .95; });
  } };
}
