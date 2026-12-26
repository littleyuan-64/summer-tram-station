// 从太空俯瞰的火箭发射：尾迹按“方位角 / 仰角”铺在天幕上，越高越宽，入夜时像一朵发光的水母
import * as THREE from 'three';
import gsap from 'gsap';
import { U, ADD, shaderMat, rnd } from './core.js';
import { E } from './earth.js';

export function buildRocket(scene, ED) {
  const N = 420, u = [], r = []; for (let i = 0; i < N; i++) { u.push(i / (N - 1)); r.push(rnd() + rnd() + rnd() - 1.5, rnd() + rnd() + rnd() - 1.5, rnd()); } for (let i = 0; i < 3; i++) { u.push(-1 - i); r.push(0, 0, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((N + 3) * 3), 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(u, 1)); g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 3));
  const un = { uA: { value: new THREE.Vector4(0, -30, -10, 1) }, uT: { value: 0 }, uFade: { value: 1 }, uPx: U.uPx, uR: U.uR, uDark: E.uAir, uKeyC: U.uKeyC };
  const m = new THREE.Points(g, shaderMat({ ...ADD, uniforms: un, vertexShader: `attribute float aU;attribute vec3 aR;uniform vec4 uA;uniform float uT,uFade,uPx,uR,uDark;uniform vec3 uKeyC;varying vec3 vC;varying float vH;
vec2 path(float t){return vec2(uA.x+uA.w*(3.*t+15.*t*t),mix(uA.y,uA.z,1.-pw(1.-clamp(t,0.,1.),1.35)));}
vec3 dirOf(vec2 a){a*=.01745329;return vec3(sin(a.x)*cos(a.y),sin(a.y),-cos(a.x)*cos(a.y));}
void main(){float T=min(uT,1.),head=step(aU,-.5),id=-1.-aU,k=head>.5?T-id*.028*ss(.56,.62,T):aU,age=max(uT-k,0.),hi=ss(.30,.95,k);vec2 a=path(k);float wid=head>.5?0.:(.05+.10*k)+age*(.40+3.0*hi)*ss(0.,.06,age);a+=aR.xy*wid*vec2(1.2,.85)+vec2(age*.8*uA.w,-age*.5*hi);
 vec3 p=dirOf(a)*230.;vec4 q=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);gl_Position=q;float ang=head>.5?(id<.5?1.5:.42):.34+wid*2.1;gl_PointSize=clamp(uPx*projectionMatrix[1][1]*ang*.01745,2.,240.);
 float live=head>.5?step(uT,1.)*(id<.5?1.:ss(.58,.60,T)*ss(.92,.74,T)):step(aU,T)*(1.-ss(.565,.572,aU)*ss(.600,.592,aU));vec3 fire=mix(vec3(1.,.62,.26),vec3(.62,.78,1.),hi),fog=mix(uKeyC*.16+vec3(.16),vec3(.26,.50,.90)*.62,ss(0.,.6,uDark));
 float h=exp(-age*16.);vC=head>.5?fire*(id<.5?5.+2.*sin(uR*47.)*sin(uR*31.):1.2+sin(uR*9.+id*2.)):fire*h*3.4+fog*(.62+.5*hi)*exp(-age*(1.0+.8*hi))*(.6+.4*aR.z)/(1.+wid*.55);vC*=live*uFade;vH=head;if(live<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader: 'varying vec3 vC;varying float vH;void main(){float r=length(gl_PointCoord-.5)*2.,e=clamp(1.-r,0.,1.);gl_FragColor=vec4(vC*(vH>.5?pw(e,4.)*.55+ss(.16,.03,r)*2.:e*e*(3.-2.*e)*.5),1.);}' })); m.frustumCulled = false; m.renderOrder = 40; m.visible = false; scene.add(m);
  let tw; const R = { on: false, m, un, launch(az, el) { if (R.on) return false; R.on = true; m.visible = true; const e0 = Math.min(Math.max(el, -ED - 13), -ED - 1.5); un.uA.value.set(az, e0, -ED + 9, Math.random() < .5 ? -1 : 1); un.uT.value = 0; un.uFade.value = 1; tw?.kill(); tw = gsap.timeline(); tw.to(un.uT, { value: 1, duration: 15, ease: 'power1.in' }).to(un.uT, { value: 1.75, duration: 9, ease: 'none' }).to(un.uFade, { value: 0, duration: 5, ease: 'sine.in' }, '-=5').call(() => { m.visible = false; R.on = false; }); return true; } }; return R;
}
