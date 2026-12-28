// 天空：渐变、晚霞、银河、远处平顶山剪影、星星粒子、流星；以及飞蛾、浮尘与灯光光晕
import * as THREE from 'three';
import { U, shaderMat, ADD, rnd, rr, CAN, PI } from './core.js';

const V = (...a) => new THREE.Vector3(...a), HZ = .20; // 地平线压低，让浮岛像悬在高处
const d1 = V(.42, .05, -1).normalize(), d2 = V(-.75, .95, -.55).normalize(); export const BAND = V().crossVectors(d1, d2).normalize(), CORE = d1.clone().multiplyScalar(.80).addScaledVector(d2, .42).normalize();
export const F = { uT0: { value: new THREE.Color() }, uT1: { value: new THREE.Color() }, uT2: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uMes: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uCld: { value: new THREE.Color() }, uStar: { value: 1 }, uMW: { value: 1 }, uDisc: { value: 0 }, uMA: { value: V(0, 1, 0) }, uMB: { value: V(1, 0, 0) }, uMT: { value: -1 } };
const v3 = v => `vec3(${v.toArray().map(k => k.toFixed(4)).join(',')})`;

export function buildSky(scene, low) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 40, 24), shaderMat({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...F, uN: U.uN, uR: U.uR, uSunD: U.uSunD }, vertexShader: `varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p;}`, fragmentShader: `varying vec3 d;uniform vec3 uT0,uT1,uT2,uLow,uMes,uGlow,uCld,uSunD,uMA,uMB;uniform float uStar,uMW,uDisc,uMT,uR;uniform sampler2D uN;
float n3(vec3 p){return (textureLod(uN,p.xy,0.).r+textureLod(uN,p.yz+.37,0.).r+textureLod(uN,p.zx+.71,0.).r)/3.;}
float g3(vec3 p){return (textureLod(uN,p.xy,0.).g+textureLod(uN,p.yz+.37,0.).g+textureLod(uN,p.zx+.71,0.).g)/3.;}
float ct(float v){return clamp((v-.5)*2.1+.5,0.,1.);}
float star(vec3 e,float s,float th){vec3 p=e*s,i=floor(p),f=fract(p)-.5;float h=h11(dot(i,vec3(1.,57.3,113.7)));if(h<th)return 0.;vec3 o=vec3(h11(h*91.7),h11(h*47.3),h11(h*13.9))-.5;float r=length(f-o*.6);return ss(.13,.0,r)*(.3+.7*h11(h*733.1));}
void main(){vec3 e=nz(d);float y=e.y+${HZ.toFixed(2)};vec3 sh=nz(vec3(uSunD.x,0.,uSunD.z)),eh=nz(vec3(e.x,0.,e.z));float az=dot(sh,eh);
 vec3 c=mix(uT2,uT1,ss(-.02,.26,y));c=mix(c,uT0,ss(.16,.92,y));float g=.5+.5*az;c+=uGlow*(pw(g,5.)*exp(-max(y,0.)*3.4)+.22*exp(-max(y,0.)*7.));
 // 银河：带状亮度 + 暗尘带 + 星云色彩
 float la=dot(e,${v3(BAND)}),co=max(dot(e,${v3(CORE)}),0.);float w1=ct(n3(e*.8)),w2=ct(n3(e*2.1+.2)),w3=ct(n3(e*5.3+.6));la+=(w1-.5)*.13+(w2-.5)*.05;float wd=20.-9.*pw(co,3.),b=exp(-la*la*wd*2.1),bw=exp(-la*la*5.);
 float dl=la+.03+(w2-.5)*.10,dust=ss(.42,.66,g3(e*1.2+.1)*.62+w3*.38)*exp(-dl*dl*70.);dust=max(dust,ss(.075,.0,abs(dl-.02+.10*(w1-.5)))*ss(.30,.62,w2*.6+w3*.4)*.95);
 vec3 mw=mix(vec3(.16,.26,.78),vec3(.62,.26,.62),ss(.38,.66,w1+co*.12));mw=mix(mw,vec3(1.,.66,.42),pw(co,4.)*(.55+.4*w2));float hz=ss(.0,.24,y);
 c+=uMW*hz*(mw*b*(.40+.42*w2+.22*w3*w2)*(.34+.95*pw(co,2.2))*(1.-.86*dust)+vec3(.035,.04,.17)*bw*(.4+.6*w1))*.74;
 float s=star(e,95.,.965)*1.1+star(e,170.,.955-.05*b)*.7+star(e,290.,.94-.16*b)*.45+star(e,430.,.93-.30*b)*.30*b;c+=uStar*hz*s*mix(vec3(.75,.85,1.),vec3(1.,.86,.72),h11(floor(e.x*90.)+floor(e.y*70.)*3.1));
 // 薄云
 if(y>.01){vec2 q=e.xz/(y+.16);float cl=textureLod(uN,q*vec2(.030,.085)+vec2(uR*.0006,0.),0.).r*.65+textureLod(uN,q*vec2(.09,.25)+.4,0.).r*.35;float k=ss(.50,.80,cl)*ss(.02,.12,y)*ss(.75,.25,y);c=mix(c,uCld*(.55+.9*pw(g,3.)),k*.75*ss(0.,.05,dot(uCld,vec3(.33))));}
 // 太阳
 if(uDisc>0.){vec3 sd=nz(vec3(uSunD.x,uSunD.y-${HZ.toFixed(2)},uSunD.z));float a=dot(e,sd);c+=uDisc*(vec3(1.,.72,.38)*ss(.99935,.99965,a)*3.2+vec3(1.,.45,.18)*pw(max(a,0.),240.)*.45);}
 // 流星
 if(uMT>=0.&&uMT<1.){vec3 H=nz(uMA+uMB*uMT),T=nz(uMA+uMB*max(uMT-.42*ss(0.,.3,uMT),0.)),ab=H-T;float l=dot(ab,ab),t=l<1e-7?1.:clamp(dot(e-T,ab)/l,0.,1.);vec3 q=e-nz(T+ab*t);float r=length(q);float f=ss(0.,.08,uMT)*ss(1.,.7,uMT);c+=f*(vec3(.80,.90,1.)*exp(-r*r*3.2e5/(.25+t))*t*t*2.6+vec3(1.,.9,.75)*exp(-dot(e-H,e-H)*9e4)*2.2+vec3(.3,.5,.9)*exp(-r*220.)*t*t*.16);}
 // 平顶山剪影：两层，方位角方向上无接缝
 float A=atan(eh.x,abs(eh.z)<1e-4&&abs(eh.x)<1e-4?1.:eh.z)/6.2831853;for(int i=0;i<2;i++){float k=float(i),n1=textureLod(uN,vec2(A*(i==0?4.:6.)+k*.31,.23+k*.4),0.).r,n2=textureLod(uN,vec2(A*23.+k*.2,.61+k*.2),0.).r;float h=.006+.007*n2+(.026-.006*k)*ss(.52,.55,n1+(n2-.5)*.10)+.016*ss(.60,.62,n1+(n2-.5)*.10)-.010*k;float m=ss(h+.0022,h-.0022,y);vec3 mc=mix(uMes,uT2+uGlow*.35*pw(g,4.),i==0?.55:.18);c=mix(c,mc,m);}
 c=mix(c,uLow+(uT2*.45+uGlow*.12*g)*exp(min(y,0.)*9.),ss(.004,-.020,y));
 gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  // ---------- 星星粒子：沿银河聚集，亮星会闪 ----------
  const n = low ? 2600 : 6000, P = [], C = [], S = [], c = new THREE.Color(), tu = V(), tv = V(); tu.copy(CORE); tv.crossVectors(BAND, tu).normalize(); for (let i = 0; i < n; i++) { const v = V(); if (i < n * .62) { const a = (rnd() + rnd() + rnd() - 1.5) * 1.5 * PI * .72, w = (rnd() + rnd() + rnd() - 1.5) * .34; v.copy(tu).multiplyScalar(Math.cos(a)).addScaledVector(tv, Math.sin(a)).addScaledVector(BAND, w); } else v.set(rr(-1, 1), rr(-.2, 1), rr(-1, 1)); if (v.lengthSq() < 1e-4) v.set(0, 1, 0); v.normalize(); P.push(v.x, v.y, v.z); c.set(['#bcd2ff', '#ffffff', '#ffe3c0', '#ffc9a0', '#d8c6ff'][Math.floor(rnd() * 5)]); C.push(c.r, c.g, c.b); S.push(Math.pow(rnd(), 7) * 1.0 + (i % 160 === 0 ? .8 : 0), rnd()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(S, 2));
  const stars = new THREE.Points(g, shaderMat({ ...ADD, depthTest: true, uniforms: { uR: U.uR, uPx: U.uPx, uStar: F.uStar }, vertexShader: `attribute vec3 color;attribute vec2 s;uniform float uR,uPx,uStar;varying vec3 c;varying float b;void main(){float y=position.y+${HZ.toFixed(2)};float tw=1.-(.25+.35*s.x)*(.5+.5*sin(uR*(1.2+3.*s.y)+s.y*90.));b=s.x;c=color*(.34+1.8*s.x)*tw*uStar*ss(.02,.20,y);gl_PointSize=clamp((1.15+6.2*s.x)*uPx/420.,1.1,14.);gl_Position=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position*140.,1.);}`, fragmentShader: `varying vec3 c;varying float b;void main(){vec2 p=gl_PointCoord-.5;float r=length(p),k=ss(.5,.05,r);k=k*k*k;if(b>.35)k+=ss(.5,.0,abs(p.x))*ss(.06,.0,abs(p.y))*.4+ss(.5,.0,abs(p.y))*ss(.06,.0,abs(p.x))*.4;gl_FragColor=vec4(c*k,1.);}` })); stars.frustumCulled = false; stars.renderOrder = -5; scene.add(stars);

  // ---------- 飞蛾：绕棚灯乱飞 ----------
  const mn = low ? 26 : 46, ms = [], mp = []; for (let i = 0; i < mn; i++) { const a = i % 8, tube = a < 6; mp.push(tube ? CAN.x - 2.55 + Math.floor(rnd() * 4) * 1.7 : [CAN.x - 1, CAN.x + 1][a - 6], tube ? CAN.y - .28 : 2.32, tube ? CAN.z + (rnd() < .5 ? -1.05 : 1.05) : CAN.z); ms.push(rnd(), rnd(), rnd(), tube ? 1 : .6); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setAttribute('s', new THREE.Float32BufferAttribute(ms, 4)); const mothC = { value: 1 };
  const moths = new THREE.Points(mg, shaderMat({ ...ADD, uniforms: { uR: U.uR, uPx: U.uPx, uC: mothC }, vertexShader: `attribute vec4 s;uniform float uR,uPx,uC;varying float k;void main(){float t=uR*(.7+.9*s.x)+s.y*60.;vec3 o=vec3(sin(t*1.7+s.z*9.)+.5*sin(t*4.3),.55*sin(t*2.3+s.x*7.)+.25*sin(t*6.1),cos(t*1.3+s.y*5.)+.5*cos(t*3.7));vec3 p=position+o*(.22+.42*s.y)*s.w;p.y=min(p.y,${(CAN.y - .06).toFixed(2)}+step(s.w,.9)*2.);k=uC*(.45+.55*abs(sin(uR*(17.+9.*s.x)+s.z*30.)))*exp(-dot(o,o)*.10);vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(.075*uPx*projectionMatrix[1][1]/max(-v.z,.1),1.6,18.);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying float k;void main(){vec2 p=gl_PointCoord-.5;p.x=abs(p.x)-.13;float d=length(p*vec2(1.,1.5));gl_FragColor=vec4(vec3(1.,.88,.62)*k*ss(.30,.04,d)*1.3,1.);}` })); moths.frustumCulled = false; moths.renderOrder = 6; scene.add(moths);

  // ---------- 贴地流沙与车灯里的浮尘 ----------
  const dn = low ? 220 : 520, dp = [], ds = []; for (let i = 0; i < dn; i++) { dp.push(rr(-13, 13), rr(.05, .9), rr(-8, 9)); ds.push(rnd(), rnd()); } const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute('s', new THREE.Float32BufferAttribute(ds, 2)); const dustC = { value: new THREE.Color() };
  const dust = new THREE.Points(dg, shaderMat({ ...ADD, uniforms: { uR: U.uR, uPx: U.uPx, uC: dustC, uHp: U.uHp, uHd: U.uHd, uHc: U.uHc }, vertexShader: `attribute vec2 s;uniform float uR,uPx;uniform vec3 uC,uHp[2],uHd,uHc;varying vec3 c;varying float o;void main(){vec3 p=position;p.x=mod(p.x+13.+uR*(.35+.8*s.x),26.)-13.;p.y+=sin(uR*.8+s.y*40.)*.10;p.z+=sin(uR*.4+s.x*30.)*.3;vec3 k=uC;for(int i=0;i<2;i++){vec3 l=p-uHp[i];float d2=dot(l,l);k+=uHc*ss(.965,.995,dot(nz(l),uHd))/(1.+d2*.12)*.10;}
 float e=ss(1.,.86,pw(abs(p.x)/13.2,3.)+pw(abs(p.z)/9.4,3.));vec4 v=modelViewMatrix*vec4(p,1.);float z=max(-v.z,.05),sz=(.014+.02*s.y)*uPx*projectionMatrix[1][1]/z;o=min(1.,sz*sz/2.6);c=k*e*(.4+.6*s.x)*ss(.05,1.,z);gl_PointSize=clamp(sz,1.6,10.);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec3 c;varying float o;void main(){gl_FragColor=vec4(c*o*ss(.5,.08,length(gl_PointCoord-.5)),1.);}` })); dust.frustumCulled = false; dust.renderOrder = 6; scene.add(dust);
  return { sky, stars, moths, mothC, dust, dustC };
}
/** 朝向镜头的柔光点；c 为颜色 uniform */
export function halos(list, size, c, face) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(v => [v.x, v.y, v.z]), 3)); const f = face || V(0, 0, 0);
  const p = new THREE.Points(g, shaderMat({ ...ADD, uniforms: { uPx: U.uPx, uC: c, uF: { value: f } }, vertexShader: `uniform float uPx;uniform vec3 uF;varying float k;void main(){vec4 q=modelMatrix*vec4(position,1.);vec3 l=cameraPosition-q.xyz;k=dot(uF,uF)>.1?ss(-.15,.75,dot(nz(l),uF)):1.;vec4 v=viewMatrix*q;gl_PointSize=clamp(${size.toFixed(2)}*uPx*projectionMatrix[1][1]/max(-v.z,.1),1.,520.);v.z+=.15;gl_Position=projectionMatrix*v;}`, fragmentShader: `uniform vec3 uC;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uC*k*(pw(max(1.-d,0.),3.)*.7+pw(max(1.-d,0.),14.)*1.4),1.);}` })); p.renderOrder = 7; p.frustumCulled = false; return p;
}
