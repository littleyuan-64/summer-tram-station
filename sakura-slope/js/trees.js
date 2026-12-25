// 云朵般的樱花树：深粉内层、浅粉外层、半透明的外缘花影
import * as THREE from 'three';
import { Batch, toon, depthMat, mat4, rr, rnd, pick, clamp, canvasTex } from './core.js';
import { ground } from './path.js';
const C = s => new THREE.Color(s);

// 五瓣樱花攒成的花簇
const flower = (x, r, v) => { for (let k = 0; k < 5; k++) { x.save(); x.rotate(k * 1.2566); const g = Math.round(v - rr(0, 10)); x.fillStyle = `rgb(255,${g},${Math.min(255, g + 6)})`; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(r * .72, -r * .3, r * .62, -r * 1.02, r * .17, -r); x.lineTo(0, -r * .82); x.lineTo(-r * .17, -r); x.bezierCurveTo(-r * .62, -r * 1.02, -r * .72, -r * .3, 0, 0); x.fill(); x.restore(); } x.fillStyle = 'rgba(236,110,150,.75)'; x.beginPath(); x.arc(0, 0, r * .17, 0, 7); x.fill(); };
const bloomTex = n => canvasTex(256, 256, x => { for (let i = 0; i < n; i++) { const f = i / n, a = i * 2.4, r = 100 * Math.sqrt(1 - f); x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(rr(0, 6)); x.scale(1, rr(.6, 1)); flower(x, rr(15, 23), rr(206, 250)); x.restore(); } });
const texIn = bloomTex(58), texOut = bloomTex(34);

function layer(scene, blobs, { size, density, cols, sway, r0, r1, map, opacity = 1, cast = false, trans, top }) {
  const P = []; for (const b of blobs) { const n = Math.max(8, Math.round(density * b.r * b.r)); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + b.x * 3, v = [q * Math.cos(a), y, q * Math.sin(a)], r = b.r * rr(r0, r1), p = [b.x + v[0] * r, b.y + v[1] * r * b.sy, b.z + v[2] * r]; if (blobs.some(o => o !== b && o.t === b.t && (p[0] - o.x) ** 2 + ((p[1] - o.y) / o.sy) ** 2 + (p[2] - o.z) ** 2 < (o.r * .78) ** 2)) continue; P.push([p, v]); } }
  const clear = opacity < 1, m = toon({ map, alphaTest: clear ? .05 : .4, transparent: clear, opacity, depthWrite: !clear }, { leaf: sway, rim: .25, trans }); m.shadowSide = THREE.DoubleSide;
  const g = new THREE.PlaneGeometry(1, 1), I = new THREE.InstancedMesh(g, m, P.length), N = new Float32Array(P.length * 3), Ro = new Float32Array(P.length), c = C('#fff'), c2 = C(top);
  P.forEach(([p, n], i) => { I.setMatrixAt(i, mat4(p[0], p[1], p[2], 0, 0, 0, size * rr(.75, 1.25))); N.set(n, i * 3); Ro[i] = rr(0, 6.28); I.setColorAt(i, c.set(pick(cols)).lerp(c2, clamp(n[1] * .55 + .1 + rr(-.18, .18)))); }); g.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 3)); g.setAttribute('aRot', new THREE.InstancedBufferAttribute(Ro, 1));
  if (cast) I.customDepthMaterial = depthMat({ map: texOut, alphaTest: .5 }, { leaf: sway }); I.castShadow = cast; I.receiveShadow = !clear; I.frustumCulled = false; if (clear) I.renderOrder = 3; scene.add(I);
}

// 位置、缩放、枝条探出的方向（朝向坡道）、伸出长度
const TREES = [[5.1, 6.6, 1.02, Math.PI, 3], [6.9, -.7, .92, 2.75, 2], [-8.7, 7.1, 1, -.35, 3], [-10, -5.2, .8, .3, 1], [2.9, -11.2, 1.08, 1.9, 2], [10.6, -10.2, .86, 1.7, 1], [-8.6, -12, .9, .6, 1]];
export function buildTrees(scene, low) {
  const q = low ? .6 : 1, b = new Batch(), blobs = [];
  TREES.forEach(([X, Z, s, dir, reach], t) => {
    const Y = ground(X, Z) - .12, W = (x, y, z) => [X + x * s, Y + y * s, Z + z * s], BK = pick(['#7a5f5c', '#83675f', '#75595a']);
    const limb = (P, r0, r1) => { const cv = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...W(...p)))), n = 10, g = new THREE.TubeGeometry(cv, n, 1, 10), p = g.attributes.position; for (let i = 0; i <= n; i++) { const o = cv.getPointAt(i / n), r = s * (r0 + (r1 - r0) * Math.pow(i / n, .75)); for (let j = 0; j <= 10; j++) { const k = i * 11 + j, f = r * (1 + .11 * Math.sin(j / 10 * 18.85 + i * .5)); p.setXYZ(k, o.x + (p.getX(k) - o.x) * f, o.y + (p.getY(k) - o.y) * f, o.z + (p.getZ(k) - o.z) * f); } } g.computeVertexNormals(); b.add(g, BK); };
    const c = Math.cos(dir), d = -Math.sin(dir), add = (x, y, z, r, sy = .84) => { const [a, e, f] = W(x, y, z); blobs.push({ x: a, y: e, z: f, r: r * s, sy, t }); };
    limb([[0, 0, 0], [c * .12, 1.1, d * .12], [-c * .1, 2.2, .1], [c * .2, 3.5, d * .2]], .36, .2); for (const a of [.4, 1.9, 3.4, 5]) limb([[Math.cos(a) * .75, .02, Math.sin(a) * .75], [Math.cos(a) * .4, .2, Math.sin(a) * .4], [Math.cos(a) * .15, .9, Math.sin(a) * .15]], .06, .18);
    const crown = [[.1, 5.5, 0, 1.6], [1.55, 4.9, .55, 1.45], [-1.5, 5, .3, 1.45], [.2, 4.7, 1.65, 1.4], [.1, 4.9, -1.6, 1.4], [1.15, 5.8, -.7, 1.2], [-.8, 5.95, .7, 1.2], [2.35, 4, 1.25, .95], [-2.45, 4.1, -.6, 1], [.9, 3.85, 2.45, .92], [-1.35, 3.85, 1.9, .9], [-1.5, 4.1, -1.7, .95], [1.7, 4.1, -1.8, .95]]; for (const k of crown) add(...k);
    for (const [x, y, z] of [[1.6, 4.6, .6], [-1.6, 4.6, .4], [.2, 4.4, 1.8], [.2, 4.6, -1.7], [-2.3, 3.9, -.6], [2.2, 3.8, 1.2]]) limb([[c * .05, rr(2, 2.7), d * .05], [x * .5, rr(3.2, 3.6), z * .5], [x, y, z]], .15, .045);
    // 探向路面的长枝：一层层垂下来
    if (reach) { const L = 2 + reach * .95; limb([[0, 2.4, 0], [c * 1.3, 3.5, d * 1.3], [c * 2.6, 3.85, d * 2.6 + .2], [c * L, 3.35 - reach * .1, d * L]], .19, .035); for (let i = 0; i < reach + 1; i++) { const l = 2.5 + i * .95, w = (i % 2 ? 1 : -1) * .5; add(c * l - d * w, 4.15 - i * .3, d * l + c * w, 1.12 - i * .14, .74); if (i) add(c * l + d * w * 1.5, 3.95 - i * .26, d * l - c * w * 1.5, .7, .74); } }
  });
  scene.add(b.build());
  layer(scene, blobs, { size: 1.02, density: 15 * q, cols: ['#f8b9cf', '#fac6d8', '#f4abc6'], top: '#fdd9e5', sway: .2, r0: .74, r1: .88, map: texIn, trans: .16 });
  layer(scene, blobs, { size: .84, density: 24 * q, cols: ['#fdd6e3', '#fee2eb', '#fbcadb', '#fff0f4'], top: '#fffafa', sway: .24, r0: .92, r1: 1.07, map: texOut, cast: true, trans: .3 });
  layer(scene, blobs, { size: 1.15, density: 5 * q, cols: ['#ffd9e6', '#ffe8ef', '#fbc6da'], top: '#fff8f8', sway: .34, r0: 1.08, r1: 1.24, map: texOut, opacity: .46, trans: .34 });
  { const k = new Batch(); for (const o of blobs) k.add(new THREE.IcosahedronGeometry(o.r * .72, 1), '#eda3bf', mat4(o.x, o.y, o.z, 0, 0, 0, 1, o.sy, 1)); scene.add(k.build({ outline: false, cast: false, receive: false })); }
  return blobs;
}
/** 画面外的花枝，只在路面与前庭投下斑驳树影 */
export function buildDapple(scene, low) {
  const n = low ? 70 : 130, I = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, map: texOut, alphaTest: .5 }), n), G = new THREE.Group(), c = []; I.castShadow = true; I.frustumCulled = false;
  for (let i = 0; i < 12; i++) c.push([rr(-7, 6), rr(-5, 5)]); for (let i = 0; i < n; i++) { const [x, y] = pick(c); I.setMatrixAt(i, mat4(x + rr(-1.5, 1.5), y + rr(-1.1, 1.1), rr(-1, 1), rr(-.6, .6), rr(-.6, .6), rr(0, 6), rr(.7, 1.3))); } G.add(I); scene.add(G);
  const P = new THREE.Vector3(-1.6, 2, 1), q = new THREE.Vector3(), base = new THREE.Vector3(); return { aim(d, k) { I.visible = k > .02; q.copy(d).multiplyScalar(17 + (1 - k) * 20).add(P); base.copy(q); base.x -= (1 - k) * 24; G.position.copy(base); G.lookAt(q.copy(d).multiplyScalar(60).add(base)); }, sway(t, w) { G.position.x = base.x + Math.sin(t * 1.1) * .12 * w; G.position.y = base.y + Math.sin(t * 1.7 + 1) * .07 * w; } };
}
