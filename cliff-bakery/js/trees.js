// 翠绿的圆树冠与灌木：深色内层、明亮外层，叶片始终朝向镜头
import * as THREE from 'three';
import { Batch, toon, depthMat, mat4, rr, pick, clamp, canvasTex } from './core.js';
import { ground } from './land.js';
const C = s => new THREE.Color(s);
const leafTex = canvasTex(256, 256, x => { for (let i = 0; i < 70; i++) { const f = i / 70, a = i * 2.4, r = 96 * Math.sqrt(1 - f), s = rr(17, 27), v = Math.round(rr(205, 255)); x.save(); x.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.rotate(a + rr(-.9, .9)); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * .66, s, 0); x.quadraticCurveTo(0, s * .66, -s, 0); x.fill(); x.restore(); } });
function layer(scene, blobs, { size, density, cols, top, sway, r0, r1, cast }) {
  const P = []; for (const b of blobs) { const n = Math.max(10, Math.round(density * b.r * b.r)); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + b.x * 3, v = [q * Math.cos(a), y, q * Math.sin(a)], r = b.r * rr(r0, r1), p = [b.x + v[0] * r, b.y + v[1] * r * b.sy, b.z + v[2] * r]; if (blobs.some(o => o !== b && o.t === b.t && (p[0] - o.x) ** 2 + ((p[1] - o.y) / o.sy) ** 2 + (p[2] - o.z) ** 2 < (o.r * .78) ** 2)) continue; P.push([p, v, b.s]); } }
  const m = toon({ map: leafTex, alphaTest: .42 }, { leaf: sway, rim: .3 }); m.shadowSide = THREE.DoubleSide; const g = new THREE.PlaneGeometry(1, 1), I = new THREE.InstancedMesh(g, m, P.length), N = new Float32Array(P.length * 3), Ro = new Float32Array(P.length), c = C('#fff'), c2 = C(top);
  P.forEach(([p, n, s], i) => { I.setMatrixAt(i, mat4(p[0], p[1], p[2], 0, 0, 0, size * s * rr(.75, 1.25))); N.set(n, i * 3); Ro[i] = rr(0, 6.28); I.setColorAt(i, c.set(pick(cols)).lerp(c2, clamp(n[1] * .6 + .1 + rr(-.18, .18)))); }); g.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 3)); g.setAttribute('aRot', new THREE.InstancedBufferAttribute(Ro, 1));
  if (cast) I.customDepthMaterial = depthMat({ map: leafTex, alphaTest: .42 }, { leaf: sway }); I.castShadow = !!cast; I.receiveShadow = true; I.frustumCulled = false; scene.add(I);
}
const TREES = [[8.7, -3.7, 1.05], [-2.7, -7.2, .9], [6.2, -7.1, .72]], BUSH = [[5.6, -5.4, .75], [-1.6, -5.2, .7], [-6.4, -4.6, .8], [10.6, -.6, .7], [-10.6, -2.2, .55], [11.2, 1.8, .5], [-3.9, 7.4, .5], [6.7, .5, .55], [3.6, -7.9, .7]];
export function buildTrees(scene, low) {
  const q = low ? .6 : 1, b = new Batch(), blobs = [];
  TREES.forEach(([X, Z, s], t) => { const Y = ground(X, Z) - .1, W = (x, y, z) => [X + x * s, Y + y * s, Z + z * s], limb = (P, r0, r1) => { const cv = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...W(...p)))), n = 9, g = new THREE.TubeGeometry(cv, n, 1, 9), p = g.attributes.position; for (let i = 0; i <= n; i++) { const o = cv.getPointAt(i / n), r = s * (r0 + (r1 - r0) * i / n); for (let j = 0; j <= 9; j++) { const k = i * 10 + j, f = r * (1 + .1 * Math.sin(j / 9 * 18.85 + i * .5)); p.setXYZ(k, o.x + (p.getX(k) - o.x) * f, o.y + (p.getY(k) - o.y) * f, o.z + (p.getZ(k) - o.z) * f); } } g.computeVertexNormals(); b.add(g, '#8d6a52'); };
    limb([[0, 0, 0], [.1, .9, .05], [-.05, 1.9, 0], [.1, 3, 0]], .3, .16); for (const a of [.5, 2.4, 4.3]) limb([[Math.cos(a) * .6, .02, Math.sin(a) * .6], [Math.cos(a) * .3, .2, Math.sin(a) * .3], [0, .8, 0]], .06, .17); for (const [x, y, z] of [[1.1, 3.3, .3], [-1.1, 3.4, .2], [.1, 3.3, 1.1]]) limb([[0, 1.7, 0], [x * .5, 2.5, z * .5], [x, y, z]], .13, .05);
    for (const [x, y, z, r] of [[0, 4.6, 0, 1.45], [1.35, 3.9, .4, 1.15], [-1.35, 4, .2, 1.15], [.1, 3.7, 1.3, 1.1], [0, 3.9, -1.35, 1.1], [.9, 5.1, -.4, .95], [-.7, 5.3, .4, .9]]) { const [a, e, f] = W(x, y, z); blobs.push({ x: a, y: e, z: f, r: r * s, sy: .88, t, s: 1 }); } });
  BUSH.forEach(([x, z, r], i) => { const y = ground(x, z); for (const [a, c, k] of [[0, 0, 1], [r * .95, r * .2, .7], [-r * .8, r * .35, .66]]) blobs.push({ x: x + a, y: y + r * k * .5, z: z + c, r: r * k, sy: .82, t: 20 + i, s: .62 }); });
  scene.add(b.build());
  layer(scene, blobs, { size: .98, density: 16 * q, cols: ['#2f8a56', '#38965a', '#287a50'], top: '#4fae5e', sway: .16, r0: .74, r1: .9 });
  layer(scene, blobs, { size: .8, density: 25 * q, cols: ['#4fb05c', '#63bf62', '#45a558', '#78cc66'], top: '#b4e27a', sway: .22, r0: .93, r1: 1.08, cast: true });
  { const k = new Batch(); for (const o of blobs) k.add(new THREE.IcosahedronGeometry(o.r * .74, 1), '#2f8353', mat4(o.x, o.y, o.z, 0, 0, 0, 1, o.sy, 1)); scene.add(k.build({ outline: false, cast: false, receive: false })); }
}
