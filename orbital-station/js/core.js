// 共享工具：全局 uniform、防 NaN 函数、噪声与蒙皮贴图、舱体/太阳翼材质、几何批处理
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

// ---------- 舱体蒙皮贴图（4 米见方可平铺）：R 明暗，G 高度，B 粗糙度 ----------
const skinTex = (() => {
  const N = 1024, mk = f => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = f; x.fillRect(0, 0, N, N); return x; }, A = mk('#d2d2d2'), H = mk('#808080'), R = mk('#808080'), g = v => `rgb(${v | 0},${v | 0},${v | 0})`;
  const cut = (x, y, w, h, d) => { if (w < 60 && h < 60 || d > 5 || (d > 1 && rnd() < .22)) { const v = rr(176, 236); A.fillStyle = g(v); A.fillRect(x + 2, y + 2, w - 4, h - 4); R.fillStyle = g(rr(88, 172)); R.fillRect(x, y, w, h);
      const q = rr(120, 150); H.fillStyle = g(q); H.fillRect(x + 3, y + 3, w - 6, h - 6); const k = rnd(); if (k < .22) for (let i = 14; i < w - 6; i += 15) { H.fillStyle = g(q - 22); H.fillRect(x + i, y + 6, 3, h - 12); A.fillStyle = g(v - 26); A.fillRect(x + i, y + 6, 2, h - 12); } // 肋条
      else if (k < .34) { A.fillStyle = g(120); A.fillRect(x + w * .3, y + h * .3, w * .4, h * .4); H.fillStyle = g(175); H.fillRect(x + w * .3, y + h * .3, w * .4, h * .4); }
      for (let i = 11; i < w - 6; i += 26) for (const j of [8, h - 11]) { A.fillStyle = g(v - 60); A.fillRect(x + i, y + j, 3, 3); H.fillStyle = g(205); H.fillRect(x + i, y + j, 3, 3); } return; }
    const s = rr(.34, .66); if (w > h * rr(.7, 1.4)) { cut(x, y, w * s, h, d + 1); cut(x + w * s, y, w * (1 - s), h, d + 1); } else { cut(x, y, w, h * s, d + 1); cut(x, y + h * s, w, h * (1 - s), d + 1); } };
  A.fillStyle = g(74); A.fillRect(0, 0, N, N); H.fillStyle = g(56); H.fillRect(0, 0, N, N); cut(0, 0, N, N, 0);
  const a = A.getImageData(0, 0, N, N), h = H.getImageData(0, 0, N, N).data, r = R.getImageData(0, 0, N, N).data; for (let i = 0; i < a.data.length; i += 4) { a.data[i + 1] = h[i]; a.data[i + 2] = r[i]; } const t = new THREE.DataTexture(new Uint8Array(a.data.buffer), N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
})();

// ---------- 全局 uniform（所有材质共用同一份引用） ----------
export const NL = 7, NP = 11, ALT = .10, DIP = Math.sqrt(1 - 1 / ((1 + ALT) ** 2)); // 轨道高度（地球半径=1）与地平俯角的正弦
export const U = {
  uR: num(0), uPx: num(1), uN: { value: noiseTex }, uP: { value: skinTex }, uSun: vec(0, 0, -1), uKeyD: vec(0, 1, 0), uKeyC: col('#fff'), uEarthC: col('#000'), uLimbC: col('#000'), uWin: num(0),
  uAsm: { value: Array.from({ length: NP }, () => new THREE.Vector4(0, 0, 0, 0)) }, // 组装动画：每个分段的偏移与隐藏标记
  uLp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) }, // 作业灯：位置+半径、颜色×亮度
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

/** 太空环境反射：黑色天顶 + 地球反照 + 发光的大气边缘；没有别的光源 */
const ENVG = /* glsl */`
uniform vec3 uSun,uKeyD,uKeyC,uEarthC,uLimbC;uniform vec4 uLp[${NL}];uniform vec3 uLc[${NL}];
vec3 envE(vec3 d,float r){float y=d.y+${DIP.toFixed(4)},w=.012+r*.55,e=1.-ss(-w,w,y),g=.5+.5*dot(nz(vec3(d.x,0.,d.z)),nz(vec3(uSun.x,0.,uSun.z)));return uEarthC*e*(.55+.45*g)+uLimbC*exp(-min(abs(y)/(.03+r*.35),30.))*(.12+.88*pw(g,8.));}
void lamps(vec3 p,vec3 n,vec3 v,float sh,out vec3 df,out vec3 sp){df=sp=vec3(0.);for(int i=0;i<${NL};i++){vec3 l=uLp[i].xyz-p;float d2=dot(l,l),r2=max(uLp[i].w*uLp[i].w,.01),a=1./(1.+5.*d2/r2);a*=a*ss(3.,.6,d2/r2);vec3 L=nz(l);df+=uLc[i]*a*max(dot(n,L),0.);sp+=uLc[i]*a*pw(max(dot(n,nz(L+v)),0.),sh);}}
`;
const PARTV = s => s.replace('#include <common>', `#include <common>\nattribute float aPart;uniform vec4 uAsm[${NP}];`).replace('#include <begin_vertex>', `#include <begin_vertex>\n{vec4 A=uAsm[int(clamp(aPart+.5,0.,${NP - 1}.5))];transformed=A.w>.5?vec3(0.,0.,0.):transformed+A.xyz;}`);
/** 让内置材质（舷窗、阴影深度）也跟随分段位移 */
export const parted = m => { m.onBeforeCompile = s => { s.uniforms.uAsm = U.uAsm; s.vertexShader = PARTV(s.vertexShader); }; m.customProgramCacheKey = () => 'parted'; return m; };
export const partDepth = parted(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
const VERT = s => PARTV(s).replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec2 vQ;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvQ=uv;vWP=(modelMatrix*vec4(transformed,1.)).xyz;');

/** 舱体材质：蒙皮接缝凹凸 + 地球反照反射 + 作业灯。o: tex 蒙皮强度，bump 凹凸，foil 多层隔热膜褶皱 */
export function skin(p = {}, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: .25, ...p }), tex = o.tex ?? .8, F = v => v.toFixed(3);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = VERT(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vQ;uniform sampler2D uP,uN;${SAFE}${ENVG}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec4 sk=texture2D(uP,vQ*.25);vec4 dirt=texture2D(uN,vQ*.11);diffuseColor.rgb*=mix(1.,sk.r*1.22,${F(tex)})*(.84+.22*dirt.r);
{float st=texture2D(uN,vQ*vec2(1.3,.07)+.3).r,sm=texture2D(uN,vQ*.33+.6).r,fi=texture2D(uN,vQ*2.7).r,sc=ss(.60,.80,sm*.75+fi*.25),ru=ss(.56,.74,st);diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.76,.69),ru*.55*${F(Math.min(1, (o.tex ?? .8) * 1.2))});diffuseColor.rgb*=1.-.34*sc*${F(o.tex ?? .8)};diffuseColor.rgb*=1.-.30*ss(.34,.22,sk.g)*${F(o.tex ?? .8)};} // 使用痕迹：流痕、烟渍、接缝积灰`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*mix(1.,.55+sk.b*.9,${F(tex)}),.10,1.);`)
      // 自写凹凸：全程用 nz 防零，不使用内置 bumpMap（其 normalize 在退化像素上可能得到 NaN）
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);vec2 ux=dFdx(vQ),uy=dFdy(vQ);
${o.foil ? `float h0=texture2D(uN,vQ*.55).g,hx=(texture2D(uN,(vQ+ux)*.55).g-h0)*.16,hy=(texture2D(uN,(vQ+uy)*.55).g-h0)*.16;` : `float h0=sk.g,hx=(texture2D(uP,(vQ+ux)*.25).g-h0)*${F(o.bump ?? .05)},hy=(texture2D(uP,(vQ+uy)*.25).g-h0)*${F(o.bump ?? .05)};`}
vec3 g=(det<0.?-1.:1.)*(hx*r1+hy*r2);vec3 nn=nz(abs(det)*normal-g);if(dot(nn,nn)>.5&&abs(det)>1e-14)normal=nn;}`)
      .replace('#include <opaque_fragment>', `{vec3 nW=nz((vec4(normal,0.)*viewMatrix).xyz),V=nz(cameraPosition-vWP),R=reflect(-V,nW);float nv=clamp(dot(nW,V),0.,1.),Fr=pw(1.-nv,5.);vec3 df,sp;lamps(vWP,nW,V,34.,df,sp);
vec3 f0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);outgoingLight+=diffuseColor.rgb*df+sp*.09;outgoingLight+=envE(R,roughnessFactor)*(f0+(1.-f0)*Fr*(1.-roughnessFactor)*.7)*${F(o.refl ?? 1)};}
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`);
  }; m.customProgramCacheKey = () => 'skin' + JSON.stringify(o); return m;
}
export const hull = skin(), dark = skin({ roughness: .5, metalness: .55 }, { tex: .35 }), foil = skin({ roughness: .30, metalness: .85 }, { tex: .15, foil: 1, refl: 1.3 });

/** 太阳翼：正面深蓝电池片与金色栅线，背面金黄聚酰亚胺薄膜；每折电池板有微小倾角，转动时高光逐片扫过 */
export const solar = (() => {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .3, metalness: .35, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = VERT(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vQ;uniform sampler2D uN;float gFront,gCell;${SAFE}${ENVG}
float lineAA(float x,float w){float f=abs(fract(x-.5)-.5),a=max(fwidth(x),1e-4);return (1.-ss(w-a,w+a,f))*clamp(w*2./a+.15,0.,1.);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{gFront=gl_FrontFacing?1.:0.;vec2 q=vQ;float cell=max(lineAA(q.x,.035),lineAA(q.y,.035)),fold=lineAA(q.y*.25,.016),bus=lineAA(q.x*3.,.03)*.35;gCell=max(cell,fold);float id=h11(dot(floor(q),vec2(1.,91.7))),pn=h11(floor(q.y*.25)*3.7+floor(q.x*.25)*17.);
vec3 fr=mix(vec3(.010,.026,.105),vec3(.018,.050,.170),id)*(.8+.5*pn);fr=mix(fr,vec3(.10,.13,.22),bus);fr=mix(fr,vec3(.62,.40,.14),cell*.8);fr=mix(fr,vec3(.75,.52,.20),fold);
vec3 bk=mix(vec3(.62,.30,.055),vec3(.80,.44,.10),pn)*(.82+.3*texture2D(uN,q*.13).r);bk=mix(bk,vec3(.22,.10,.03),cell*.55);bk=mix(bk,vec3(.85,.72,.5),fold*.7);diffuseColor.rgb=mix(bk,fr,gFront);}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.52,.28,gFront);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(.15,.35,gFront);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec2 f=floor(vQ*vec2(.25));vec3 t=vec3(h11(f.y*5.1+f.x*13.),h11(f.y*9.7+f.x*3.),h11(f.y*2.3+f.x*7.))-.5;vec2 w=texture2D(uN,vQ*.03).ba-.5;normal=nz(normal+t*.050+vec3(w,0.)*.10);}`)
      .replace('#include <opaque_fragment>', `{vec3 nW=nz((vec4(normal,0.)*viewMatrix).xyz),V=nz(cameraPosition-vWP),R=reflect(-V,nW),L=nz(uKeyD);float nv=clamp(dot(nW,V),0.,1.),Fr=.05+.95*pw(1.-nv,5.);vec3 df,sp;lamps(vWP,nW,V,60.,df,sp);
float a=max(dot(R,L),0.);outgoingLight+=uKeyC*(pw(a,1400.)*6.+pw(a,200.)*.34+pw(a,18.)*.02)*mix(.22,1.,gFront)*(1.-gCell*.5); // 玻璃盖片的镜面耀斑
outgoingLight+=diffuseColor.rgb*df+sp*.4;outgoingLight+=envE(R,mix(.45,.10,gFront))*mix(.10,.16+.84*Fr,gFront);
outgoingLight+=vec3(1.,.42,.08)*uKeyC*max(-dot(nW,L),0.)*(1.-gCell*.8)*mix(.30,.012,gFront);} // 背光时薄膜透出的橙光
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`);
  }; return m;
})();

/** 舱外看到的舷窗玻璃：白天映出天空与地球，夜里透出暖光 */
export const glass = (() => { const m = new THREE.MeshBasicMaterial({ vertexColors: true }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = PARTV(s.vertexShader).replace('#include <common>', '#include <common>\nvarying vec3 vWP,vGN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGN=mat3(modelMatrix)*normal;vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vGN;${SAFE}${ENVG}`).replace('#include <opaque_fragment>', `{vec3 n=nz(vGN),v=nz(cameraPosition-vWP),r=reflect(-v,n);float f=.22+.78*pw(1.-clamp(dot(n,v),0.,1.),4.);float day=ss(1.2,.25,dot(diffuseColor.rgb,vec3(.333)));outgoingLight=diffuseColor.rgb*mix(1.,.10,day)*(.62+.38*clamp(dot(n,v),0.,1.))+envE(r,.04)*f+uKeyC*pw(max(dot(r,nz(uKeyD)),0.),900.)*.8;}\n#include <opaque_fragment>\ngl_FragColor=fin(gl_FragColor);`); }; m.customProgramCacheKey = () => 'glass'; return m; })();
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

/** 把大量小零件合并成一个 draw call；保留以米为单位的 uv，蒙皮贴图密度处处一致 */
export class Batch {
  constructor(base = null, part = null) { this.g = []; this.base = base; this.part = part; }
  add(geo, color, m, su = 1, sv = su) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const N = g.attributes.position.count, p = g.attributes.position;
    let uv = g.attributes.uv; if (!uv) { uv = new THREE.BufferAttribute(new Float32Array(N * 2), 2); for (let i = 0; i < N; i++) uv.setXY(i, p.getX(i) + p.getZ(i) * .7, p.getY(i) + p.getZ(i) * .5); g.setAttribute('uv', uv); } else { const ox = rnd() * 4, oy = rnd() * 4; for (let i = 0; i < N; i++) uv.setXY(i, uv.getX(i) * su + ox, uv.getY(i) * sv + oy); }
    if (m) g.applyMatrix4(m); if (this.base) g.applyMatrix4(this.base); const n = g.attributes.normal, c = new THREE.Color(color), a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 1e-4)) n.setXYZ(i, 0, 1, 0); c.toArray(a, i * 3); } // 退化三角面兜底
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (this.part) { g.computeBoundingBox(); const q = g.boundingBox.getCenter(new THREE.Vector3()); g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(N).fill(this.part(q.x, q.y, q.z)), 1)); } this.g.push(g); return this;
  }
  box(w, h, d, x, y, z, c, rx, ry, rz) { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, D = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < 24; i++) { const [a, b] = D[i >> 2]; u.setXY(i, u.getX(i) * a, u.getY(i) * b); } return this.add(g, c, mat4(x, y, z, rx, ry, rz)); }
  cyl(r0, r1, h, x, y, z, c, seg = 10, rx, ry, rz, open = false) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg, 1, open), c, mat4(x, y, z, rx, ry, rz), Math.PI * 2 * Math.max(r0, r1), h); }
  sph(r, x, y, z, c, seg = 12, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)), c, mat4(x, y, z, 0, 0, 0, sx, sy, sz), 6 * r, 3 * r); }
  tor(R, r, x, y, z, c, rx, ry, rz, s = 6, t = 28) { return this.add(new THREE.TorusGeometry(R, r, s, t), c, mat4(x, y, z, rx, ry, rz), 6 * R, 6 * r); }
  rod(a, b, r, c, seg = 5, r2 = r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); if (L < 1e-5) return this; _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return this.add(new THREE.CylinderGeometry(r2, r, L, seg), c, new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), _q, new THREE.Vector3(1, 1, 1)), 6.28 * r, L); }
  build(mat = hull, cast = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); this.g = []; m.castShadow = cast; m.receiveShadow = true; if (this.part) m.customDepthMaterial = partDepth; return m; }
}

// ---------- 画布贴图 ----------
export const textTex = []; // 字体加载后需要重绘的贴图
export function canvasTex(w, h, draw, text = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.redraw = () => { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; }; if (text) textTex.push(t); return t;
}
