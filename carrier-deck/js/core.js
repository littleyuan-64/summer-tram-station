// 共享工具：全局 uniform、防 NaN 函数、噪声贴图、湿钢材质、几何批处理、画布贴图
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

// ---------- 全局 uniform（所有材质共用同一份引用） ----------
export const NL = 10;
export const U = {
  uR: num(0), uPx: num(1), uWet: num(1), uSea: num(1), uRain: num(1), uAb: num(.2), uDeckL: num(1), uLamp: num(1), uN: { value: noiseTex },
  uSunD: vec(-.3, .6, -.6), uSunC: col('#8fa9cc'), uGlowD: vec(.3, .03, -1), uGlowC: col('#000'),      // 主光方向/颜色，地平线辉光方向/颜色
  uSkyT: col('#0a1018'), uSkyH: col('#1b2836'), uHaze: num(.004), uFlash: { value: new THREE.Vector4(0, .3, -1, 0) }, // 天顶、地平线、雾、闪电（方向+强度）
  uLp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) }, // 局部灯光：位置+半径、颜色×亮度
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
/** 纯加色混合，不改动目标的 alpha（甲板反射靠 alpha 区分天空） */
export const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/** 天空环境光、雾、局部灯光：钢铁、甲板、海面、水雾共用，保证明暗一致 */
export const ENVG = /* glsl */`
uniform vec3 uSkyT,uSkyH,uGlowD,uGlowC,uSunD,uSunC;uniform vec4 uFlash;uniform float uHaze;uniform vec4 uLp[${NL}];uniform vec3 uLc[${NL}];
const vec3 COLD=vec3(.62,.76,1.);
vec3 skyR(vec3 d){float y=max(d.y,0.);vec3 c=mix(uSkyH,uSkyT,ss(0.,.42,y));float s=max(dot(d,nz(uGlowD)),0.);c+=uGlowC*(pw(s,6.)*.05+pw(s,48.)*.42)*ss(.34,0.,y);c+=COLD*uFlash.w*(.055+.50*pw(max(dot(d,nz(uFlash.xyz)),0.),4.));return c;}
vec3 haze(vec3 c,vec3 p){vec3 v=p-cameraPosition;float d=length(v);vec3 h=skyR(nz(vec3(v.x,0.,v.z)));return mix(h,c,exp(-min(d*uHaze,30.)));}
void lamps(vec3 p,vec3 n,vec3 v,float sh,out vec3 df,out vec3 sp){df=sp=vec3(0.);for(int i=0;i<${NL};i++){vec3 l=uLp[i].xyz-p;float d2=dot(l,l),r2=max(uLp[i].w*uLp[i].w,.01),a=1./(1.+4.*d2/r2);a*=a*ss(4.,1.,d2/r2);vec3 L=nz(l);df+=uLc[i]*a*(max(dot(n,L),0.)*.92+.08);sp+=uLc[i]*a*pw(max(dot(n,nz(L+v)),0.),sh);}}
`;

/** 湿钢：标准 PBR + 雨痕、天空反射、局部灯光、闪电；opts.deck 为甲板（贴图、积水、平面反射、雨滴涟漪） */
export function steel(p = {}, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: !o.deck, roughness: .58, metalness: .12, ...p });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.u || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vOP;').replace('#include <fog_vertex>', `#include <fog_vertex>
vOP=transformed; vWP=(modelMatrix*vec4(transformed,1.)).xyz;
#ifdef USE_INSTANCING
vOP=(instanceMatrix*vec4(transformed,1.)).xyz; vWP=(modelMatrix*vec4(vOP,1.)).xyz;
#endif`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP,vOP; uniform sampler2D uN; uniform float uR,uWet,uRain,uLamp; ${o.deck ? 'uniform sampler2D uRef; uniform mat4 uRefM; uniform vec2 uRefP;' : ''} ${SAFE} ${ENVG}
float gWet; ${o.deck ? 'vec2 gN;' : ''}`);
    f = f.replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 q=vOP; float a=texture2D(uN,vec2(q.x+q.z*.83,q.y*.12)*.17).r,b=texture2D(uN,q.xz*.071+q.y*.03).r,c=texture2D(uN,(q.xz+q.yy)*.41).r; gWet=ss(.42,.60,b);
${o.deck ? `  vec4 g1=texture2D(uN,q.xz*.9),g2=texture2D(uN,q.xz*.23+uR*.004); diffuseColor.rgb*=.72+.42*c+.22*(g1.g-.5); diffuseColor.rgb*=mix(1.,.62,gWet*uWet);
  gN=(g1.ba-.5)*.16*(1.-gWet*.8)+(g2.ba-.5)*.05;
  if(uRain>.01){ vec2 r=vec2(0.); for(int k=0;k<2;k++){ vec2 u=q.xz*(k==0?1.7:2.6)+float(k)*.37,id=floor(u),w=fract(u)-.5; float hs=h11(dot(id,vec2(1.,57.3))+float(k)*13.),t=fract(uR*(1.3+hs)+hs*7.),e=length(w); r+=nz(w)*sin((e-t*.5)*42.)*ss(.09,.0,abs(e-t*.5))*(1.-t)*step(hs,.25+uRain*.7); } gN+=r*.10*uRain*uWet; }` : `  diffuseColor.rgb*=.74+.34*a+.18*c; diffuseColor.rgb*=mix(1.,.80,uWet*ss(.35,.65,a));`} }`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*mix(1.,${o.deck ? 'mix(.85,.62,gWet)' : '.68'},uWet),${o.deck ? '.40' : '.12'},1.);`);
    f = f.replace('#include <opaque_fragment>', `{ vec3 nW=nz((vec4(normal,0.)*viewMatrix).xyz),V=nz(cameraPosition-vWP); ${o.deck ? 'nW=nz(nW+vec3(gN.x,0.,gN.y));' : ''}
  float nv=max(dot(nW,V),0.),F=.04+.96*pw(1.-nv,5.); vec3 df,sp; lamps(vWP,nW,V,${o.deck ? '46.' : '28.'},df,sp);
  outgoingLight+=diffuseColor.rgb*df+sp*(.10+.5*uWet)*${(o.spec ?? .5).toFixed(2)};
  outgoingLight+=(diffuseColor.rgb*.9+.03)*COLD*uFlash.w*(max(dot(nW,nz(uFlash.xyz+vec3(0.,.5,0.))),0.)*.85+.12);
  vec3 R=reflect(-V,nW),sr=skyR(R);
${o.deck ? `  vec4 pr=uRefM*vec4(vWP,1.); vec2 ruv=pr.xy/max(abs(pr.w),.001)+gN*vec2(.16,.22); vec4 rs=vec4(0.); float spread=mix(.034,.012,gWet);
  for(int k=0;k<5;k++){ float kk=float(k)-2.; rs+=texture2D(uRef,clamp(ruv+vec2(0.,kk*spread),vec2(.002),vec2(.998)))*(1.-abs(kk)*.22); } rs/=3.68; vec3 rf=rs.rgb+sr*(1.-clamp(rs.a,0.,1.));
  float k=mix(.10,1.,F)*mix(.42,1.,gWet)*uWet+.03; outgoingLight=mix(outgoingLight,rf,clamp(k*1.05,0.,.86));` : `  outgoingLight+=sr*F*${(o.refl ?? .55).toFixed(2)}*(.35+.65*uWet);`}
  ${o.glow ? `outgoingLight+=diffuseColor.rgb*uLamp*${o.glow.toFixed(2)};` : ''}
  outgoingLight=haze(outgoingLight,vWP); }
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'steel' + JSON.stringify({ ...o, u: 0 });
  return m;
}
export const hullMat = steel(), jetMat = steel({ roughness: .5, metalness: .25 }, { refl: .75, spec: .7 });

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

/** 把大量小零件合并成一个 draw call */
export class Batch {
  constructor(base = null) { this.g = []; this.base = base; }
  add(geo, color, m) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (m) g.applyMatrix4(m); if (this.base) g.applyMatrix4(this.base);
    const n = g.attributes.normal, c = new THREE.Color(), a = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 1e-4)) n.setXYZ(i, 0, 1, 0); // 退化三角面兜底
    const f = typeof color === 'function', p = g.attributes.position; for (let i = 0; i < n.count; i++) { if (i % 3 === 0) c.set(f ? color((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3) : color); c.toArray(a, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this;
  }
  box(w, h, d, x, y, z, c, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, mat4(x, y, z, rx, ry, rz)); }
  cyl(r0, r1, h, x, y, z, c, seg = 10, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), c, mat4(x, y, z, rx, ry, rz)); }
  sph(r, x, y, z, c, seg = 12, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)), c, mat4(x, y, z, 0, 0, 0, sx, sy, sz)); }
  rod(a, b, r, c, seg = 5, r2 = r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return this.add(new THREE.CylinderGeometry(r2, r, L, seg), c, new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), _q, new THREE.Vector3(1, 1, 1))); }
  geo() { const g = mergeGeometries(this.g); this.g = []; return g; }
  build(mat = hullMat, { cast = true, receive = true, mirror = true } = {}) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = receive; if (mirror) m.layers.enable(1); return m; }
}

// ---------- 画布贴图 ----------
export const textTex = []; // 字体加载后需要重绘的贴图
export function canvasTex(w, h, draw, text = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.redraw = () => { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; }; if (text) textTex.push(t); return t;
}
export const STENCIL = '"Saira Stencil One","Impact","Arial Narrow",sans-serif';
