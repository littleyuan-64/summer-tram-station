// 迷你黄色潜水器：机头朝本地 +x；泡泡舱、双涵道推进器、机械手与前向探照灯
import * as THREE from 'three';
import { Batch, paint, metal, U, WATER, PRE, shaderMat, mat4, canvasTex } from './core.js';

const PI = Math.PI, Y = '#f6b81f', Y2 = '#e0971a', W = '#f3f1e8', D = '#2c3a44', S = '#9fb0b8';
export const LAMP = new THREE.Vector3(1.28, -.52, 0), AIM = new THREE.Vector3(.90, -.43, 0).normalize();
/** 探照灯光锥：沿 +x 的开口锥面，边缘与末端柔和淡出，混入水中悬浮物的明暗 */
export function beam(len, half, i) {
  const g = new THREE.CylinderGeometry(Math.tan(half) * len, .10, len, 40, 1, true); g.rotateZ(-PI / 2); g.translate(len / 2, 0, 0);
  const m = new THREE.Mesh(g, shaderMat({ ...PRE, side: THREE.DoubleSide, uniforms: { ...U, uI: { value: 0 } }, vertexShader: `varying vec3 vN,vW;varying float vL;void main(){vL=position.x/${len.toFixed(2)};vN=nz(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `varying vec3 vN,vW;varying float vL;uniform float uI;${WATER}void main(){vec3 v=vW-cameraPosition;float d=length(v),e=pw(abs(dot(nz(vN),nz(v))),1.6),a=e*pw(clamp(1.-vL,0.,1.),1.7)*ss(0.,.02,vL)*ss(.3,2.5,d);float n=texture2D(uN,vW.xy*.10+vec2(uR*.012,uR*.02)).r*texture2D(uN,vW.zy*.17-uR*.01).r;gl_FragColor=vec4(vec3(.72,.94,1.)*a*uI*(.35+1.5*n)*fogK(d),0.);}` })); m.frustumCulled = false; m.renderOrder = 30 + i; return m;
}
export function buildSub(scene) {
  const G = new THREE.Group(); scene.add(G); const p = new Batch(), d = new Batch(); p.wm = .20; // 蓝光里黄色会发绿，补一点自身亮度
  { const g = new THREE.SphereGeometry(1, 40, 28), q = g.attributes.position; for (let i = 0; i < q.count; i++) { let x = q.getX(i) * 1.45, y = q.getY(i) * .92, z = q.getZ(i) * .90; if (x < 0) { const k = 1 + x * .16; y *= k; z *= k; } if (x > .62) x = .62; q.setXYZ(i, x, y, z); } g.computeVertexNormals(); p.add(g, (c, x, y) => c.set(y < -.34 ? W : y < -.26 ? D : Y)); }
  d.tor(.80, .085, .64, 0, 0, W, 0, PI / 2, 0, 10, 44); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; d.sph(.035, .73, Math.sin(a) * .80, Math.cos(a) * .80, S, 6); }
  p.cyl(.34, .42, .34, -.18, .98, 0, Y, 28); d.cyl(.36, .36, .07, -.18, 1.17, 0, W, 28); d.tor(.15, .025, -.18, 1.24, 0, D, PI / 2); d.rod([-.62, .8, 0], [-.70, 1.75, 0], .022, S); d.sph(.05, -.70, 1.78, 0, '#e4572e', 8);
  for (const s of [-1, 1]) { p.cyl(.20, .20, 1.7, -.15, -.42, s * .92, Y2, 20, 0, 0, PI / 2); p.sph(.20, .70, -.42, s * .92, Y2, 16); p.sph(.20, -1.0, -.42, s * .92, Y2, 16); d.tor(.205, .025, .25, -.42, s * .92, W, 0, PI / 2); d.tor(.205, .025, -.55, -.42, s * .92, W, 0, PI / 2);
    d.rod([.5, -.60, s * .70], [.62, -1.12, s * .74], .035, S); d.rod([-.6, -.60, s * .70], [-.72, -1.12, s * .74], .035, S); d.rod([-1.0, -1.14, s * .75], [.98, -1.14, s * .75], .055, D, 8); d.rod([.98, -1.14, s * .75], [1.16, -1.0, s * .75], .055, D, 8);
    d.rod([-.9, .16, s * .55], [-1.05, .16, s * 1.10], .05, S); d.tor(.29, .055, -1.05, .16, s * 1.18, Y, 0, PI / 2, 0, 10, 30); d.cyl(.07, .09, .30, -1.02, .16, s * 1.18, D, 12, 0, 0, PI / 2); d.box(.40, .035, .035, -1.05, .16, s * 1.18, S, 0, PI / 2); }
  p.box(.62, .74, .07, -1.42, .42, 0, Y2, 0, 0, .28); p.box(.5, .06, 1.3, -1.38, .06, 0, Y2); d.cyl(.16, .24, .28, -1.50, -.02, 0, D, 18, 0, 0, PI / 2);
  d.box(.10, .10, 1.24, 1.02, -.56, 0, D); for (const z of [-.42, 0, .42]) { d.cyl(.17, .12, .26, 1.15, -.52, z, W, 20, 0, 0, -PI / 2); d.tor(.165, .025, 1.28, -.52, z, D, 0, PI / 2, 0, 6, 22); } d.rod([.66, -.5, -.4], [1.02, -.56, -.4], .04, S); d.rod([.66, -.5, .4], [1.02, -.56, .4], .04, S);
  { const a = [.72, -.78, .55], b = [1.35, -.98, .66], c = [1.78, -.72, .60]; d.rod(a, b, .055, S, 8); d.sph(.08, ...b, '#e4572e', 10); d.rod(b, c, .045, S, 8); d.sph(.065, ...c, D, 10); for (const s of [-1, 1]) { d.rod(c, [1.93, -.66 + s * .07, .59], .022, D); d.rod([1.93, -.66 + s * .07, .59], [2.02, -.64 + s * .02, .59], .018, D); } }
  // 舱内：暖光面板与驾驶员
  d.wm = 1.1; d.cyl(.72, .72, .03, .635, 0, 0, '#c9743a', 32, 0, 0, PI / 2); d.wm = .25; d.box(.20, .20, .9, .92, -.42, 0, D, 0, 0, .3); d.sph(.17, .90, .16, 0, '#f0c39c', 16); d.sph(.185, .87, .21, 0, '#e4572e', 16, 1, .85, 1); d.box(.26, .36, .36, .86, -.14, 0, '#4f7fb0'); d.wm = 2.4; for (let i = 0; i < 5; i++) d.box(.03, .03, .05, 1.0, -.33, -.28 + i * .14, ['#ff9a4a', '#6ff0d8', '#ffd36b'][i % 3]); d.wm = 0;
  G.add(p.build(paint), d.build(metal));
  const pr = [-1, 1].map(s => { const g = new THREE.Group(), b = new Batch(); for (let i = 0; i < 4; i++) b.box(.02, .24, .09, 0, 0, 0, W, i * PI / 2, .5); for (let i = 0; i < 4; i++) b.g[i].applyMatrix4(mat4(0, Math.cos(i * PI / 2) * .13, Math.sin(i * PI / 2) * .13)); g.add(b.build(metal, false)); g.position.set(-1.14, .16, s * 1.18); G.add(g); return g; });
  const tx = canvasTex(256, 256, (x, w) => { x.fillStyle = '#2c3a44'; x.font = '700 170px "Saira","Arial Narrow",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('07', w / 2, w / 2 + 10); }); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.46, .46), new THREE.MeshStandardMaterial({ map: tx, transparent: true, depthWrite: false, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(-1.40, .46, s * .042); m.rotation.set(0, s > 0 ? 0 : PI, s * .28); G.add(m); }
  // 泡泡舱玻璃
  const bub = new THREE.Mesh(new THREE.SphereGeometry(.80, 40, 28), shaderMat({ ...PRE, uniforms: { ...U }, vertexShader: 'varying vec3 vN,vW;varying float vX;void main(){vX=position.x;vN=nz(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vN,vW;varying float vX;uniform float uWarm;${WATER}void main(){if(vX<.02)discard;vec3 I=nz(vW-cameraPosition),N=nz(vN);float nv=clamp(-dot(I,N),0.,1.),fr=.04+.96*pw(1.-nv,4.);vec3 r=reflect(I,N),c=waterC(r)*fr*1.1+uSunC*pw(max(dot(r,nz(uSunD)),0.),160.)*1.5+vec3(1.,.55,.2)*uWarm*.05+uSunC*caustic(vW)*uCau*.05;gl_FragColor=vec4(c,clamp(.06+fr*.5,0.,1.));}` })); bub.position.x = .62; bub.renderOrder = 21; G.add(bub);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(.15, 24), new THREE.MeshBasicMaterial({ color: '#fff' })); lens.rotation.y = PI / 2; lens.geometry.translate(0, 0, 0); const L = [-.42, 0, .42].map(z => { const m = lens.clone(); m.position.set(1.285, -.52, z); m.layers.enable(1); G.add(m); return m; });
  const bm = beam(15, .30, 0); bm.position.copy(LAMP); bm.rotation.z = Math.atan2(AIM.y, AIM.x); G.add(bm);
  return { G, pr, lens: lens.material, beam: bm };
}
