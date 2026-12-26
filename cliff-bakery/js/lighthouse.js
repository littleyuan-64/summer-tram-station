// 红白条纹的小灯塔：石砌塔基、铸铁回廊、旋转透镜灯室、可开关的光束
import * as THREE from 'three';
import gsap from 'gsap';
import { U, Batch, toon, stone, shaderMat, mat4, rr, pick, glow } from './core.js';
import { LH } from './land.js';
import { beam } from './sea.js';

const RED = '#e2503f', RED2 = '#c9402f', WH = '#fff8ea', IR = '#465560', GD = '#e9b44c', H = 7.1, R0 = 1.18, R1 = .78, rAt = y => R0 + (R1 - R0) * Math.pow(y / H, .85);
export const LAMP_Y = H + 1.02;
export function buildLight(scene) {
  const G = new THREE.Group(); G.position.set(LH.x, LH.y - .05, LH.z); scene.add(G); const b = new Batch(), st = new Batch();
  // 塔基与台阶
  st.cyl(1.62, 1.8, .5, 0, .2, 0, '#d9ccb6', 28); st.cyl(1.42, 1.48, .2, 0, .54, 0, '#eadfca', 28); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; st.box(.34, .2, .16, Math.sin(a) * 1.68, .16 + (i % 2) * .16, Math.cos(a) * 1.68, pick(['#cbbda8', '#e0d3bd', '#bfb2a0']), 0, a); }
  // 塔身：六道条纹，逐段收分
  const N = 6; for (let i = 0; i < N; i++) { const y0 = .62 + (H - .62) * i / N, y1 = .62 + (H - .62) * (i + 1) / N, P = []; for (let k = 0; k <= 4; k++) { const y = y0 + (y1 - y0) * k / 4; P.push(new THREE.Vector2(rAt(y), y)); } b.add(new THREE.LatheGeometry(P, 36), i % 2 ? WH : RED); }
  for (const y of [.66, H - .06]) b.torus(rAt(y) + .02, .05, 0, y, 0, WH, Math.PI / 2, 0, 0, 6.283, 36);
  // 门：朝向小径
  const D = Math.PI / 2 - .35, on = (a, y, d) => [Math.sin(a) * (rAt(y) + d), y, Math.cos(a) * (rAt(y) + d)];
  { b.base = mat4(0, .62, 0, 0, D); const z = 1.09; b.box(.78, 1.3, .22, 0, .65, z, '#f2e5cc'); b.cyl(.39, .39, .22, 0, 1.3, z, '#f2e5cc', 24, Math.PI / 2); b.box(.58, 1.26, .1, 0, .63, z + .1, '#4d8f8b'); b.cyl(.29, .29, .1, 0, 1.26, z + .1, '#4d8f8b', 24, Math.PI / 2); for (const x of [-.14, 0, .14]) b.box(.012, 1.4, .02, x, .74, z + .15, '#3a706e'); for (const y of [.35, 1.05]) b.box(.5, .05, .02, 0, y, z + .155, IR); b.sph(.035, .2, .66, z + .18, GD); st.base = b.base; st.box(1, .2, .5, 0, -.12, z + .4, '#e6dac4'); st.box(1.2, .2, .5, 0, -.32, z + .8, '#d9ccb6'); st.base = b.base = null; }
  // 小窗
  const lit = new Batch(); for (const [a, y] of [[D - .5, 2.55], [D + .55, 4.05], [D - .55, 5.5], [D + 2.6, 2.9], [D + 3.4, 4.9]]) { const p = on(a, y, .0); b.base = lit.base = mat4(p[0], p[1], p[2], 0, a); b.box(.44, .6, .12, 0, 0, 0, '#f2e5cc'); b.cyl(.22, .22, .12, 0, .3, 0, '#f2e5cc', 18, Math.PI / 2); lit.box(.28, .52, .02, 0, 0, .065, '#ffe0a0'); lit.cyl(.14, .14, .02, 0, .26, .065, '#ffe0a0', 16, Math.PI / 2); b.box(.024, .64, .03, 0, .06, .08, IR); b.box(.28, .024, .03, 0, .06, .08, IR); b.box(.54, .07, .2, 0, -.33, .05, '#e0d3bd'); b.base = lit.base = null; }
  // 回廊与栏杆
  b.cyl(1.24, .84, .3, 0, H + .12, 0, WH, 32); b.cyl(1.32, 1.32, .09, 0, H + .31, 0, IR, 36); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, x = Math.cos(a) * 1.24, z = Math.sin(a) * 1.24; b.rod([x, H + .33, z], [x, H + .86, z], i % 5 ? .013 : .026, IR, 6); } for (const [y, t] of [[H + .87, .028], [H + .6, .014]]) b.torus(1.24, t, 0, y, 0, IR, Math.PI / 2, 0, 0, 6.283, 44);
  // 灯室
  b.cyl(.62, .66, .2, 0, H + .44, 0, RED, 10); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; b.rod([Math.cos(a) * .6, H + .5, Math.sin(a) * .6], [Math.cos(a) * .6, H + 1.5, Math.sin(a) * .6], .022, IR, 6); } b.torus(.6, .02, 0, H + 1.02, 0, IR, Math.PI / 2, 0, 0, 6.283, 20); b.cyl(.72, .72, .08, 0, H + 1.52, 0, WH, 28);
  { const P = [[.8, 0], [.74, .14], [.56, .36], [.32, .54], [.12, .62], [.0, .63]].map(p => new THREE.Vector2(p[0], H + 1.56 + p[1])); b.add(new THREE.LatheGeometry(P, 30), RED2); b.cyl(.09, .11, .16, 0, H + 2.24, 0, GD, 14); b.sph(.12, 0, H + 2.4, 0, GD); b.rod([0, H + 2.4, 0], [0, H + 3.1, 0], .016, IR); }
  scene.add(G); G.add(st.build({ mat: stone }), b.build()); G.add(lit.build({ outline: false, cast: false, mat: toon({ vertexColors: true }, { self: .75, rim: 0 }) }));
  // 风向标
  const vane = new THREE.Group(); { const v = new Batch(); v.rod([-.42, 0, 0], [.42, 0, 0], .014, IR); v.add(new THREE.ConeGeometry(.06, .16, 4), GD, mat4(.46, 0, 0, 0, 0, -Math.PI / 2)); v.box(.2, .18, .012, -.36, 0, 0, RED); v.sph(.03, 0, .02, 0, GD, 1, 1, 1, 8); vane.add(v.build()); vane.position.y = H + 2.92; G.add(vane); }
  // 旋转的透镜与灯芯
  const spin = new THREE.Group(); spin.position.y = LAMP_Y; G.add(spin); const core = new THREE.MeshBasicMaterial({ color: '#fff' }), lensM = toon({ color: '#bfe6ee', transparent: true, opacity: .62, depthWrite: false }, { rim: .9 });
  { const v = new Batch(); v.cyl(.2, .26, .14, 0, -.42, 0, GD, 16); v.cyl(.05, .05, .3, 0, -.24, 0, IR, 10); for (const s of [-1, 1]) for (const y of [-.24, .24]) v.box(.06, .03, .5, s * .24, y, 0, GD); spin.add(v.build({ cast: false })); const c = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), core); c.scale.y = 1.35; spin.add(c); for (const s of [-1, 1]) for (const [r, d] of [[.24, .22], [.17, .27], [.09, .31]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .05, 24), lensM); m.rotation.z = Math.PI / 2; m.position.x = s * d; spin.add(m); } }
  const pane = new THREE.Mesh(new THREE.CylinderGeometry(.585, .585, .96, 10, 1, true), toon({ color: '#d8f1f6', transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }, { rim: .8 })); pane.position.y = H + 1.02; pane.renderOrder = 4; G.add(pane);
  // 光束：两束向外渐隐的锥形光
  const L = 46, k = { value: 0 }, cone = new THREE.CylinderGeometry(3.3, .17, L, 40, 1, true); cone.translate(0, L / 2, 0); cone.rotateZ(-Math.PI / 2);
  const bm = shaderMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k, uR: U.uR }, vertexShader: `varying float x,z;varying vec3 n,e;void main(){x=position.x/${L.toFixed(1)};vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=m.xyz;z=-m.z;gl_Position=projectionMatrix*m;}`, fragmentShader: `varying float x,z;varying vec3 n,e;uniform float k;void main(){float f=abs(dot(nz(n),nz(e)));float a=pw(1.-clamp(x,0.,1.),1.7)*pw(f,1.6)*ss(1.,7.,z)*k*(.30+.8*ss(.12,0.,x));gl_FragColor=vec4(vec3(1.,.87,.60)*a,1.);}` });
  for (const s of [0, Math.PI]) { const m = new THREE.Mesh(cone, bm); m.rotation.y = s; m.renderOrder = 7; m.frustumCulled = false; spin.add(m); }
  const halo = glow(3.6, '#ffe2a0', 0, LAMP_Y, 0, 0); halo.userData.own = true; G.add(halo); const pl = new THREE.PointLight('#ffd890', 0, 7, 1.6); pl.position.y = LAMP_Y; G.add(pl);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.7, H + 2.8, 12)); hit.position.y = (H + 2.8) / 2; hit.visible = false; hit.userData = { kind: 'light', x: LH.x, y: LH.y + LAMP_Y, z: LH.z }; G.add(hit); hit.updateWorldMatrix(true, false);
  const st8 = { on: 0, want: false }, off = new THREE.Color('#fff3d0'), hot = new THREE.Color('#ffe9b0').multiplyScalar(2.2);
  return { hits: [hit], st: st8, set(v, dur = 1.2) { st8.want = v; gsap.killTweensOf(st8); gsap.to(st8, { on: v ? 1 : 0, duration: dur, ease: v ? 'power2.out' : 'power2.in' }); if (!dur) st8.on = v ? 1 : 0; },
    update(dt, t, dark, wind) { spin.rotation.y += dt * .42; vane.rotation.y = -.5 + Math.sin(t * .6) * .18 * (.4 + wind) + Math.sin(t * 1.9) * .06 * wind; const o = st8.on; k.value = o * (.30 + .70 * dark); core.color.lerpColors(off, hot, o); halo.material.opacity = o * (.25 + .6 * dark); pl.intensity = o * (2 + 10 * dark); beam.value.set(Math.cos(spin.rotation.y), -Math.sin(spin.rotation.y), o * dark * .55); } };
}
