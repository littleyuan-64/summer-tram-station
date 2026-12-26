// 花房之外：虚焦的庭院，柔软的树影与圆圆的光斑
import * as THREE from 'three';
import { NOISE, shaderMat, U } from './core.js';
const u = () => ({ value: new THREE.Color() });
export const S = { top: u(), mid: u(), gA: u(), gB: u(), low: u(), bok: u(), halo: u(), bokK: { value: 1 } };
export function buildSky(scene) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 40, 28), shaderMat({ side: THREE.BackSide, depthWrite: false, uniforms: { ...S, uR: U.uR, uSun: U.uSun }, vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 d;uniform vec3 top,mid,gA,gB,low,bok,halo,uSun;uniform float bokK,uR;${NOISE}
    float fb(vec3 p){return vnoise(p)*.6+vnoise(p*2.1+3.)*.28+vnoise(p*4.1+7.)*.12;}
    // 虚焦圆斑：球面上的抖动格点，边缘略亮，像镜头散景
    vec2 disc(vec3 v,float f,float s){vec3 p=v*f+s,i=floor(p),q=fract(p)-.5;float h=hash1(i+s),h2=hash1(i.zxy+s*3.);vec3 o=(vec3(h2,hash1(i.yzx+s),h)-.5)*.3;float r=.13+.19*h2,e=length(q-o);float a=ss(r,r*.82,e);return vec2(a*(.55+.45*ss(r*.55,r*.95,e))*step(.50,h),h2);}
    void main(){vec3 v=nz(d);float y=v.y;vec3 c=mix(mid,top,ss(.10,.75,y));float g=nz(uSun).y;float m=max(dot(v,nz(uSun)),0.);c+=halo*(pw(m,3.)*.28+pw(m,14.)*.3);
     float n=fb(v*3.1+1.),n1=fb(v*6.3+9.);float tree=ss(.20,-.12,y-.42*(n-.36));vec3 f=mix(gA,gB,ss(.30,.68,n1*.65+n*.35));f=mix(f,mid,.18+.22*ss(.0,.3,y));c=mix(c,f,tree*.92);
     vec2 a=disc(v,5.,2.),b=disc(v,8.,7.),e=disc(v,3.4,13.);float tw=.8+.2*sin(uR*.5+a.y*30.);float w=ss(-.10,.08,y)*ss(.85,.35,y);c+=bok*(a.x*.20*tw+b.x*.15+e.x*.11)*bokK*w;
     // 桌沿以下：远处虚掉的草地与小径
     float gn=vnoise(v*6.5+4.)*.55+vnoise(v*14.+2.)*.45;vec3 gd=mix(mix(gA*.92,gB,ss(.34,.64,gn)),low,.16+.30*ss(-.25,-.9,y));c=mix(c,gd,ss(.0,-.16,y));{float q=ss(.02,-.10,y)*ss(-.95,-.5,y);vec2 z=disc(v,9.,21.),z2=disc(v,14.,33.),z3=disc(v,6.,41.);c=mix(c,gB*1.06,z3.x*.30*q);c+=bok*(z.x*.17*(.8+.2*sin(uR*.4+z.y*40.))+z2.x*.13)*bokK*q;}gl_FragColor=vec4(c,1.);}` })); m.renderOrder = -100; m.frustumCulled = false; scene.add(m);
}
