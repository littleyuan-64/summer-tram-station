// 暴风雨天空：翻滚的乌云、地平线的光隙、远方闪电
import * as THREE from 'three';
import { U, ENVG, ADD, shaderMat } from './core.js';
const c = s => ({ value: new THREE.Color(s) });
export const S = { cdark: c('#0b1119'), clit: c('#2c3b4c'), gapC: c('#000'), gapH: { value: .05 }, cover: { value: 1 } };
export function buildSky(world) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 32), shaderMat({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, ...S }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform sampler2D uN;uniform vec3 cdark,clit,gapC;uniform float uR,gapH,cover;${ENVG}
    void main(){vec3 v=nz(d);float y=v.y,ay=max(y,0.);vec2 p=v.xz/(ay+.16);
     float a=texture2D(uN,p*.036+vec2(uR*.0022,uR*.0036)).r;vec2 w=vec2(a,1.-a)*.13;float b=texture2D(uN,p*.085+w+vec2(-uR*.002,uR*.0062)).r;float e=texture2D(uN,p*.21+w*1.7+vec2(uR*.004,uR*.010)).r,e2=texture2D(uN,(p+nz(uGlowD).xz*.55)*.085+w+vec2(-uR*.002,uR*.0062)).r;
     float n=a*.50+b*.34+e*.16;float rl=clamp((b-e2)*2.2+.5,0.,1.);
     vec3 cl=mix(cdark,clit,ss(.34,.68,n)*.75+rl*.35);cl*=mix(.62,1.18,ss(.3,.7,e));
     float az=max(dot(nz(vec3(v.x,0.,v.z)),nz(vec3(uGlowD.x,0.,uGlowD.z))),0.);
     vec3 base=skyR(v);cl=mix(cl,base,ss(.34,.02,y)*.62);
     vec3 bg=mix(base,uSkyT*1.6+uGlowC*.06,ss(.0,.5,y));vec3 c=mix(bg,cl,clamp(cover+ss(.40,.58,n)*(1.-cover)*1.1,0.,1.));
     c+=uGlowC*rl*ss(.26,.03,y)*pw(az,9.)*.34;
     float top=gapH*(.65+1.1*(b-.35))*(.35+.65*pw(az,2.5)),g=ss(top+.012,top*.45,y)*ss(-.012,.006,y)*(.18+.82*pw(az,6.));g*=.55+.75*ss(.35,.62,e);c=mix(c,gapC*(.7+.5*ss(top,0.,y)),clamp(g,0.,1.)*.92);
     float fd=max(dot(v,nz(uFlash.xyz)),0.);c+=COLD*uFlash.w*(ss(.30,.72,n)*(.10+1.5*pw(fd,14.))+.55*pw(fd,40.));
     c=mix(c,skyR(nz(vec3(v.x,0.,v.z))),ss(.012,-.03,y));gl_FragColor=vec4(c,1.);}` }));
  m.renderOrder = -100; m.frustumCulled = false; world.add(m);

  // ---- 闪电：每次随机生成一条带分叉的折线，画成面向镜头的光带 ----
  const MAX = 150, pos = new Float32Array(MAX * 12), uv = new Float32Array(MAX * 8), idx = []; for (let i = 0; i < MAX; i++) { uv.set([-1, 0, 1, 0, 1, 1, -1, 1], i * 8); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3); pa.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const kb = { value: 0 }, bolt = new THREE.Mesh(g, shaderMat({ ...ADD, side: THREE.DoubleSide, uniforms: { k: kb }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float k;void main(){float x=v.x*v.x;gl_FragColor=vec4((vec3(1.,1.,1.)*exp(-x*42.)*4.5+vec3(.30,.45,1.)*exp(-x*7.)*ss(1.,.6,abs(v.x))*.8)*k,1.);}' })); bolt.frustumCulled = false; bolt.renderOrder = -90; bolt.visible = false; world.add(bolt);
  const A = new THREE.Vector3(), R = new THREE.Vector3(), B = new THREE.Vector3(); let n = 0;
  const seg = (a, b, w) => { if (n >= MAX) return; const q = n++ * 12, W = R.clone().multiplyScalar(w); [[a, -1], [a, 1], [b, 1], [b, -1]].forEach(([p, s], i) => { pos[q + i * 3] = p.x + W.x * s; pos[q + i * 3 + 1] = p.y; pos[q + i * 3 + 2] = p.z + W.z * s; }); };
  const path = (p, len, w, lean, depth) => { let a = p.clone(); const steps = Math.ceil(len / 6); let dx = lean; for (let i = 0; i < steps; i++) { dx = dx * .55 + (Math.random() - .5) * 7 + lean * .4; const b = a.clone().addScaledVector(R, dx); b.y -= 6 * (.7 + Math.random() * .6); if (b.y < -14) break; seg(a, b, w * (1 - i / steps * .45)); if (depth < 2 && Math.random() < .17) path(b, len * (.18 + Math.random() * .26), w * .5, (Math.random() < .5 ? -1 : 1) * (3 + Math.random() * 4), depth + 1); a = b; } };
  const st = { t: 9, k: 0 };
  return { st, /** 在方位角 az（弧度，0 = 舰艏方向）劈下一道闪电 */ strike(az, power = 1) {
    n = 0; pos.fill(0); const D = 330; A.set(Math.sin(az), 0, -Math.cos(az)); R.set(-A.z, 0, A.x); B.copy(A).multiplyScalar(D); B.y = 105 + Math.random() * 30; path(B.clone(), 190, 1.9, (Math.random() - .5) * 2, 0); pa.needsUpdate = true; st.t = 0; st.k = power; U.uFlash.value.set(A.x, .16, A.z, 0); bolt.visible = true;
  }, update(dt, soft) { if (st.t > 1.6) return; st.t += dt; const t = st.t, f = Math.exp(-t * 9) + .75 * Math.exp(-Math.pow((t - .16) * 22, 2)) + .55 * Math.exp(-Math.pow((t - .33) * 16, 2)) + .10 * Math.exp(-t * 2.6), s = soft ? .30 * Math.exp(-Math.pow((t - .5) * 3, 2)) : f; const k = Math.min(1, s) * st.k; U.uFlash.value.w = t > 1.5 ? 0 : k; kb.value = Math.min(1, s * 1.2) * (t < .75 || soft ? 1 : 0); bolt.visible = kb.value > .01; } };
}
