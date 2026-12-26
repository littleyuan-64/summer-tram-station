// 地球、大气与星空：逐像素射线求交，边缘绝对平滑；地表与云图开机时在 GPU 上生成一次
import * as THREE from 'three';
import { U, SAFE, ALT, DIP, ADD, shaderMat, rnd } from './core.js';

const num = v => ({ value: v }), col = s => ({ value: new THREE.Color(s) });
export const E = { uE: { value: null }, uRot: num(.70), uCl: num(.50), uGain: num(1), uCity: num(0), uAir: num(0), uTwi: num(1), uSunG: num(1), uVis: num(1), uStar: num(1), uAtm: num(1), uAur: num(0), uR: U.uR, uMoon: { value: new THREE.Vector3(.385, -.165, -.908).normalize() }, uM0: { value: new THREE.Vector3(0, 1, 0) }, uM1: { value: new THREE.Vector3(0, 1, 0) }, uMI: num(0) };
const BAND = new THREE.Vector3(.36, -.70, .62).normalize(); // 银河平面的法线

// ---------- 地表图：R 高程，G 干湿，B 城市密度，A 云量。覆盖航迹两侧 ±40°，经度方向每 120° 无缝循环 ----------
const BAKE = `precision highp float;precision highp int;varying vec2 v;${SAFE}
float hsh(ivec2 p,int s){uint h=uint(p.x)*374761393u+uint(p.y)*668265263u+uint(s)*2246822519u;h=(h^(h>>13))*1274126177u;h^=h>>16;return float(h&0xffffffu)/16777215.;}
float vn(vec2 p,int per,int s){vec2 f=floor(p),u=p-f;ivec2 i=ivec2(f);u=u*u*u*(u*(u*6.-15.)+10.);int x0=((i.x%per)+per)%per,x1=(x0+1)%per;return mix(mix(hsh(ivec2(x0,i.y),s),hsh(ivec2(x1,i.y),s),u.x),mix(hsh(ivec2(x0,i.y+1),s),hsh(ivec2(x1,i.y+1),s),u.x),u.y);}
float fb(vec2 u,int f0,int s){float a=.5,r=0.;int f=f0;for(int i=0;i<8;i++){r+=a*vn(u*vec2(float(f),float(f)*.667)+float(i)*vec2(0.,17.3),f,s+i);a*=.5;f*=2;}return r;}
float rg(vec2 u,int f0,int s){float a=.5,r=0.;int f=f0;for(int i=0;i<6;i++){r+=a*(1.-abs(2.*vn(u*vec2(float(f),float(f)*.667)+float(i)*vec2(0.,11.7),f,s+i)-1.));a*=.52;f*=2;}return r;}
vec2 swirl(vec2 u,vec2 c,float R,float k){vec2 d=u-c;d.x-=floor(d.x+.5);d*=vec2(1.5,1.);float r=length(d),a=k*exp(-r/R);float s=sin(a),o=cos(a);d=mat2(o,s,-s,o)*d;return vec2(d.x/1.5+c.x,d.y+c.y);}
void main(){vec2 u=v;
 vec2 w=vec2(fb(u,5,11),fb(u,5,31))-.5;float h=fb(u+w*.16,4,3)*.72+rg(u+w*.05,9,57)*.22+.03;h=(h-.5)*2.1+.44;
 float m=fb(u+w*.1,6,71);m=clamp((m-.5)*2.4+.5,0.,1.);
 float c0=pw(fb(u+w*.05,14,91),2.2)*2.6*ss(.50,.53,h)*ss(.86,.60,h)*ss(.15,.5,m),web=pw(rg(u,28,103),7.);float city=clamp(c0*(.25+web*2.4)-.18,0.,1.);
 vec2 q=u;q=swirl(q,vec2(.20,.34),.055,7.);q=swirl(q,vec2(.62,.70),.075,-6.);q=swirl(q,vec2(.86,.28),.045,6.5);
 vec2 z=vec2(fb(q,4,131),fb(q,4,151))-.5;float a=fb(q*vec2(1.,1.)+z*.26,6,171),b=rg(q+z*.14,8,191),st=fb(q+z*.08,22,211);
 float c=a*.80+b*.34+(st-.5)*.30-.20;c=(c-.5)*2.0+.48;
 gl_FragColor=vec4(clamp(h,0.,1.),m,city,clamp(c,0.,1.));}`;
export async function bakeEarth(renderer, low, tick) {
  const W = window.__tex || (low || renderer.capabilities.maxTextureSize < 4096 ? 2048 : 4096), H = W / 2, rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const s = new THREE.Scene(), cam = new THREE.Camera(), m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: BAKE, depthTest: false, depthWrite: false }), g = new THREE.PlaneGeometry(2, 2), q = new THREE.Mesh(g, m); q.frustumCulled = false; s.add(q); rt.scissorTest = true; const n = 16, au = renderer.autoClear; renderer.autoClear = false;
  for (let i = 0; i < n; i++) { rt.scissor.set(0, H * i / n, W, H / n); if (i === n - 1) rt.texture.generateMipmaps = true; renderer.setRenderTarget(rt); renderer.render(s, cam); renderer.setRenderTarget(null); if (i % 2) await tick(i / n); } // 分条绘制，避免单次绘制过久触发显卡超时
  renderer.autoClear = au; g.dispose(); m.dispose(); E.uE.value = rt.texture;
}

const SKY = `varying vec3 vD;uniform sampler2D uE,uN;uniform vec3 uSun,uMoon,uM0,uM1;uniform float uAur,uR,uMI,uStar;uniform float uRot,uCl,uGain,uCity,uAir,uTwi,uSunG,uVis,uAtm;
const float OY=${(1 + ALT).toFixed(4)},HS=.0052;const vec3 BLUE=vec3(.16,.47,1.);
// 大气辉光：a 为视线离地高度，s 为该处太阳高度的正弦，f 为视线与太阳方向的接近程度。所有指数都做了截断
vec3 atmo(float a,float s,float f){a=max(a,0.);float d1=exp(-min(a/HS,40.)),d2=exp(-min(a/(HS*2.6),40.)),lit=ss(-.30,.22,s),low=exp(-min(pw(abs(s)/.16,2.),30.));
 vec3 c=(BLUE*d1*1.05+vec3(.05,.20,.80)*d2*.55+vec3(.55,.75,1.)*d1*d1*.55)*lit;
 float fw=pw(f,26.),fn=pw(f,190.);c*=1.+low*fw*1.6;
 vec3 warm=mix(vec3(1.,.20,.03),vec3(1.,.74,.34),ss(0.,1.7,a/HS))*exp(-min(pw(a/(HS*1.35),2.),30.));
 c=mix(c,warm*2.4,clamp(low*(fw*.75+fn*.4),0.,.92)*exp(-min(a/(HS*2.2),30.))*uTwi);c+=(vec3(1.,.62,.26)*d1*3.2+vec3(.30,.62,1.)*d2*.9)*fn*low*uTwi;return c*uAtm;}
// 极光：视线方位角在途中不变，所以每道帘幕（到星下点的角距 th 随方位起伏）与视线只有一个交点，可直接解出，不必步进
vec3 aurora(vec3 d,float tg){float h=length(d.xz);if(h<.05||d.y>.12)return vec3(0.);float az=atan(d.x,-d.z)*.1591549;vec3 c=vec3(0.);float T=uR*.0016;
 for(int i=0;i<6;i++){float k=float(i),w0=textureLod(uN,vec2(az*2.+T+k*.173,k*.31+.07),1.).r-.5,w1=textureLod(uN,vec2(az*7.-T*2.6+k*.11,k*.23+.4+T),0.).r-.5,th=.285+k*.046+w0*.11+w1*.034;
  float sn=sin(th),cs=cos(th),den=h*cs-d.y*sn;if(den<.004)continue;float t=OY*sn/den;if(t>tg)continue;float a=t*h/max(sn,.01)-1.;if(a<.006||a>.16)continue;
  float w2=textureLod(uN,vec2((az+.004)*7.-T*2.6+k*.11,k*.23+.4+T),0.).r-.5,fold=clamp(.7+abs(w2-w1)*5.,.7,2.2); // 帘幕转折处沿视线更厚，更亮
  float ray=textureLod(uN,vec2(az*46.+w1*.6+T*3.,k*.37+T*2.),0.).r,fine=textureLod(uN,vec2(az*150.+w1,k*.71-T*4.),0.).r,on=ss(.40,.66,textureLod(uN,vec2(az*3.-T*1.7+k*.29,k*.41+.6),1.).r+.05*sin(uR*.21+k*2.));
  float H=.010+.034*ray*ray+.010*fine,z=a-.013,v=ss(-.0022,.0015,z)*exp(-min(max(z,0.)/H,30.))*(.25+1.1*ray*ray+.55*fine*fine);
  vec3 q=mix(vec3(.10,1.,.42),vec3(.22,.75,.95),ss(.006,.028,z));q=mix(q,vec3(.62,.22,1.),ss(.018,.060,z));q+=vec3(1.,.16,.45)*ss(.003,-.002,z)*.8;c+=q*v*on*fold*(1.15-k*.10);}
 return c;}
// 月亮：按太阳方向算出月相，边缘用 fwidth 抗锯齿
vec4 moon(vec3 d,vec3 S){const float R=.026;vec3 M=nz(uMoon),X=nz(cross(M,vec3(0.,1.,.001))),Y=cross(X,M);vec2 p=vec2(dot(d,X),dot(d,Y))/R;float r=length(p);if(dot(d,M)<.9||r>8.)return vec4(0.);float w=max(fwidth(r),.01),z=sqrt(max(1.-r*r,0.));vec3 n=X*p.x+Y*p.y-M*z;float l=ss(-.05,.35,dot(n,S)),m=texture2D(uN,p*.13+.31).r,cr=texture2D(uN,p*.33+.7).g;
 vec3 c=vec3(1.,.96,.88)*(.62+.62*ss(.36,.62,m)+.18*(cr-.5))*(l+.012);float k=1.-ss(1.-w,1.+w*.5,r);return vec4(c*k+vec3(.55,.68,1.)*.05*(.5-.5*dot(M,S))*exp(-min(max(r-1.,0.)*1.1,30.))*(1.-k),k);}
void main(){vec3 d=nz(vD),S=nz(uSun);float b=OY*d.y,p2=max(OY*OY-b*b,0.),p=sqrt(p2),pw_=max(fwidth(p),1e-6),down=step(b,0.);
 float cover=down*(1.-ss(-pw_,pw_,p-1.)),disc=max(1.-p2,0.),mu=sqrt(disc);vec3 hit=vec3(0.,OY,0.)+d*(p2<1.?-b-mu:-b);vec3 n=nz(hit);
 float s=dot(n,S),f=clamp(dot(d,S),0.,1.);
 // ---- 地表 ----
 float lon=atan(n.z,max(n.y,1e-3)),lat=asin(clamp(n.x,-.999,.999));vec2 uv=vec2(lon*.4774648+uRot,lat*.7161972+.5),uc=vec2(uv.x-uRot+uCl,uv.y);
 vec3 eU=nz(vec3(0.,-n.z,n.y)),eV=nz(cross(eU,n));eV*=eV.x<0.?-1.:1.;vec2 sd=vec2(dot(S,eU)*.4774648,dot(S,eV)*.7161972);
 vec4 e=texture2D(uE,uv);vec2 g=vec2(uv.x*36.,uv.y*24.);vec4 d1=texture2D(uN,g),d2=texture2D(uN,g.yx*vec2(3.,3.)+.37);
 float h=e.r+(d1.r-.5)*.05+(d2.r-.5)*.030,land=ss(.497,.506,h);
 vec3 sea=mix(vec3(.006,.026,.075),vec3(.012,.070,.135),ss(.25,.48,h));sea=mix(sea,vec3(.03,.19,.22),ss(.462,.497,h)*.75);
 float dry=clamp(1.-e.g+(d1.g-.5)*.35,0.,1.);vec3 gr=mix(vec3(.030,.060,.022),vec3(.105,.098,.040),ss(.25,.55,dry));gr=mix(gr,vec3(.25,.170,.090),ss(.58,.86,dry));gr=mix(gr,vec3(.17,.125,.085),ss(.60,.76,h));gr*=.70+.6*d2.r+.35*(d1.g-.5);gr=mix(gr,vec3(.75,.78,.82),ss(.80,.88,h+(d2.g-.5)*.1));
 // ---- 云：低频云图 + 两级细节侵蚀，朝太阳方向偏移采样得到云体明暗与地面投影 ----
 vec2 gc=vec2(uc.x*30.,uc.y*20.);vec4 k1=texture2D(uN,gc+.21),k2=texture2D(uN,vec2(uc.x*96.,uc.y*64.)+.63),k3=texture2D(uN,vec2(uc.x*261.,uc.y*174.)+.11);float dt=(k1.r-.5)*.30+(k2.r-.5)*.17+(k1.g-.5)*.12+(k3.g-.5)*.10;
 float c0=texture2D(uE,uc).a,c1=texture2D(uE,uc+sd*.012).a,c=c0+dt,cl=ss(.58,.92,c),thin=ss(.44,.70,c)*.16;cl=clamp(cl+thin*(1.-cl),0.,1.);
 float sh=ss(.59,.92,texture2D(uE,uc+sd*.008).a+dt),relief=clamp(.80+(c0-c1)*3.4+(dot(k1.ba-.5,nz(sd+1e-5))*-.55+dot(k2.ba-.5,nz(sd+1e-5))*-.40)*(1.-.6*abs(s)),.30,1.35);
 vec3 sunT=mix(vec3(1.,.36,.10),mix(vec3(1.,.72,.45),vec3(1.,.97,.92),ss(.12,.45,s)),ss(-.02,.16,s));float day=ss(-.05,.42,s);
 vec3 alb=mix(sea,gr,land);vec3 cg=alb*(1.-.62*sh)*day*sunT*2.6;
 vec3 hv=nz(S-d);float nh=max(dot(n,hv),0.),wet=(1.-land)*(1.-cl);cg+=sunT*day*wet*(pw(nh,420.)*2.2+pw(nh,46.)*.20)*(1.-.6*sh)*(.75+.5*d1.r); // 海面反光
 cg=mix(cg,vec3(.90,.94,1.)*relief*day*sunT*1.45,cl);
 float tw=ss(-.42,.02,s)*(1.-day);cg+=(alb*.7+vec3(.35,.45,.6)*cl*.09*relief+.004)*vec3(.16,.36,.85)*tw*uTwi; // 晨昏蓝光
 cg+=(alb*.05+cl*.010*relief)*vec3(.26,.48,1.)*uAir*3.4; // 月光
 vec2 lq=vec2(uv.x*3000.,uv.y*2000.),li=floor(lq),lf=fract(lq)-.5;float hs=h11(dot(li,vec2(1.,61.7))),px=max(fwidth(lq.y),fwidth(lq.x)),web=pw(texture2D(uN,vec2(uv.x*54.,uv.y*36.)).g,2.5),dn=e.b*(.12+2.4*web),pt=step(1.-clamp(dn*.9,0.,.75),hs)*ss(.42,.10,length(lf))*3.2,ci=mix(pt*(.4+hs),dn*.55,ss(.35,1.4,px))+pw(e.b,4.)*web*.5;cg+=vec3(1.,.56,.20)*ci*ss(.06,-.14,s)*(1.-cl*.82)*uCity*(.75+.5*d1.g);

 if(uAir>.05){vec2 lg=vec2(uc.x*54.,uc.y*36.),lc=floor(lg),lp=fract(lg)-.5;float id=h11(dot(lc,vec2(7.,151.))),tk=uR*.55+id*9.,on=step(.90,h11(id*517.+floor(tk)*3.7)),ft=fract(tk),fl=exp(-min(ft*9.,30.))*(.55+.45*sin(ft*90.))+.8*exp(-min(abs(ft-.22)*40.,30.));vec2 lo=vec2(h11(id*91.),h11(id*37.))*.5-.25;cg+=vec3(.62,.72,1.)*on*max(fl,0.)*exp(-min(dot(lp-lo,lp-lo)*26.,30.))*ss(.5,.35,max(abs(lp.x),abs(lp.y)))*ss(.50,.74,c)*(.35+1.3*relief)*1.7*uAir*ss(.0,-.12,s);} // 云层里的闪电
 cg+=vec3(.10,.85,.42)*uAur*(.003+cl*.030*relief)*ss(.80,.98,n.y)*ss(.0,-.10,s); // 极光映在云顶
 cg*=uGain;
 // ---- 大气 ----
 float fr=clamp(1.-mu,0.,1.),am=clamp(.045+.24*pw(fr,3.)+.72*pw(fr,11.),0.,1.);vec3 at=atmo(0.,s,f);vec3 gnd=cg*(1.-am)+at*am; // 菲涅尔项：mu 截断到 [0,1]，pw 底数不为零
 float a=max(p-1.,0.)+(1.-down);vec3 spc=atmo(a,s,f);
 float ag=exp(-min(pw(abs(a-.0150)/.0017,2.),30.))+.45*exp(-min(a/.007,30.));spc+=vec3(.40,.60,.50)*.034*ag*uAir;
 // ---- 银河、月亮、极光、流星 ----
 vec3 G=vec3(${BAND.toArray().map(v => v.toFixed(5)).join()}),gx=nz(cross(G,vec3(0.,1.,0.))),gy=cross(G,gx);float gb=dot(d,G);if(uStar>.05&&abs(gb)<.5&&cover<1.){vec2 q=vec2(atan(dot(d,gy),dot(d,gx)+1e-5)*.1591549,gb*.24);float n1=textureLod(uN,q*vec2(3.,3.)+.2,0.).r,n2=textureLod(uN,q*vec2(11.,11.)+.6,0.).r,n3=textureLod(uN,q*vec2(31.,31.),0.).r,bd=exp(-min(pw(abs(gb)/(.09+.10*n1),2.),30.)),dust=ss(.44,.66,n2*.6+n3*.25+n1*.25)*exp(-min(pw(abs(gb+.02)/.075,2.),30.));spc+=mix(vec3(.30,.40,.72),vec3(.85,.66,.55),bd*n1)*bd*(.10+1.7*n1*n2+.35*n3*n2)*(1.-.88*dust)*.105*uStar*uStar*uStar*ss(.004,.05,a+max(d.y+${DIP.toFixed(4)},0.));}
 vec4 mn=moon(d,S);spc+=mn.rgb*exp(-exp(-min(a/HS,30.))*vec3(.4,.9,1.8))*(.35+.65*(1.-uVis*.6));
 // ---- 太阳：日盘穿过大气会变红，外加相机眩光 ----
 vec3 rd=d-S;float r=length(rd);vec3 T=nz(cross(S,vec3(0.,1.,.001))),B=cross(T,S);float x=dot(rd,T),y=dot(rd,B),dens=exp(-min(a/HS,40.));
 spc+=vec3(1.,.93,.80)*ss(.0098,.0080,r)*22.*exp(-dens*vec3(.25,.9,2.4)*1.6)*uSunG;
 vec3 col=mix(spc,gnd,cover);if(uAur>.01)col+=aurora(d,p2<1.&&b<0.?-b-mu:99.)*uAur*.62;
 if(uMI>.01){vec3 mv=uM1-uM0;float mk=clamp(dot(d-uM0,mv)/max(dot(mv,mv),1e-6),0.,1.),mr=length(d-uM0-mv*mk);col+=mix(vec3(.45,1.,.75),vec3(1.,.95,.85),mk)*(exp(-min(mr/(.0004+.0011*mk),30.))*3.5+exp(-min(mr/.006,30.))*.25)*mk*mk*uMI;}
 float an=atan(y,x+(abs(x)<1e-6?1e-6:0.)),ray=pw(abs(cos(an*3.+.35)),90.)*.9+pw(abs(cos(an*7.+1.1)),40.)*.25,fall=1./(1.+pw(r/.018,2.));
 vec3 gl=vec3(1.,.72,.36)*fall*1.6+vec3(1.,.60,.24)*.10/(1.+pw(r/.09,2.))+vec3(.20,.45,1.)*.085/(1.+pw(r/.30,2.));gl+=mix(vec3(1.,.82,.55),vec3(.35,.62,1.),ss(.03,.30,r))*ray*.075/(.02+r)*exp(-min(r*5.5,30.))*.30;gl+=vec3(.30,.55,1.)*exp(-min(abs(y)/.0022,30.))*exp(-min(abs(x)*4.5,30.))*.40;
 col+=gl*uVis*uSunG*ss(.2,.8,dot(d,S));gl_FragColor=vec4(col,1.);}`;

export function buildSky(scene, low) {
  const m = shaderMat({ uniforms: { ...E, uN: U.uN, uSun: U.uSun, uPI: { value: new THREE.Matrix4() }, uCW: { value: new THREE.Matrix4() } }, vertexShader: 'varying vec3 vD;uniform mat4 uPI,uCW;void main(){vec4 q=uPI*vec4(position.xy,1.,1.);vD=(uCW*vec4(q.xyz/(abs(q.w)<1e-6?1e-6:q.w),0.)).xyz;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: SKY, depthWrite: false });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const sky = new THREE.Mesh(g, m); sky.frustumCulled = false; sky.renderOrder = 50; // 最后画不透明背景，被舱体遮住的像素不重复计算
  sky.onBeforeRender = (r, s, c) => { m.uniforms.uPI.value.copy(c.projectionMatrixInverse); m.uniforms.uCW.value.copy(c.matrixWorld); }; scene.add(sky);
  // 星空：越暗的星越多，另有一条稀薄的银河
  const N = low ? 3200 : 6500, P = [], C = [], c = new THREE.Color(), ax = BAND, v = new THREE.Vector3(); for (let i = 0; i < N; i++) { do v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < .01); v.normalize(); const mw = i > N * .40; if (mw) v.addScaledVector(ax, -v.dot(ax) * (1 - rnd() * .22)).normalize(); P.push(v.x, v.y, v.z); const b = mw ? .05 + .20 * rnd() ** 3 : .07 + .93 * rnd() ** 9; c.setHSL(rnd() < .3 ? .08 : .6, rnd() * .5, .82); C.push(c.r, c.g, c.b, b); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4));
  const st = new THREE.Points(sg, shaderMat({ ...ADD, uniforms: { uPx: U.uPx, uStar: E.uStar, uMoon: E.uMoon }, vertexShader: `attribute vec4 aC;varying vec3 vC;uniform vec3 uMoon;uniform float uPx,uStar;void main(){vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=vec4(q.xy,q.w*.999999,q.w);float vis=ss(-.012,.045,position.y+${DIP.toFixed(4)});gl_PointSize=clamp(uPx*(.0026+.0050*aC.w),1.5,7.);vC=aC.rgb*aC.w*vis*uStar*2.4;if(vis<=0.||dot(position,uMoon)>.9996)gl_Position=vec4(2.,2.,2.,1.);}`, fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*pw(clamp(1.-r,0.,1.),1.6),1.);}' })); st.frustumCulled = false; st.renderOrder = 51; scene.add(st);
}
