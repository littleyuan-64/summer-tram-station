// 暴风雨海面：六组 Gerstner 波叠加，浪尖泡沫、风吹沫带、舰体两侧白浪与尾流
import * as THREE from 'three';
import { U, ENVG, shaderMat } from './core.js';
export const SEA = -8.6, SPEED = 5.5, uT = { value: 0 }, SC = { deep: { value: new THREE.Color('#04090f') }, sub: { value: new THREE.Color('#0d3a40') }, foam: { value: new THREE.Color('#9fb2bf') } };
const W = [[.25, 1, 1.30, 36], [-.5, .9, .78, 22], [.8, .6, .50, 14], [-.9, .35, .30, 9], [.35, -.9, .17, 6], [.95, -.2, .10, 4]].map(([x, z, a, l]) => { const q = Math.hypot(x, z), k = 2 * Math.PI / l; return [x / q, z / q, a, k, Math.sqrt(9.8 * k) * .72]; });
/** 舰体水线半宽，着色器与 CPU 用同一公式 */
export const hullW = z => z > 20 ? 0 : 8.3 * Math.max(0, 1 - Math.pow(Math.max(0, (2 - z) / 25.5), 2.3));
export const waveY = (x, z, t = uT.value) => { let y = 0; const zz = z - SPEED * t; for (const [dx, dz, a, k, w] of W) y += a * Math.sin(k * (dx * x + dz * zz) - w * t); return SEA + y * U.uSea.value; };
export function buildSea(world, low) {
  const A = low ? 160 : 240, r = [0]; for (let q = .8; q < 58; q += low ? .75 : .52) r.push(q); for (let q = 58; q < 560; q *= 1.055) r.push(q);
  const p = [], ix = []; for (const q of r) for (let i = 0; i < A; i++) { const a = i / A * Math.PI * 2; p.push(Math.cos(a) * q, 0, Math.sin(a) * q); } for (let j = 0; j + 1 < r.length; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A; ix.push(a, b, b + A, a, b + A, a + A); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, shaderMat({ side: THREE.DoubleSide, uniforms: { ...U, uT, ...SC }, vertexShader: `uniform float uT,uSea;varying vec3 vP,vN;varying float vH,vJ;varying vec2 vQ;
    void main(){vec3 p=position;float r=length(p.xz);vec2 q=vec2(p.x,p.z-${SPEED.toFixed(1)}*uT);vec3 o=vec3(0.);vec2 s=vec2(0.);float j=0.;float far=1.-ss(90.,330.,r)*.85,mid=1.-ss(45.,130.,r);
     ${W.map(([x, z, a, k, w], i) => `{float am=${a.toFixed(3)}*uSea*${i > 2 ? 'mid' : 'far'},f=${k.toFixed(5)}*dot(vec2(${x.toFixed(4)},${z.toFixed(4)}),q)-${w.toFixed(4)}*uT,c=cos(f),n=sin(f);o.y+=am*n;o.xz+=vec2(${x.toFixed(4)},${z.toFixed(4)})*am*.72*c;s+=vec2(${x.toFixed(4)},${z.toFixed(4)})*am*${k.toFixed(5)}*c;j+=am*${k.toFixed(5)}*n;}`).join('\n')}
     float hw=8.3*max(0.,1.-pw(max(0.,(2.-p.z)/25.5),2.3))*step(p.z,19.6);float in_=ss(1.,-2.5,abs(p.x)-hw)*step(.01,hw);o*=1.-in_*.9;o.y*=1.-.62*ss(15.,9.,abs(p.x))*ss(13.,19.,p.z)*ss(48.,25.,p.z);p+=o;p.y-=in_*1.5;
     vH=o.y;vJ=j;vQ=q;vN=vec3(-s.x,1.,-s.y);p.y+=${SEA.toFixed(1)};vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vP,vN;varying float vH,vJ;varying vec2 vQ;uniform sampler2D uN;uniform float uR,uSea,uT,uRain;uniform vec3 deep,sub,foam;${ENVG}
    void main(){vec3 V=cameraPosition-vP;float D=length(V);V=nz(V);float nr=1./(1.+D*.012);
     vec4 a=texture2D(uN,vQ*.045+vec2(uT*.02,-uT*.03)),b=texture2D(uN,vQ*.17+vec2(-uT*.05,uT*.02)),c=texture2D(uN,vQ*.61+uT*.06);
     vec2 dn=(a.ba-.5)*1.5+(b.ba-.5)*1.25*nr+(c.ba-.5)*.8*nr;vec3 N=nz(vN+vec3(dn.x,0.,dn.y)*(.35+.75*min(uSea,1.3)));if(dot(N,V)<0.)N=nz(N-V*dot(N,V)*1.02);
     float nv=max(dot(N,V),0.),F=.02+.80*pw(1.-nv,5.);
     float crest=ss(-.6,2.6,vH);vec3 body=mix(deep,sub,crest*(.35+.65*ss(.0,.8,1.-nv))*.9);float bl=max(dot(-V,nz(uGlowD)),0.);body+=sub*uGlowC*crest*pw(bl,2.)*.8;
     vec3 R=reflect(-V,N);R.y=abs(R.y);R=nz(R);vec3 col=mix(body,skyR(R),F);
     float gs=max(dot(R,nz(uGlowD)),0.);col+=uGlowC*(pw(gs,60.)*1.4+pw(gs,500.)*4.)*ss(.0,.25,uGlowC.r);col+=uSunC*pw(max(dot(R,nz(uSunD)),0.),90.)*.30;
     // 泡沫：浪尖破碎 + 顺风沫带 + 舰体白浪 + 尾流
     float lace=texture2D(uN,vQ*.105+dn*.05).g,fine=texture2D(uN,vQ*.33-dn*.04).g,wd=texture2D(uN,vec2(vQ.x*.19+vQ.y*.05,vQ.y*.021)+dn*.02).r;
     float f=ss(.20,.62,vJ*.95+vH*.05+(a.r-.5)*.9)*ss(.30,.75,lace*.7+fine*.45)*ss(.18,.75,uSea);f+=ss(.56,.74,wd)*ss(.45,.9,fine)*.42*ss(.35,1.,uSea);
     float hw=8.3*max(0.,1.-pw(max(0.,(2.-vP.z)/25.5),2.3)),z1=step(vP.z,20.),d=vP.z<-23.5?length(vec2(vP.x,vP.z+23.5)):abs(vP.x)-hw;float pul=.75+.5*texture2D(uN,vec2(vP.z*.03-uT*.12,.3)).r;
     float k=z1*ss(5.2*pul,.0,d)*ss(-31.,-24.,vP.z);k=max(k,(1.-z1)*ss(10.5+(vP.z-20.)*.10,5.,abs(vP.x))*exp(-max(vP.z-20.,0.)*.022));float hl=ss(1.12-k*1.05,1.42-k*.72,lace*.55+fine*.5+a.r*.35);f=max(f,hl*(.45+.55*min(uSea+.25,1.)));f=clamp(f,0.,1.);
     vec3 df,sp;lamps(vP,N,V,34.,df,sp);vec3 amb=uSkyH*.95+uSkyT*.5+uSunC*max(dot(N,nz(uSunD)),0.)*.34+uGlowC*pw(max(dot(nz(uGlowD),nz(N+vec3(0.,-.2,0.))),0.),1.)*.18+COLD*uFlash.w*.75;
     col=mix(col,foam*amb*1.5+foam*df,f*.90);col+=sp*.55*(1.-f)+deep*df*.8;
     col+=COLD*uFlash.w*(.03+.22*pw(max(dot(R,nz(uFlash.xyz)),0.),5.))*(1.-f);
     gl_FragColor=vec4(haze(col,vP),1.);}` })); m.frustumCulled = false; world.add(m); return m;
}
