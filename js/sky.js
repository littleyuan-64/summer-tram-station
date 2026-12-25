// 天空、积雨云、彩虹、海面、风车、远岛
import * as THREE from 'three';
import { U, NOISE, rr, rnd, canvasTex, Batch, noise2, clamp, smooth } from './core.js';

export const S = { // 由时间预设补间
  top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, halo: { value: new THREE.Color() },
  cLit: { value: new THREE.Color() }, cMid: { value: new THREE.Color() }, cSh: { value: new THREE.Color() },
  deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, seaH: { value: new THREE.Color() },
  rainbow: { value: 0 }, isle: { value: new THREE.Color() },
};
const TRACK_GLSL = `float trackZ(float x){float d=max(0.,abs(x)-10.);return 4.-(sqrt(d*d+1600.)-40.)*(x<0.?.45:.8);}`;

export function buildSky(scene) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, ...S },
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position.z=0.;}`,
    fragmentShader: `varying vec3 vD;uniform vec3 top,mid,hor,halo,uSun;uniform float uR;${NOISE}
    void main(){vec3 d=normalize(vD);float y=max(d.y,0.);
      vec3 c=mix(hor,mid,smoothstep(0.,.17,y));c=mix(c,top,smoothstep(.12,.62,y));
      float a=max(dot(d,normalize(uSun)),0.);
      float az=max(dot(normalize(d.xz+1e-4),normalize(uSun.xz)),0.);
      c+=halo*(pow(a,900.)*2.2+pow(a,60.)*.35+pow(a,7.)*.22+pow(az,4.)*exp(-y*9.)*.35);
      // 高空卷云的笔触
      vec2 p=d.xz/(d.y+.18);float w=n2(p*vec2(1.2,4.)+uR*.006)*.6+n2(p*vec2(3.,11.)+uR*.01)*.4;
      c=mix(c,mix(hor,vec3(1.),.45),smoothstep(.56,.86,w)*smoothstep(.12,.4,y)*.42);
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
    const h = w * H / W, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: tex[t] }, haze: { value: haze }, ...S },
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);}`,
      fragmentShader: `varying vec2 v;uniform sampler2D map;uniform float haze;uniform vec3 cLit,cMid,cSh,hor;void main(){vec4 t=texture2D(map,v);if(t.a<.01)discard;
        float L=t.r;vec3 c=L<.55?mix(cSh,cMid,smoothstep(.2,.55,L)):mix(cMid,cLit,smoothstep(.55,.88,L));
        c=mix(c,hor,clamp(haze+smoothstep(.42,.08,v.y)*.55,0.,1.));gl_FragColor=vec4(c,t.a*(1.-haze*.3));}` }));
    const a = deg * Math.PI / 180, piv = new THREE.Group(); m.position.set(0, y + h * .5 - h * .1, -dist); m.scale.x = flip; piv.add(m); piv.rotation.y = -a; piv.userData.v = 500 / dist * (order > 2 ? 1.5 : 1);
    m.renderOrder = -50 + order; clouds.add(piv);
  };
  // 0° = 正后方海面，顺时针
  cloud(2, 10, 760, 760, -20, .42, 0); cloud(2, 75, 760, 760, -20, .42, 0, -1); cloud(2, -60, 760, 760, -20, .42, 0); cloud(2, 140, 760, 800, -20, .42, 0); cloud(2, -130, 760, 800, -20, .42, 0, -1);
  cloud(0, 41, 640, 560, -25, .08, 1); cloud(1, -14, 640, 430, -20, .14, 1, -1); cloud(1, 88, 620, 460, -20, .1, 1); cloud(0, -78, 640, 520, -30, .12, 1, -1); cloud(1, 165, 640, 520, -20, .12, 1); cloud(0, 122, 640, 440, -25, .16, 1); cloud(1, -128, 640, 480, -20, .14, 1, -1);
  cloud(3, 16, 520, 190, 128, 0, 3); cloud(3, 62, 480, 160, 165, 0, 3, -1); cloud(3, -40, 500, 210, 150, 0, 3); cloud(3, 112, 500, 200, 150, 0, 3); cloud(3, 185, 500, 220, 140, 0, 3, -1); cloud(3, -100, 500, 190, 160, 0, 3);

  // ---- 彩虹 ----
  const bow = new THREE.Mesh(new THREE.PlaneGeometry(620, 320), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { k: S.rainbow },
    vertexShader: `varying vec2 v;void main(){v=vec2(uv.x*2.-1.,uv.y*320./310.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float k;vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
     void main(){float r=length(v);float t=(r-.76)/.13;float a=smoothstep(0.,.18,t)*smoothstep(1.,.82,t);
      vec3 c=mix(vec3(1.),hue(.80*(1.-t)),.72);float t2=(r-.95)/.05;float b=smoothstep(0.,.4,t2)*smoothstep(1.,.6,t2)*.22;
      float f=smoothstep(.0,.3,v.y);gl_FragColor=vec4(mix(c,vec3(1.,.9,1.),step(.93,r)),(a*.62+b)*k*(.35+.65*f));if(gl_FragColor.a<.003)discard;}` }));
  bow.scale.setScalar(.66); bow.position.set(Math.sin(.56) * 440, 100, -Math.cos(.56) * 440); bow.rotation.y = -.56; bow.renderOrder = -45; scene.add(bow);

  return { update(dt, wind) { for (const p of clouds.children) p.rotation.y -= dt * .0011 * wind * p.userData.v; bow.visible = S.rainbow.value > .01; } };
}

export function buildSea(scene, heightTex, range) {
  const g = new THREE.CircleGeometry(1000, 96); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...U, ...S, hT: { value: heightTex }, rg: { value: range } },
    vertexShader: `varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 vW;uniform sampler2D hT;uniform float uR,rg,uNight,uWet;uniform vec3 deep,shal,seaH,mid,hor,halo,cLit,uSun;${NOISE}${TRACK_GLSL}
    void main(){vec2 p=vW.xz;vec3 V=cameraPosition-vW;float D=length(V);V/=D;float t=uR;
      vec2 q=p/(rg*2.)+.5;float h=-3.;if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)h=texture2D(hT,q).r*6.-3.;
      float dz=trackZ(p.x+.5)-trackZ(p.x-.5);float tk=abs(p.y-trackZ(p.x))/sqrt(1.+dz*dz);
      h=max(h,clamp((1.9-tk)*1.05,-3.,.35));
      float wob=n2(p*.7+vec2(t*.25,-t*.18));
      float s=smoothstep(-2.9,-.1,h+(wob-.5)*.5);
      vec3 c=mix(deep,shal,s*s);
      c=mix(c,mix(deep,shal,.42),(1.-s)*smoothstep(.45,.62,n2(p*.045+t*.02))*.55);
      // 分层海浪笔触
      float near=smoothstep(150.,20.,D),midd=smoothstep(420.,70.,D);
      float w1=n2(vec2(p.x*.42+t*.22,p.y*1.35-t*.42)+wob*.7),w2=n2(vec2(p.x*.12-t*.1,p.y*.5+t*.16));
      float w3=n2(vec2(p.x*.05+t*.05,p.y*.21-t*.07));
      c=mix(c,mix(shal,vec3(1.),.35),smoothstep(.70,.735,w1)*near*.55);
      c=mix(c,deep*.93,smoothstep(.30,.26,w1)*near*.35);
      c=mix(c,mix(shal,hor,.6),smoothstep(.70,.74,w2)*midd*.5);
      c=mix(c,hor,smoothstep(.70,.73,w3)*.35);
      // 菲涅尔天空反射
      float fr=pow(1.-max(V.y,0.),5.);c=mix(c,mix(mid,hor,.5),fr*.55);
      // 岸边泡沫：两道缓慢推拉的浪
      float hs=h+sin(t*.7+p.x*.12)*.10+(wob-.5)*.35;
      float f1=smoothstep(-.42,-.36,hs),f2=smoothstep(-1.02,-.98,hs)*smoothstep(-.86,-.92,hs)*step(.35,n2(p*1.6+t*.1));
      c=mix(c,vec3(.97,1.,1.)*mix(vec3(1.),cLit,.6),max(f1*.92,f2*.7));
      // 阳光碎金
      vec3 L=normalize(uSun);vec3 n=normalize(vec3((n2(p*.9+t*.5)-.5)*.42+(n2(p*3.1-t*.6)-.5)*.3,1.,(n2(p*.8-t*.45+9.)-.5)*.42+(n2(p*2.7+t*.7+3.)-.5)*.3));
      float sp=max(dot(reflect(-V,n),L),0.);
      float az=pow(max(dot(normalize(-V.xz),normalize(L.xz)),0.),mix(18.,30.,uNight));
      float gl=smoothstep(.62,.70,n2(vec2(p.x*.55,p.y*.55)+t*.35)*.6+n2(p*1.7-t*.5)*.4)*az*smoothstep(.75,.1,L.y);
      c+=halo*(smoothstep(.965,.985,sp)*.8*near+gl*.9);
      c=mix(c,seaH,smoothstep(90.,620.,D)*.86);
      gl_FragColor=vec4(c,1.);}` }));
  m.renderOrder = -60; scene.add(m); return m;
}

export function buildFar(scene) {
  // 白色风力发电机
  const rot = []; const list = [[26, -205, 1], [58, -178, .92], [92, -214, 1.05], [128, -168, .9], [-205, -95, 1], [-228, -50, .9]];
  for (const [x, z, s] of list) {
    const g = new THREE.Group(), b = new Batch();
    b.cyl(.5, .95, 34, 0, 17, 0, '#ffffff', 14); b.box(1.5, 1.5, 3.6, 0, 34.4, .2, '#ffffff'); b.cyl(1.7, 1.9, 1.6, 0, .4, 0, '#f0c04a', 14); g.add(b.build({ cast: false, receive: false }));
    const h = new THREE.Group(); h.position.set(0, 34.4, 2.3); const hb = new Batch(); hb.sph(.85, 0, 0, 0, '#ffffff');
    for (let k = 0; k < 3; k++) { const sh = new THREE.Shape(); sh.moveTo(-.35, 0); sh.quadraticCurveTo(-1.25, 3, -.5, 7); sh.lineTo(0, 15.5); sh.lineTo(.3, 15.5); sh.lineTo(.4, 0); hb.add(new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: false }), '#ffffff', new THREE.Matrix4().makeRotationZ(k * Math.PI * 2 / 3)); }
    h.add(hb.build({ cast: false, receive: false })); h.rotation.z = rnd() * 6; g.add(h); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = .1 - Math.atan2(x, -z) * .6; scene.add(g); rot.push(h);
  }
  // 远处的岛影
  const isle = new THREE.ShaderMaterial({ uniforms: { isle: S.isle, hor: S.hor }, vertexShader: `varying float y;void main(){y=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying float y;uniform vec3 isle,hor;void main(){gl_FragColor=vec4(mix(mix(hor,isle,.55),isle,smoothstep(0.,26.,y)),1.);}` });
  for (const [a, d, w, h] of [[-28, 480, 190, 36], [-4, 520, 120, 20], [66, 500, 210, 40], [100, 480, 160, 28], [-95, 470, 230, 42], [150, 490, 200, 34], [200, 480, 230, 38]]) {
    const n = 48, t = [], idx = []; for (let i = 0; i <= n; i++) { const u = i / n, e = Math.pow(Math.sin(u * Math.PI), .75); t.push((u - .5) * w, -2, 0, (u - .5) * w, e * h * (.55 + .5 * noise2(u * 5 + a, 1) + .12 * noise2(u * 22 + a, 4)), 0); if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, isle), r = a * Math.PI / 180; m.position.set(Math.sin(r) * d, 0, -Math.cos(r) * d); m.rotation.y = -r; scene.add(m);
  }
  return { update(dt, wind) { for (const h of rot) h.rotation.z -= dt * .42 * wind; } };
}
