// 冬日的天空、低云、富士山与远岛、海面
import * as THREE from 'three';
import { U, NOISE, shaderMat, rr, rnd, canvasTex, clamp, noise2 } from './core.js';
import { SEA, TAIL, shoreD } from './track.js';

export const S = { // 由时间预设补间
  top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, halo: { value: new THREE.Color() },
  cLit: { value: new THREE.Color() }, cMid: { value: new THREE.Color() }, cSh: { value: new THREE.Color() },
  deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, seaH: { value: new THREE.Color() }, isle: { value: new THREE.Color() }, snow: { value: new THREE.Color() },
  glit: { value: new THREE.Vector3(0, .3, -1) }, glitK: { value: 1 }, sunK: { value: 1 }, haze: { value: 0 }, cloudA: { value: 1 },
};
export const swell = { value: .5 }; // 海浪起伏 0..1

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

/** 海平线上的富士山与起伏的小岛 */
export function buildFar(scene) {
  const G = new THREE.Group(); scene.add(G);
  const land = (deg, dist, w, h, hz, f, snow = 0) => { const n = 90, sh = new THREE.Shape(); sh.moveTo(-w / 2, -3); for (let i = 0; i <= n; i++) { const t = i / n; sh.lineTo((t - .5) * w, Math.max(-3, f(t) * h - 1)); } sh.lineTo(w / 2, -3);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), shaderMat({ side: THREE.DoubleSide, uniforms: { hz: { value: hz }, hh: { value: h }, sn: { value: snow }, ...S }, vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 p;uniform float hz,hh,sn,haze;uniform vec3 isle,hor,mid,snow;${NOISE}
      void main(){float y=clamp(p.y/max(hh,1e-3),0.,1.);float n=n2(p.xy*(sn>.5?.13:.42))*.6+n2(p.xy*(sn>.5?.4:1.3))*.4;vec3 c=isle*(.86+.22*step(.52,n));
       if(sn>.5){float l=.60+.30*(n2(vec2(p.x*.085+p.y*.02*sign(p.x),1.))-.5)+.13*(n2(vec2(p.x*.26,p.y*.05))-.5);c=mix(c,snow*mix(vec3(1.),vec3(.80,.87,.97),step(0.,p.x+(n-.5)*26.)*.9),ss(l,l+.02,y));}
       c=mix(c,hor,clamp(hz+haze*.42+ss(.42,.0,y)*(sn>.5?.75:.35),0.,1.));gl_FragColor=vec4(c,1.);}` }));
    const a = deg * Math.PI / 180; m.position.set(Math.sin(a) * dist, SEA, -Math.cos(a) * dist); m.rotation.y = -a; m.renderOrder = -58 + (1000 - dist) * .01; G.add(m); return m; };
  const bump = (seed, a = 1) => t => Math.pow(Math.sin(t * Math.PI), .62) * (.45 + .4 * noise2(t * 3.2 + seed, seed) * a + .16 * noise2(t * 11 + seed, 3) + .06 * noise2(t * 38, seed));
  land(-19, 860, 480, 92, .20, t => { const d = Math.abs(t - .5) * 2; return Math.max(0, Math.pow(1 - d, 1.75) * 1.09 - Math.max(0, .055 - d) * 1.3) + .012 * noise2(t * 60, 2); }, 1);
  land(-44, 800, 420, 24, .42, bump(2)); land(-31, 790, 330, 15, .46, bump(5)); land(27, 780, 260, 19, .40, bump(8)); land(47, 800, 420, 28, .44, bump(11)); land(-5, 820, 200, 9, .5, bump(14));
  // 近处的灯塔小岛
  land(7, 330, 92, 17, .10, t => Math.pow(Math.sin(t * Math.PI), .5) * (.5 + .42 * noise2(t * 3 + 21, 1) + .10 * noise2(t * 17, 5) + .06 * noise2(t * 44, 7)));
  land(15.5, 325, 18, 5, .10, bump(30)); land(-88, 420, 170, 20, .24, bump(17)); land(98, 460, 200, 22, .26, bump(20)); land(150, 520, 380, 30, .32, bump(23)); land(-152, 560, 420, 34, .34, bump(26));
  // 岛上的展望灯塔
  { const t = 13.2, c = new THREE.Group(), m = new THREE.MeshBasicMaterial(), a = 7.7 * Math.PI / 180; const add = (r0, r1, h, y) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 10), m); k.position.y = y; c.add(k); }; add(.34, .62, 7, t + 3); add(1.25, .8, 1.5, t + 7); add(.9, .9, .9, t + 8.2); add(.1, .1, 2.4, t + 9.6); c.position.set(Math.sin(a) * 328, SEA, -Math.cos(a) * 328); G.add(c); G.userData.tower = m; }
  return { update() { G.userData.tower.color.copy(S.isle.value).lerp(S.hor.value, .45); } };
}

// ---------- 海面 ----------
const WAVE = `
uniform float uT,swell;
float shoreAt(vec2 p);
float wv(vec2 p){float t=uT;return sin(dot(p,vec2(.10,.44))+t*1.15)*.36+sin(dot(p,vec2(-.42,.64))+t*1.5+1.7)*.22+sin(dot(p,vec2(.83,.78))+t*2.1+.6)*.11+sin(dot(p,vec2(-.05,.24))+t*.8+3.)*.40;}
`;
export function buildSea(scene, low) {
  // 岸距图：近岸变浅、泡沫沿岸线推拉
  const N = 192, R = 46, d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = ((i + .5) / N - .5) * R * 2 - 7, z = ((j + .5) / N - .5) * R * 2, v = clamp(-shoreD(x, z) / 12) * 255, k = (j * N + i) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; }
  const map = new THREE.DataTexture(d, N, N); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  // 同心网格：近处密、远处疏
  const A = low ? 110 : 168, B = low ? 70 : 104, q = Math.pow(1500 / 3, 1 / (B - 1)), pos = [], idx = []; for (let j = 0; j < B; j++) for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2, r = j ? 3 * Math.pow(q, j) : 0; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (j < B - 1 && i < A) { const p = j * (A + 1) + i; idx.push(p, p + 1, p + A + 1, p + 1, p + A + 2, p + A + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const SH = `uniform sampler2D map;float shoreAt(vec2 p){vec2 q=(p+vec2(7.,0.))/${(R * 2).toFixed(1)}+.5;float d=12.;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)d=texture2D(map,q).r*12.;
    vec2 e=p-vec2(${TAIL[0].toFixed(3)},${TAIL[1].toFixed(3)}),u=vec2(${TAIL[2].toFixed(5)},${TAIL[3].toFixed(5)});float s=dot(e,u);float t=s>0.?abs(e.x*u.y-e.y*u.x):p.x>14.?abs(length(p-vec2(14.,-70.))-70.):99.;if(p.x<14.)t=99.;return min(d,max(t-1.7,0.)*1.7);}`;
  const m = new THREE.Mesh(g, shaderMat({ uniforms: { ...U, ...S, swell, map: { value: map } },
    vertexShader: `varying vec3 vW;varying float vH;${WAVE}${SH}void main(){vec3 p=position;float d=length(p.xz);float k=swell*(.35+.65*ss(.5,8.,shoreAt(p.xz)))*ss(260.,60.,d)*.5;vH=wv(p.xz);p.y+=vH*k;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vW;varying float vH;uniform float uR,haze,glitK;uniform vec3 deep,shal,seaH,mid,hor,halo,cLit,glit;${NOISE}${WAVE}${SH}
    void main(){vec2 p=vW.xz;vec3 V=cameraPosition-vW;float D=length(V);V/=max(D,1e-4);float t=uT*.62;
      float sd=shoreAt(p),wob=n2(p*.6+vec2(t*.3,-t*.2));
      // 由浅入深：浅水透出沙底与折射的光网
      float s=ss(10.,.2,sd+(wob-.5)*3.);vec3 c=mix(deep,shal,s*.92);
      vec2 cp=p*.75+vec2(n2(p*1.1+t*.5),n2(p*1.1-t*.45+7.))*1.1;float ca=abs(n2(cp+t*.25)-.5)+abs(n2(cp*1.7-t*.3+3.)-.5);
      c+=(shal*.45+halo*.16)*ss(.17,.03,ca)*ss(.25,.75,s)*.75*ss(70.,16.,D);
      c=mix(c,mix(deep,shal,.45),(1.-s)*ss(.42,.64,n2(p*vec2(.03,.06)+t*.015))*.5);
      // 分层浪纹
      float near=ss(150.,18.,D),midd=ss(460.,70.,D),am=.45+.55*swell;
      float w1=n2(vec2(p.x*.40+t*.12,p.y*1.45-t*.75)+wob*.8),w2=n2(vec2(p.x*.11-t*.05,p.y*.52-t*.28)),w3=n2(vec2(p.x*.04,p.y*.19-t*.10));
      c=mix(c,deep*.90,ss(.34,.26,w1)*near*.42*am);c=mix(c,mix(shal,hor,.45),ss(.66,.72,w1)*near*.50*am);
      c=mix(c,mix(shal,hor,.6),ss(.68,.73,w2)*midd*.45);c=mix(c,deep*.94,ss(.30,.24,w2)*midd*.3);c=mix(c,hor,ss(.69,.73,w3)*.30);
      c*=1.+vH*.16*swell*near;
      // 掠射角反射天空
      float fr=pw(1.-max(V.y,0.),4.);c=mix(c,mix(mid,hor,.55),fr*.52);
      // 浪尖白沫
      float cr=ss(.74-.34*swell,.98,vH)*swell;c=mix(c,vec3(.98,1.,1.)*mix(vec3(1.),cLit,.7),cr*ss(.50,.60,n2(p*vec2(1.1,3.)-vec2(0.,t*1.2)))*near*.85);
      // 岸边两道缓慢推拉的浪线
      float hs=sd-.35-.5*(sin(t*1.3+p.x*.22)+1.)*(.35+.65*swell)-(wob-.5)*.9;
      float f1=ss(.35,.12,hs)*step(.24,n2(p*2.1+t*.2)),f2=ss(1.15,1.25,hs)*ss(1.52,1.4,hs)*step(.36,n2(p*1.5-t*.2));
      c=mix(c,vec3(.98,1.,1.)*mix(vec3(1.),cLit,.7),clamp(max(f1*.92,f2*.62),0.,1.));
      // 阳光碎金：细碎的星点沿着太阳方向铺成一条光路
      vec3 L=nz(glit);float az=max(dot(nz(-V.xz),nz(L.xz+1e-4)),0.);
      vec3 n=nz(vec3((n2(p*1.1+t*.8)-.5)*.5+(n2(p*3.7-t)-.5)*.35,1.,(n2(p*.9-t*.7+9.)-.5)*.5+(n2(p*3.1+t+3.)-.5)*.35));
      float sp=max(dot(reflect(-V,n),L),0.);vec2 gp=p*vec2(.9,1.5),gq=p*vec2(.17,.36)+3.;
      float tw=mix(n2(gp*1.9+vec2(uR*.35,-uR*.55))*.55+n2(gp*4.7-uR*.6)*.45,n2(gq*1.7+vec2(uR*.3,-uR*.4))*.5+n2(gq*4.3-uR*.5)*.5,ss(55.,170.,D));
      float road=pw(az,26.)*ss(4.,60.,D)+pw(az,140.)*.7,g=ss(.60,.68,tw)*road*1.25+ss(.945,.985,sp)*near*.55*ss(.5,.6,tw)+ss(.76,.79,tw)*(.10+.5*pw(az,4.))*ss(600.,40.,D);
      c+=halo*g*glitK;c+=halo*pw(az,10.)*fr*.16*glitK;
      c=mix(c,seaH,clamp(ss(mix(110.,24.,haze),mix(900.,230.,haze),D)*.92,0.,1.));
      gl_FragColor=vec4(c,1.);}` })); m.position.y = SEA; m.frustumCulled = false; m.renderOrder = -56; scene.add(m); return m;
}
