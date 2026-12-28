// 1970 年代方形皮卡：放样车身、镀铬件、双色漆与车灯
import * as THREE from 'three';
import { Batch, paint, clean, chrome, rusty, dull, iron, shaderMat, U, ADD, mat4, loft, gh, PI } from './core.js';

const P0 = [-5.35, 0, -.95], YAW = PI + .20, TEAL = '#2b9393', CREAM = '#e6dcc3';
export const TRUCK = mat4(...P0, 0, YAW);
export function buildTruck(scene) {
  const G = new THREE.Group(); scene.add(G); const b = new Batch(TRUCK), c = new Batch(TRUCK), ch = new Batch(TRUCK), d = new Batch(TRUCK), gl = new Batch(TRUCK), T = (...v) => new THREE.Vector3(...v).applyMatrix4(TRUCK);
  // 本地坐标：x 朝车头，y 向上，z 朝右；截面自下而上
  const sec = (x, w, y0, y1, r = .05, t = 0) => [[x, y0, -w + .03], [x, y0 + .06, -w], [x, y1 - r, -w + t], [x, y1, -w + r + t], [x, y1, w - r - t], [x, y1 - r, w - t], [x, y0 + .06, w], [x, y0, w - .03]], W = .94;
  // 车头：前翼子板分上下两截，留出轮拱
  b.add(loft([sec(2.42, W - .03, .78, 1.10), sec(2.36, W, .74, 1.14), sec(1.0, W, .74, 1.20)]), TEAL); b.add(loft([sec(2.40, W - .02, .50, .80, .02), sec(2.02, W, .46, .80, .02)]), TEAL); b.box(.10, .34, W * 2, 1.06, .62, 0, TEAL); b.box(1.24, .03, 1.52, 1.72, 1.185, 0, TEAL, 0, 0, .035); // 引擎盖
  for (const s of [-1, 1]) b.box(1.25, .04, .05, 1.72, 1.20, s * .42, '#1b6f76', 0, 0, .035);
  // 驾驶室下部与门
  b.add(loft([sec(1.02, W, .42, 1.20), sec(-.55, W, .42, 1.20)]), TEAL); for (const s of [-1, 1]) { c.box(3.62, .20, .012, .60, .94, s * (W + .004), CREAM); d.box(.014, .74, .01, .93, .82, s * (W + .008), '#14363a'); d.box(.014, .74, .01, -.28, .82, s * (W + .008), '#14363a'); ch.box(.17, .035, .035, -.10, 1.06, s * (W + .03), '#d5d8da'); ch.box(3.60, .018, .02, .60, 1.05, s * (W + .008), '#d5d8da'); ch.box(3.60, .018, .02, .60, .83, s * (W + .008), '#d5d8da'); }
  // 车顶与立柱
  const roof = [[.42, 1.74, .74], [-.46, 1.74, .74]], cab = (x, y, w) => [[x, y, -w], [x, y, w]]; c.add(loft([[[.52, 1.72, -.76], [-.50, 1.72, -.76], [-.50, 1.72, .76], [.52, 1.72, .76]], [[.50, 1.80, -.74], [-.48, 1.80, -.74], [-.48, 1.80, .74], [.50, 1.80, .74]], [[.40, 1.84, -.64], [-.40, 1.84, -.64], [-.40, 1.84, .64], [.40, 1.84, .64]]]), CREAM);
  for (const s of [-1, 1]) { b.rod([.96, 1.18, s * .88], [.50, 1.74, s * .74], .035, TEAL, 6); b.rod([-.52, 1.18, s * .88], [-.47, 1.74, s * .74], .05, TEAL, 6); ch.rod([.66, 1.20, s * .885], [.44, 1.50, s * .81], .010, '#d5d8da', 5); ch.box(.03, .16, .13, .72, 1.34, s * 1.10, '#c9cccf'); ch.rod([.74, 1.22, s * .92], [.72, 1.30, s * 1.06], .012, '#d5d8da', 5); }
  // 玻璃：深色反射面
  const Q = (a, e, f, g) => { const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...e, ...f, ...a, ...f, ...g], 3)); k.computeVertexNormals(); return k; }; gl.add(Q([.95, 1.19, .84], [.95, 1.19, -.84], [.50, 1.73, -.71], [.50, 1.73, .71]), '#0c1216'); gl.add(Q([-.53, 1.20, -.84], [-.53, 1.20, .84], [-.48, 1.72, .71], [-.48, 1.72, -.71]), '#0c1216'); gl.add(Q([-.50, 1.20, .885], [.93, 1.20, .885], [.49, 1.73, .755], [-.46, 1.73, .755]), '#0c1216'); gl.add(Q([.93, 1.20, -.885], [-.50, 1.20, -.885], [-.46, 1.73, -.755], [.49, 1.73, -.755]), '#0c1216');
  // 货斗
  for (const s of [-1, 1]) { b.box(1.90, .40, .07, -1.55, .98, s * (W - .035), TEAL); b.box(.50, .32, .07, -.86, .62, s * (W - .035), TEAL); b.box(.40, .32, .07, -2.32, .62, s * (W - .035), TEAL); b.box(1.96, .05, .13, -1.55, 1.19, s * (W - .05), '#1b6f76'); c.box(1.90, .20, .012, -1.55, .94, s * (W + .004), CREAM); } b.box(.07, .74, W * 2, -.63, .82, 0, TEAL); b.box(.07, .60, W * 2 - .02, -2.50, .88, 0, TEAL); d.box(1.85, .05, W * 2 - .1, -1.55, .66, 0, '#2a2622'); c.box(.012, .26, 1.1, -2.54, .90, 0, CREAM);
  // 货斗里的东西：轮胎、木箱、毯子
  d.tor(.27, .11, -1.15, .80, -.35, '#17161a', PI / 2, 0, 0, 8, 22); d.box(.62, .40, .46, -1.95, .90, .38, '#8a6238', 0, .2); d.box(.55, .34, .42, -1.30, .86, .42, '#7a5530', 0, -.15); d.cyl(.13, .13, .5, -2.05, .86, -.45, '#a5432a', 12, PI / 2, .3);
  // 底盘、保险杠、格栅
  d.box(4.7, .16, 1.0, 0, .46, 0, '#17161a'); for (const x of [2.52, -2.62]) { ch.box(.12, .19, 1.98, x, .56, 0, '#c9cccf'); ch.box(.14, .05, 1.9, x, .60, 0, '#e2e5e6'); } d.box(.05, .27, 1.30, 2.425, .94, 0, '#0e0e10'); for (let i = 0; i < 5; i++) ch.box(.05, .022, 1.30, 2.445, .83 + i * .055, 0, '#d5d8da'); for (let i = 0; i < 6; i++) ch.box(.045, .25, .018, 2.44, .94, -.55 + i * .22, '#b9bcbf'); ch.box(.04, .06, .34, 2.46, .94, 0, '#b3241c'); d.box(.02, .13, .34, 2.59, .56, 0, '#e0b23a');
  for (const s of [-1, 1]) { ch.box(.05, .33, .34, 2.415, .94, s * .78, '#d5d8da'); d.cyl(.145, .145, .04, 2.435, .94, s * .78, '#1b1b1f', 24, 0, 0, PI / 2); c.box(.04, .07, .20, 2.44, .68, s * .78, '#e08a1c'); } ch.rod([.9, 1.2, -.86], [.78, 2.2, -.90], .006, '#d5d8da', 4);
  // 车轮
  const wh = (x, s) => { d.at(mat4(x, .37, s * .80), q => { q.cyl(.37, .37, .24, 0, 0, 0, '#141317', 30, PI / 2); q.tor(.33, .06, 0, 0, s * .10, '#1a191d', 0, 0, 0, 8, 30); }); c.at(mat4(x, .37, s * .80), q => { q.cyl(.215, .235, .05, 0, 0, s * .115, CREAM, 26, PI / 2); }); ch.at(mat4(x, .37, s * .80), q => { q.sph(.12, 0, 0, s * .13, '#d5d8da', 18, 1, 1, .45); q.tor(.225, .012, 0, 0, s * .135, '#d5d8da', 0, 0, 0, 5, 30); }); d.box(.96, .44, .05, x, .62, s * .60, '#0d0c0f'); }; for (const x of [1.52, -1.58]) for (const s of [-1, 1]) { wh(x, s); const g = new THREE.RingGeometry(.44, .50, 18, 1, 0, PI); b.add(g, '#1b6f76', mat4(x, .40, s * (W + .002), 0, s < 0 ? PI : 0)); b.box(.12, .16, .05, x + .46, .66, s * (W - .034), TEAL); b.box(.12, .16, .05, x - .46, .66, s * (W - .034), TEAL); d.add(new THREE.CircleGeometry(.46, 20, 0, PI), '#0b0a0d', mat4(x, .40, s * (W - .001), 0, s < 0 ? PI : 0)); }
  G.add(b.build(paint), c.build(clean), ch.build(chrome), d.build(dull)); const gm = gl.build(clean, true); G.add(gm);

  // ---------- 灯具与光锥 ----------
  const hl = new Batch(TRUCK), tl = new Batch(TRUCK); for (const s of [-1, 1]) { hl.cyl(.125, .125, .03, 2.455, .94, s * .78, '#fff', 24, 0, 0, PI / 2); tl.box(.03, .22, .13, -2.55, .92, s * .82, '#fff'); } const headM = new THREE.MeshBasicMaterial({ color: '#fff' }), tailM = new THREE.MeshBasicMaterial({ color: '#f00' }), h = hl.build(headM, false), t = tl.build(tailM, false); h.receiveShadow = t.receiveShadow = false; G.add(h, t);
  const L = 7.5, R = 1.95, cone = new THREE.CylinderGeometry(R, .12, L, 40, 1, true); cone.translate(0, L / 2, 0); cone.rotateZ(-PI / 2); // 顶点在原点，朝 +x
  const beamM = shaderMat({ ...ADD, side: THREE.DoubleSide, uniforms: { uI: { value: 0 }, uR: U.uR, uN: U.uN }, vertexShader: `varying vec3 n,v,w;varying float l;void main(){l=position.x/${L.toFixed(1)};n=mat3(modelMatrix)*normal;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;v=cameraPosition-w;gl_Position=projectionMatrix*viewMatrix*q;}`, fragmentShader: `varying vec3 n,v,w;varying float l;uniform float uI,uR;uniform sampler2D uN;void main(){float f=abs(dot(nz(n),nz(v)));float d=texture2D(uN,w.xz*.16+vec2(uR*.03,w.y*.2)).r;float a=pw(f,2.2)*pw(1.-clamp(l,0.,1.),1.6)*ss(0.,.02,l)*(.55+.9*d)*ss(-.05,.35,w.y);gl_FragColor=vec4(vec3(1.,.86,.60)*a*uI*.30,1.);}` });
  const beams = [-1, 1].map(s => { const m = new THREE.Mesh(cone, beamM), g = new THREE.Group(); g.applyMatrix4(TRUCK); m.position.set(2.47, .94, s * .78); m.rotation.z = -.075; m.renderOrder = 5; g.add(m); G.add(g); return m; });
  const dir = new THREE.Vector3(Math.cos(.085), -Math.sin(.085), 0).transformDirection(TRUCK); U.uHd.value.copy(dir); U.uHp.value[0].copy(T(2.45, .94, -.78)); U.uHp.value[1].copy(T(2.45, .94, .78));
  const hit = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.8, 2.0), new THREE.MeshBasicMaterial()); hit.applyMatrix4(TRUCK.clone().multiply(mat4(0, .95, 0))); hit.visible = false; hit.userData = { kind: 'truck' }; scene.add(hit); hit.updateMatrixWorld(true);
  return { G, headM, tailM, beamM, beams, hit, tail: T(-3.0, .9, 0), heads: [T(2.5, .94, -.78), T(2.5, .94, .78)], tails: [T(-2.6, .92, -.82), T(-2.6, .92, .82)] };
}
