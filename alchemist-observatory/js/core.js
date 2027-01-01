// 共享工具：全局 uniform、防 NaN 函数、噪声贴图、水晶光与圆环投影、石/黄铜/木/纸材质、几何批处理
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

// ---------- 尺寸（单位：米，地面 y = 0） ----------
export const PI = Math.PI, NL = 9, NR = 6, RAD = 8.8, CORE = new THREE.Vector3(0, 3.75, 0);
/** 圆台边缘：大体是圆，几处崩缺 */
export const edge = a => { const bite = (c, w, d) => d * Math.exp(-(((Math.atan2(Math.sin(a - c), Math.cos(a - c))) / w) ** 4)); return RAD - bite(.30, .10, .55) - bite(2.45, .13, .75) - bite(-2.75, .09, .45) - bite(-.62, .08, .4) + .05 * Math.sin(a * 23) + .04 * Math.sin(a * 41 + 1); };
export const polar = (deg, r) => [Math.cos(deg * PI / 180) * r, Math.sin(deg * PI / 180) * r];

// ---------- 全局 uniform ----------
export const U = {
  uR: num(0), uOrb: num(0), uPx: num(1), uN: { value: noiseTex }, uEH: col('#335'), uET: col('#224'), uEG: col('#112'), uSunD: vec(0, 1, 0), uSunC: vec(0, 0, 0), uFil: vec(0, 0, 0), uGlow: num(1),
  uCoP: { value: CORE }, uCoC: vec(1, .6, .2), uRg: { value: Array.from({ length: NR }, () => new THREE.Vector4(0, 1, 0, 99)) }, uRw: { value: new Array(NR).fill(.02) }, // 水晶光的位置与颜色；各圆环的法线与半径、半宽角
  uLp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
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
uniform vec3 uEH,uET,uEG,uSunD,uSunC,uCoP,uCoC;uniform vec4 uRg[${NR}];uniform float uRw[${NR}];uniform vec4 uLp[${NL}];uniform vec3 uLc[${NL}];
vec3 envE(vec3 d,float rf){vec3 c=mix(uEH,uET,ss(-.05,.75,d.y));c=mix(uEG,c,ss(-.10-rf*.4,.06+rf*.4,d.y));float g=max(dot(d,nz(uSunD)),0.),k=min(rf*1.6,1.);return c+uSunC*(pw(g,mix(240.,10.,k))*mix(.8,.05,k));}
void lamps(vec3 p,vec3 n,vec3 v,float sh,float wrap,out vec3 df,out vec3 sp){df=sp=vec3(0.);
 {vec3 l=uCoP-p,L=nz(l);float d=length(l),a=ss(21.,7.,d)/(1.+.075*d*d);for(int i=0;i<${NR};i++)a*=1.-.72*ss(uRw[i]*1.9+.012,uRw[i]*.8,abs(dot(L,uRg[i].xyz)))*step(uRg[i].w+.16,d);df+=uCoC*a*max((dot(n,L)+wrap)/(1.+wrap),0.);sp+=uCoC*a*pw(max(dot(n,nz(L+v)),0.),sh);} // 水晶光被转动的圆环切成一道道影子
 for(int i=0;i<${NL};i++){vec3 l=uLp[i].xyz-p;float d2=dot(l,l),r2=max(uLp[i].w*uLp[i].w,.01),a=ss(1.,.05,d2/r2)/(1.+9.*d2/r2);vec3 L=nz(l);df+=uLc[i]*a*max((dot(n,L)+wrap)/(1.+wrap),0.);sp+=uLc[i]*a*pw(max(dot(n,nz(L+v)),0.),sh);}}
`;
/** aux：x 为浮动相位，y 为浮动幅度 */
export const BOB = 'vec3(.06*sin(uR*.41+aux.x*3.1),sin(uR*.62+aux.x),.05*cos(uR*.37+aux.x*2.3))*aux.y';
const WP = (s, bob) => s.replace('#include <common>', '#include <common>\nattribute vec2 aux;varying vec3 vWP;varying vec2 vQ;uniform float uR;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${bob ? 'transformed+=' + BOB + ';' : ''}`).replace('#include <fog_vertex>', '#include <fog_vertex>\nvQ=uv;vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
const KIND = {
  stone: `vec2 q=abs(gN.y)>.7?vWP.xz:vec2(vWP.x+vWP.z*.8,vWP.y);vec4 n1=texture2D(uN,q*.13),n2=texture2D(uN,q*.55),n3=texture2D(uN,vec2(q.x*1.1,q.y*.12));diffuseColor.rgb*=.48+.55*n1.r+.35*(n2.r-.3);diffuseColor.rgb*=1.-.5*ss(.80,.95,n2.g*.6+n1.g*.45);diffuseColor.rgb*=1.-.28*ss(.5,.8,n3.r)*(1.-abs(gN.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.085,.17),ss(-2.,-7.,vWP.y)*.6);gR=(n1.r-.5)*.3;`,
  // 圆台地面：同心石砖、黄铜镶嵌的星轨与十二宫刻度
  floor: `vec2 p=vWP.xz;float r=length(p),a=abs(p.x)+abs(p.y)<1e-5?0.:atan(p.y,p.x);vec4 n1=texture2D(uN,p*.11),n2=texture2D(uN,p*.47),n4=texture2D(uN,p*1.7);
float rn=floor(r/1.12),k=6.+rn*6.,ta=a/6.2831853*k+h11(rn*3.1)*.9,id=h11(floor(ta)+rn*17.3);vec2 e=vec2(abs(fract(ta)-.5)*6.2831853/k*max(r,.1),abs(fract(r/1.12)-.5)*1.12);vec2 hw=vec2(3.14159265/k*max(r,.1),.56);float jn=max(ss(hw.x-.035,hw.x-.008,e.x),ss(hw.y-.035,hw.y-.008,e.y));
diffuseColor.rgb*=(.55+.40*id)*(.62+.5*n1.r+.3*(n2.r-.5));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.76,1.12),step(.72,id));diffuseColor.rgb*=1.-.7*jn;diffuseColor.rgb*=1.-.45*ss(.80,.93,n2.g*.55+n1.g*.5);gR=-.28*id*(1.-jn)+(n4.r-.5)*.2;
float in1=max(ss(.045,.02,abs(r-3.05)),max(ss(.045,.02,abs(r-3.62)),ss(.05,.022,abs(r-6.72))));float sa=a*12./6.2831853,sp=ss(.030,.012,abs(fract(sa)-.5)/12.*6.2831853*max(r,.1))*step(3.05,r)*step(r,3.62);float tk=ss(.016,.006,abs(fract(sa*6.)-.5)/72.*6.2831853*max(r,.1))*step(6.50,r)*step(r,6.72);
vec2 s1=p;float st=9.;for(int i=0;i<4;i++){float b=float(i)*.78539816;vec2 d=vec2(cos(b),sin(b));st=min(st,abs(dot(s1,vec2(-d.y,d.x)))+ (r<3.62?9.:0.));}float ry=ss(.03,.012,st)*step(r,6.50);float oc=abs(length(vec2(abs(fract(a/6.2831853*8.)-.5)/8.*6.2831853*5.05,r-5.05))-.34);float br=clamp(max(max(in1,sp),max(tk,max(ry,ss(.034,.014,oc)))),0.,1.)*ss(.15,.45,n2.r+.15);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.39,.13)*(.6+.6*n4.r),br);gM=br;gR=mix(gR,-.5,br);`,
  // 做旧黄铜：凹处发暗，局部铜绿
  brass: `vec4 n1=texture2D(uN,vQ*.9),n2=texture2D(uN,vQ*vec2(3.1,.6)),n3=texture2D(uN,vec2(vWP.x+vWP.z,vWP.y)*.6);diffuseColor.rgb*=.66+.5*n1.r+.16*n2.r;float pt=ss(.60,.78,n3.r*.6+n1.g*.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.20,.155),pt*.45);diffuseColor.rgb*=1.-.45*ss(.55,.85,n1.g);gM=1.-pt*.6;gR=(n1.r-.5)*.3+pt*.35;`,
  wood: `vec4 n1=texture2D(uN,vec2(vQ.x*.22,vQ.y*2.4)),n2=texture2D(uN,vQ*1.1);diffuseColor.rgb*=.50+.75*n1.r;diffuseColor.rgb*=1.-.35*ss(.65,.9,n2.g);gR=(n1.r-.5)*.25;`,
  cloth: `diffuseColor.rgb*=.78+.4*texture2D(uN,vQ*2.3).r;`,
  paper: `vec4 n1=texture2D(uN,vQ*.9);diffuseColor.rgb*=.80+.3*n1.r;gE=diffuseColor.rgb*vec3(1.,.72,.42)*.05;`,
  // 紫晶：岛底与碎岩上的微光晶簇
  gem: `vec4 n1=texture2D(uN,vec2(vWP.x+vWP.z,vWP.y)*.5);float nv0=abs(dot(gN,nz(cameraPosition-vWP)));gE=diffuseColor.rgb*(.25+.9*pw(1.-nv0,2.)+.6*ss(.6,.9,n1.g))*uGlow;gR=-.3;`,
};
/** 主材质。kind 见 KIND；o: bump 凹凸，bs 凹凸尺度，wrap 漫射包裹，bob 整体上下浮动 */
export function surf(kind, p = {}, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, ...p }), bump = o.bump ?? 0;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = WP(s.vertexShader, o.bob);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vQ;uniform sampler2D uN;uniform float uR,uGlow;uniform vec3 uFil;float gR,gM;vec3 gE,gN;${SAFE}${LIGHT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ngR=gM=0.;gE=vec3(0.);gN=nz((vec4(nz(vNormal),0.)*viewMatrix).xyz);{${KIND[kind]}}diffuseColor.rgb=max(diffuseColor.rgb,vec3(.002));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gR,.14,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=clamp(gM*.75,0.,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump ? `{vec2 q=abs(gN.y)>.6?vWP.xz:vec2(vWP.x+vWP.z,vWP.y),g=(texture2D(uN,q*${f3(o.bs ?? .5)}).ba-.5)+(texture2D(uN,q*${f3((o.bs ?? .5) * 3.7)}).ba-.5)*.7;g*=${f3(bump * 20)};vec3 t=nz(cross(normal,abs(normal.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(normal,t);normal=nz(normal-(t*g.x+b*g.y));}` : ''}`)
      .replace('#include <opaque_fragment>', `{vec3 nW=nz((vec4(normal,0.)*viewMatrix).xyz),V=nz(cameraPosition-vWP),R=reflect(-V,nW);float nv=clamp(dot(nW,V),0.,1.),Fr=pw(1.-nv,5.),gl=1.-roughnessFactor;vec3 df,sp,tn=mix(vec3(1.),diffuseColor.rgb*2.2,gM);lamps(vWP,nW,V,mix(120.,10.,roughnessFactor),${f3(o.wrap ?? .15)},df,sp);
outgoingLight+=diffuseColor.rgb*df*(1.-.45*gM)+sp*tn*(.03+.12*gl+.55*gM);outgoingLight+=envE(R,roughnessFactor)*mix(vec3(.04+.96*Fr*gl)*(.12+.8*gl),tn*(.55+.45*gl),gM);
{float bk=.5-.5*dot(nW,nz(vec3(uSunD.x,-.30,uSunD.z)));outgoingLight+=uFil*bk*bk*(diffuseColor.rgb+.006);}outgoingLight+=gE;}
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`);
  }; m.customProgramCacheKey = () => 'ao' + kind + JSON.stringify(o); return m;
}
export const stone = surf('stone', { roughness: .86 }, { bump: .016, bs: .45 }), stoneBob = surf('stone', { roughness: .86 }, { bump: .016, bs: .45, bob: 1 }), floor = surf('floor', { roughness: .62 }, { bump: .010, bs: .5 }), brass = surf('brass', { roughness: .36 }), wood = surf('wood', { roughness: .62 }), cloth = surf('cloth', { roughness: .78 }), paper = surf('paper', { roughness: .9 }, { wrap: .4 }), gem = surf('gem', { roughness: .4, flatShading: false }, { wrap: .4 }), gemBob = surf('gem', { roughness: .4 }, { wrap: .4, bob: 1 }), waxBob = surf('paper', { roughness: .6 }, { wrap: .6, bob: 1 });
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
  build(mat = stone, cast = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); this.g = []; m.castShadow = cast; m.receiveShadow = true; return m; }
}

// ---------- 画布贴图 ----------
export const textTex = []; // 字体加载后需要重绘的贴图
export function canvasTex(w, h, draw, text = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.redraw = () => { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; }; if (text) textTex.push(t); return t;
}


/** 给合并后的网格写入统一的浮动相位与幅度 */
export const bobAttr = (geo, ph, amp) => { const n = geo.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = ph; a[i * 2 + 1] = amp; } geo.setAttribute('aux', new THREE.BufferAttribute(a, 2)); return geo; };
export const mergeMesh = (geos, mat, cast = true) => { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; return m; };
export const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, .0005), y)), seg);
