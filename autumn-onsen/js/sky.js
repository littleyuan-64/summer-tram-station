// 秋日天空、卷云、夕阳、月与星；远处层层染红的山峦
import * as THREE from 'three';
import { NOISE, shaderMat, U } from './core.js';
const u = v => ({ value: v }), C = () => new THREE.Color();
export const S = { top: u(C()), mid: u(C()), hor: u(C()), low: u(C()), halo: u(C()), cLit: u(C()), cSh: u(C()), hill: u(C()), hillT: u(C()), glit: u(new THREE.Vector3(0, .5, -1)), sunK: u(1), star: u(0), haze: u(0), moon: u(0), disc: u(0) };
export function buildSky(scene) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), shaderMat({ side: THREE.BackSide, depthWrite: false, uniforms: { ...S, uR: U.uR }, vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `varying vec3 d;uniform vec3 top,mid,hor,low,halo,glit,cLit,cSh;uniform float sunK,star,moon,disc,uR;${NOISE}
    float fb(vec3 p){return vnoise(p)*.5+vnoise(p*2.1+3.)*.27+vnoise(p*4.3+7.)*.15+vnoise(p*9.+1.)*.08;}
    void main(){vec3 v=nz(d),g=nz(glit);float y=v.y;vec3 c=mix(hor,mid,ss(.0,.20,y));c=mix(c,top,ss(.12,.62,y));c=mix(c,low,ss(.0,-.12,y));float m=max(dot(v,g),0.);
     if(star>.01){vec3 s=v*150.,f=floor(s);float h=hash1(f);vec3 o=fract(s)-.5;float tw=.6+.4*sin(uR*(1.+h*3.)+h*90.);c+=vec3(.95,.93,1.)*step(.985,h)*exp(-dot(o,o)*22.)*star*tw*ss(.0,.25,y)*1.4;}
     float e=acos(clamp(dot(v,g),-1.,1.));
     c+=halo*(pw(m,5.)*.26+pw(m,30.)*.42)*sunK;if(moon>.01){float cr=n2(v.xy*52.)*.6+n2(v.xy*120.)*.4;c=mix(c,vec3(1.,.95,.80)*(.88-.20*ss(.42,.62,cr)),ss(.047,.044,e)*moon);c+=vec3(.75,.68,.62)*exp(-max(e-.045,0.)*11.)*.28*moon;}c=mix(c,vec3(1.,.88,.58)*1.06,ss(.050,.046,e)*disc);
     // 秋天的层积云与丝缕卷云
     vec3 q=vec3(v.x,max(y,0.)*2.6,v.z);float t=uR*.004;float n=fb(q*3.1+vec3(t,0.,t*.4)),n1=fb((q+g*.05)*3.1+vec3(t,0.,t*.4));float cv=ss(.52,.60,n-.10*ss(.22,.6,y))*ss(.0,.09,y);float lt=ss(-.05,.09,n-n1+.02);vec3 cc=mix(cSh,cLit,lt*.75+.25*ss(.52,.7,n));c=mix(c,cc,cv*.92);
     float ci=pw(n2(vec2(v.x*3.+v.z*2.+t*3.,y*26.+v.x*6.))*n2(vec2(v.z*5.-v.x*3.,y*9.)),1.4)*ss(.18,.42,y)*1.2;c=mix(c,cLit,clamp(ci,0.,.55)*(1.-cv));
     gl_FragColor=vec4(c,1.);}` })); dome.renderOrder = -100; dome.frustumCulled = false; scene.add(dome);
  // 五层山：越远越淡，近山能看出一团团秋色
  [[560, 74, .86, 1.1, 0], [450, 54, .72, 2.3, 1], [350, 40, .54, 3.7, 2], [255, 27, .33, 5.2, 3], [175, 15, .14, 7.9, 4]].forEach(([R, H, hz, sd, i]) => { const L = 80 + H * 2.2, m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L, 128, 1, true), shaderMat({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { ...S, R: { value: R }, H: { value: H }, hz: { value: hz }, sd: { value: sd }, tr: { value: i > 1 ? (i - 1) / 3 : .0 } }, vertexShader: `varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`, fragmentShader: `varying vec3 w;uniform float R,H,hz,sd,tr,haze,sunK;uniform vec3 hill,hillT,hor,low,halo,glit;${NOISE}
      void main(){vec2 a=nz(w.xz);float r=n2(a*(2.1+sd*.18)+sd*3.)*.62+n2(a*(5.7+sd*.3)+sd*7.)*.27+n2(a*19.+sd)*.11;float top=(r*2.1-.62)*H-11.;vec2 p=vec2(dot(a,vec2(.0,1.))>0.?a.x:-a.x+4.,w.y/R)*R;p=vec2(atan(a.y,a.x)*R,w.y);
       vec2 wp=p+(vec2(n2(p*.37+sd),n2(p*.37+sd+17.))-.5)*1.5;float bump=(n2(p*vec2(.32,.2)+sd)*2.6+n2(p*.9)*1.4+n2(p*2.3)*.8)*tr;float al=ss(-.6,.6,top+bump-w.y);
       float n=n2(wp*vec2(.21,.30)+sd*5.)*.55+n2(wp*.83+sd)*.28+n2(wp*2.1)*.17,n3=n2(wp*vec2(.7,1.1)+3.)*.5+n2(wp*vec2(1.7,2.5))*.3+n2(wp*4.3)*.2;vec3 lf=mix(vec3(.80,.27,.16),vec3(.95,.62,.24),ss(.36,.64,n));lf=mix(lf,vec3(.42,.50,.27),ss(.48,.66,n2(wp*.17+9.)*.65+n2(wp*.9+4.)*.35)*.8);
       vec3 c=mix(hill,lf*hillT,.30+.55*tr)*(.80+.34*ss(.38,.62,n3)+.12*ss(-9.,0.,w.y-top));float up=ss(-30.,-4.,w.y);vec3 fg=mix(low,hor,up);float dn=top-w.y;c=mix(c,fg,clamp(hz+haze*(1.-hz)*.6,0.,1.));c=mix(c,low,ss(-6.-H*.12,-27.,w.y)*.96);float m=max(dot(nz(vec3(w.x,0.,w.z)),nz(vec3(glit.x,0.,glit.z))),0.);c+=halo*pw(m,8.)*.24*sunK*hz;gl_FragColor=vec4(c,al);}` })); m.position.y = L * .5 - 70; m.renderOrder = -90 + i; m.frustumCulled = false; scene.add(m); });
}
