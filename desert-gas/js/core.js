// 共享工具：全局 uniform、防 NaN 函数、噪声贴图、场景光照（霓虹、棚灯、橱窗、车灯）、沙地/岩石/沥青/油漆/木板材质、几何批处理
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const col = s => ({ value: new THREE.Color(s) }), num = v => ({ value: v }), vec = (...a) => ({ value: new THREE.Vector3(...a) });
let seed = 20240607;
export const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const rr = (a, b) => a + (b - a) * rnd(), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- 可平铺噪声贴图：R 云状噪声，G 脊状噪声（泡沫、裂纹），BA 为 R 的梯度 ----------
const noiseTex = (() => {
  const N = 256, lat = {}, L = (f, s) => lat[f + '_' + s] ??= Float32Array.from({ length: f * f }, rnd);
  const vn = (x, y, f, s) => { const g = L(f, s), i = Math.floor(x * f), j = Math.floor(y * f); let u = x * f - i, v = y * f - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => g[((b % f + f) % f) * f + (a % f + f) % f]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  const A = new Float32Array(N * N), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, a = .5; for (const f of [4, 8, 16, 32, 64]) { v += a * vn(x / N, y / N, f, 0); a *= .5; } A[y * N + x] = clamp((v / .969 - .5) * 1.5 + .5); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let r = 0, a = .5; for (const f of [6, 12, 24, 48]) { r += a * (1 - Math.abs(vn(x / N, y / N, f, 1) * 2 - 1)); a *= .5; } const i = (y * N + x) * 4, at = (p, q) => A[((q + N) % N) * N + (p + N) % N];
    d[i] = A[y * N + x] * 255; d[i + 1] = clamp((r / .9375 - .35) * 1.55) * 255; d[i + 2] = clamp((at(x + 1, y) - at(x - 1, y)) * 4 + .5) * 255; d[i + 3] = clamp((at(x, y + 1) - at(x, y - 1)) * 4 + .5) * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();



// ---------- 场地尺寸（单位：米） ----------
export const PI = Math.PI, NL = 9, RZ = 4.0, RW = 2.6; // 公路中线 z、半宽
export const IA = 13.6, IB = 9.8, edge = a => { const c = Math.abs(Math.cos(a)) / IA, s = Math.abs(Math.sin(a)) / IB; return 1 / Math.pow(c ** 3 + s ** 3, 1 / 3) * (1 + .018 * Math.sin(a * 5 + 1) + .014 * Math.sin(a * 11 + 2)); }; // 浮岛外缘（超椭圆）
export const SX = 1.6, SZ = -4.62, DY = .5, CAN = { x: 1.6, z: -1.0, w: 7.6, d: 4.4, y: 3.85 }, WIN = -4.18; // 招牌中心与平面、遮阳棚、店面
/** 地面高度：公路与加油站场地平整，其余是低矮沙丘 */
export const gh = (x, z) => { const d = Math.max(Math.abs(z - RZ) - RW - .1, 0), px = Math.max(Math.abs(x - 1.2) - 5.2, 0), pz = Math.max(Math.abs(z + 2.6) - 5.2, 0), tr = Math.max(Math.hypot((x + 5.6) / 1.7, z + 1.2) - 2.0, 0), k = smooth(0, 2.4, Math.min(d, Math.hypot(px, pz), tr)); return k * (.20 + .24 * Math.sin(x * .55 + z * .32 + 1) + .16 * Math.sin(x * .9 - z * 1.1) + .07 * Math.sin(x * 2.1 + z * 1.7)) + .012; };

// ---------- 全局 uniform（所有材质共用同一份引用） ----------
export const U = {
  uR: num(0), uPx: num(1), uN: { value: noiseTex }, uEH: col('#334'), uET: col('#112'), uEG: col('#210'), uSunD: vec(0, 1, 0), uSunC: vec(0, 0, 0),
  uGas: vec(1, .4, .1), uDin: vec(.1, .9, .9), uCan: vec(1, .95, .8), uWarm: vec(1, .7, .35), uGl: { value: null }, uNe: { value: new Float32Array(10).fill(1) },
  uLp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) }, // 局部灯：位置+半径、颜色×亮度
  uHp: { value: [new THREE.Vector3(0, -99, 0), new THREE.Vector3(0, -99, 0)] }, uHd: vec(-1, 0, 0), uHc: vec(0, 0, 0), // 车头灯：位置、方向、颜色×亮度
};

// ---------- 数值安全：不同显卡驱动（尤其 Windows 的 ANGLE/D3D11）对未定义运算的结果不同 ----------
// nz：零向量不产生 NaN；pw：底数不为负；ss：允许反向边界且不除零；dv：除数不为零；fin：按位判断 NaN/Inf
export const SAFE = /* glsl */`
vec2 nz(vec2 v){return v*inversesqrt(max(dot(v,v),1e-12));}
vec3 nz(vec3 v){return v*inversesqrt(max(dot(v,v),1e-12));}
float pw(float b,float e){return pow(max(b,1e-6),e);}
float ss(float a,float b,float x){float d=b-a;float t=clamp((x-a)/(abs(d)<1e-6?1e-6:d),0.,1.);return t*t*(3.-2.*t);}
float dv(float a,float b){return a/max(b,.001);}
bool badf(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;}
vec4 fin(vec4 c){return vec4(badf(c.r)?0.:clamp(c.r,0.,24.),badf(c.g)?0.:clamp(c.g,0.,24.),badf(c.b)?0.:clamp(c.b,0.,24.),badf(c.a)?0.:clamp(c.a,0.,1.));}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
`;
/** 给自定义着色器注入安全函数，并在出口兜底 */
export const safeShader = p => { const f = p.fragmentShader, i = f.lastIndexOf('}'); return { ...p, vertexShader: SAFE + p.vertexShader, fragmentShader: SAFE + f.slice(0, i) + ' gl_FragColor=fin(gl_FragColor);}' }; };
export const shaderMat = p => new THREE.ShaderMaterial(safeShader(p));
export const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };



const f3 = v => v < 0 ? `(${v.toFixed(4)})` : v.toFixed(4); // 负数带括号，避免出现 --
export const LIGHT = /* glsl */`
uniform vec3 uEH,uET,uEG,uSunD,uSunC,uGas,uDin,uCan,uWarm,uHp[2],uHd,uHc;uniform vec4 uLp[${NL}];uniform vec3 uLc[${NL}];
float bx(float x,float c,float h,float s){return ss(h+s,h-s,abs(x-c))*h/(h+s*.7);}
/** 反射到招牌、棚灯、橱窗的光：把它们当作发光矩形求交，越粗糙、越远就越模糊 */
vec3 neonR(vec3 p,vec3 d,float rf,float ay){vec3 c=vec3(0.);float k=.06+rf*rf*1.1,w=ss(1.,3.,ay),sx=mix(1.,.38,w); // ay>1：路面，光斑沿视线方向拉长，橘与青左右错开
 if(d.z<-.02){float t=(${f3(SZ)}-p.z)/d.z;if(t>0.){vec3 q=p+d*t;float s=.10+k*t*.55;c+=uGas*bx(q.x,${f3(SX)}-1.9*w,1.95-.5*w,s*sx)*bx(q.y,7.30,.80,s*ay)*mix(1.3,2.6,w)+uDin*bx(q.x,${f3(SX)}+2.1*w,2.35-.8*w,s*sx)*bx(q.y,5.48,.42,s*ay)*mix(1.3,3.7,w);}
  t=(${f3(WIN)}-p.z)/d.z;if(t>0.){vec3 q=p+d*t;float s=.08+k*t*.5;c+=uWarm*bx(q.x,.55,1.85,s)*bx(q.y,1.62,.72,s*mix(1.,ay,.3))*mix(.9,.45,ss(1.,4.,ay));}}
 if(d.y>.02&&p.y<${f3(CAN.y)}){float t=(${f3(CAN.y)}-p.y)/d.y;vec3 q=p+d*t;float s=.08+k*t*.6,z=abs(q.z-${f3(CAN.z)});c+=uCan*bx(q.x,${f3(CAN.x)},3.1,s)*bx(z,1.05,.16,s)*mix(.9,.3,ss(1.,4.,ay));}
 return c;}
vec3 envE(vec3 d,float rf){float y=d.y;vec3 c=mix(uEH,uET,ss(-.05,.75,y));c=mix(uEG,c,ss(-.10-rf*.4,.06+rf*.4,y));float g=max(dot(d,nz(uSunD)),0.);return c+uSunC*(pw(g,mix(260.,10.,min(rf*1.6,1.)))*mix(.8,.05,min(rf*1.6,1.)));}
void lamps(vec3 p,vec3 n,vec3 v,float sh,out vec3 df,out vec3 sp){df=sp=vec3(0.);for(int i=0;i<${NL};i++){vec3 l=uLp[i].xyz-p;float d2=dot(l,l),r2=max(uLp[i].w*uLp[i].w,.01),a=1./(1.+7.*d2/r2);a*=ss(1.,.12,d2/r2);vec3 L=nz(l);df+=uLc[i]*a*(.12+.88*max(dot(n,L),0.));sp+=uLc[i]*a*pw(max(dot(n,nz(L+v)),0.),sh);}
 for(int i=0;i<2;i++){vec3 l=uHp[i]-p;float d2=dot(l,l);vec3 L=nz(l);float c=dot(-L,uHd),a=(ss(.86,.985,c)*.55+ss(.955,.997,c))/(1.+d2*.045)*ss(260.,60.,d2);df+=uHc*a*(.10+.90*max(dot(n,L),0.));sp+=uHc*a*pw(max(dot(n,nz(L+v)),0.),sh);}}
float lineAA(float x,float w){float f=abs(fract(x-.5)-.5),a=max(fwidth(x),1e-4);return (1.-ss(w-a,w+a,f))*clamp(w*2./a+.1,0.,1.);}
`;
export const WP = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec2 vQ;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvQ=uv;{vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nvWP=(modelMatrix*w).xyz;}');
const KIND = {
  // 沙地：风纹、色斑、碎石；靠近公路处有车辙压实的痕迹
  sand: `vec2 q=vWP.xz;vec4 n1=texture2D(uN,q*.045),n2=texture2D(uN,q*.31),n3=texture2D(uN,q*1.9);float rp=sin(q.x*5.2+q.y*9.5+n1.r*16.+n2.r*3.5);float fl=ss(.35,.65,n1.g);diffuseColor.rgb*=.74+.42*n1.r+.20*(n2.r-.5)+.24*(n3.r-.5);diffuseColor.rgb*=1.+.10*rp*(1.-fl*.6);float pb=ss(.70,.78,n3.g);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.12,.10),pb*.35);gB=vec2(cos(q.x*5.2+q.y*9.5+n1.r*16.+n2.r*3.5))*vec2(.45,.85)*.16*(1.-fl*.6);`,
  // 岩壁：按高度分层的红色砂岩
  rock: `vec4 n1=texture2D(uN,vWP.xz*.07+vWP.y*.05),n2=texture2D(uN,vec2(vWP.x+vWP.z,vWP.y*2.5)*.21);float s=vWP.y*1.15+n1.r*1.3;float b=texture2D(uN,vec2(.13,s*.23)).r,l=ss(.62,.70,texture2D(uN,vec2(.61,s*.31)).r);diffuseColor.rgb*=.52+.60*b+.46*(n2.r-.35);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.35,1.18,1.0)+.02,l*.6);`,
  // 沥青：骨料颗粒、龟裂、补丁、褪色标线、路肩积沙
  road: `vec2 q=vWP.xz;float z=q.y-${f3(RZ)};vec4 n1=texture2D(uN,q*.06),n2=texture2D(uN,q*.5),n3=texture2D(uN,q*3.1);float v=.70+.50*n1.r+.30*(n3.r-.5);float cr=ss(.80,.90,n2.g)*ss(.45,.6,n1.r);float tar=ss(.955,.985,texture2D(uN,q*vec2(.11,.16)+.37).g);diffuseColor.rgb*=v*(1.-.55*cr);gR=-.10*n1.r-.12*ss(.45,.7,n1.g);diffuseColor.rgb*=1.-.6*tar;gR-=tar*.28;
float w=ss(.30,.55,n2.r*.6+n3.r*.4+.08);float ye=ss(.075,.055,abs(z))*ss(.52,.50,abs(fract(q.x/3.2)-.5)*2.*.92),wh=ss(.06,.045,abs(abs(z)-${f3(RW - .28)}));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.50,.07),ye*w);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.60,.56),wh*w*.9);
float sd=ss(-.05,.85,(abs(z)-${f3(RW - .75)})/.75-(1.-n1.r*.9-n2.r*.55));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.145,.075)*(.8+.4*n3.r),sd);gR+=sd*.5;`,
  // 场地混凝土：伸缩缝、油渍、薄沙
  con: `vec2 q=vWP.xz;vec4 n1=texture2D(uN,q*.10),n2=texture2D(uN,q*.7),n3=texture2D(uN,q*2.7);float j=max(lineAA(q.x/2.15+.2,.009),lineAA(q.y/2.15+.1,.009));diffuseColor.rgb*=.72+.36*n1.r+.18*(n3.r-.5);diffuseColor.rgb*=1.-.5*j;float oil=ss(.60,.75,n1.g*.6+n2.r*.45)*ss(3.6,1.2,abs(q.x-1.6))*ss(2.2,.6,abs(q.y+1.));diffuseColor.rgb*=1.-.55*oil;gR=-.25*oil-.10*n1.r;float sd=ss(.62,.80,n1.r+n2.r*.35);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.16,.09),sd*.45);gR+=sd*.2;`,
  // 油漆金属：褪色、掉漆露锈；o.w 为磨损程度
  paint: `vec4 n1=texture2D(uN,vQ*.31),n2=texture2D(uN,vQ*1.7);float c=ss(1.02-gW*.42,1.08-gW*.42,n1.r*.72+n2.r*.45),st=texture2D(uN,vQ*vec2(1.3,.10)).r;diffuseColor.rgb*=.86+.22*n1.r;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.66,.52),ss(.55,.8,st)*gW*.7);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.26,.095,.035),vec3(.12,.05,.03),n2.r),c);gR=c*.5+(n1.r-.5)*.12;gM=-c*.6;`,
  // 木板墙：横向错缝、木纹、剥落的漆
  wood: `float y=vQ.y/.19,i=floor(y),f=fract(y),of=h11(i*7.3);float g=texture2D(uN,vec2(vQ.x*.12+of*3.,vQ.y*2.6)).r;float e=lineAA(vQ.x/2.4+of,.0022);diffuseColor.rgb*=(.70+.46*g)*(.86+.22*of);diffuseColor.rgb*=mix(.42,1.,ss(0.,.13,f))*(1.-.6*e);float pe=ss(.60,.72,texture2D(uN,vQ*vec2(.22,1.6)+of).r);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.23,.16)*(.6+.7*g),pe*.45);`,
  met: `vec4 n1=texture2D(uN,vQ*.4);diffuseColor.rgb*=.84+.26*n1.r;gR=(n1.r-.5)*.16;`,
  // 招牌面板：霓虹管在漆面上的辉映（R 通道 GAS，G 通道 DINER）
  sign: `vec4 n1=texture2D(uN,vWP.xy*.3);diffuseColor.rgb*=.74+.4*n1.r;`,
};
/** 主材质。kind 见 KIND；o: w 磨损，bump 凹凸，bs 凹凸尺度，refl 反射倍率 */
export function surf(kind, p = {}, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, ...p }), bump = o.bump ?? 0;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = WP(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vQ;uniform sampler2D uN,uGl;float gR,gM;vec2 gB;const float gW=${f3(o.w ?? .5)};${SAFE}${LIGHT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ngR=0.;gM=0.;gB=vec2(0.);{${KIND[kind]}}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gR,.08,1.);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=clamp(metalnessFactor+gM,0.,1.);')
      // 自写凹凸：全程用 nz 防零，不使用内置 bumpMap（其 normalize 在退化像素上可能得到 NaN）
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump ? `{vec2 g=(texture2D(uN,vQ*${f3(o.bs ?? .8)}).ba-.5)+(texture2D(uN,vQ*${f3((o.bs ?? .8) * 3.7)}).ba-.5)*.7;g=g*${f3(bump * 20)}+gB;vec3 t=nz(cross(normal,abs(normal.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(normal,t);vec3 nn=nz(normal-(t*g.x+b*g.y));if(dot(nn,nn)>.5)normal=nn;}` : ''}`)
      .replace('#include <opaque_fragment>', `{vec3 nW=nz((vec4(normal,0.)*viewMatrix).xyz),V=nz(cameraPosition-vWP),R=reflect(-V,nW);float nv=clamp(dot(nW,V),0.,1.),Fr=pw(1.-nv,5.);vec3 df,sp;lamps(vWP,nW,V,mix(90.,14.,roughnessFactor),df,sp);
vec3 f0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor),alb=diffuseColor.rgb*(1.-metalnessFactor*.6);float gl=1.-roughnessFactor;outgoingLight+=alb*df+sp*(f0+.05)*gl*2.2;vec3 F=f0+(1.-f0)*Fr*gl;outgoingLight+=(envE(R,roughnessFactor)*(.25+.75*gl)*${f3(Math.min(o.refl ?? 1, 1.2) * (o.env ?? 1))}+neonR(vWP,R,roughnessFactor,${f3(o.ay ?? 1)})*(.35+.65*gl)*${f3(o.refl ?? 1)})*F;
${kind === 'sign' ? `vec4 g=texture2D(uGl,vec2((vWP.x-${f3(SX)})/6.4+.5,(vWP.y-4.6)/4.2));outgoingLight+=(uGas*g.r+uDin*g.g)*(.10+diffuseColor.rgb*2.2)*ss(-.2,.3,nW.z);` : ''}}
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`);
  }; m.customProgramCacheKey = () => 'surf' + kind + JSON.stringify(o); return m;
}
export const sand = surf('sand', { roughness: 1 }, { bump: .02, bs: .35 }), rock = surf('rock', { roughness: .95 }, { bump: .03, bs: .4 }), asphalt = surf('road', { roughness: .62 }, { bump: .0035, bs: .43, refl: 17, ay: 5, env: .35 }), concrete = surf('con', { roughness: .66 }, { bump: .003, bs: .37, refl: 7, ay: 3, env: .5 }),
  paint = surf('paint', { roughness: .30, metalness: .10 }, { w: .35, refl: 1.6 }), rusty = surf('paint', { roughness: .62, metalness: .2 }, { w: 1.15 }), clean = surf('paint', { roughness: .24, metalness: .05 }, { w: .05, refl: 1.6 }), wood = surf('wood', { roughness: .85 }, { bump: .006 }), chrome = surf('met', { roughness: .16, metalness: .95 }), iron = surf('met', { roughness: .55, metalness: .5 }), dull = surf('met', { roughness: .9 }), panel = surf('sign', { roughness: .35 });
export const glow = (k = 1) => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(k, k, k) });
const _q = new THREE.Quaternion();
export const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));


/** 三角面数组 → 硬边几何 */
export const facets = tris => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3)); g.computeVertexNormals(); return g; };
/** 一串截面（点数相同）放样成硬边外壳，首尾可封口 */
export function loft(rings, cap0 = true, cap1 = true) {
  const t = [], n = rings[0].length; for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < n; j++) { const a = rings[i][j], b = rings[i][(j + 1) % n], c = rings[i + 1][(j + 1) % n], d = rings[i + 1][j]; t.push([a, b, c], [a, c, d]); }
  const cap = (r, f) => { for (let j = 1; j + 1 < n; j++) t.push(f ? [r[0], r[j], r[j + 1]] : [r[0], r[j + 1], r[j]]); }; if (cap0) cap(rings[0], false); if (cap1) cap(rings[rings.length - 1], true);
  let v = 0; for (const [a, b, c] of t) v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); if (cap0 && cap1 && v < 0) for (const q of t) q.reverse(); return facets(t); // 镜像件的绕序会反，按体积符号纠正
}
/** 上下两面加侧边的薄板（机翼、尾翼、甲板切片）：pts 顺序任意但需共面成环 */
export function plate(pts, th) { const u = pts.map(([x, y, z], i) => [x, y + (Array.isArray(th) ? th[i] : th) / 2, z]), d = pts.map(([x, y, z], i) => [x, y - (Array.isArray(th) ? th[i] : th) / 2, z]); return loft([u, d]); }


/** 把大量小零件合并成一个 draw call；保留以米为单位的 uv，贴图密度处处一致 */
export class Batch {
  constructor(base = null) { this.g = []; this.base = base; }
  add(geo, color, m, su = 1, sv = su) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const N = g.attributes.position.count, p = g.attributes.position;
    let uv = g.attributes.uv; if (!uv) { uv = new THREE.BufferAttribute(new Float32Array(N * 2), 2); for (let i = 0; i < N; i++) uv.setXY(i, p.getX(i) + p.getZ(i) * .7, p.getY(i) + p.getZ(i) * .5); g.setAttribute('uv', uv); } else { const ox = rnd() * 4, oy = rnd() * 4; for (let i = 0; i < N; i++) uv.setXY(i, uv.getX(i) * su + ox, uv.getY(i) * sv + oy); }
    if (m) g.applyMatrix4(m); if (this.base) g.applyMatrix4(this.base); const n = g.attributes.normal, c = new THREE.Color(color), a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 1e-4)) n.setXYZ(i, 0, 1, 0); c.toArray(a, i * 3); } // 退化三角面兜底
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this;
  }
  box(w, h, d, x, y, z, c, rx, ry, rz) { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, D = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < 24; i++) { const [a, b] = D[i >> 2]; u.setXY(i, u.getX(i) * a, u.getY(i) * b); } return this.add(g, c, mat4(x, y, z, rx, ry, rz)); }
  cyl(r0, r1, h, x, y, z, c, seg = 10, rx, ry, rz, open = false) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg, 1, open), c, mat4(x, y, z, rx, ry, rz), Math.PI * 2 * Math.max(r0, r1), h); }
  sph(r, x, y, z, c, seg = 12, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)), c, mat4(x, y, z, 0, 0, 0, sx, sy, sz), 6 * r, 3 * r); }
  tor(R, r, x, y, z, c, rx, ry, rz, s = 6, t = 28) { return this.add(new THREE.TorusGeometry(R, r, s, t), c, mat4(x, y, z, rx, ry, rz), 6 * R, 6 * r); }
  rod(a, b, r, c, seg = 5, r2 = r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); if (L < 1e-5) return this; _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return this.add(new THREE.CylinderGeometry(r2, r, L, seg), c, new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), _q, new THREE.Vector3(1, 1, 1)), 6.28 * r, L); }
  /** 临时换一个本地坐标系 */
  at(m, f) { const b = this.base; this.base = b ? b.clone().multiply(m) : m; f(this); this.base = b; return this; }
  /** 沿一串点的软管/线缆 */
  tube(pts, r, c, n = 24, s = 6) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, s), c, null, 4, 1); }
  build(mat = paint, cast = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); this.g = []; m.castShadow = cast; m.receiveShadow = true; return m; }
}

// ---------- 画布贴图 ----------
export const textTex = []; // 字体加载后需要重绘的贴图
export function canvasTex(w, h, draw, text = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.redraw = () => { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; }; if (text) textTex.push(t); return t;
}
