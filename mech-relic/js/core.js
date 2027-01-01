// 共享工具：全局 uniform、防 NaN 函数、噪声贴图、地形函数、锈甲/苔藓/树皮/叶片材质、几何批处理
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

// ---------- 地形（单位：米） ----------
export const PI = Math.PI, NL = 5, IA = 12.2, IB = 9.9, edge = a => { const c = Math.abs(Math.cos(a)) / IA, s = Math.abs(Math.sin(a)) / IB; return 1 / Math.pow(c ** 2.4 + s ** 2.4, 1 / 2.4) * (1 + .025 * Math.sin(a * 5 + 2) + .018 * Math.sin(a * 11 + 1)); };
export const kEdge = (x, z) => Math.hypot(x, z) / edge(Math.atan2(z, x));
export const POOL = { x: 4.5, z: 4.1, a: 3.5, b: 2.25, y: .34 };
export const pk = (x, z) => { const u = (x - POOL.x) / POOL.a, v = (z - POOL.z) / POOL.b, a = Math.atan2(v, u + 1e-9); return Math.hypot(u, v) * (1 + .09 * Math.sin(a * 3 + .4) + .05 * Math.sin(a * 5 + 1)); }; // <1 为水面内
export const wob = (x, z) => .5 * Math.sin(x * .8 + z * .5) + .3 * Math.sin(x * 1.7 - z * 1.3 + 1) + .2 * Math.sin(x * 3.1 + z * 2.9);
export const land = (x, z) => { const p = pk(x, z); let y = .58 + .13 * wob(x, z) + .95 * smooth(-3, -9, z) + .35 * smooth(-7, -11, x); const bowl = POOL.y - .02 - .62 * Math.max(0, 1 - p * p); y = p < 1 ? bowl : bowl + (y - bowl) * smooth(1, 1.45, p); return y - .22 * smooth(.9, 1, kEdge(x, z)); };
/** 三维杂色，决定藤蔓与苔藓长在哪 */
export const spot = (x, y, z) => .5 + .22 * Math.sin(x * 1.3 + y * .9 + 1) + .18 * Math.sin(y * 1.7 - z * 1.2) + .14 * Math.sin(x * 2.9 + z * 2.3 + y) + .08 * Math.sin(x * 5.3 - y * 4.1);

// ---------- 全局 uniform ----------
export const U = {
  uR: num(0), uPx: num(1), uN: { value: noiseTex }, uEH: col('#665'), uET: col('#889'), uEG: col('#221'), uSunD: vec(0, 1, 0), uSunC: vec(0, 0, 0), uFil: vec(0, 0, 0), uWind: num(1), uGlow: num(0), uEye: vec(0, 0, 0),
  uSc: num(0), uScP: vec(0, 0, 0), uScN: vec(1, 0, 0), uScD: vec(0, 0, 1), uScC: vec(.25, .75, 1), // 独眼扫描面：位置、法线、朝向、颜色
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
uniform vec3 uEH,uET,uEG,uSunD,uSunC;uniform vec4 uLp[${NL}];uniform vec3 uLc[${NL}];
vec3 envE(vec3 d,float rf){vec3 c=mix(uEH,uET,ss(-.05,.75,d.y));c=mix(uEG,c,ss(-.10-rf*.4,.06+rf*.4,d.y));float g=max(dot(d,nz(uSunD)),0.),k=min(rf*1.6,1.);return c+uSunC*(pw(g,mix(240.,10.,k))*mix(.8,.05,k));}
void lamps(vec3 p,vec3 n,vec3 v,float sh,float wrap,out vec3 df,out vec3 sp){df=sp=vec3(0.);for(int i=0;i<${NL};i++){vec3 l=uLp[i].xyz-p;float d2=dot(l,l),r2=max(uLp[i].w*uLp[i].w,.01),a=ss(1.,.05,d2/r2)/(1.+9.*d2/r2);vec3 L=nz(l);df+=uLc[i]*a*max((dot(n,L)+wrap)/(1.+wrap),0.);sp+=uLc[i]*a*pw(max(dot(n,nz(L+v)),0.),sh);}}
`;
/** aux.x 摆动幅度，aux.y 相位（叶片）；地面上 aux.x 为水洼坐标 */
const WP = (s, sway) => s.replace('#include <common>', '#include <common>\nattribute vec2 aux;varying vec3 vWP;varying vec2 vQ,vA;uniform float uR,uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${sway ? 'transformed+=vec3(sin(uR*1.3+aux.y+position.x*.35)+.5*sin(uR*2.9+aux.y*2.3),.35*sin(uR*1.7+aux.y*1.7),.7*sin(uR*1.1+aux.y*1.3+position.z*.4))*aux.x*uWind;' : ''}`).replace('#include <fog_vertex>', '#include <fog_vertex>\nvQ=uv;vA=aux;vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
const MOSS = `vec3 mossC(float a,float b){return mix(vec3(.030,.046,.012),mix(vec3(.140,.185,.042),vec3(.270,.280,.078),b),a);}`;
const KIND = {
  // 锈蚀装甲：板缝、铆钉、掉漆、锈痕、朝上处长苔
  armor: `vec4 n1=texture2D(uN,vQ*.17),n2=texture2D(uN,vQ*.71),n3=texture2D(uN,vQ*vec2(.95,.09)),n4=texture2D(uN,vec2(vWP.x+vWP.z*.6,vWP.y+vWP.z*.7)*.23),n5=texture2D(uN,vec2(vWP.x-vWP.z*.5,vWP.z+vWP.y*.6)*1.35);
vec2 pu=vQ/vec2(1.22,.93),pf=abs(fract(pu)-.5);float ln=max(ss(.486,.496,pf.x),ss(.482,.494,pf.y)),nr=ss(.40,.43,max(pf.x,pf.y))*(1.-ss(.455,.475,max(pf.x,pf.y)));vec2 rv=fract(vQ*vec2(6.1,6.4))-.5;float rt=ss(.20,.12,length(rv))*nr;
diffuseColor.rgb*=.62+.62*n1.r+.22*(n2.r-.5);diffuseColor.rgb*=1.35;float rs=ss(.54,.76,n1.g*.30+n2.r*.34+n3.r*.44+ln*.10);vec3 rc=mix(vec3(.095,.036,.018),vec3(.300,.112,.040),n2.g*.7+n2.r*.35);diffuseColor.rgb=mix(diffuseColor.rgb,rc,rs*.92);float cp=ss(.80,.90,n2.g*.72+n1.r*.35)*(1.-rs);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.20,.19),cp*.6);
diffuseColor.rgb*=1.-.72*ln;diffuseColor.rgb*=1.+.35*rt;diffuseColor.rgb*=mix(.62,1.,ss(-.9,.1,gN.y));gR=rs*.2-cp*.25;gM=(1.-rs)*.35;
float ms=ss(.56,.80,gN.y*.62+(n4.r-.5)*1.5+(n5.r-.5)*.5+ss(5.5,0.,vWP.y)*.30+ln*.12-.02);diffuseColor.rgb=mix(diffuseColor.rgb,mossC(n5.r,n4.g)*.95,ms);gR=mix(gR,.3,ms);gM*=1.-ms;gB=ms;`,
  // 关节、轴承、液压杆：深色油污金属
  joint: `vec4 n1=texture2D(uN,vQ*.9),n4=texture2D(uN,vec2(vWP.x+vWP.z*.6,vWP.y+vWP.z*.7)*.3);diffuseColor.rgb*=.5+.9*n1.r;float rs=ss(.55,.75,n1.g*.5+n4.r*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.046,.018),rs*.7);gM=.5*(1.-rs);float ms=ss(.62,.85,gN.y*.55+(n4.r-.5)*1.4+ss(4.,0.,vWP.y)*.3);diffuseColor.rgb=mix(diffuseColor.rgb,mossC(n1.r,.3),ms);gM*=1.-ms;gR=ms*.3-.05;`,
  // 地面：湿泥、苔藓、草色；vA.x 为水洼坐标
  ground: `vec4 n1=texture2D(uN,vWP.xz*.075),n2=texture2D(uN,vWP.xz*.42),n3=texture2D(uN,vWP.xz*1.9);vec3 so=mix(vec3(.050,.034,.019),vec3(.125,.088,.050),n2.r*.6+n3.r*.4);float g=ss(.34,.60,n1.r*.6+n2.r*.4+.08);vec3 gr=mossC(n3.r*.75+.1,n2.g);diffuseColor.rgb*=mix(so,gr,g*ss(.5,.85,gN.y+.1));float wt=ss(1.34,1.0,vA.x+(n2.r-.5)*.2);diffuseColor.rgb=mix(diffuseColor.rgb,so*.55,wt*.85);gR=-.45*wt;float lf=ss(.80,.86,n3.g*.8+n2.r*.25)*(1.-wt);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.115,.040),lf*.55);float pb=vA.x<1.?ss(.5,.75,n3.r):0.;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.15,.12)*(.5+n3.g),pb*.6);gB=g*.6;`,
  // 岩土：崖壁与碎石，朝上处长苔
  stone: `vec4 n1=texture2D(uN,vec2(vWP.x+vWP.z,vWP.y*1.6)*.16),n2=texture2D(uN,vec2(vWP.x-vWP.z,vWP.y*1.2+vWP.x)*.62);diffuseColor.rgb*=.45+.75*n1.r+.35*n2.r;diffuseColor.rgb*=1.-.35*ss(.7,.95,n2.g);float ms=ss(.42,.70,gN.y*.8+(n1.r-.5)*1.2+(n2.r-.5)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,mossC(n2.r,n1.g),ms);gB=ms;`,
  bark: `vec4 n1=texture2D(uN,vec2(vQ.x*.9,vQ.y*.13)),n2=texture2D(uN,vQ*vec2(1.7,.5)),n4=texture2D(uN,vWP.xz*.3+vWP.y*.17);diffuseColor.rgb*=.34+.95*n1.r*n2.r*1.7;diffuseColor.rgb*=1.-.4*ss(.6,.9,n1.g);float ms=ss(.52,.78,n4.r+gN.y*.35+ss(5.,0.,vWP.y)*.28+gN.x*-.14);diffuseColor.rgb=mix(diffuseColor.rgb,mossC(n2.r,n4.g),ms*.85);gB=ms;`,
  // 叶片、草、蕨、花：同一张图集，透明裁切；除以 alpha 还原边缘颜色
  leaf: `vec4 tx=texture2D(uAt,vQ);if(tx.a<.36)discard;diffuseColor.rgb=min(diffuseColor.rgb*tx.rgb/max(tx.a,.05)*1.75,vec3(.85));gT=1.;`,
  glow: `diffuseColor.rgb*=.8;gE=diffuseColor.rgb*uGlow;`,
  flat: `vec4 n1=texture2D(uN,vQ*.9);diffuseColor.rgb*=.75+.4*n1.r;float rs=ss(.66,.80,n1.r*.5+texture2D(uN,vQ*2.9+.3).g*.55);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.052,.019)*(.6+n1.g),rs);`,
};
export const atlas = { value: null };
/** 主材质。kind 见 KIND；o: bump 凹凸，bs 凹凸尺度，wrap 漫射包裹，sway 随风摆动 */
export function surf(kind, p = {}, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, ...p }), bump = o.bump ?? 0, leaf = kind === 'leaf';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uAt: atlas }); s.vertexShader = WP(s.vertexShader, o.sway);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vQ,vA;uniform sampler2D uN,uAt;uniform float uR,uGlow,uSc;uniform vec3 uFil,uScP,uScN,uScD,uScC;float gR,gM,gB,gT;vec3 gE,gN;${SAFE}${LIGHT}${MOSS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ngR=gM=gB=gT=0.;gE=vec3(0.);gN=nz((vec4(nz(vNormal),0.)*viewMatrix).xyz);{${KIND[kind]}}diffuseColor.rgb=max(diffuseColor.rgb,vec3(.002));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gR,.12,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=clamp(metalnessFactor+gM,0.,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${leaf ? 'normal=nz(nz(vNormal)+nz((viewMatrix*vec4(uSunD,0.)).xyz)*.40);' : ''}${bump ? `{vec2 q=abs(gN.y)>.6?vWP.xz:vec2(vWP.x+vWP.z,vWP.y),g=(texture2D(uN,q*${f3(o.bs ?? .5)}).ba-.5)+(texture2D(uN,q*${f3((o.bs ?? .5) * 3.7)}).ba-.5)*.7;g*=${f3(bump * 20)}*(1.+1.6*gB);vec3 t=nz(cross(normal,abs(normal.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(normal,t);normal=nz(normal-(t*g.x+b*g.y));}` : ''}`)
      .replace('#include <opaque_fragment>', `{vec3 nW=nz((vec4(normal,0.)*viewMatrix).xyz),V=nz(cameraPosition-vWP),R=reflect(-V,nW);float nv=clamp(dot(nW,V),0.,1.),Fr=pw(1.-nv,5.),gl=1.-roughnessFactor;vec3 df,sp;lamps(vWP,nW,V,mix(110.,10.,roughnessFactor),${f3(o.wrap ?? .15)}+gT*.4,df,sp);
outgoingLight+=diffuseColor.rgb*df+sp*(.03+.10*gl);outgoingLight+=envE(R,roughnessFactor)*(.04+.96*Fr*gl)*(.12+.8*gl)*(1.-gT);outgoingLight+=diffuseColor.rgb*uSunC*gT*pw(max(dot(-V,nz(uSunD)),0.),3.)*.55; // 逆光时叶片透亮
outgoingLight+=(uEH*.5+uET*.3)*gB*pw(1.-nv,3.)*.10; // 苔藓绒边
{float bk=.5-.5*dot(nW,nz(vec3(uSunD.x,-.30,uSunD.z)));outgoingLight+=uFil*bk*bk*(diffuseColor.rgb+.006);}
if(uSc>.001){vec3 q=vWP-uScP;float L=length(q),d=dot(q,uScN),w=.030+.006*L,f=dot(nz(q),uScD);float k=exp(-min(d*d/(w*w),40.))+.10*exp(-min(d*d/(w*w*60.),40.))*(.5+.5*sin(vWP.y*26.));outgoingLight+=uScC*k*uSc*ss(.60,.86,f)*ss(24.,5.,L)*(.25+.75*max(dot(nW,-nz(q)),0.))*1.5;} // 扫描光落在物体上
outgoingLight+=gE;}
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`);
  }; m.customProgramCacheKey = () => 'mr' + kind + JSON.stringify(o); return m;
}
export const armor = surf('armor', { roughness: .74 }, { bump: .010, bs: .55 }), joint = surf('joint', { roughness: .55 }), ground = surf('ground', { roughness: .95 }, { bump: .022, bs: .6, wrap: .3 }), stone = surf('stone', { roughness: .92 }, { bump: .020, bs: .5 }), bark = surf('bark', { roughness: .95 }, { bump: .022, bs: .6 }), glow = surf('glow', { roughness: .7 }), flat = surf('flat', { roughness: .8 });
export const leafMat = surf('leaf', { roughness: .82, side: THREE.DoubleSide }, { sway: 1, wrap: .4 });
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
  build(mat = armor, cast = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); this.g = []; m.castShadow = cast; m.receiveShadow = true; return m; }
}

// ---------- 画布贴图 ----------
export const textTex = []; // 字体加载后需要重绘的贴图
export function canvasTex(w, h, draw, text = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.redraw = () => { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; }; if (text) textTex.push(t); return t;
}

/** 粗细渐变的枝干：沿曲线放样，法线平滑 */
export function limb(pts, r0, r1, n = 16, s = 9, flare = 0) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), f = c.computeFrenetFrames(n, false), P = [], UV = [], I = [], L = c.getLength(), ph = rnd() * 9;
  for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPointAt(t), a = f.normals[i], b = f.binormals[i]; for (let j = 0; j <= s; j++) { const q = j / s * PI * 2, k = (r0 + (r1 - r0) * Math.pow(t, .8)) * (1 + .09 * Math.sin(q * 3 + ph + t * 4) + .05 * Math.sin(q * 5 + ph * 2)) + flare * Math.exp(-t * n * .55) * (.55 + .45 * Math.sin(q * 5 + ph)), x = Math.cos(q) * k, y = Math.sin(q) * k; P.push(p.x + a.x * x + b.x * y, p.y + a.y * x + b.y * y, p.z + a.z * x + b.z * y); UV.push(j / s * 6.28 * r0, t * L); if (i && j) { const u = (i - 1) * (s + 1) + j - 1, v = u + s + 1; I.push(u, u + 1, v + 1, u, v + 1, v); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
