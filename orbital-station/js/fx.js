// 航行灯、反光微尘、姿控喷流
import * as THREE from 'three';
import { U, ADD, shaderMat, rr, rnd } from './core.js';
import { JETS } from './cargo.js';

const num = v => ({ value: v });
export const F = { uNav: num(1), uDust: num(1) };
/** 航行灯：b=0 常亮，1 慢闪，2 频闪，3 对接指示（uCap 切换红绿） */
export const capt = num(0);
export function lampPoints(L) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.flatMap(l => l.p), 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(L.flatMap(l => new THREE.Color(l.c).toArray()), 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(L.flatMap(l => [l.s, l.b, l.ph]), 3));
  const m = new THREE.Points(g, shaderMat({ ...ADD, uniforms: { uPx: U.uPx, uR: U.uR, uNav: F.uNav, uCap: capt }, vertexShader: `attribute vec3 aC,aD;varying vec3 vC;uniform float uPx,uR,uNav,uCap;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float z=max(-m.z,.05),t=fract(uR*.42+aD.z),k=1.;if(aD.y>2.5)k=aC.r>aC.g?1.-uCap:uCap;else if(aD.y>1.5)k=.06+1.6*(ss(0.,.012,t)*ss(.05,.02,t)+ss(.12,.132,t)*ss(.17,.14,t));else if(aD.y>.5)k=.10+.95*ss(0.,.10,t)*ss(.55,.40,t);
    m.xyz+=nz(-m.xyz)*min(.18,z*.3);gl_Position=projectionMatrix*m;gl_PointSize=clamp(uPx*aD.x*1.15/z,3.,150.);vC=aC*k*uNav;}`,
    fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.,e=clamp(1.-r,0.,1.);gl_FragColor=vec4(vC*(pw(e,3.)*.55+ss(.20,.06,r)*4.)+vec3(1.)*ss(.13,.03,r)*max(vC.r,max(vC.g,vC.b))*2.,1.);}' })); m.frustumCulled = false; m.renderOrder = 60; return m;
}
export function buildFX(scene, cargo, low) {
  // 微尘：只在被阳光照到时闪一下
  const N = low ? 260 : 620, P = [], S = []; for (let i = 0; i < N; i++) { P.push(rr(-1, 1), rr(-1, 1), rr(-1, 1)); S.push(rnd(), rnd(), rnd(), rnd()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4));
  const d = new THREE.Points(g, shaderMat({ ...ADD, uniforms: { uPx: U.uPx, uR: U.uR, uDust: F.uDust, uKeyC: U.uKeyC }, vertexShader: `attribute vec4 aS;varying vec3 vC;uniform float uPx,uR,uDust;uniform vec3 uKeyC;void main(){vec3 c=vec3(20.,12.,20.),p=position*c+vec3(aS.x-.5,(aS.y-.5)*.7,aS.z-.8)*uR*.16;p=mod(p+c,c*2.)-c;vec4 m=modelViewMatrix*vec4(p,1.);float z=max(-m.z,.1),k=pw(.5+.5*sin(uR*(.5+aS.w*1.6)+aS.x*40.),14.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(uPx*(.02+.03*aS.w)/z,1.3,5.);vC=uKeyC*(.018+.30*k)*uDust*ss(.6,2.5,z)*ss(60.,30.,z)*(.4+.6*aS.y);}`, fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*pw(clamp(1.-r,0.,1.),1.3),1.);}' })); d.frustumCulled = false; d.renderOrder = 61; scene.add(d);
  const J = makeJets(JETS, cargo);
  return { dust: d, jets: J.set };
}
/** 姿控喷流：真空中的锥形薄雾。len 可为个别喷口指定更长的喷焰 */
export function makeJets(JETS, parent, len = []) {
  const cone = new THREE.PlaneGeometry(1, 1); cone.translate(0, .5, 0); const n = JETS.length, G = new THREE.InstancedBufferGeometry(); G.index = cone.index; G.setAttribute('position', cone.attributes.position); G.setAttribute('uv', cone.attributes.uv); G.instanceCount = n; G.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(JETS.flatMap(j => j.slice(0, 3))), 3)); G.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array(JETS.flatMap(j => j.slice(3))), 3)); const pow = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); G.setAttribute('aP', pow); G.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(JETS.map((_, i) => len[i] || 1.5)), 1));
  const jet = new THREE.Mesh(G, shaderMat({ ...ADD, side: THREE.DoubleSide, uniforms: { uR: U.uR, uKeyC: U.uKeyC }, vertexShader: `attribute vec3 aO,aN;attribute float aP,aL;varying vec2 v;varying float vP;void main(){v=uv;vP=aP;vec4 o=modelViewMatrix*vec4(aO,1.);vec3 n=nz((modelViewMatrix*vec4(aN,0.)).xyz),s=nz(cross(n,vec3(0.,0.,1.))+vec3(1e-4,0.,0.));float L=aL*(.5+.5*aP);o.xyz+=n*position.y*L+s*position.x*(.10+position.y*1.0)*L*.6;gl_Position=aP<.01?vec4(2.,2.,2.,1.):projectionMatrix*o;}`, fragmentShader: `varying vec2 v;varying float vP;uniform float uR;uniform vec3 uKeyC;void main(){float x=abs(v.x-.5)*2.,a=pw(clamp(1.-x,0.,1.),1.8)*pw(clamp(1.-v.y,0.,1.),2.2)*ss(0.,.04,v.y);a*=.85+.15*sin(v.y*30.-uR*60.);gl_FragColor=vec4((vec3(.10,.13,.17)+uKeyC*.09)*a*vP*1.8,1.);}` })); jet.frustumCulled = false; jet.renderOrder = 62; parent.add(jet);
  return { set(a) { pow.array.set(a); pow.needsUpdate = true; } };
}
