// 隐身折线机身的舰载战斗机：机身放样、可折叠外翼、起落架、座舱、加力尾焰
import * as THREE from 'three';
import { U, ENVG, ADD, Batch, loft, plate, mat4, steel, jetMat, shaderMat } from './core.js';
const G0 = '#78848f', G1 = '#667280', G2 = '#8a96a0', DK = '#2b3138', ED = '#4c5761', MET = '#9aa4ab';
const glassMat = steel({ roughness: .12, metalness: .55 }, { refl: 1.6, spec: 1.4 });
const FOLD = 2.35;
let parts;
/** 机身坐标：机头朝 -z，机轮触地 y=0 */
function make() {
  // z, 顶高, 上肩(x,y), 棱线(x,y), 下肩(x,y), 底高
  const S = [[-4.75, 1.02, .02, 1.02, .04, 1.0, .02, .98, .97], [-3.8, 1.22, .20, 1.16, .40, 1.0, .24, .86, .82], [-2.8, 1.40, .34, 1.32, .64, 1.02, .42, .78, .74], [-1.7, 1.50, .46, 1.44, .92, 1.05, .66, .70, .66], [-.5, 1.60, .66, 1.50, 1.34, 1.08, 1.0, .66, .60], [1.4, 1.62, .82, 1.48, 1.48, 1.08, 1.1, .68, .62], [3.0, 1.48, .74, 1.38, 1.22, 1.06, .92, .76, .72], [4.0, 1.36, .52, 1.32, .74, 1.06, .54, .84, .80]];
  const ring = ([z, t, sx, sy, cx, cy, lx, ly, b]) => [[0, t, z], [sx, sy, z], [cx, cy, z], [lx, ly, z], [0, b, z], [-lx, ly, z], [-cx, cy, z], [-sx, sy, z]];
  const body = new Batch(), tone = (x, y, z) => y < .95 ? G1 : Math.abs(x) > .55 ? G0 : G2;
  body.add(loft(S.map(ring).reverse()), tone);
  for (const s of [-1, 1]) {
    // 进气道：前掠斜切口
    body.add(loft([[[.70, 1.36, -1.05], [1.32, 1.14, -.75], [1.20, .72, -1.05], [.72, .72, -1.35]], [[.72, 1.46, .4], [1.44, 1.14, .4], [1.16, .66, .4], [.7, .64, .4]]].map(r => r.map(([x, y, z]) => [x * s, y, z]))), G0); body.add(loft([[[.76, 1.28, -1.06], [1.24, 1.11, -.80], [1.14, .77, -1.06], [.78, .77, -1.30]], [[.76, 1.28, -1.0], [1.24, 1.11, -.74], [1.14, .77, -1.0], [.78, .77, -1.24]]].map(r => r.map(([x, y, z]) => [x * s, y + .002, z - .03]))), '#10151a');
    const wing = [[1.05, 1.08, -1.15], [FOLD, 1.06, .12], [FOLD, 1.06, 2.42], [1.05, 1.08, 2.62]].map(([x, y, z]) => [x * s, y, z]); body.add(plate(wing, [.17, .10, .07, .11]), G0); body.add(plate([[1.05, 1.08, 2.63], [FOLD, 1.06, 2.43], [FOLD, 1.05, 2.72], [1.05, 1.07, 2.95]].map(([x, y, z]) => [x * s, y, z]), .045), G1);
    body.add(plate([[.72, 1.07, 3.05], [2.30, 1.06, 4.15], [2.24, 1.06, 4.72], [.62, 1.07, 4.45]].map(([x, y, z]) => [x * s, y, z]), [.10, .04, .03, .07]), G1);
    // 外倾双垂尾
    { const p = [[.74, 1.40, 1.9], [1.48, 2.86, 3.2], [1.50, 2.86, 3.78], [.80, 1.36, 3.72]]; const a = p.map(([x, y, z], i) => [(x + (i % 3 ? .02 : .05)) * s, y - .01, z]), b = p.map(([x, y, z], i) => [(x - (i % 3 ? .02 : .05)) * s, y + .01, z]); body.add(loft([a, b]), (x, y) => y > 2.62 ? DK : G0); }
    body.box(.012, .05, 1.3, .93 * s, 1.05, -1.75, ED, 0, s * -.24); body.box(.03, .02, 2.3, .5 * s, 1.505, 1.2, ED); body.box(.42, .012, .03, .3 * s, 1.60, .1, ED); body.box(.46, .012, .03, .34 * s, 1.60, 1.7, ED); body.box(.02, .012, .9, .22 * s, 1.63, .55, ED);
    // 主起落架与舱门
    body.rod([.98 * s, .80, .95], [1.20 * s, .24, 1.05], .055, MET, 6); body.rod([.90 * s, .74, .35], [1.17 * s, .34, 1.0], .03, MET); body.cyl(.235, .235, .17, 1.27 * s, .235, 1.06, '#15181b', 14, 0, 0, Math.PI / 2); body.cyl(.10, .10, .185, 1.27 * s, .235, 1.06, MET, 8, 0, 0, Math.PI / 2); body.box(.025, .34, .75, 1.44 * s, .60, .95, G2, 0, 0, s * .22);
  }
  // 前起落架与弹射杆
  body.rod([0, .78, -2.35], [0, .20, -2.55], .05, MET, 6); body.rod([0, .72, -1.75], [0, .34, -2.46], .028, MET); for (const s of [-1, 1]) body.cyl(.17, .17, .10, .10 * s, .17, -2.56, '#15181b', 12, 0, 0, Math.PI / 2); body.rod([0, .22, -2.6], [0, .05, -3.05], .03, '#c8ccca'); body.box(.03, .34, .55, .26, .58, -2.2, G2, 0, 0, .16);
  // 尾喷口：锯齿收敛瓣
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = (i + 1) / 12 * Math.PI * 2, m = (a + b) / 2, P = (r, q, z) => [Math.cos(q) * r, 1.07 + Math.sin(q) * r * .92, z]; body.add(loft([[P(.50, a, 3.75), P(.50, b, 3.75), P(.44, b, 3.75), P(.44, a, 3.75)], [P(.40, a, 4.5), P(.40, b, 4.5), P(.35, b, 4.5), P(.35, a, 4.5)]]), i % 2 ? '#3d444a' : '#4a5258'); body.add(new THREE.ConeGeometry(.10, .16, 3), '#4a5258', mat4(Math.cos(m) * .375, 1.07 + Math.sin(m) * .345, 4.56, Math.PI / 2, 0, 0, 1, 1, .3)); }
  body.box(.05, .05, .5, 0, .74, 3.4, DK); body.rod([0, .74, 2.9], [0, .60, 4.35], .035, DK); // 尾钩
  const wingO = s => { const b = new Batch(); b.add(plate([[0, 0, .12], [1.75, -.04, 1.72], [1.78, -.04, 2.22], [0, 0, 2.42]].map(([x, y, z]) => [x * s, y, z]), [.10, .035, .03, .07]), G0); b.add(plate([[0, 0, 2.43], [1.4, -.03, 2.27], [1.4, -.03, 2.46], [0, -.01, 2.72]].map(([x, y, z]) => [x * s, y, z]), .035), G1); b.box(.03, .10, 2.2, .02 * s, 0, 1.3, ED); return b.geo(); };
  // 座舱盖：折面玻璃
  const cn = new Batch(), cr = [[-3.25, 1.28, .05, 1.27], [-2.75, 1.60, .24, 1.36], [-2.1, 1.80, .32, 1.44], [-1.35, 1.78, .30, 1.49], [-.55, 1.60, .12, 1.56]].map(([z, t, w, b]) => [[0, t, z], [w * .72, t - (t - b) * .28, z], [w, b, z], [-w, b, z], [-w * .72, t - (t - b) * .28, z]]); cn.add(loft(cr.reverse()), '#5a4420'); 
  const bg = body.geo(); return parts = { body: bg, wl: wingO(-1), wr: wingO(1), can: cn.geo() };
}
// ---------- 尾焰：内层蓝白焰芯带激波环，外层橘色 ----------
const flameMat = outer => shaderMat({ ...ADD, side: THREE.DoubleSide, uniforms: { ...U, L: { value: 1 }, ab: { value: 0 } }, vertexShader: `uniform float L,uR;varying vec3 n,v;varying float t;varying vec2 a;void main(){t=position.y;float w=${outer ? 'mix(.37,.10,t)+.10*sin(min(t*3.2,3.14))' : 'mix(.27,.015,pw(t,.8))'};w*=1.+.05*sin(uR*47.+t*19.);vec3 p=vec3(position.x*w,position.z*w,t*L);n=normalMatrix*vec3(position.x,position.z,.12);vec4 m=modelViewMatrix*vec4(p,1.);v=-m.xyz;a=position.xz;gl_Position=projectionMatrix*m;}`,
  fragmentShader: `varying vec3 n,v;varying float t;varying vec2 a;uniform float ab,uR,L;uniform sampler2D uN;void main(){float f=pw(abs(dot(nz(n),nz(v))),${outer ? '1.7' : '1.2'});float q=texture2D(uN,vec2(a.x*.12+a.y*.09,t*L*.10-uR*1.9)).r;
  ${outer ? 'vec3 c=mix(vec3(.30,.42,1.),vec3(1.,.40,.10),ss(.0,.30,t));c=mix(c,vec3(.9,.18,.03),ss(.45,1.,t));float k=f*pw(1.-t,1.25)*(.45+1.1*q)*1.25;' : 'float d=.5+.5*cos(t*L*7.5-1.);vec3 c=mix(vec3(.50,.70,1.),vec3(1.,.72,.42),ss(.25,.9,t));float k=f*pw(1.-t,.9)*(.55+.9*d*d*ss(.1,.6,ab))*1.9;'}
  gl_FragColor=vec4(c*k*ab*mix(1.,.50,ab),1.);}` });
const cyl = new THREE.CylinderGeometry(1, 1, 1, 20, 14, true).translate(0, .5, 0);
export function buildJet({ fold = 0, num = '07' } = {}) {
  parts || make(); const G = new THREE.Group(), T = new THREE.Group(); G.add(T); const M = (g, m, p = T) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.layers.enable(1); p.add(q); return q; };
  M(parts.body, jetMat); M(parts.can, glassMat); const wl = M(parts.wl, jetMat), wr = M(parts.wr, jetMat); wl.position.set(-FOLD, 1.06, 0); wr.position.set(FOLD, 1.06, 0);
  const core = new THREE.Mesh(new THREE.CircleGeometry(.35, 20), shaderMat({ uniforms: { ab: { value: 0 }, uR: U.uR }, vertexShader: 'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float ab,uR;void main(){float r=length(v)*2.;float ring=.65+.35*sin(r*22.);vec3 c=mix(vec3(1.,.85,.65),vec3(1.,.34,.08),ss(.1,.75,r));c=mix(c,vec3(.25,.42,1.),ss(.72,.98,r)*.7);gl_FragColor=vec4(vec3(.03,.028,.03)+c*ring*(ab*(2.1-ab*.9)+.12)*step(.001,ab),1.);}' })); core.position.set(0, 1.07, 4.12); core.layers.enable(1); T.add(core);
  const fl = [true, false].map(o => { const m = new THREE.Mesh(cyl, flameMat(o)); m.position.set(0, 1.07, 4.35); m.renderOrder = o ? 5 : 6; m.layers.enable(1); m.frustumCulled = false; m.visible = false; T.add(m); return m; });
  const setFold = k => { wl.rotation.z = -k * 1.95; wr.rotation.z = k * 1.95; }; setFold(fold);
  return { G, T, core, setFold, /** ab：加力强度，len：尾焰长度 */ flame(ab, len) { const t = U.uR.value, f = ab * (.92 + .08 * Math.sin(t * 61) + .05 * Math.sin(t * 37)); core.material.uniforms.ab.value = f; fl.forEach((m, i) => { m.visible = ab > .01; m.material.uniforms.ab.value = f; m.material.uniforms.L.value = Math.max(.05, len * (i ? .62 : 1)); }); } };
}
/** 机上航行灯：左红右绿，机背白色频闪，编队灯条 */
export const JLAMPS = [{ p: [-4.1, 1.05, 2.0], c: '#ff2a1c', s: .5 }, { p: [4.1, 1.05, 2.0], c: '#28ff7a', s: .5 }, { p: [0, 1.66, 1.9], c: '#ff3a26', s: .62, b: 2, ph: .1 }, { p: [1.51, 2.7, 3.86], c: '#eaf4ff', s: .3 }, { p: [-1.51, 2.7, 3.86], c: '#eaf4ff', s: .3 }];
