// 背景、井口体积光柱、尘埃、警示灯光晕
import * as THREE from 'three';
import { U, SAFE, LIGHT, shaderMat, ADD, rnd, rr, TOP, HOLE, SHX, SHZ, T0, TS, NT, TR, R, PI } from './core.js';

export const F = { uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uDust: { value: 1 }, uHalo: { value: new THREE.Vector3() } };
const f = v => v.toFixed(4), TT = T0 + NT * TS + .1;
const BEAM = `
vec2 shear(vec3 p){return p.xz+vec2(${f(SHX)},${f(SHZ)})*(${f(TOP)}-p.y);} // 沿阳光方向回到井口平面
float inBeam(vec3 p,float fan){vec2 q=shear(p);float r=length(q);if(r>${f(HOLE)}||p.y>${f(TOP)}+.2)return 0.;float e=ss(${f(HOLE)},${f(HOLE - .7)},r);
 float a=atan(q.y,abs(q.x)+abs(q.y)<1e-4?1.:q.x)+fan;float bl=mix(1.,.45+.55*ss(-.35,.35,cos(a*7.)),ss(17.2,14.5,p.y)*ss(.3,1.2,r)*.75); // 扇叶切出的光隙
 if(p.y<${f(TT)}){float k=0.;vec2 d=vec2(${f(SHX)},${f(SHZ)});float A=dot(d,d),B=dot(p.xz,d),C=dot(p.xz,p.xz)-${f(TR * TR)},D=B*B-A*C;if(D>0.){float t0=(-B-sqrt(D))/A,t1=(-B+sqrt(D))/A;if(t1>0.&&max(t0,0.)<${f(TT)}-p.y)return 0.;}} // 塔身的影子
 return e*bl;}`;

export function buildFx(scene, low) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(140, 32, 20), shaderMat({ side: THREE.BackSide, depthWrite: false, uniforms: { ...F }, vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 d;uniform vec3 uTop,uBot;void main(){float y=nz(d).y;vec3 c=mix(uBot,uTop,ss(-.55,.65,y));gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -10; scene.add(sky);

  // ---------- 体积光柱：在斜圆柱内步进；与塔身、井壁解析求交，不需要读取深度缓冲 ----------
  const g = new THREE.CylinderGeometry(HOLE + .03, HOLE + .03, TOP - 1.0, 48, 8), q = g.attributes.position; g.translate(0, (TOP + 1) / 2, 0); for (let i = 0; i < q.count; i++) { const h = TOP - q.getY(i); q.setX(i, q.getX(i) - SHX * h); q.setZ(i, q.getZ(i) - SHZ * h); } g.computeBoundingSphere();
  const N = low ? 9 : 16, beam = new THREE.Mesh(g, shaderMat({ ...ADD, uniforms: { ...U }, vertexShader: `varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 w;uniform vec3 uBeam;uniform sampler2D uN;uniform float uR,uFan;${BEAM}
void main(){if(length(w.xz)>5.99&&gl_FrontFacing)discard;vec3 o=cameraPosition,d=nz(w-o);
 vec2 s=shear(o),k=d.xz-vec2(${f(SHX)},${f(SHZ)})*d.y;float A=max(dot(k,k),1e-6),B=dot(s,k),C=dot(s,s)-${f(HOLE * HOLE)},D=B*B-A*C;if(D<=0.)discard;D=sqrt(D);float t0=max((-B-D)/A,0.),t1=(-B+D)/A;
 float A2=max(dot(d.xz,d.xz),1e-6),B2=dot(o.xz,d.xz);D=B2*B2-A2*(dot(o.xz,o.xz)-35.9);if(D>0.)t1=min(t1,(-B2+sqrt(D))/A2);else discard; // 井壁
 if(abs(d.y)>1e-4){float a=(${f(TOP)}-o.y)/d.y,b=-o.y/d.y;t0=max(t0,min(a,b));t1=min(t1,max(a,b));}
 D=B2*B2-A2*(dot(o.xz,o.xz)-${f(TR * TR)});if(D>0.){float h=(-B2-sqrt(D))/A2;if(h>0.){float y=o.y+d.y*h;if(y<${f(TT)}&&y>0.)t1=min(t1,h);}} // 塔身
 if(t1<=t0)discard;float dt=(t1-t0)/${N}.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),l=0.;
 for(int i=0;i<${N};i++){vec3 p=o+d*(t0+dt*(float(i)+j));float n=texture2D(uN,p.xz*.045+vec2(uR*.004,p.y*.05-uR*.010)).r;l+=inBeam(p,uFan)*(.35+1.1*n)*mix(.42,1.,ss(3.,17.,p.y));}
 gl_FragColor=vec4(uBeam*(1.-exp(-l*dt*.105)),1.);}` })); beam.renderOrder = 6; scene.add(beam);

  // ---------- 尘埃：自井口缓缓下落，进入光柱时变亮 ----------
  const n = low ? 700 : 1500, P = new Float32Array(n * 3), S = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = 5.6 * Math.sqrt(rnd()); P.set([Math.cos(a) * r, rnd() * 17, Math.sin(a) * r], i * 3); S.set([rnd(), rnd()], i * 2); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); pg.setAttribute('s', new THREE.BufferAttribute(S, 2)); pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 8, 0), 14);
  const dust = new THREE.Points(pg, shaderMat({ ...ADD, uniforms: { ...U, ...F }, vertexShader: `attribute vec2 s;uniform float uR,uPx,uFan,uDust;uniform vec3 uBeam,uGA,uGB,uAmb;varying vec3 c;varying float o;${BEAM}
void main(){vec3 p=position;p.y=mod(p.y-uR*(.10+.16*s.x),17.);p.x+=sin(uR*.21+s.y*40.)*.35;p.z+=cos(uR*.17+s.x*50.)*.35;float r=length(p.xz);p.xz*=min(1.,5.75/max(r,.001));float b=inBeam(p,uFan),g=exp(-max(r-2.7,0.)*1.1)*ss(12.6,11.6,p.y);
 vec4 v=modelViewMatrix*vec4(p,1.);float z=max(-v.z,.05),sz=(.014+.022*s.y)*uPx*projectionMatrix[1][1]/z;o=min(1.,sz*sz/2.6);c=(uBeam*b*1.6+(uGA+uGB)*.10*g+uAmb*.05)*uDust*(.4+.6*s.x)*ss(.05,1.2,z);gl_PointSize=clamp(sz,1.6,14.);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec3 c;varying float o;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*o*ss(.5,.08,d),1.);}` })); dust.renderOrder = 7; dust.frustumCulled = false; scene.add(dust);
  return { sky, beam, dust };
}
/** 一组朝向镜头的柔光点；cu 为 Vector3 颜色 uniform */
export function halos(list, size, cu) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(v => [v.x, v.y, v.z]), 3));
  const p = new THREE.Points(g, shaderMat({ ...ADD, uniforms: { uPx: U.uPx, uC: cu }, vertexShader: `uniform float uPx;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(${f(size)}*uPx*projectionMatrix[1][1]/max(-v.z,.1),1.,420.);v.z+=.12;gl_Position=projectionMatrix*v;}`, fragmentShader: `uniform vec3 uC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uC*(pw(max(1.-d,0.),3.)*.9+pw(max(1.-d,0.),12.)),1.);}` })); p.renderOrder = 8; p.frustumCulled = false; return p;
}
