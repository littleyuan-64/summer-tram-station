// 环形升降电梯：圆筒玻璃轿厢、弧形滑门、导轨、对重、钢缆、各层呼叫柱
import * as THREE from 'three';
import { Batch, metal, paint, hazard, shaderMat, U, SAFE, LIGHT, pol, polar, canvasTex, FLOORS, LV, LIFT_A, R, PI, clamp, ADD } from './core.js';

const CR = 4.93, RC = .82, H = 2.35, S = '#a9b2b8', D = '#33393e', Y = '#e0a010';
export const CAB = pol(LIFT_A, CR, 0);
const V0 = `varying vec3 w,n;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*q;}`;
const glassM = shaderMat({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: V0, fragmentShader: `varying vec3 w,n;${LIGHT}
void main(){vec3 N=nz(n),v=nz(cameraPosition-w);if(dot(N,v)<0.)N=-N;float f=.04+.96*pw(1.-clamp(dot(N,v),0.,1.),4.);vec3 r=reflect(-v,N),c=envE(r,w,.08)*f*1.4+uStrip*.05*pw(max(r.y,0.),6.)+vec3(.010,.022,.020);float s=ss(.02,.0,abs(fract((w.x-w.z)*.45+w.y*.22)-.5)-.03)*.012;c+=s*(uStrip+uAmb);gl_FragColor=vec4(c,.05+.42*f);}` });

export function buildLift(scene) {
  const G = new THREE.Group(); G.position.copy(CAB); G.rotation.y = LIFT_A * PI / 180; scene.add(G); // 本地坐标：x 切向，z 朝井壁
  // ---------- 固定部分 ----------
  const b = new Batch(), hz = new Batch(); for (const x of [-.52, .52]) { b.box(.05, 16.2, .16, x, 8.15, .86, S); b.box(.16, 16.2, .035, x, 8.15, .94, S); b.box(.13, 16.2, .03, x, 8.15, .775, '#c8d0d4'); } for (let y = .5; y < 16.3; y += .85) b.box(1.26, .07, .05, 0, y, 1.0, D); for (let y = .2; y < 16.2; y += .17) b.box(.05, .05, .05, 0, y, .965, '#7a848a');
  b.box(1.5, .35, .7, 0, 16.2, .55, D); b.cyl(.28, .28, .10, 0, 15.98, .30, Y, 24, 0, 0, PI / 2); b.cyl(.28, .28, .10, 0, 15.98, .88, Y, 24, 0, 0, PI / 2); b.box(1.7, .06, 1.7, 0, .03, 0, D); hz.cyl(.96, .96, .02, 0, .065, 0, '#fff', 40); b.cyl(.88, .88, .03, 0, .07, 0, '#535c62', 40); for (const x of [-.35, .35]) b.cyl(.09, .11, .30, x, .2, 0, Y, 14);
  G.add(b.build(metal), hz.build(hazard, false));
  // ---------- 轿厢 ----------
  const cab = new THREE.Group(); G.add(cab); const c = new Batch(), p = new Batch(); c.cyl(RC, RC, .10, 0, -.02, 0, D, 40); p.cyl(RC - .05, RC - .05, .02, 0, .04, 0, '#8d979c', 40); for (const y of [.06, H]) p.tor(RC, .05, 0, y, 0, '#e8a911', PI / 2, 0, 0, 8, 44); p.tor(RC + .01, .022, 0, 1.02, 0, '#e8a911', PI / 2, 0, 0, 6, 44); c.cyl(RC, RC, .12, 0, H + .08, 0, '#8c969b', 40); c.cyl(.55, .70, .18, 0, H + .22, 0, D, 32); c.cyl(.05, .05, .5, 0, H + .5, 0, S, 8);
  const post = a => c.cyl(.028, .028, H, Math.sin(a) * RC, H / 2, Math.cos(a) * RC, S, 8); const DA = 38 * PI / 180; for (const s of [PI / 2, -PI / 2]) for (const q of [-DA, DA]) post(s + q); post(PI - .55); post(PI + .55); c.box(1.0, 2.2, .06, 0, H / 2, RC - .02, '#59646a'); for (const y of [.35, 2.0]) c.box(1.24, .16, .14, 0, y, RC + .02, D);
  p.box(.26, .42, .04, .28, 1.32, RC - .08, '#dfe4e3'); cab.add(c.build(metal), p.build(paint));
  const cyl = (r, a, w, y0, h) => new THREE.CylinderGeometry(r, r, h, 18, 1, true, a - w / 2, w).translate(0, y0 + h / 2, 0), gm = g => { const m = new THREE.Mesh(g, glassM); m.renderOrder = 3; cab.add(m); return m; };
  gm(cyl(RC, PI, PI - 2 * DA, .08, H - .1)); const doors = []; for (const s of [PI / 2, -PI / 2]) for (const q of [-1, 1]) { const g = new THREE.Group(), m = new THREE.Mesh(cyl(RC - .035, s + q * DA / 2, DA, .08, H - .1), glassM); m.renderOrder = 4; const e = new Batch(); for (const k of [.015, DA - .015]) e.cyl(.016, .016, H - .12, Math.sin(s + q * k) * (RC - .035), H / 2, Math.cos(s + q * k) * (RC - .035), '#cfd6d8', 6); g.add(m, e.build(metal, false)); g.userData.q = q; cab.add(g); doors.push(g); }
  const lampM = new THREE.MeshBasicMaterial({ color: '#fff' }), lb = new Batch(); lb.cyl(.42, .42, .02, 0, H + .01, 0, '#fff', 32); const lm = lb.build(lampM, false); cab.add(lm);
  const indM = new THREE.MeshBasicMaterial({ color: '#f90' }), ib = new Batch(); for (const a of [PI / 2 + .5, -PI / 2 - .5, PI]) for (const y of [H + .18, -.10]) ib.sph(.05, Math.sin(a) * (RC - .04), y, Math.cos(a) * (RC - .04), '#fff', 10); cab.add(ib.build(indM, false));
  const btnM = new THREE.MeshBasicMaterial({ color: '#7dffb0' }), bb = new Batch(); for (let i = 0; i < 5; i++) bb.cyl(.020, .020, .02, .28, 1.18 + i * .07, RC - .105, '#fff', 10, PI / 2); cab.add(bb.build(btnM, false));
  // 楼层显示屏
  const scr = document.createElement('canvas'); scr.width = 256; scr.height = 96; const x = scr.getContext('2d'), tex = new THREE.CanvasTexture(scr); tex.colorSpace = THREE.SRGBColorSpace; let shown = ''; const show = t => { if (t === shown) return; shown = t; x.fillStyle = '#0b1210'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#ffc13a'; x.font = '700 76px Saira, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 128, 52); tex.needsUpdate = true; };
  const sm = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5) }); for (const [px, pz, ry, w] of [[0, -RC - .055, PI, .56], [-.20, RC - .06, PI, .42]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .375), sm); q.position.set(px, pz < 0 ? H + .06 : 1.52, pz); q.rotation.y = ry; cab.add(q); }
  // 对重与钢缆
  const cw = new Batch(); cw.box(.62, 1.3, .07, 0, 0, .90, '#c48a12'); cw.box(.66, .10, .075, 0, .66, .90, D); cw.box(.66, .10, .075, 0, -.66, .90, D); const cwm = cw.build(metal); G.add(cwm); const cg = new THREE.CylinderGeometry(.013, .013, 1, 5); cg.translate(0, -.5, 0); cg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(cg.attributes.position.count * 3).fill(.25), 3)); const ropes = [[-.10, .02], [.10, .02], [-.06, .90], [.06, .90]].map(([a, z]) => { const m = new THREE.Mesh(cg, metal); m.position.set(a, 16, z); G.add(m); return m; });
  // ---------- 各层呼叫柱（可点击） ----------
  const posts = new Batch(), calls = []; FLOORS.forEach((y, i) => posts.at(LIFT_A + 13.5, 4.86, y, q => { q.box(.13, 1.15, .10, 0, .575, 0, '#e8a911'); q.box(.26, .36, .09, 0, 1.28, 0, '#2a3035'); })); scene.add(posts.build(paint)); FLOORS.forEach((y, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.17, .24, .02), new THREE.MeshBasicMaterial({ color: '#fff' })), h = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.9, .7), new THREE.MeshBasicMaterial()); m.applyMatrix4(polar(LIFT_A + 13.5, 4.86 - .055, y + 1.28)); h.visible = false; h.applyMatrix4(polar(LIFT_A + 13.5, 4.86, y + .95)); h.userData = { kind: 'call', i }; scene.add(m, h); h.updateMatrixWorld(true); calls.push({ m, h }); });
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, H + .3, 16).translate(0, H / 2, 0), new THREE.MeshBasicMaterial()); hit.visible = false; hit.userData = { kind: 'cab' }; cab.add(hit);

  // ---------- 运行逻辑 ----------
  const L = { y: FLOORS[2], v: 0, at: 2, to: 2, door: 1, hold: 3, auto: true, seq: 1, state: 'open', cab, hit, calls, lampM, indM, near() { let k = 0; FLOORS.forEach((f, i) => { if (Math.abs(f - this.y) < Math.abs(FLOORS[k] - this.y)) k = i; }); return k; },
    /** 呼叫到第 i 层；运行中也可以改目的地 */
    call(i, auto = false) { this.auto = auto; this.to = i; if (this.state === 'open' && i !== this.at) { this.hold = Math.min(this.hold, .25); } else if (this.state === 'open') this.hold = auto ? 4 : 14; },
    update(dt, speed, on = {}) {
      const ty = FLOORS[this.to]; if (this.state === 'open') { this.door = Math.min(1, this.door + dt / 1.1); if (speed > .001 || this.to !== this.at) this.hold -= dt; if (this.hold <= 0 && speed > .001) { if (this.to === this.at) { this.auto = true; if (this.at === 0) this.seq = 1; else if (this.at === 4) this.seq = -1; this.to = clamp(this.at + this.seq, 0, 4); } this.state = 'close'; on.close?.(); } }
      else if (this.state === 'close') { this.door = Math.max(0, this.door - dt / 1.1); if (this.door === 0) { this.state = 'move'; on.start?.(); } }
      else { const d = ty - this.y, s = Math.sign(d), acc = Math.max(.6, speed * 1.2), vmax = Math.min(speed, Math.sqrt(2 * acc * Math.max(Math.abs(d), 0))), dv = clamp(s * vmax - this.v, -acc * dt * 1.6, acc * dt * 1.6); this.v += dv; const ny = this.y + this.v * dt; if (Math.abs(d) < .004 && speed > .001 || Math.sign(ty - ny) !== s && Math.abs(this.v) < .6) { this.y = ty; this.v = 0; this.at = this.to; this.state = 'open'; this.hold = this.auto ? 4.5 : 14; on.arrive?.(this.at); } else this.y = clamp(ny, 0, FLOORS[0]); }
      this.pose(); },
    pose() { cab.position.y = this.y + .10; const e = this.door * this.door * (3 - 2 * this.door); for (const g of doors) g.rotation.y = g.userData.q * e * DA * .93; cwm.position.y = clamp(15.0 - this.y, 1.1, 15.2); ropes[0].scale.y = ropes[1].scale.y = Math.max(.01, 16 - (cab.position.y + H + .7)); ropes[2].scale.y = ropes[3].scale.y = Math.max(.01, 16 - cwm.position.y - .7);
      const k = this.near(), mv = this.state === 'move', up = FLOORS[this.to] > this.y; show((mv && Math.abs(this.v) > .05 ? (up ? '▲' : '▼') : '') + 'B' + (k + 1)); calls.forEach((q, i) => { const here = this.state === 'open' && this.at === i, go = this.to === i && !here; q.m.material.color.set(here ? '#48e08a' : go ? '#ffb020' : '#5d7480'); if (here || go) q.m.material.color.multiplyScalar(1.5); }); },
  }; L.pose(); return L;
}
