// 夜空、星河、月亮、云、远山、云海
import * as THREE from 'three';
import { U, NOISE, shaderMat, rr, rnd, canvasTex, noise2, clamp } from './core.js';

const C = () => ({ value: new THREE.Color() });
export const S = { top: C(), mid: C(), hor: C(), halo: C(), cLit: C(), cMid: C(), cSh: C(), mount: C(), stars: { value: 1 }, moonD: { value: new THREE.Vector3(.50, .128, -.80).normalize() }, moon: { value: 1 } };

export function buildSky(scene, low) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), shaderMat({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, ...S },
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position.z=0.;}`,
    fragmentShader: `varying vec3 vD;uniform vec3 top,mid,hor,halo,moonD,uFlash,uSun;uniform float uR,stars,moon;${NOISE}
    float star(vec2 p,float th){vec2 i=floor(p),f=fract(p)-.5;float h=h21(i);if(h<th)return 0.;vec2 o=(vec2(h21(i+7.),h21(i+19.))-.5)*.6;float d=length(f-o);return ss(.13,.0,d)*(.62+.38*sin(uR*(1.+h*3.)+h*90.))*(.4+h21(i+31.));}
    void main(){vec3 d=nz(vD);float y=max(d.y,0.);
      vec3 c=mix(hor,mid,ss(0.,.22,y));c=mix(c,top,ss(.15,.75,y));
      // 银河：沿一条倾斜大圆分布的星云
      vec3 ax=nz(vec3(.62,.42,.66));float b=dot(d,ax);float neb=vnoise(d*5.+3.)*.55+vnoise(d*13.)*.3+vnoise(d*31.)*.15;
      float mw=exp(-b*b*22.)*ss(.28,.78,neb);c+=(vec3(.20,.27,.55)*mw+vec3(.42,.28,.46)*mw*mw*.8)*stars*ss(.02,.3,y);
      vec2 sp=vec2(atan(d.z,d.x)*42.,asin(clamp(d.y,-.999,.999))*46.);
      float s=star(sp,.80)+star(sp*2.1+9.,.80-.12*mw)*.6;c+=vec3(.85,.92,1.)*s*stars*ss(.02,.2,y)*1.5;
      // 月亮
      float m=dot(d,moonD);float disc=ss(.99872,.99885,m);float cr=vnoise(d*34.)*.6+vnoise(d*80.)*.4;
      c+=halo*(pw(max(m,0.),900.)*.45+pw(max(m,0.),60.)*.28+pw(max(m,0.),8.)*.12)*(.35+.65*moon);
      c=mix(c,vec3(1.,.96,.82)*(1.12-.2*ss(.45,.6,cr)),disc*moon);
      // 破晓时地平线的霞光
      float az=max(dot(nz(d.xz+1e-4),nz(uSun.xz)),0.);c+=halo*(1.-moon)*(pw(az,5.)*exp(-y*7.)*.5+pw(max(dot(d,nz(uSun)),0.),40.)*.3);
      c+=uFlash*.10*exp(-y*3.);
      gl_FragColor=vec4(c,1.);}` }));
  dome.renderOrder = -100; dome.frustumCulled = false; scene.add(dome);

  // ---- 手绘云（亮边朝月光） ----
  const W = 1024, H = 512, paint = kind => canvasTex(W, H, x => {
    const Q = [], base = H * .86, T = kind ? [[300, 420, 110], [560, 460, 170], [800, 280, 90]] : [[330, 360, 250], [560, 420, 330], [790, 300, 170]];
    for (const [cx, w, h] of T) for (let i = 0; i < w * h / 1100; i++) { const f = Math.pow(rnd(), .85), r = rr(22, 58) * (1 - f * .35), p = Math.pow(1 - f, .55); const q = [cx + rr(-.5, .5) * w * p, base - f * h, r]; if (q[0] - r > 12 && q[0] + r < W - 12 && q[1] - r > 12) Q.push(q); }
    for (const p of Q.slice()) for (let k = 0; k < 4; k++) { const a = -Math.PI * rnd(), r = p[2] * rr(.25, .5), q = [p[0] + Math.cos(a) * p[2] * .85, p[1] + Math.sin(a) * p[2] * .85, r]; if (q[1] - r > 5 && q[0] - r > 5 && q[0] + r < W - 5) Q.push(q); }
    x.fillStyle = 'rgb(110,110,110)'; for (const [a, b, r] of Q) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } Q.sort((a, b) => a[1] - b[1] + (b[2] - a[2]) * .5);
    for (const [a, b, r] of Q) { const hf = clamp((base - b) / 300), L = Math.round(170 + 80 * hf), D = Math.round(60 + 80 * hf), g = x.createRadialGradient(a + r * .3, b - r * .5, r * .1, a, b, r * 1.1); g.addColorStop(0, `rgba(${L},${L},${L},1)`); g.addColorStop(.45, `rgba(${L},${L},${L},.85)`); g.addColorStop(.8, `rgba(${D},${D},${D},.5)`); g.addColorStop(1, `rgba(${D},${D},${D},0)`); x.save(); x.beginPath(); x.arc(a, b, r, 0, 7); x.clip(); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); x.restore(); }
    x.globalCompositeOperation = 'destination-out'; const g = x.createLinearGradient(0, H * .66, 0, H * .95); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }, false);
  const tex = [paint(0), paint(1)], clouds = new THREE.Group(); scene.add(clouds);
  for (const [t, deg, dist, w, y, hz, o] of [[0, -38, 640, 420, -10, .15, 1], [0, 66, 640, 480, -14, .1, 1], [1, 12, 660, 420, 20, .3, 0], [1, -5, 560, 240, 175, .1, 2], [1, 40, 560, 210, 235, .15, 2], [0, 130, 640, 460, -10, .15, 1], [0, -120, 640, 520, -12, .1, 1], [1, 180, 640, 460, 10, .2, 1], [1, -70, 560, 260, 170, .1, 2], [1, 100, 560, 260, 190, .1, 2]]) {
    const h = w / 2, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shaderMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: tex[t] }, hz: { value: hz }, uFlash: U.uFlash, ...S }, vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec2 v;uniform sampler2D map;uniform float hz;uniform vec3 cLit,cMid,cSh,hor,uFlash;void main(){vec4 t=texture2D(map,v);if(t.a<.01)discard;float L=t.r;vec3 c=L<.5?mix(cSh,cMid,ss(.2,.5,L)):mix(cMid,cLit,ss(.55,.9,L));c+=uFlash*.22*L;c=mix(c,hor,clamp(hz+ss(.45,.1,v.y)*.5,0.,1.));gl_FragColor=vec4(c,t.a*.94);}` }));
    const p = new THREE.Group(); m.position.set(0, y + h * .4, -dist); p.add(m); p.rotation.y = -deg * Math.PI / 180; m.renderOrder = -50 + o; p.userData.v = 1 + o * .4; clouds.add(p);
  }

  // ---- 层叠远山 ----
  const mt = (d, h, k, seedv, y0) => { const n = 260, pos = [], idx = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = h * (.35 + .75 * noise2(c * 3 + seedv, s * 3 + seedv) + .28 * noise2(c * 11 + seedv, s * 11) + .06 * noise2(c * 60, s * 60 + seedv)); pos.push(c * d, y0, s * d, c * d, e, s * d); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, shaderMat({ side: THREE.DoubleSide, uniforms: { mount: S.mount, hor: S.hor, k: { value: k }, h: { value: h } }, vertexShader: `varying float y;void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying float y;uniform vec3 mount,hor;uniform float k,h;void main(){gl_FragColor=vec4(mix(hor,mount,k*ss(-20.,h*.9,y)),1.);}` })); m.renderOrder = -55; scene.add(m); };
  mt(500, 62, .5, 3, -30); mt(400, 36, .85, 21, -30);

  // ---- 脚下的云海 ----
  const g = new THREE.CircleGeometry(700, 64); g.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(g, shaderMat({ uniforms: { ...U, ...S }, vertexShader: `varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 w;uniform float uR;uniform vec3 cLit,cMid,cSh,hor,uFlash;${NOISE}
    void main(){vec2 p=w.xz;float D=length(cameraPosition-w);vec2 q=p*.022+vec2(uR*.012,0.);float a=n2(q)*.5+n2(q*2.3+uR*.02)*.28+n2(q*5.1-uR*.015)*.15+n2(q*11.)*.07;
     vec3 c=mix(cSh,cMid,ss(.34,.44,a));c=mix(c,mix(cMid,cLit,.45),ss(.52,.57,a));c=mix(c,mix(cMid,cLit,.8),ss(.64,.68,a));c+=uFlash*.12*a;
     c=mix(c,hor,ss(60.,420.,D));gl_FragColor=vec4(c,1.);}` })); sea.position.y = -21; sea.renderOrder = -60; scene.add(sea);
  return { update(dt, wind) { for (const p of clouds.children) p.rotation.y -= dt * .001 * (.3 + wind) * p.userData.v; } };
}
