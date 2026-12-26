// 发光蘑菇丛：每一丛有独立亮度，点一下就开始呼吸，并把光传给邻近的蘑菇
import * as THREE from 'three';
import { U, Batch, toon, mat4, rr, rnd, clamp, smooth } from './core.js';
import { ground, soft } from './land.js';
import { limb } from './tree.js';
const C = s => new THREE.Color(s);
// x, z, 大小, 类型（b 淡蓝 / w 暖黄）, 数量
const SITES = [[-5.2, 4.75, 1.55, 'b', 8], [-7.6, 3.9, 1, 'w', 7], [-2.2, 5.05, .85, 'w', 6], [.9, 4.75, .95, 'b', 7], [8.9, 1.1, .95, 'w', 6], [8.2, 4.9, 1.05, 'b', 7], [-4.9, .9, .9, 'b', 6], [2.4, -4.6, 1, 'w', 6], [-7.4, -2.2, .95, 'b', 6], [4.2, 3.2, .7, 'w', 5]];
export const clusters = [];
export function buildMushrooms(scene) {
  const hits = [];
  SITES.forEach(([X, Z, S, k, n], ci) => {
    const b = new Batch(), blue = k === 'b', cap = blue ? ['#86c4e6', '#9fd4ec', '#74b6de'] : ['#eeb45c', '#f5c879', '#e39f48'], stem = blue ? '#b3cfd2' : '#dcc193', P = []; let top = 0;
    for (let i = 0, g = 0; i < n && g < 300; g++) { const h = (i === 0 ? .92 : rr(.26, .68)) * S, a = rr(0, 6.28), r = i ? rr(.3, .85) * S * (.6 + i / n * .5) : 0, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, R = h * (blue ? rr(.36, .46) : rr(.46, .58)); if (P.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + R) * .72)) continue; P.push([x, z, R]); i++;
      const y = ground(x, z) - .04, lx = rr(-.1, .1) * h + (x - X) * .16, lz = rr(-.1, .1) * h + (z - Z) * .16, q = [x + lx, y + h, z + lz]; top = Math.max(top, h); limb(b, [[x, y, z], [x + lx * .3, y + h * .45, z + lz * .3], [q[0], q[1] + .02, q[2]]], t => h * (.095 - .035 * t + .05 * Math.pow(1 - t, 6)), () => C(stem), 5, 8, .02);
      const pr = blue ? [[.02, -.02], [.55, -.02], [.94, -.16], [1, -.13], [.97, .06], [.84, .42], [.6, .74], [.32, .94], [0, 1.02]] : [[.02, -.02], [.6, .0], [.96, -.08], [1, -.02], [.94, .16], [.76, .38], [.5, .54], [.24, .62], [0, .65]], PT = new THREE.CatmullRomCurve3(pr.map(p => new THREE.Vector3(p[0] * R, p[1] * R, 0))).getPoints(15).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), g2 = new THREE.LatheGeometry(PT, 18), c0 = C(cap[i % 3]), c1 = C('#ffffff'), M = mat4(q[0], q[1], q[2], lz / h * .8, 0, -lx / h * .8);
      b.add(g2, soft((a2, yy, c) => { const rr2 = Math.hypot(a2, c) / R; if (yy < .0 && rr2 < .9) return C(blue ? '#d9f4fb' : '#fff0c4').lerp(c0, Math.floor(Math.atan2(c, a2) * 11 / Math.PI + 22) % 2 ? .45 : .1); return c0.clone().lerp(c1, smooth(.62, 1, rr2) * .55).lerp(C(blue ? '#5fa9dc' : '#e08838'), smooth(.85, 0, rr2) * .75); }), M);
      for (let j = 0; j < 11; j++) { const u = j * 2.4, v = .12 + .72 * ((j * .618) % 1), pi = PT.findIndex((p, k) => k > 5 && p.x <= v * R), p = PT[pi], p2 = PT[Math.max(0, pi - 1)], tl = Math.atan2(p.y - p2.y, p2.x - p.x), sz = R * rr(.05, .11); b.add(new THREE.SphereGeometry(sz, 7, 4), '#ffffff', M.clone().multiply(mat4(0, 0, 0, 0, -u)).multiply(mat4(p.x, p.y, 0, 0, 0, -tl, 1, .28, 1))); } }
    const u = { uG: { value: 0 }, uGC: { value: C(blue ? '#5abcff' : '#ffa838') } }, mat = toon({ vertexColors: true }, { mush: 1, rim: .35 }); mat.userData.u = u; scene.add(b.build({ mat }));
    const y = ground(X, Z), cl = { x: X, y, z: Z, s: S, blue, u, col: C(blue ? '#3f9fe8' : '#ff9a38'), halo: C(blue ? '#69c4ff' : '#ffb04e'), base: 0, t0: -99, dur: 0, ph: rr(0, 6), g: 0, top: y + top, i: ci }; clusters.push(cl); U.uMu.value[ci].set(X, y + .35 * S, Z, 1.55 * S);
    const h = new THREE.Mesh(new THREE.BoxGeometry(1.9 * S, top + .35 * S, 1.9 * S)); h.position.set(X, y + top / 2 + .1, Z); h.userData = { kind: 'mush', i: ci, x: X, y: y + top, z: Z }; h.updateMatrixWorld(true); hits.push(h);
  });
  // 光晕（一次绘制）
  const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(new Float32Array(clusters.length), 1), px = { value: 1 }; a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.Float32BufferAttribute(clusters.flatMap(c => [c.x, c.y + .5 * c.s, c.z]), 3)); g.setAttribute('g', a); g.setAttribute('c', new THREE.Float32BufferAttribute(clusters.flatMap(c => [c.halo.r, c.halo.g, c.halo.b]), 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(clusters.map(c => c.s), 1));
  const H = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { px }, vertexShader: `attribute float g,s;attribute vec3 c;uniform float px;varying vec3 vc;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vc=c*clamp(g,0.,2.);gl_PointSize=clamp(px*5200.*s/max(-v.z,.5),0.,px*620.);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec3 vc;void main(){float d=clamp(length(gl_PointCoord-.5)*2.,0.,1.);float e=1.-d;gl_FragColor=vec4(clamp(vc*e*e*exp(-d*d*2.)*.27,0.,4.),1.);}` })); H.renderOrder = 6; H.frustumCulled = false; scene.add(H);
  return { hits, px, list: clusters,
    /** 让一丛蘑菇呼吸，光会按距离依次传给附近几丛 */
    breathe(i, now, spread = true, dur = 11) { const c = clusters[i]; c.t0 = now; c.dur = dur; c.amp = 1; if (spread) for (const o of clusters) if (o !== c) { const d = Math.hypot(o.x - c.x, o.z - c.z); if (d < 7.5 && now > o.t0 + o.dur * .6) { o.t0 = now + d * .22; o.dur = 7; o.amp = .55; } } },
    update(t, base) { clusters.forEach((c, i) => { const k = t - c.t0; let e = 0, dip = 0; if (k > 0 && k < c.dur) { const w = Math.min(1, k / .5) * smooth(c.dur, c.dur - 3, k) * c.amp, s = .5 - .5 * Math.cos(k * 2.35); e = w * s; dip = w * (1 - s) * .5; } const idle = base * (.86 + .14 * Math.sin(t * .8 + c.ph)); c.g = idle * (1 - dip) + e * (.95 - base * .15); c.u.uG.value = c.g; a.setX(i, c.g); U.uMc.value[i].set(c.col.r, c.col.g, c.col.b).multiplyScalar(c.g * .85); }); a.needsUpdate = true; } };
}
