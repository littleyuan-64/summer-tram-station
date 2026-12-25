// 粒子、光束、水洼、雨丝
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { U, NOISE, rr, rnd, pick, ink } from './core.js';
import { S } from './sky.js';
import { groundY } from './island.js';
import { PY } from './station.js';

export const K = { petals: { value: 1 }, fire: { value: 0 }, shaft: { value: 1 }, rain: { value: 0 }, puddle: { value: 0 } };

export function buildFX(scene, crown, low) {
  // ---- 花瓣与落叶 ----
  const n = low ? 160 : 340, q = new THREE.PlaneGeometry(1, 1, 2, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
  const sd = [], cl = [], c = new THREE.Color(); for (let i = 0; i < n; i++) { sd.push(rnd(), rnd(), rnd(), rnd()); c.set(pick(['#ffcf33', '#ffdf66', '#ffb8d2', '#ffe4ef', '#8fca4e', '#ffd23c', '#b7dd62'])).toArray(cl, i * 3); }
  g.setAttribute('sd', new THREE.InstancedBufferAttribute(new Float32Array(sd), 4)); g.setAttribute('cl', new THREE.InstancedBufferAttribute(new Float32Array(cl), 3));
  const pet = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { uT: U.uT, uWind: U.uWind, uSunC: U.uSunC, k: K.petals, uNight: U.uNight },
    vertexShader: `attribute vec4 sd;attribute vec3 cl;uniform float uT,uWind;varying vec3 vC;varying vec2 v;varying float sh;
    mat3 ry(float a){float s=sin(a),c=cos(a);return mat3(c,0,-s,0,1,0,s,0,c);} mat3 rx(float a){float s=sin(a),c=cos(a);return mat3(1,0,0,0,c,s,0,-s,c);}
    void main(){v=uv;vC=cl;vec3 b=vec3(58.,13.,40.);vec3 p=sd.xyz*b;p.x+=uT*(.9+sd.w*.9);p.y-=uT*(.22+sd.w*.22);p.z+=uT*.22;p=mod(p,b)-vec3(29.,-.9,19.);
     p.y+=sin(uT*1.1+sd.w*40.)*.5;p.z+=sin(uT*.8+sd.x*40.)*.8;
     float e=smoothstep(0.,5.,29.-abs(p.x))*smoothstep(0.,1.6,p.y-.9)*smoothstep(0.,2.5,13.9-p.y);
     mat3 m=ry(uT*(1.+sd.x)+sd.y*20.)*rx(uT*(1.7+sd.z)+sd.w*20.);vec3 l=position*vec3(.2,.115,1.)*(.7+sd.w*.7)*e;l.z=l.x*l.x*2.5;vec3 nn=m*vec3(0,0,1);sh=.72+.28*abs(nn.y);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p+m*l,1.);}`,
    fragmentShader: `varying vec3 vC;varying vec2 v;varying float sh;uniform float k,uNight;uniform vec3 uSunC;void main(){vec2 p=v*2.-1.;if(length(p*vec2(1.,1.+.35*p.x))>1.)discard;gl_FragColor=vec4(vC*sh*mix(vec3(1.),uSunC*.8,.35),k);}` }));
  pet.frustumCulled = false; scene.add(pet);

  // ---- 萤火虫 / 空气中的光斑 ----
  const m = low ? 120 : 240, fp = [], fs = []; for (let i = 0; i < m; i++) { let x, z, t = 0; do { x = rr(-24, 24); z = rr(-15, 16); } while (Math.hypot(x / 25, z / 17) > 1 && t++ < 20); fp.push(x, Math.max(0, groundY(x, z)) + .3 + rnd() * rnd() * 6, z); fs.push(rnd(), rnd()); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('s', new THREE.Float32BufferAttribute(fs, 2)); const px = { value: 1 };
  const fire = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uR: U.uR, k: K.fire, px, uNight: U.uNight },
    vertexShader: `attribute vec2 s;uniform float uR,k,px,uNight;varying float a;void main(){vec3 p=position;float t=uR*.35+s.x*50.;p+=vec3(sin(t*1.3+s.y*9.),sin(t*.9+s.x*7.)*.45,cos(t*1.1))*(.6+s.y);vec4 v=modelViewMatrix*vec4(p,1.);
     a=pow(.5+.5*sin(uR*(.8+s.x*1.4)+s.y*30.),2.)*k*smoothstep(.3,3.,-v.z);gl_PointSize=min(px*(mix(4.,10.,uNight)+s.x*4.)*22./-v.z,px*26.);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying float a;uniform float uNight;void main(){float d=length(gl_PointCoord-.5)*2.;float g=exp(-d*d*5.)*.7+exp(-d*d*50.);gl_FragColor=vec4(mix(vec3(1.,.93,.66),vec3(.86,1.,.42),uNight)*g*a*1.3,1.);}` }));
  fire.frustumCulled = false; scene.add(fire);

  // ---- 树冠间的丁达尔光束 ----
  const o = [], sa = [], ix = []; let vi = 0; for (let i = 0; i < 20; i++) { const b = crown[i % crown.length], x = b.x + rr(-1, 1) * b.r, z = b.z + rr(-1, 1) * b.r, w = rr(.25, .95), ph = rnd(); for (const u of [0, 1]) for (const s of [-1, 1]) { o.push(x, b.y - b.r * .15, z); sa.push(s, u, w, ph); } ix.push(vi, vi + 1, vi + 2, vi + 2, vi + 1, vi + 3); vi += 4; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); sg.setAttribute('d', new THREE.Float32BufferAttribute(sa, 4)); sg.setIndex(ix);
  const shaft = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, k: K.shaft },
    vertexShader: `attribute vec4 d;uniform vec3 uSun;uniform float uR;varying vec2 v;varying float f;void main(){vec3 ax=-normalize(uSun);vec3 p=position+ax*d.y*min(13.,position.y/max(uSun.y,.25));vec3 w=normalize(cross(ax,normalize(cameraPosition-p)));p+=w*d.x*d.z*(.6+d.y*.7);v=d.xy;f=.45+.55*sin(uR*.5+d.w*6.3+sin(uR*.23+d.w*20.));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 v;varying float f;uniform float k;uniform vec3 uSunC;void main(){float a=pow(1.-abs(v.x),1.6)*smoothstep(0.,.18,v.y)*smoothstep(1.,.35,v.y);gl_FragColor=vec4(uSunC*a*max(f,0.)*k*.25,1.);}` }));
  shaft.frustumCulled = false; shaft.renderOrder = 5; scene.add(shaft);

  // ---- 雨丝 ----
  const rn = low ? 350 : 800, rp = [], re = []; for (let i = 0; i < rn; i++) { const a = rnd(), b = rnd(), e = rnd(); rp.push(a, b, e, a, b, e); re.push(0, 1); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.Float32BufferAttribute(re, 1));
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uR: U.uR, uWind: U.uWind, k: K.rain }, vertexShader: `attribute float e;uniform float uR,uWind;varying float a;void main(){vec3 b=vec3(56.,20.,42.);vec3 p=position*b;p.y-=uR*(11.+position.x*5.);p.y=mod(p.y,b.y);p.xz-=b.xz*.5;p.y+=.8;vec3 d=vec3(-.05*uWind,.42,0.);p+=d*e;p.x-=p.y*.1*uWind;a=1.-e*.8;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, fragmentShader: `uniform float k;varying float a;void main(){gl_FragColor=vec4(.93,.98,1.,a*k*.5);}` }));
  rain.frustumCulled = false; scene.add(rain);

  // ---- 水洼：真实平面反射 + 雨滴涟漪 ----
  const P = [], E = []; const pud = (x, z, a, b, rot, y) => { const N = 40, f = i => { const t = i / N * 6.2832, r = 1 + .16 * Math.sin(t * 2 + x) + .1 * Math.sin(t * 3 + z * 3) + .05 * Math.sin(t * 7), X = Math.cos(t) * a * r, Z = Math.sin(t) * b * r; return [x + X * Math.cos(rot) - Z * Math.sin(rot), -(z + X * Math.sin(rot) + Z * Math.cos(rot)), y - PY - .012]; }; for (let i = 0; i < N; i++) { P.push(x, -z, y - PY - .012, ...f(i + 1), ...f(i)); E.push(1, 0, 0); } };
  for (const p of [[1.6, 1.1, 1.35, .46, .05], [-2.2, .75, .8, .36, -.1], [6.4, .5, 1.5, .55, .08], [-9.9, .9, .95, .42, .2], [9.7, 1.3, .9, .3, 0], [3.9, .05, .6, .24, .2], [-6, 1.55, 1.2, .24, 0]]) pud(...p, PY + .012);
  for (const p of [[-1.5, 6.6, 1.6, .42, .06], [5.4, 6.5, 1.5, .5, -.03], [-10.5, 6.55, 1.5, .4, 0], [10.2, 6.3, 1.2, .5, -.2], [14, -2.3, .9, .5, .6], [17.4, -5.2, .9, .5, .6], [-6, -5.3, 1.3, .5, 0], [2, -4.7, 1.3, .45, 0]]) pud(...p, groundY(p[0], p[1]) + .06);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pg.setAttribute('e', new THREE.Float32BufferAttribute(E, 1));
  const ref = new Reflector(pg, { textureWidth: low ? 384 : 768, textureHeight: low ? 384 : 768, clipBias: .003, shader: { name: 'Puddle', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, k: { value: 0 }, uR: { value: 0 }, rain: { value: 0 }, sky: { value: new THREE.Color() } },
    vertexShader: `uniform mat4 textureMatrix;attribute float e;varying vec4 u;varying float vE;varying vec3 w;void main(){u=textureMatrix*vec4(position,1.);vE=e;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float k,uR,rain;uniform vec3 sky;varying vec4 u;varying float vE;varying vec3 w;${NOISE}
     vec2 rip(vec2 p,float s){vec2 i=floor(p*s),f=fract(p*s)-.5;float h=h21(i);float t=fract(uR*.7+h*7.);vec2 c=(vec2(h21(i+3.),h21(i+8.))-.5)*.5;float d=length(f-c);float r=sin((d-t*.5)*46.)*smoothstep(.1,0.,abs(d-t*.5))*(1.-t);return normalize(f-c+1e-4)*r;}
     void main(){vec2 o=(rip(w.xz,1.7)+rip(w.xz+4.3,2.6))*.02*rain+(n2(w.xz*3.+uR*.4)-.5)*.006;vec4 q=u;q.xy+=o*q.w;vec3 c=texture2DProj(tDiffuse,q).rgb;
      float ed=smoothstep(0.,.10,vE);vec3 V=normalize(cameraPosition-w);float fr=.62+.38*pow(1.-max(V.y,0.),3.);c=mix(c*vec3(.93,.97,1.),sky,.10)+length(o)*2.2*rain;
      c+=vec3(.5)*smoothstep(.05,.09,vE)*smoothstep(.16,.10,vE)*.35;gl_FragColor=vec4(c,ed*fr*k);}` } });
  const draw = ref.onBeforeRender; ref.onBeforeRender = function (...a) { ink.visible = false; draw.apply(this, a); ink.visible = true; }; // 描边外壳从地面下方看会挡住倒影
  ref.material.transparent = true; ref.material.depthWrite = false; ref.rotation.x = -Math.PI / 2; ref.position.y = PY + .012; ref.renderOrder = 2; scene.add(ref);

  return { px, update() { const u = ref.material.uniforms; u.k.value = K.puddle.value; u.uR.value = U.uR.value; u.rain.value = K.rain.value; u.sky.value.copy(S.mid.value); ref.visible = K.puddle.value > .02; rain.visible = K.rain.value > .01; pet.visible = K.petals.value > .01; shaft.visible = K.shaft.value > .01; } };
}
