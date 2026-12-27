// 水培塔：层架、植物生长灯、作物、垂蔓、巡检机械臂；井底循环水池与落水
import * as THREE from 'three';
import { Batch, metal, paint, U, SAFE, LIGHT, WP, shaderMat, ADD, rr, rnd, pol, polar, mat4, T0, TS, NT, TR, PI, DEG } from './core.js';

const RAD = i => i % 2 ? 2.50 : TR, V = (...a) => new THREE.Vector3(...a);
const geo = (P, C) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); return g; };
/** 一片叶：沿弧线弯曲，中脉下凹；nl 段数 */
function leaf(P, C, yaw, len, wid, up, bend, nl, tone, y0 = 0, tip = .80) {
  const row = []; for (let i = 0; i <= nl; i++) { const t = i / nl, e = up - bend * t, w = wid * Math.sin(PI * (.15 + t * tip)) * .5, r = len * t * Math.cos(e), h = y0 + len * t * Math.sin(e) + .02; row.push([-1, 0, 1].map(s => { const x = s * w, z = r, y = h + Math.abs(s) * w * (tip < .7 ? .30 + .5 * ((i + (s > 0 ? 1 : 0)) % 2) : .45); return [Math.cos(yaw) * x + Math.sin(yaw) * z, y, -Math.sin(yaw) * x + Math.cos(yaw) * z]; })); }
  for (let i = 0; i < nl; i++) for (let j = 0; j < 2; j++) { const a = row[i][j], b = row[i][j + 1], c = row[i + 1][j + 1], d = row[i + 1][j]; P.push(...a, ...b, ...c, ...a, ...c, ...d); const k0 = tone * (.55 + .45 * i / nl), k1 = tone * (.55 + .45 * (i + 1) / nl); for (const k of [k0, k0, k1, k0, k1, k1]) C.push(k, k, k); }
}
function rosette() { const P = [], C = []; for (let i = 0; i < 6; i++) leaf(P, C, i * PI / 3 + rr(-.2, .2), rr(.17, .20), .20, .95, 1.0, 2, .80, 0, .60); for (let i = 0; i < 5; i++) leaf(P, C, i * 1.257 + .4, rr(.12, .15), .16, 1.35, .8, 2, 1.12, .02, .58); return geo(P, C); }
function herb() { const P = [], C = []; for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) leaf(P, C, i * PI / 2 + k * .8, .15 - k * .02, .10, .75 + k * .2, .7, 2, .75 + k * .18, .05 + k * .09); return geo(P, C); }
function blade() { const P = [], C = []; for (let i = 0; i < 9; i++) leaf(P, C, i * .72 + rr(-.2, .2), rr(.30, .46), .05, 1.42, rr(.3, .9), 2, rr(.8, 1.1)); return geo(P, C); }
function vine() { const P = [], C = []; for (let i = 0; i < 11; i++) leaf(P, C, rr(-1.5, 1.5), rr(.09, .13), .10, .1, 1.1, 1, rr(.75, 1.1), -.05 - i * .055); return geo(P, C); }

/** 叶片材质：植物灯从上方照下，叶片略透光，边缘随气流轻摆 */
const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: 0, side: THREE.DoubleSide });
leafMat.onBeforeCompile = s => { Object.assign(s.uniforms, U);
  s.vertexShader = WP(s.vertexShader).replace('#include <common>', '#include <common>\nuniform float uR;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{vec4 o=instanceMatrix[3];float h=abs(position.y);transformed.x+=sin(uR*1.3+o.x*3.+o.z*2.)*h*.045;transformed.z+=cos(uR*1.1+o.x*2.-o.z*3.)*h*.045;}`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vQ;${SAFE}${LIGHT}`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=occ(vWP);')
    .replace('#include <opaque_fragment>', `{vec3 nW=nz((vec4(normal,0.)*viewMatrix).xyz),V=nz(cameraPosition-vWP);if(nW.y<0.)nW=mix(nW,-nW,.7);vec3 df,sp;lamps(vWP,nW,V,20.,df,sp);vec3 g=siloL(vWP,nz(nW+vec3(0.,.5,0.)));float l=dot(g,vec3(.33));outgoingLight+=diffuseColor.rgb*(df+mix(g,vec3(l),.35)*.80)+diffuseColor.rgb*vec3(.8,1.1,.3)*l*.16;}
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`); }; leafMat.customProgramCacheKey = () => 'leaf';

export function buildFarm(scene, low) {
  const G = new THREE.Group(); scene.add(G); const m = new Batch(), p = new Batch(), led = [[], []], S = '#a9b2b8', D = '#33393e', W = '#dfe4e3', items = [[], [], [], []], dummy = new THREE.Object3D(), c = new THREE.Color();
  const put = (k, a, r, y, s, col, tilt = 0) => { dummy.position.copy(pol(a, r, y)); dummy.rotation.set(tilt, k === 3 ? a * DEG : rr(0, 6.28), 0, 'YXZ'); dummy.scale.setScalar(s); dummy.updateMatrix(); items[k].push([dummy.matrix.clone(), col]); };
  m.cyl(.34, .42, 12.6, 0, 6.3, 0, '#8d979d', 24); for (let i = 0; i < 6; i++) { m.at(i * 60 + 30, .52, 0, q => q.cyl(.06, .06, 12.2, 0, 6.3, 0, ['#4d7f8f', '#c9ced0', '#5b8a55'][i % 3], 8)); m.at(i * 60, 2.28, 0, q => q.box(.07, 11.0, .09, 0, 6.9, 0, S)); }
  const GREEN = [['#7cc63c', '#8fd54a', '#6ab332'], ['#4f9b34', '#5cad3c', '#428a2e'], ['#a5dc58', '#93cf48', '#b4e46c'], ['#86c842', '#6db238', '#9ad650'], ['#57a53a', '#69b844', '#4b9433'], ['#98d64e', '#84c640', '#abe062']];
  for (let i = 0; i <= NT; i++) { const y = T0 + i * TS, R1 = i === NT ? 2.5 : RAD(i), top = i === NT;
    m.arc(.5, R1 - .10, y - .17, y - .11, 0, 360, '#7f8a90', { n: 48 }); m.arc(R1 - .06, R1, y - .22, y + .03, 0, 360, '#b8c1c6', { n: 60 }); for (let a = 0; a < 360; a += 30) m.at(a, 0, y, q => q.box(.05, .09, R1 - .5, 0, -.21, R1 / 2 + .22, D));
    if (i > 0) { const t = (i - 1) % 2, col = '#fff'; for (const r of [.98, 1.42, 1.86, 2.28]) { const b = new Batch(); b.arc(r - .035, r + .035, y - .275, y - .255, 0, 360, col, { n: 40 }); led[t].push(...b.g); } const b = new Batch(); b.arc(R1, R1 + .018, y - .20, y - .165, 0, 360, col, { n: 60 }); led[t].push(...b.g); }
    if (top) { for (let a = 0; a < 360; a += 60) m.at(a, 0, y, q => q.rod([0, -.1, 2.3], [0, .75, .35], .035, S)); m.cyl(.50, .56, .5, 0, y + .45, 0, D, 20); continue; }
    const rs = [1.02, 1.46, 1.90, 2.32].filter(r => r < R1 - .2); for (const r of rs) { p.arc(r - .15, r + .15, y - .10, y - .02, 0, 360, W, { n: 48 }); p.arc(r - .165, r - .145, y - .10, y + .02, 0, 360, W, { n: 48 }); p.arc(r + .145, r + .165, y - .10, y + .02, 0, 360, W, { n: 48 }); }
    rs.forEach((r, j) => { const red = i === 2 && j === 3 || i === 4 && j === 1, k = i === 1 || i === 5 && j < 2 ? 1 : i === 3 && j % 2 === 0 ? 2 : 0, n = Math.round(r * 2 * PI / (k === 2 ? .27 : .33)); for (let q = 0; q < n; q++) { c.set(red ? ['#8a3350', '#a04058'][q % 2] : GREEN[i][q % 3]).multiplyScalar(rr(.85, 1.12)); put(k, (q + rr(-.12, .12)) * 360 / n, r + rr(-.02, .02), y - .02, rr(.85, 1.2) * (k ? 1.05 : 1), c.clone()); } });
    if (i !== 3) for (let a = 0; a < 360; a += low ? 13 : 8.2) if (rnd() < .72) { c.set(GREEN[i][0]).multiplyScalar(rr(.7, 1)); put(3, a + rr(-2, 2), R1 + .02, y + .04, rr(.6, 1.35), c.clone()); }
  }
  // 果实：垂蔓间的小番茄
  for (let i = 0; i < 80; i++) { const e = items[3][Math.floor(rnd() * items[3].length)][0].elements, a = Math.atan2(e[12], e[14]) / DEG; p.at(a, Math.hypot(e[12], e[14]) + .06, e[13] - rr(.12, .42), q => q.sph(rr(.028, .042), 0, 0, 0, ['#e2452c', '#f0722f', '#d93a2a'][i % 3], 7)); }
  [rosette(), herb(), blade(), vine()].forEach((g, k) => { const L = items[k]; if (!L.length) return; const im = new THREE.InstancedMesh(g, leafMat, L.length); L.forEach(([mt, cl], i) => { im.setMatrixAt(i, mt); im.setColorAt(i, cl); }); im.receiveShadow = true; im.frustumCulled = false; G.add(im); });
  const ledM = [0, 1].map(k => { const b = new Batch(); b.g = led[k]; const mt = new THREE.MeshBasicMaterial({ color: '#fff' }), me = b.build(mt, false); me.receiveShadow = false; G.add(me); return mt; });
  const tw = m.build(metal), tp = p.build(paint); G.add(tw, tp);

  // ---------- 巡检机械臂：沿第四层外缘的导轨绕塔移动 ----------
  const bot = new THREE.Group(), b1 = new Batch(), by = T0 + 3 * TS; { const t = new Batch(); t.arc(2.52, 2.60, by - .20, by - .08, 0, 360, '#e0a010', { n: 60 }); G.add(t.build(metal, false)); }
  b1.box(.46, .30, .22, 0, -.10, 2.74, '#e8ecea'); b1.box(.48, .06, .24, 0, .03, 2.74, '#e0a010'); b1.cyl(.10, .10, .16, 0, .12, 2.74, D, 14); b1.rod([0, .18, 2.74], [0, .86, 2.82], .055, '#e8ecea', 8); b1.sph(.075, 0, .86, 2.82, '#e0a010', 10); b1.rod([0, .86, 2.82], [0, .78, 2.12], .045, '#e8ecea', 8); b1.sph(.06, 0, .78, 2.12, '#e0a010', 10); b1.rod([0, .78, 2.12], [0, .56, 2.05], .03, D, 6); b1.box(.16, .07, .10, 0, .54, 2.05, '#e8ecea'); bot.add(b1.build(paint)); const eye = new Batch(); eye.box(.12, .02, .06, 0, .50, 2.05, '#7dffb0'); eye.box(.20, .05, .01, 0, -.08, 2.856, '#7dffb0'); bot.add(eye.build(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.6, 1.6, 1.6) }), false)); bot.position.y = by; G.add(bot);

  // ---------- 循环水池 ----------
  const pm = new Batch(), PR = 3.72; pm.arc(PR, PR + .24, 0, .62, 0, 360, '#8a9499', { n: 72 }); pm.arc(PR - .03, PR + .28, .62, .68, 0, 360, '#e0a010', { n: 72 }); pm.arc(.42, 1.05, 0, .70, 0, 360, '#737d83', { n: 40 }); for (let a = 0; a < 360; a += 60) pm.at(a, 1.9, .1, q => { q.box(.12, 1.70, .12, 0, .85, .35, S); }); G.add(pm.build(metal));
  const water = new THREE.Mesh(new THREE.RingGeometry(1.0, PR + .01, 72, 6).rotateX(-PI / 2), shaderMat({ uniforms: U, vertexShader: `varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`, fragmentShader: `varying vec3 w;uniform sampler2D uN;uniform float uR;${LIGHT}
vec2 ring(vec2 p,vec2 c,float t){vec2 d=p-c;float r=length(d),k=exp(-r*1.5)*ss(0.,.25,r);return nz(d)*cos(r*17.-t*5.)*k;}
void main(){vec3 v=nz(cameraPosition-w);vec2 g=(texture2D(uN,w.xz*.16+vec2(uR*.018,uR*.011)).ba-.5)*.26+(texture2D(uN,w.xz*.43-vec2(uR*.030,-uR*.021)).ba-.5)*.18;
 g+=ring(w.xz,vec2(${pol(128 - 2.4, 3.2, 0).x.toFixed(3)},${pol(128 - 2.4, 3.2, 0).z.toFixed(3)}),uR)*.13+ring(w.xz,vec2(${pol(216 - 2.4, 3.2, 0).x.toFixed(3)},${pol(216 - 2.4, 3.2, 0).z.toFixed(3)}),uR+1.7)*.13;
 float a=atan(w.x,abs(w.x)+abs(w.z)<1e-4?1.:w.z);g+=vec2(-w.z,w.x)*.004*sin(length(w.xz)*9.-uR*1.2+a*2.); // 环流
 vec3 n=nz(vec3(g.x,1.,g.y)),r=reflect(-v,n);r.y=abs(r.y);float f=.03+.97*pw(1.-clamp(dot(n,v),0.,1.),5.);
 // 倒影：反射线与水培塔圆柱求交，按高度取该层灯光
 vec3 c=mix(vec3(.004,.026,.030),vec3(.010,.070,.066),texture2D(uN,w.xz*.07+uR*.004).r)*(.25+.75*dot(uStrip+uGA,vec3(.2)));c+=(uGA*.05+uGB*.05)*vec3(.4,1.,.7);
 float A=max(dot(r.xz,r.xz),1e-5),B=dot(w.xz,r.xz),C=dot(w.xz,w.xz)-${(TR * TR).toFixed(3)},q=B*B-A*C;vec3 e=envE(r,w,.25);
 if(q>0.){float t=C<0.?(-B+sqrt(q))/A:(-B-sqrt(q))/A;if(t>0.){float k=(w.y+r.y*t-${T0.toFixed(2)})/${TS.toFixed(2)};if(k<${NT}.){float h=fract(k);vec3 tc=k<0.?vec3(.02,.03,.032)*dot(uGA+uStrip,vec3(.33)):tierC(floor(k))*(.10+.75*ss(.55,.93,h))+vec3(.05,.12,.03)*dot(tierC(floor(k)),vec3(.33))*ss(.4,.05,h);e=mix(e,tc,.95*ss(0.,1.2,q));}}}
 vec3 df,sp;lamps(w,n,v,90.,df,sp);c+=e*(f*1.15+.20)+sp*.6;float ed=ss(.16,.0,${PR.toFixed(2)}-length(w.xz));c+=uStrip*ed*.05;
 float ca=pw(texture2D(uN,w.xz*.5+g*.8+uR*.01).g,5.);c+=ca*(uGA+uGB)*.05;gl_FragColor=vec4(c,1.);}` })); water.position.y = .46; G.add(water);
  // 两股回水：从循环管落入水池
  const fallM = shaderMat({ ...ADD, uniforms: U, vertexShader: `varying vec2 v;varying vec3 w;void main(){v=uv;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`, fragmentShader: `varying vec2 v;varying vec3 w;uniform sampler2D uN;uniform float uR;${LIGHT}void main(){float n=texture2D(uN,vec2(v.x*.6,v.y*.22+uR*.55)).r;vec3 c=(uStrip*.30+uGA*.18+uAmb*.4)*(.25+1.1*ss(.42,.72,n))*ss(0.,.08,v.y);gl_FragColor=vec4(c*.75,1.);}` });
  const pipes = new Batch(); for (const a of [128, 216]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(.075, .11, .72, 12, 1, true), fallM); f.position.copy(pol(a - 2.4, 3.2, .82)); G.add(f); pipes.at(a, 0, 0, q => { q.cyl(.09, .09, 1.1, -.24 + .10, 1.22, 3.72, '#8fa0a5', 12, PI / 2); q.cyl(.11, .11, .10, -.24 + .10, 1.20, 3.2, S, 12); q.cyl(.09, .09, 1.2, -.14, .66, 4.28, '#8fa0a5', 12); }); } G.add(pipes.build(metal));
  return { G, ledM, bot, water };
}
