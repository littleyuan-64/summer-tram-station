// 共享工具：全局 uniform、防 NaN 函数、噪声与焦散贴图、水下材质（焦散、雾、局部灯、探照灯、荧光）、几何批处理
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

// ---------- 可平铺焦散贴图：扭曲的泰森多边形边线；两层反向滚动取较小值，就得到流动的光网 ----------
const cauTex = (() => {
  const N = 256, M = 7, P = Array.from({ length: M * M }, () => [rnd() * .8 + .1, rnd() * .8 + .1]), d = new Uint8Array(N * N * 4), TAU = Math.PI * 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let u = x / N, v = y / N; const uu = u + .018 * Math.sin(TAU * (v * 3 + .1)) + .010 * Math.sin(TAU * (v * 5 + u * 2)), vv = v + .018 * Math.sin(TAU * (u * 3 + .6)) + .010 * Math.cos(TAU * (u * 5 - v * 2)); u = uu * M; v = vv * M; const i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = P[((j + q) % M + M) % M * M + ((i + p) % M + M) % M], e = Math.hypot(i + p + c[0] - u, j + q + c[1] - v); if (e < a) { b = a; a = e; } else if (e < b) b = e; }
    const e = b - a, k = Math.exp(-e * 7) * .85 + Math.exp(-e * 2.2) * .15, o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = clamp(k) * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();

// ---------- 全局 uniform（所有材质共用同一份引用） ----------
export const NL = 7, DOME = { R: 4, y: 2.5, f: 1.3 }; // 穹顶半径、球心高度、室内地板高度
export const U = {
  uR: num(0), uT: num(0), uAmp: num(1), uPx: num(1), uN: { value: noiseTex }, uC: { value: cauTex }, uSunD: vec(.2, 1, .2), uSunC: col('#fff'), uCau: num(1), uBio: num(1), uWarm: num(1), uFog: num(.014), uPing: { value: new THREE.Vector4(0, 0, 0, -1) },
  uWT: col('#1d5f9a'), uWH: col('#0e3f78'), uWD: col('#041230'), uWS: num(0), // 水色：上方、水平、下方；水面亮斑强度
  uLp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
  uSp: { value: [0, 1].map(() => new THREE.Vector4(0, -99, 0, 20)) }, uSd: { value: [0, 1].map(() => new THREE.Vector4(1, 0, 0, .95)) }, uSc: { value: [0, 1].map(() => new THREE.Vector3()) }, // 探照灯：位置+射程、方向+锥角余弦、颜色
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
/** 预乘混合：rgb 直接相加，alpha 决定遮住多少背景；alpha=0 即纯发光 */
export const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

/** 水体：方向决定水色，雾按 FogExp2 公式衰减并混向该方向的水色，远处物体自然融进海水 */
export const WATER = /* glsl */`
uniform vec3 uWT,uWH,uWD,uSunD,uSunC;uniform float uFog,uCau,uT,uR,uWS;uniform sampler2D uN,uC;
vec3 waterC(vec3 d){float y=d.y;vec3 c=mix(uWH,uWT,pw(clamp(y,0.,1.),.75));c=mix(c,uWD,pw(clamp(-y*1.25,0.,1.),.70));float s=max(dot(d,nz(uSunD)),0.);return c+uWT*uWS*(pw(s,5.)*.55+pw(s,40.)*.9);}
float fogK(float d){float f=d*uFog;return exp(-min(f*f,30.));}
vec3 fogW(vec3 c,vec3 p){vec3 v=p-cameraPosition;return mix(waterC(nz(v)),c,fogK(length(v)));}
// 焦散：沿阳光方向投影到水平面，两层滚动取小；结果截断，绝不为负
float caustic(vec3 p){vec3 s=nz(uSunD);vec2 q=p.xz-s.xz*(p.y/max(s.y,.25));q+=(texture2D(uN,q*.03+uR*.006).ba-.5)*.7;float a=texture2D(uC,q*.105+vec2(uR*.021,uR*.013)).r,b=texture2D(uC,q.yx*.083+vec2(-uR*.017,uR*.019)+.37).r;return clamp(pw(min(a,b)*1.75,1.5),0.,3.);}
`;
const LAMPS = /* glsl */`
uniform vec4 uLp[${NL}],uSp[2],uSd[2],uPing;uniform vec3 uLc[${NL}],uSc[2];uniform float uBio,uWarm;
void lamps(vec3 p,vec3 n,vec3 v,out vec3 df,out vec3 sp){df=sp=vec3(0.);for(int i=0;i<${NL};i++){vec3 l=uLp[i].xyz-p;float d2=dot(l,l),r2=max(uLp[i].w*uLp[i].w,.01),a=1./(1.+6.*d2/r2);a*=ss(2.2,.3,d2/r2);vec3 L=nz(l);df+=uLc[i]*a*(max(dot(n,L),0.)*.8+.2);sp+=uLc[i]*a*pw(max(dot(n,nz(L+v)),0.),30.);}
for(int i=0;i<2;i++){vec3 l=uSp[i].xyz-p;float d=length(l);vec3 L=nz(l);float c=dot(-L,nz(uSd[i].xyz)),k=ss(uSd[i].w,min(uSd[i].w+.035,.9999),c)*(.55+.45*ss(uSd[i].w,1.,c));k*=ss(uSp[i].w,uSp[i].w*.15,d)/(1.+d*d*.012);df+=uSc[i]*k*max(dot(n,L),0.);sp+=uSc[i]*k*pw(max(dot(n,nz(L+v)),0.),36.);}}
`;

/** 水下通用材质。aG = (荧光, 随流摆动幅度, 室内暖光)。o: sand 沙地，grass 实例化海草，inside 室内（几乎不受焦散影响），spec 高光 */
export function sea(p = {}, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, ...p }), F = v => v.toFixed(3);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aG;${o.grass ? 'attribute vec4 aB;' : ''}varying vec3 vWP,vG;uniform float uT,uAmp;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvG=aG;${o.grass ? `{float h=position.y,k=h*h;transformed.xz+=vec2(sin(uT*1.25+aB.x+h*2.1)+.55*sin(uT*.6+aB.x*.3)+.35,cos(uT*.95+aB.x*1.3+h*1.6)*.55)*k*aB.y*uAmp;transformed.y-=k*aB.y*.10*uAmp;}` : `if(aG.y>0.)transformed+=vec3(sin(uT*1.15+position.x*.8+position.z*.6)+.35,0.,cos(uT*.9+position.z*.9+position.x*.4)*.7)*aG.y*uAmp;`}`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vG;${SAFE}${WATER}${LAMPS}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );directLight.color*=mix(1.,.42+caustic(vWP)*1.35,clamp(uCau,0.,1.)*${o.inside ? '.25' : '1.'});`))
      .replace('#include <opaque_fragment>', `{vec3 nW=nz((vec4(normal,0.)*viewMatrix).xyz),V=nz(cameraPosition-vWP);vec3 df,sp;lamps(vWP,nW,V,df,sp);outgoingLight+=diffuseColor.rgb*df+sp*${F(o.spec ?? .12)};
float fr=pw(1.-clamp(dot(nW,V),0.,1.),3.);outgoingLight+=waterC(reflect(-V,nW))*fr*${F(o.rim ?? .22)};outgoingLight+=diffuseColor.rgb*vG.x*uBio*(1.1+fr*1.3+.25*sin(uR*.8+vWP.x*.7+vWP.z*.5))+diffuseColor.rgb*vG.z*uWarm;
float pg=uPing.w<0.?0.:exp(-min(pw(abs(length(vWP-uPing.xyz)-uPing.w)*1.6,2.),30.))*ss(26.,4.,uPing.w);outgoingLight+=(vec3(.12,.55,.62)*.5+diffuseColor.rgb*vG.x*2.5)*pg;outgoingLight=fogW(outgoingLight,vWP);}
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`);
    if (o.sand) f = f.replace('#include <color_fragment>', `#include <color_fragment>\n{vec4 a=texture2D(uN,vWP.xz*.21),b=texture2D(uN,vWP.xz*.9);diffuseColor.rgb*=.80+.26*a.r+.16*b.r;}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec4 a=texture2D(uN,vWP.xz*.16);float up=ss(.55,.9,(vec4(normal,0.)*viewMatrix).y),q=dot(vWP.xz,vec2(1.1,3.6))+(a.r-.5)*9.;vec2 g=vec2(.29,.95)*cos(q)*.16+(texture2D(uN,vWP.xz*.8).ba-.5)*.30;normal=nz(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*up);}`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'sea' + JSON.stringify(o); return m;
}
export const matte = sea(), rock = sea({ color: new THREE.Color(1.55, 1.5, 1.5), roughness: .95, flatShading: true }, { rim: .35 }), metal = sea({ roughness: .38, metalness: .35 }, { spec: .45, rim: .5 }), indoor = sea({ roughness: .7 }, { inside: 1, rim: .05, spec: .08 }), paint = sea({ roughness: .32 }, { spec: .5, rim: .45 });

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

const V3 = THREE.Vector3;
/** 把大量小零件合并成一个 draw call。gl/sw/wm 为接下来零件的荧光、摆动、暖光；三者可传函数 (x,y,z)=>值 */
export class Batch {
  constructor(base = null) { this.g = []; this.base = base; this.gl = this.sw = this.wm = 0; }
  add(geo, color, m) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); if (m) g.applyMatrix4(m); if (this.base) g.applyMatrix4(this.base);
    const p = g.attributes.position, n = g.attributes.normal, N = p.count, a = new Float32Array(N * 3), G = new Float32Array(N * 3), f = typeof color === 'function', c = new THREE.Color(f ? '#fff' : color), ev = (q, i) => typeof q === 'function' ? q(p.getX(i), p.getY(i), p.getZ(i)) : q;
    for (let i = 0; i < N; i++) { if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 1e-4)) n.setXYZ(i, 0, 1, 0); if (f) color(c, p.getX(i), p.getY(i), p.getZ(i)); c.toArray(a, i * 3); G[i * 3] = ev(this.gl, i); G[i * 3 + 1] = ev(this.sw, i); G[i * 3 + 2] = ev(this.wm, i); } // 退化三角面兜底
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aG', new THREE.BufferAttribute(G, 3)); this.g.push(g); return this;
  }
  box(w, h, d, x, y, z, c, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, mat4(x, y, z, rx, ry, rz)); }
  cyl(r0, r1, h, x, y, z, c, seg = 12, rx, ry, rz, open = false) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg, 1, open), c, mat4(x, y, z, rx, ry, rz)); }
  sph(r, x, y, z, c, seg = 12, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)), c, mat4(x, y, z, 0, 0, 0, sx, sy, sz)); }
  tor(R, r, x, y, z, c, rx, ry, rz, s = 8, t = 32, arc) { return this.add(new THREE.TorusGeometry(R, r, s, t, arc), c, mat4(x, y, z, rx, ry, rz)); }
  rod(a, b, r, c, seg = 6, r2 = r) { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), L = d.length(); if (L < 1e-5) return this; _q.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); return this.add(new THREE.CylinderGeometry(r2, r, L, seg, 1, !!this.open), c, new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), _q, new V3(1, 1, 1))); }
  build(mat = matte, cast = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); this.g = []; m.castShadow = cast; m.receiveShadow = true; m.layers.enable(1); return m; } // 第 1 层：玻璃折射要拍到的物体
}
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
