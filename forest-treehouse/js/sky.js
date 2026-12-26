// 林间天色与远处层层隐入雾里的森林
import * as THREE from 'three';
import { NOISE, shaderMat, canvasTex, rr, rnd, pick, U } from './core.js';
const u = v => ({ value: v }), C = () => new THREE.Color();
export const S = { top: u(C()), mid: u(C()), hor: u(C()), low: u(C()), halo: u(C()), far: u(C()), glit: u(new THREE.Vector3(0, .5, -1)), sunK: u(1), star: u(0), haze: u(0), moon: u(0) };

/** 画一圈可左右循环的林木剪影：树干、枝条、叶团、林下灌木 */
function forest(low) {
  const W = low ? 1024 : 2048, H = low ? 768 : 1536, k = W / 2048;
  return canvasTex(W, H, x => { x.scale(k, k); const w = 2048, h = 1536, g = v => `rgb(${v},${v},${v})`, wrap = (px, f) => { for (const o of [-w, 0, w]) { if (px + o < -420 || px + o > w + 420) continue; x.save(); x.translate(o, 0); f(); x.restore(); } };
    const clump = (cx, cy, r, v) => wrap(cx, () => { for (let i = 0; i < 120; i++) { const a = rr(0, 6.28), q = Math.sqrt(rnd()) * r * rr(.7, 1.15), s = rr(.05, .11) * r + 4, t = v + (Math.sin(a) < 0 ? 22 : -8) + rr(-9, 9); x.fillStyle = g(Math.round(Math.max(60, Math.min(255, t)))); x.save(); x.translate(cx + Math.cos(a) * q * 1.35, cy + Math.sin(a) * q * .8); x.rotate(rr(0, 3)); x.beginPath(); x.ellipse(0, 0, s, s * .55, 0, 0, 7); x.fill(); x.restore(); } });
    const n = 15; for (let i = 0; i < n; i++) { const cx = (i + rr(-.28, .28)) / n * w, r = i % 3 ? rr(11, 21) : rr(26, 42), lean = rr(-85, 85), v = Math.round(rr(120, 165));
      wrap(cx, () => { const gr = x.createLinearGradient(cx - r, 0, cx + r, 0); gr.addColorStop(0, g(v + 46)); gr.addColorStop(.4, g(v)); gr.addColorStop(1, g(v - 28)); x.fillStyle = gr; x.beginPath(); x.moveTo(cx - r * 2.3, h); x.quadraticCurveTo(cx - r * 1.05, h * .82, cx - r, h * .6); x.quadraticCurveTo(cx - r * .8 + lean, h * .3, cx - r * .62 + lean, 0); x.lineTo(cx + r * .62 + lean, 0); x.quadraticCurveTo(cx + r * .8 + lean, h * .3, cx + r, h * .6); x.quadraticCurveTo(cx + r * 1.05, h * .82, cx + r * 2.3, h); x.fill();
        x.lineCap = 'round'; for (let j = 0; j < 4; j++) { const y = rr(.2, .62) * h, s = rnd() < .5 ? -1 : 1, L = rr(110, 280); x.strokeStyle = g(v - 6); x.lineWidth = r * .32; x.beginPath(); x.moveTo(cx + lean * .6, y); x.quadraticCurveTo(cx + s * L * .5, y - 12, cx + s * L, y - rr(40, 90)); x.stroke(); } }); for (let j = 0; j < 3; j++) clump(cx + rr(-230, 230), rr(.12, .46) * h, rr(34, 76), v + 34); }
    for (let i = 0; i < 40; i++) clump(rr(0, w), rr(-.02, .17) * h, rr(60, 125), 150); for (let i = 0; i < 34; i++) clump(i / 34 * w, h * rr(.80, .95), rr(40, 95), 146); });
}
export function buildSky(scene, low) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 40, 28), shaderMat({ side: THREE.BackSide, depthWrite: false, uniforms: { ...S, uR: U.uR }, vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 d;uniform vec3 top,mid,hor,low,halo,glit;uniform float sunK,star,moon,uR;${NOISE}
    void main(){vec3 v=nz(d);float y=v.y;vec3 c=mix(hor,mid,ss(.0,.24,y));c=mix(c,top,ss(.16,.72,y));c=mix(c,low,ss(.03,-.28,y));float m=max(dot(v,nz(glit)),0.);c+=halo*(pw(m,5.)*.22+pw(m,26.)*.36)*sunK;
     // 林间漏下的斜光
     vec3 g=nz(glit),r=nz(cross(g,vec3(0.,1.,.01))),q=cross(r,g);float an=atan(dot(v,q),dot(v,r));float ry=n2(vec2(an*7.,uR*.05))*n2(vec2(an*17.+4.,uR*.03));c+=halo*ss(.18,.55,ry)*pw(m,2.2)*sunK*.30;
     if(star>.01){vec3 s=v*150.,f=floor(s);float h=hash1(f);vec3 o=fract(s)-.5;float tw=.6+.4*sin(uR*(1.+h*3.)+h*90.);c+=vec3(.85,.92,1.)*step(.988,h)*exp(-dot(o,o)*22.)*star*tw*ss(.02,.3,y)*1.3;}
     if(moon>.01){float e=acos(clamp(dot(v,g),-1.,1.));float cr=n2(v.xy*52.)*.6+n2(v.xy*120.)*.4;c=mix(c,vec3(1.,.97,.84)*(1.08-.14*ss(.45,.65,cr)),ss(.076,.072,e)*moon);c+=vec3(.55,.68,.82)*exp(-max(e-.072,0.)*9.)*.42*moon;}
     gl_FragColor=vec4(c,1.);}` })); dome.renderOrder = -100; dome.frustumCulled = false; scene.add(dome);
  const map = forest(low); map.wrapS = THREE.RepeatWrapping; map.generateMipmaps = true;
  // 近浅远淡的三层林子，转动镜头时有真实视差
  [[172, 4, .72, .13], [128, 3, .50, .57], [92, 2, .26, .3]].forEach(([R, rep, hz, off], i) => { const H = R * 1.75, m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 72, 1, true), shaderMat({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { ...S, map: { value: map }, rep: { value: rep }, off: { value: off }, hz: { value: hz } }, vertexShader: `varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec2 v;varying vec3 w;uniform sampler2D map;uniform float rep,off,hz,haze,sunK;uniform vec3 far,hor,low,halo,glit;
      void main(){vec4 t=texture2D(map,vec2(v.x*rep+off,v.y));float g=t.r/max(t.a,.05);float h=clamp(hz+haze*(1.-hz)*.62,0.,1.);vec3 fogc=mix(low,hor,ss(.18,.48,v.y));vec3 c=far*(.42+g*1.0);c=mix(c,fogc,h);c=mix(c,low,ss(.42,.16,v.y)*.92);float m=max(dot(nz(vec3(w.x,w.y*.4,w.z)),nz(glit)),0.);c+=halo*pw(m,5.)*.30*sunK;
       gl_FragColor=vec4(c,ss(.25,.6,t.a)*ss(1.,.93,v.y));}` })); m.position.y = R * .16; m.renderOrder = -90 + i; m.frustumCulled = false; scene.add(m); });
}
