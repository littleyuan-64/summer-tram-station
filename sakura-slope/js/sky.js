// 春日晴空、粉白云彩、远山
import * as THREE from 'three';
import { U, NOISE, shaderMat, rr, rnd, canvasTex, clamp, noise2 } from './core.js';
import { TOWN } from './path.js';

export const S = { // 由时间预设补间
  top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, halo: { value: new THREE.Color() },
  cLit: { value: new THREE.Color() }, cMid: { value: new THREE.Color() }, cSh: { value: new THREE.Color() },
  isle: { value: new THREE.Color() }, snow: { value: new THREE.Color() },
  glit: { value: new THREE.Vector3(0, .3, -1) }, glitK: { value: 1 }, sunK: { value: 1 }, haze: { value: 0 }, cloudA: { value: 1 },
};

export function buildSky(scene) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1300, 48, 32), shaderMat({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, ...S },
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position.z=0.;}`,
    fragmentShader: `varying vec3 vD;uniform vec3 top,mid,hor,halo,cLit,glit;uniform float uR,haze,cloudA,sunK;${NOISE}
    void main(){vec3 d=nz(vD);float y=max(d.y,0.);
      vec3 c=mix(hor,mid,ss(0.,.13,y));c=mix(c,top,ss(.14,.70,y));
      float a=max(dot(d,nz(glit)),0.),az=max(dot(nz(d.xz+1e-4),nz(glit.xz+1e-4)),0.);
      c+=halo*sunK*(ss(.99935,.99955,a)*1.6*(1.-haze*.55)+pw(a,900.)*.9+pw(a,60.)*.30+pw(a,8.)*.20+pw(az,5.)*exp(-y*8.)*.30);
      // 高空薄卷云：几笔拉长的刷痕
      vec2 p=d.xz/(y+.16);float w=n2(vec2(p.x*.7+p.y*.5,p.y*3.2)+uR*.005)*.6+n2(vec2(p.x*2.1+p.y,p.y*9.)+uR*.008)*.4;
      c=mix(c,mix(hor,cLit,.6),ss(.52,.86,w)*ss(.10,.34,y)*.55*cloudA);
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
  const cloud = (t, deg, dist, w, y, haze, order, flip = 1, sy = 1) => { // 0° 为正对大海，顺时针
    const h = w * H / W * sy, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shaderMat({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: tex[t] }, hz: { value: haze }, ...S },
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);}`,
      fragmentShader: `varying vec2 v;uniform sampler2D map;uniform float hz,haze,cloudA;uniform vec3 cLit,cMid,cSh,hor;void main(){vec4 t=texture2D(map,v);if(t.a<.01)discard;
        float L=t.r;vec3 c=L<.55?mix(cSh,cMid,ss(.2,.55,L)):mix(cMid,cLit,ss(.55,.88,L));
        c=mix(c,hor,clamp(hz+haze*.4+ss(.42,.08,v.y)*.5,0.,1.));gl_FragColor=vec4(c,t.a*(1.-hz*.3)*cloudA);}` }));
    const a = deg * Math.PI / 180, piv = new THREE.Group(); m.position.set(0, y + h * .4, -dist); m.scale.x = flip; piv.add(m); piv.rotation.y = -a; piv.userData.v = 500 / dist * (order > 2 ? 1.5 : 1); m.renderOrder = -60 + order; clouds.add(piv);
  };
  cloud(2, 22, 980, 620, -8, .30, 0, 1, .62); cloud(2, 44, 980, 760, -8, .30, 0, -1, .7); cloud(1, 82, 940, 640, -14, .22, 0, 1, .75); cloud(2, -66, 980, 760, -8, .3, 0, 1, .7); cloud(0, -112, 940, 700, -14, .22, 0, 1, .7); cloud(2, 130, 980, 800, -8, .3, 0, 1, .7); cloud(1, 176, 940, 700, -14, .22, 0, -1, .7);
  cloud(3, -16, 780, 250, 150, .05, 3, 1, .7); cloud(3, 20, 760, 300, 190, .05, 3, -1, .62); cloud(3, 60, 780, 260, 160, .05, 3, 1, .7); cloud(3, -58, 780, 280, 185, .05, 3, 1, .65); cloud(3, 110, 780, 280, 170, .05, 3, -1, .7); cloud(3, -120, 780, 280, 170, .05, 3, 1, .7); cloud(3, 170, 780, 280, 170, .05, 3, 1, .7);
  return { update(dt, wind) { for (const p of clouds.children) p.rotation.y -= dt * .0009 * wind * p.userData.v; } };
}

/** 小镇尽头的层层远山 */
export function buildFar(scene) {
  const G = new THREE.Group(); scene.add(G);
  const land = (deg, dist, w, h, hz, f, snow = 0) => { const n = 90, sh = new THREE.Shape(); sh.moveTo(-w / 2, -3); for (let i = 0; i <= n; i++) { const t = i / n; sh.lineTo((t - .5) * w, Math.max(-3, f(t) * h - 1)); } sh.lineTo(w / 2, -3);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), shaderMat({ side: THREE.DoubleSide, uniforms: { hz: { value: hz }, hh: { value: h }, sn: { value: snow }, ...S }, vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 p;uniform float hz,hh,sn,haze;uniform vec3 isle,hor,mid,snow;${NOISE}
      void main(){float y=clamp(p.y/max(hh,1e-3),0.,1.);float n=n2(p.xy*(sn>.5?.13:.42))*.6+n2(p.xy*(sn>.5?.4:1.3))*.4;vec3 c=isle*(.86+.22*step(.52,n));
       if(sn>.5){float l=.60+.30*(n2(vec2(p.x*.085+p.y*.02*sign(p.x),1.))-.5)+.13*(n2(vec2(p.x*.26,p.y*.05))-.5);c=mix(c,snow*mix(vec3(1.),vec3(.80,.87,.97),step(0.,p.x+(n-.5)*26.)*.9),ss(l,l+.02,y));}
       c=mix(c,hor,clamp(hz+haze*.42+ss(.42,.0,y)*(sn>.5?.75:.9),0.,1.));gl_FragColor=vec4(c,1.);}` }));
    const a = deg * Math.PI / 180; m.position.set(Math.sin(a) * dist, TOWN - 2, -Math.cos(a) * dist); m.rotation.y = -a; m.renderOrder = -58 + (1000 - dist) * .01; G.add(m); return m; };
  const bump = (seed, a = 1) => t => Math.pow(Math.sin(t * Math.PI), .62) * (.45 + .4 * noise2(t * 3.2 + seed, seed) * a + .16 * noise2(t * 11 + seed, 3) + .06 * noise2(t * 38, seed));
  for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) land(i * 40 + k * 17, 900 - k * 130, rr(560, 760) * (1 - k * .16), [92, 66, 44][k] * rr(.75, 1.2), [.50, .32, .14][k], bump(i * 3.1 + k * 7));
}
