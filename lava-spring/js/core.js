// 共享工具：全局 uniform、防 NaN 函数、噪声贴图、地形函数、冷暖双光源、玄武岩/冰雪/木材质、几何批处理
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




// ---------- 地形：左侧玄武岩裂谷，右侧冰川与温泉（单位：米） ----------
export const PI = Math.PI, NL = 12, IA = 12.6, IB = 9.8, edge = a => { const c = Math.abs(Math.cos(a)) / IA, s = Math.abs(Math.sin(a)) / IB; return 1 / Math.pow(c ** 2.5 + s ** 2.5, 1 / 2.5) * (1 + .022 * Math.sin(a * 5 + 1) + .016 * Math.sin(a * 11 + 2)); };
export const kEdge = (x, z) => Math.hypot(x, z) / edge(Math.atan2(z, x));
/** 熔岩河中线：从崖顶裂口跌下，蜿蜒穿过裂谷，在岛边坠落 */
export const RIV = new THREE.CatmullRomCurve3([[-7.9, 4.5, -6.7], [-7.5, 3.9, -5.7], [-7.0, 1.15, -4.7], [-6.0, .62, -3.2], [-4.5, .50, -1.6], [-4.7, .40, .3], [-6.1, .32, 2.0], [-6.0, .25, 3.9], [-4.6, .18, 5.6], [-4.3, .10, 7.4], [-4.3, -.10, 8.9], [-4.35, -.9, 9.75], [-4.35, -3.2, 10.0], [-4.35, -6.6, 10.05]].map(p => new THREE.Vector3(...p)), false, 'centripetal');
export const RS = (() => { const n = 260, L = RIV.getLength(), o = []; for (let i = 0; i <= n; i++) { const t = i / n, p = RIV.getPointAt(t), d = RIV.getTangentAt(t); o.push({ p, d, s: t * L, w: (.86 + .20 * Math.sin(t * 17) + .10 * Math.sin(t * 41 + 1)) * (1 - .34 * smooth(.76, .95, t)) * (.62 + .38 * smooth(.02, .22, t)) }); } return o; })();
/** 到熔岩河岸的水平距离（岸内为负）与该处液面高度 */
export const riv = (x, z) => { let b = 1e9, q = RS[0]; for (const r of RS) { if (r.p.y < -.5) break; const d = Math.hypot(x - r.p.x, z - r.p.z); if (d - r.w < b) { b = d - r.w; q = r; } } return { d: b, y: q.p.y, s: q.s }; };
export const bnd = z => -1.0 + .75 * Math.sin(z * .45 + .6) + .3 * Math.sin(z * 1.3); // 冰火交界线
export const POOL = { x: 4.5, z: 3.35, a: 3.35, b: 2.45, y: .36 };
export const pk = (x, z) => { const u = (x - POOL.x) / POOL.a, v = (z - POOL.z) / POOL.b, a = Math.atan2(v, u + 1e-9); return Math.hypot(u, v) * (1 + .075 * Math.sin(a * 3 + .8) + .05 * Math.sin(a * 5 + 2)); }; // <1 为池内
const wob = (x, z) => .5 * Math.sin(x * .9 + z * .5) + .3 * Math.sin(x * 1.9 - z * 1.4 + 1) + .2 * Math.sin(x * 3.7 + z * 3.1);
/** 冰雪侧地表高度（左侧沉到玄武岩下面） */
export const land = (x, z) => {
  const t = (x - 1.6) * .42 - (z - .2) * .91 + .25 * wob(x, z), l = (x - 1.6) * .91 + (z - .2) * .42, side = smooth(-2.2, 1.2, x - bnd(z)), cliff = smooth(.55, 1.15, t + .22 * Math.sin(l * 2.3)), up = smooth(1.2, 8.2, t);
  const cr = t > 1.1 ? Math.pow(1 - Math.abs(Math.sin(t * 1.35 + .55 * Math.sin(l * .8) + .2 * wob(x, z))), 9) * .75 * smooth(1.1, 1.8, t) * (.4 + .6 * Math.sin(l * .9) ** 2) : 0; // 冰裂隙
  const pkh = 2.6 * Math.exp(-(((x - 6.4) / 2.7) ** 2 + ((z + 5.6) / 2.1) ** 2)) + 1.5 * Math.exp(-(((x - 2.6) / 1.7) ** 2 + ((z + 6.6) / 1.6) ** 2));
  let y = .52 + .10 * wob(x, z) + side * (1.25 * cliff + 2.1 * up - cr + pkh * smooth(.6, 3, t)); const p = pk(x, z), bowl = POOL.y - .06 - 1.0 * Math.max(0, 1 - p * p);
  const q = clamp((p - 1) / .34), step = (Math.floor(q * 3) + smooth(.55, 1, q * 3 % 1)) / 3; y = p < 1 ? bowl : p < 1.34 ? bowl + (y - bowl) * step : y; // 泉华台阶
  { const w = Math.exp(-(((x - 4.5 - .12 * Math.sin(z * 2.1)) / .42) ** 4)) * smooth(5.1, 5.7, z); y += (POOL.y - .13 - .26 * smooth(6, 9, z) - y) * w; } // 溢流小溪
  y += side * cliff * (.11 * Math.abs(Math.sin(l * 3.1 + 1.3 * Math.sin(t * 2.2))) + .07 * Math.abs(Math.sin(t * 5.3 + 1.7 * Math.sin(l * 1.7)))) * (p < 1.4 ? 0 : 1); // 风蚀雪脊
  return y * smooth(-1.6, .4, x - bnd(z)) - .5 * (1 - smooth(-1.6, .4, x - bnd(z)));
};
/** 玄武岩柱顶高度 */
export const cols = (x, z, r) => { const u = -x * .30 - z * .95, right = x > -5.2 + .2 * Math.sin(z) ? 1 : 0, base = .75 + 4.9 * smooth(-2.5, 7.5, u) * (1 - .42 * right * smooth(-6, 0, z)) + .55 * smooth(-7.5, -10.5, x) * smooth(5, 0, z); return (r.d < .12 ? r.y - .7 : Math.min(base, r.y + .28 + r.d * 3.4 + (base - r.y) * smooth(.3, 1.3, r.d))) * (1 - .55 * smooth(-2.4, .4, x - bnd(z))); };

// ---------- 全局 uniform ----------
export const LAMPN = 9; // 前 9 盏沿熔岩河分布，其余：路标灯、温泉反光、涌动
export const U = {
  uR: num(0), uFl: num(0), uPx: num(1), uN: { value: noiseTex }, uEH: col('#334'), uET: col('#112'), uEG: col('#210'), uSunD: vec(0, 1, 0), uSunC: vec(0, 0, 0), uFil: vec(0, 0, 0),
  uHeat: num(1), uDen: num(.6), uSu: { value: new THREE.Vector4(0, 0, 0, 0) }, uSr: num(0), // uFl 熔岩流动相位；uSu 涌动位置与强度；uSr 涌动波半径
  uLp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) }, uSnow: num(1),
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
uniform vec3 uEH,uET,uEG,uSunD,uSunC;uniform vec4 uLp[${NL}];uniform vec3 uLc[${NL}];
vec3 envE(vec3 d,float rf){vec3 c=mix(uEH,uET,ss(-.05,.75,d.y));c=mix(uEG,c,ss(-.10-rf*.4,.06+rf*.4,d.y));float g=max(dot(d,nz(uSunD)),0.),k=min(rf*1.6,1.);return c+uSunC*(pw(g,mix(320.,10.,k))*mix(.9,.05,k));}
void lamps(vec3 p,vec3 n,vec3 v,float sh,float wrap,out vec3 df,out vec3 sp){df=sp=vec3(0.);for(int i=0;i<${NL};i++){vec3 l=uLp[i].xyz-p;float d2=dot(l,l),r2=max(uLp[i].w*uLp[i].w,.01),a=ss(1.,.05,d2/r2)/(1.+9.*d2/r2);vec3 L=nz(l);df+=uLc[i]*a*max((dot(n,L)+wrap)/(1.+wrap),0.);sp+=uLc[i]*a*pw(max(dot(n,nz(L+v)),0.),sh);}}
`;
export const WP = s => s.replace('#include <common>', '#include <common>\nattribute vec2 aux;varying vec3 vWP;varying vec2 vQ,vA;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvQ=uv;vA=aux;vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
const KIND = {
  // 玄武岩柱：竖向冷凝纹、横向节理、柱顶积雪；vA.x 为周围柱顶高度（算遮蔽），vA.y 为离熔岩的热度
  basalt: `vec4 n1=texture2D(uN,vec2(vQ.x*.9,vWP.y*.07)),n2=texture2D(uN,vQ*.55),n3=texture2D(uN,vWP.xz*1.3);float tp=ss(.6,.9,gN.y);float seg=vWP.y*1.15+h11(floor(vQ.x*.01+vA.x*31.))*1.;float jn=ss(.05,.0,abs(fract(seg)-.5)-.0)*(1.-tp);
float str=n1.r*.55+n2.r*.45;diffuseColor.rgb*=.55+.85*str;diffuseColor.rgb*=1.-.55*jn;gAO=mix(.16,1.,ss(vA.x-2.1,vA.x+.15,vWP.y));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.7+vec3(.012,.013,.016),tp*n3.r);
float sn=tp*ss(.52,.66,n3.r*.5+texture2D(uN,vWP.xz*.17).r*.35+ss(-5.5,.5,vWP.x)*.42-vA.y*.9)*uSnow;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.86,.95),sn);gR=mix((.5-n2.r)*.35,.25,sn);
float ck=ss(.76,.95,texture2D(uN,vec2(vQ.x*.55+vA.x,vWP.y*.42)).g);float ht=vA.y*(1.-tp*.75);gE=vec3(1.,.17,.02)*(ck*pw(ht,2.2)*2.6+pw(ht,6.)*.22)*uHeat*(.75+.25*sin(uR*1.3+vWP.y*2.+vWP.x));`,
  // 冰雪：平缓处积雪，陡处露出蓝冰；池边是乳白泉华；vA.x 为池坐标，vA.y 为离熔岩的热度
  snow: `vec4 n1=texture2D(uN,vWP.xz*.09),n2=texture2D(uN,vWP.xz*.6),n3=texture2D(uN,vec2(vWP.x*.35+vWP.z*.35,vWP.y*.9)),n4=texture2D(uN,vWP.xz*2.3);float st=ss(.80,.66,gN.y+(n2.r-.5)*.20+(n4.r-.5)*.14);
vec3 sn=vec3(.80,.87,.95)*(.80+.18*n2.r+.16*n4.r),ic=mix(vec3(.10,.42,.66),vec3(.50,.80,.92),n3.r*1.1);ic=mix(ic,vec3(.80,.93,.98),ss(.66,.86,n3.g)*.75);ic*=.72+.5*n4.r;diffuseColor.rgb=mix(sn,ic,st);gR=-.55*st;gI=st;
if(vA.x<1.02&&vWP.y>.2)discard; // 水线以内交给水面着色
float pr=ss(1.52,1.20,vA.x+(n2.r-.5)*.25)*(1.-.85*st);vec3 tv=mix(vec3(.86,.84,.76),vec3(.40,.74,.74),ss(1.16,.96,vA.x));tv*=.80+.35*n2.r-.25*ss(.7,.9,n3.g);diffuseColor.rgb=mix(diffuseColor.rgb,tv,pr);gR=mix(gR,-.45,pr);gI*=1.-pr;
float as=ss(.10,.42,vA.y+(n1.r-.5)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.055,.062)*(.6+.8*n2.r),as);gI*=1.-as;gR=mix(gR,.05,as);gG=(1.-st)*(1.-pr)*(1.-as)*ss(.985,.998,h11(floor(vWP.x*34.)*1.7+floor(vWP.z*34.)*57.3));`,
  // 冰崖与冰柱：通透蓝冰
  ice: `vec4 n1=texture2D(uN,vec2(vWP.x+vWP.z,vWP.y*.55)*.22),n2=texture2D(uN,vec2(vWP.x-vWP.z,vWP.y*2.)*.13);vec3 ic=mix(vec3(.05,.27,.50),vec3(.42,.76,.90),n1.r);diffuseColor.rgb=mix(ic,vec3(.78,.92,.98),ss(.70,.92,n1.g)*.55+ss(.62,.8,n2.r)*.35)*mix(.40,1.,ss(-6.5,.5,vWP.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.87,.95),ss(.55,.75,gN.y+(n1.r-.5)*.2));gR=(n1.r-.5)*.3;gI=1.;`,
  rock: `vec4 n1=texture2D(uN,vec2(vWP.x+vWP.z,vWP.y*.4)*.3);diffuseColor.rgb*=.5+.9*n1.r;gAO=.25;`,
  wood: `float g=texture2D(uN,vec2(vQ.x*.16,vQ.y*2.8)).r;diffuseColor.rgb*=.62+.62*g;float sn=ss(.62,.74,texture2D(uN,vWP.xz*.7).r+.10)*ss(.7,.95,gN.y)*uSnow;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.86,.95),sn*.75);`,
  met: `diffuseColor.rgb*=.8+.4*texture2D(uN,vQ*.7).r;`,
};
/** 主材质。kind 见 KIND；o: bump 凹凸，bs 凹凸尺度，wrap 漫射包裹（雪的柔和透光） */
export function surf(kind, p = {}, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, ...p }), bump = o.bump ?? 0;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = WP(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vQ,vA;uniform sampler2D uN;uniform float uR,uHeat,uSnow;uniform vec3 uFil;float gR,gI,gG,gAO;vec3 gE,gN;${SAFE}${LIGHT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ngR=gI=gG=0.;gAO=1.;gE=vec3(0.);gN=nz((vec4(nz(vNormal),0.)*viewMatrix).xyz);{${KIND[kind]}}diffuseColor.rgb=max(diffuseColor.rgb,vec3(.002));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gR,.10,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump ? `{vec2 q=abs(gN.y)>.6?vWP.xz:vec2(vWP.x+vWP.z,vWP.y),g=(texture2D(uN,q*${f3(o.bs ?? .5)}).ba-.5)+(texture2D(uN,q*${f3((o.bs ?? .5) * 3.7)}).ba-.5)*.7;g*=${f3(bump * 20)};vec3 t=nz(cross(normal,abs(normal.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(normal,t);normal=nz(normal-(t*g.x+b*g.y));}` : ''}`)
      .replace('#include <opaque_fragment>', `{vec3 nW=nz((vec4(normal,0.)*viewMatrix).xyz),V=nz(cameraPosition-vWP),R=reflect(-V,nW);float nv=clamp(dot(nW,V),0.,1.),Fr=pw(1.-nv,5.),gl=1.-roughnessFactor;vec3 df,sp;lamps(vWP,nW,V,mix(110.,10.,roughnessFactor),${f3(o.wrap ?? .15)}+gI*.35,df,sp);
outgoingLight*=gAO;outgoingLight+=diffuseColor.rgb*df*mix(.45,1.,gAO)+sp*(.05+.10*gl+.10*gI);outgoingLight+=envE(R,roughnessFactor)*(.04+.96*Fr*gl)*(.2+.8*gl)*gAO;
outgoingLight+=vec3(.05,.34,.50)*gI*(uEH*.5+uET*.4)*(.35+.65*(1.-nv))*.9; // 蓝冰内部透光
outgoingLight+=diffuseColor.rgb*envE(nW,1.)*mix(.35,1.3,1.-gI)*gAO;{float bk=.5-.5*dot(nW,nz(vec3(uSunD.x,-.35,uSunD.z)));outgoingLight+=uFil*bk*bk*bk*(min(diffuseColor.rgb,vec3(.30))*.85+.007+.05*Fr*gl)*mix(.35,1.,gAO);} // 背光面的天空补光，岛背不会糊成一团黑
outgoingLight+=gG*(uSunC*.5+df*.6)*pw(max(sin(dot(V,vec3(61.,47.,53.))+vWP.x*91.),0.),6.);outgoingLight+=gE;}
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`);
  }; m.customProgramCacheKey = () => 'ls' + kind + JSON.stringify(o); return m;
}
export const basalt = surf('basalt', { roughness: .62 }, { bump: .02, bs: .6 }), snow = surf('snow', { roughness: .86 }, { bump: .022, bs: .55, wrap: .3 }), ice = surf('ice', { roughness: .34 }, { bump: .012, bs: .3, wrap: .4 }), rock = surf('rock', { roughness: .9 }), wood = surf('wood', { roughness: .8 }), plain = surf('met', { roughness: .5 });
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
  build(mat = plain, cast = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); this.g = []; m.castShadow = cast; m.receiveShadow = true; return m; }
}

// ---------- 画布贴图 ----------
export const textTex = []; // 字体加载后需要重绘的贴图
export function canvasTex(w, h, draw, text = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.redraw = () => { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; }; if (text) textTex.push(t); return t;
}
