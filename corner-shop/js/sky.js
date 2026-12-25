// 雨后的天空：积雨云、彩虹、脚下的云海
import * as THREE from 'three';
import { U, NOISE, shaderMat, rr, rnd, canvasTex, clamp } from './core.js';

export const S = { // 由时间预设补间
  top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, halo: { value: new THREE.Color() },
  cLit: { value: new THREE.Color() }, cMid: { value: new THREE.Color() }, cSh: { value: new THREE.Color() },
  rainbow: { value: 0 }, gloom: { value: 0 },
};
const OFF = -72; // 整片天空转到主视角正后方

export function buildSky(scene) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 32), shaderMat({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, ...S },
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position.z=0.;}`,
    fragmentShader: `varying vec3 vD;uniform vec3 top,mid,hor,halo,cMid,uSun;uniform float uR,gloom;${NOISE}
    void main(){vec3 d=nz(vD);float y=max(d.y,0.);
      vec3 c=mix(hor,mid,ss(0.,.17,y));c=mix(c,top,ss(.12,.62,y));
      float a=max(dot(d,nz(uSun)),0.);
      float az=max(dot(nz(d.xz+1e-4),nz(uSun.xz)),0.);
      c+=halo*(pw(a,900.)*2.2+pw(a,60.)*.35+pw(a,7.)*.22+pw(az,4.)*exp(-y*9.)*.35);
      // 高空卷云的笔触
      vec2 p=d.xz/(y+.18);c=mix(c,mix(mid,cMid,.6),gloom*ss(.38,.62,n2(p*.9+uR*.01)*.6+n2(p*2.3)*.4)*ss(.03,.3,y)*.75);
      float w=n2(p*vec2(1.2,4.)+uR*.006)*.6+n2(p*vec2(3.,11.)+uR*.01)*.4;
      c=mix(c,mix(hor,vec3(1.),.45),ss(.56,.86,w)*ss(.12,.4,y)*.42);
      gl_FragColor=vec4(c,1.);}` }));
  dome.renderOrder = -100; dome.frustumCulled = false; scene.add(dome);

  // ---- 手绘积雨云：在画布上用数百个带亮边的团块叠画，R 通道存明暗 ----
  const W = 1024, H = 640;
  const paint = (kind) => canvasTex(W, H, (x) => {
    const P = []; const base = H * .9;
    const tower = (cx, w, h) => {
      const n = Math.round(w * h / 1500);
      for (let i = 0; i < n; i++) {
        const f = Math.pow(rnd(), .85), prof = Math.pow(1 - f, .55) * (.75 + .3 * Math.sin(f * 7 + cx)), r = (26 + 46 * rnd()) * (1 - f * .35) * clamp(w / 300, .55, 1.1);
        P.push([cx + (rnd() * 2 - 1) * w * .5 * prof, base - f * h, r]);
      }
    };
    if (kind === 0) { tower(430, 420, 440); tower(620, 380, 330); tower(250, 340, 220); tower(800, 330, 170); }
    if (kind === 1) { tower(330, 300, 270); tower(560, 460, 360); tower(780, 340, 230); }
    if (kind === 2) { tower(300, 440, 150); tower(620, 520, 200); tower(850, 240, 110); }
    if (kind === 3) { tower(520, 360, 130); tower(380, 260, 90); tower(680, 260, 100); }
    const Q = P.filter(p => p[0] - p[2] > 14 && p[0] + p[2] < W - 14 && p[1] - p[2] * 1.3 > 14);
    // 边缘的小团块，让轮廓像棉花糖
    for (const p of Q.slice()) for (let k = 0; k < 5; k++) { const a = -Math.PI * rr(.02, .98), r = p[2] * rr(.24, .5); const q = [p[0] + Math.cos(a) * p[2] * .86, p[1] + Math.sin(a) * p[2] * .86, r]; if (q[1] - r > 6 && q[0] - r > 6 && q[0] + r < W - 6) Q.push(q); }
    x.fillStyle = 'rgb(140,140,140)'; for (const [a, b, r] of Q) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
    Q.sort((a, b) => a[1] - b[1] + (b[2] - a[2]) * .5);
    for (const [a, b, r] of Q) {
      const hf = clamp((base - b) / 420), L = Math.round(190 + 65 * clamp(hf * 1.5 + .25)), D = Math.round(70 + 95 * hf);
      const g = x.createRadialGradient(a - r * .38, b - r * .5, r * .12, a - r * .1, b - r * .1, r * 1.12);
      g.addColorStop(0, `rgba(${L},${L},${L},1)`); g.addColorStop(.5, `rgba(${L * .93 | 0},${L * .93 | 0},${L * .93 | 0},.95)`);
      g.addColorStop(.78, `rgba(${(L + D) / 2 | 0},${(L + D) / 2 | 0},${(L + D) / 2 | 0},.5)`); g.addColorStop(1, `rgba(${D},${D},${D},0)`);
      x.save(); x.beginPath(); x.arc(a, b, r, 0, 7); x.clip(); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); x.restore();
    }
    x.globalCompositeOperation = 'source-atop'; let g = x.createLinearGradient(0, base - 200, 0, H); g.addColorStop(0, 'rgba(90,90,90,0)'); g.addColorStop(1, 'rgba(90,90,90,.75)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'destination-out'; g = x.createLinearGradient(0, H * .8, 0, H * .99); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }, false);
  const tex = [0, 1, 2, 3].map(paint);
  const clouds = new THREE.Group(); scene.add(clouds);
  const cloud = (t, deg, dist, w, y, haze, order, flip = 1) => {
    const h = w * H / W, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shaderMat({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: tex[t] }, haze: { value: haze }, ...S },
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);}`,
      fragmentShader: `varying vec2 v;uniform sampler2D map;uniform float haze;uniform vec3 cLit,cMid,cSh,hor;void main(){vec4 t=texture2D(map,v);if(t.a<.01)discard;
        float L=t.r;vec3 c=L<.55?mix(cSh,cMid,ss(.2,.55,L)):mix(cMid,cLit,ss(.55,.88,L));
        c=mix(c,hor,clamp(haze+ss(.42,.08,v.y)*.55,0.,1.));gl_FragColor=vec4(c,t.a*(1.-haze*.3));}` }));
    const a = (deg + OFF) * Math.PI / 180, piv = new THREE.Group(); m.position.set(0, y + h * .5 - h * .1, -dist); m.scale.x = flip; piv.add(m); piv.rotation.y = -a; piv.userData.v = 500 / dist * (order > 2 ? 1.5 : 1);
    m.renderOrder = -50 + order; clouds.add(piv);
  };
  // 0° = 正后方海面，顺时针
  cloud(2, 10, 760, 760, -20, .42, 0); cloud(2, 75, 760, 760, -20, .42, 0, -1); cloud(2, -60, 760, 760, -20, .42, 0); cloud(2, 140, 760, 800, -20, .42, 0); cloud(2, -130, 760, 800, -20, .42, 0, -1);
  cloud(0, 41, 640, 560, -25, .08, 1); cloud(1, -14, 640, 430, -20, .14, 1, -1); cloud(1, 88, 620, 460, -20, .1, 1); cloud(0, -78, 640, 520, -30, .12, 1, -1); cloud(1, 165, 640, 520, -20, .12, 1); cloud(0, 122, 640, 440, -25, .16, 1); cloud(1, -128, 640, 480, -20, .14, 1, -1);
  cloud(3, 16, 520, 190, 128, 0, 3); cloud(3, 62, 480, 160, 165, 0, 3, -1); cloud(3, -40, 500, 210, 150, 0, 3); cloud(3, 112, 500, 200, 150, 0, 3); cloud(3, 185, 500, 220, 140, 0, 3, -1); cloud(3, -100, 500, 190, 160, 0, 3);

  // ---- 彩虹 ----
  const bow = new THREE.Mesh(new THREE.PlaneGeometry(620, 320), shaderMat({
    transparent: true, depthWrite: false, uniforms: { k: S.rainbow },
    vertexShader: `varying vec2 v;void main(){v=vec2(uv.x*2.-1.,uv.y*320./310.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float k;vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
     void main(){float r=length(v);float t=(r-.76)/.13;float a=ss(0.,.18,t)*ss(1.,.82,t);
      vec3 c=mix(vec3(1.),hue(.80*(1.-t)),.72);float t2=(r-.95)/.05;float b=ss(0.,.4,t2)*ss(1.,.6,t2)*.22;
      float f=ss(.0,.3,v.y);gl_FragColor=vec4(mix(c,vec3(1.,.9,1.),step(.93,r)),(a*.62+b)*k*ss(.0,.42,v.y));if(gl_FragColor.a<.003)discard;}` }));
  bow.scale.setScalar(.6); { const a = -.64; bow.position.set(Math.sin(a) * 440, 50, -Math.cos(a) * 440); bow.rotation.y = -a; } bow.renderOrder = -45; scene.add(bow);

  // ---- 脚下的云海 ----
  const g = new THREE.CircleGeometry(760, 64); g.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(g, shaderMat({ uniforms: { ...U, ...S }, vertexShader: `varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 w;uniform float uR;uniform vec3 cLit,cMid,cSh,hor,mid;${NOISE}
    void main(){vec2 p=w.xz;float D=length(cameraPosition-w);vec2 q=p*.02+vec2(uR*.01,0.);float a=n2(q)*.5+n2(q*2.3+uR*.015)*.28+n2(q*5.1-uR*.012)*.15+n2(q*11.)*.07;
     vec3 c=mix(mix(mid,cSh,.35),cMid,ss(.36,.46,a));c=mix(c,mix(cMid,cLit,.6),ss(.50,.55,a));c=mix(c,cLit,ss(.60,.65,a));c=mix(c,hor,ss(60.,430.,D));gl_FragColor=vec4(c,1.);}` })); sea.position.y = -27; sea.renderOrder = -60; scene.add(sea);

  return { update(dt, wind) { for (const p of clouds.children) p.rotation.y -= dt * .0011 * wind * p.userData.v; bow.visible = S.rainbow.value > .01; } };
}

