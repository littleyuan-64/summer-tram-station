// 共享工具：赛璐璐材质、描边、几何批处理、灯光图、噪声、画布贴图
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- 全局 uniform（所有材质共用同一份引用） ----------
export const GR = 48; // 灯光图覆盖的边长（世界单位）
export const U = {
  uT: { value: 0 }, uR: { value: 0 }, uWind: { value: 1 },          // 风的相位、真实时间、风的幅度
  uRim: { value: new THREE.Color('#7fa0ff') }, uInk: { value: new THREE.Color('#141a33') },
  uFogC: { value: new THREE.Color('#1c2c5c') }, uFogR: { value: new THREE.Vector2(50, 330) },
  uSun: { value: new THREE.Vector3(-.45, .7, .5) }, uSunC: { value: new THREE.Color('#fff') },
  uGlow: { value: null }, uLamp: { value: 1 }, uLampC: { value: new THREE.Color('#ff9a45') }, // 灯光图、灯火强度与颜色
  uFlash: { value: new THREE.Color(0, 0, 0) },                      // 烟花照亮地面的颜色
};

let seed = 20240707;
export const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const rr = (a, b) => a + (b - a) * rnd();
export const pick = a => a[Math.floor(rnd() * a.length)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise2 = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g;
};

// ---------- 数值安全：不同显卡驱动（尤其 Windows 的 ANGLE/D3D11）对未定义运算的结果不同 ----------
// nz：零向量不产生 NaN；pw：底数不为负（MSAA 边缘会把 varying 外插出范围）；ss：允许反向边界、不除零
// fin：按位判断 NaN/Inf，isnan() 与 x!=x 可能被 HLSL 编译器优化掉
export const SAFE = /* glsl */`
vec2 nz(vec2 v){return v*inversesqrt(max(dot(v,v),1e-12));}
vec3 nz(vec3 v){return v*inversesqrt(max(dot(v,v),1e-12));}
float pw(float b,float e){return pow(max(b,1e-6),e);}
float ss(float a,float b,float x){float d=b-a;float t=clamp((x-a)/(abs(d)<1e-6?1e-6:d),0.,1.);return t*t*(3.-2.*t);}
bool badf(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;}
vec4 fin(vec4 c){return vec4(badf(c.r)?0.:clamp(c.r,0.,32.),badf(c.g)?0.:clamp(c.g,0.,32.),badf(c.b)?0.:clamp(c.b,0.,32.),badf(c.a)?0.:clamp(c.a,0.,1.));}
`;
/** 给自定义着色器注入安全函数，并在出口兜底 */
export const safeShader = p => {
  const f = p.fragmentShader, i = f.lastIndexOf('}');
  return { ...p, vertexShader: SAFE + p.vertexShader, fragmentShader: SAFE + f.slice(0, i) + ' gl_FragColor=fin(gl_FragColor);}' };
};
export const shaderMat = p => new THREE.ShaderMaterial(safeShader(p));

export const NOISE = /* glsl */`
float hash1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash1(i),hash1(i+vec3(1,0,0)),f.x),mix(hash1(i+vec3(0,1,0)),hash1(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash1(i+vec3(0,0,1)),hash1(i+vec3(1,0,1)),f.x),mix(hash1(i+vec3(0,1,1)),hash1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;

// ---------- 三段式日漫明暗色阶 ----------
export const ramp = (() => {
  const n = 128, d = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    const v = .06 + .5 * smooth(.47, .52, x) + .3 * smooth(.62, .69, x) + .14 * smooth(.8, 1, x);
    d.set([v * 255, v * 255, v * 255, 255], i * 4);
  }
  const t = new THREE.DataTexture(d, n, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();

const SWAY = /* glsl */`
vec3 swayAt(vec3 w){float g=.6+.4*sin(uT*.7-w.x*.16-w.z*.07);
 return vec3(sin(uT*1.9+w.x*.45+w.z*.3)*.5+.45*g, 0., cos(uT*1.5+w.x*.3-w.z*.4)*.32)*g*uWind;}
`;
function patch(mat, o, depth) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    let v = s.vertexShader;
    v = v.replace('#include <common>', `#include <common>
uniform float uT,uWind; varying vec3 vWP; ${o.leaf ? 'attribute vec3 aN; attribute float aRot;' : ''} ${SAFE} ${SWAY}`);
    if (o.wind) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{ vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float hh=max(position.y,0.);
  vec3 sw=swayAt(ip)*hh*hh*${o.wind.toFixed(3)}; sw.y=-dot(sw.xz,sw.xz)*.4;
  transformed += (transpose(mat3(instanceMatrix))*sw)/max(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),1e-4); }
#endif`);
    // 旗帜 / 门帘：贴图 uv 作为离固定边的距离
    if (o.flag) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
{ float k=${o.flag > 0 ? 'uv.x' : '(1.-uv.y)'}; float ph=modelMatrix[3].x*1.7+modelMatrix[3].z; transformed.z+=(sin(uT*3.1+uv.x*5.+uv.y*3.+ph)*.5+.35*sin(uT*1.3+ph))*k*${Math.abs(o.flag).toFixed(3)}*uWind; }`);
    // 吊挂物：绕顶部支点摆动
    if (o.hang) v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vec3 sw=swayAt(ip*2.3)*${o.hang.toFixed(3)}; transformed+=(transpose(mat3(instanceMatrix))*vec3(sw.x,0.,sw.z))*(-position.y)/max(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),1e-4); }`);
    if (o.leaf) {
      v = v.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=aN;');
      v = v.replace('#include <project_vertex>', `
vec4 c0=instanceMatrix*vec4(0.,0.,0.,1.); vec3 ws=swayAt(c0.xyz); c0.xyz+=ws*${o.leaf.toFixed(3)}*(.35+.65*clamp(c0.y*.1,0.,1.));
vec4 mvPosition=modelViewMatrix*c0; float sc=length(instanceMatrix[0].xyz);
float ra=aRot+ws.x*.16+sin(uT*3.1+aRot*9.)*.05*uWind; mvPosition.xy+=mat2(cos(ra),sin(ra),-sin(ra),cos(ra))*position.xy*sc;
gl_Position=projectionMatrix*mvPosition;`);
    }
    if (!depth) {
      v = v.replace('#include <fog_vertex>', `#include <fog_vertex>
vWP=(modelMatrix*vec4(transformed,1.)).xyz;
#ifdef USE_INSTANCING
vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#endif`);
      let f = s.fragmentShader;
      f = f.replace('#include <common>', `#include <common>
uniform float uLamp; uniform vec3 uRim,uSunC,uLampC,uFlash; uniform sampler2D uGlow; varying vec3 vWP; ${SAFE} ${NOISE}`);
      f = f.replace('#include <color_fragment>', `#include <color_fragment>
{ float pn=vnoise(vWP*vec3(1.1,1.7,1.1))*.5+vnoise(vWP*vec3(4.,2.4,4.)+7.)*.32+vnoise(vWP*vec3(15.,5.,15.))*.18;
  diffuseColor.rgb*=mix(vec3(.90,.93,1.0),vec3(1.09,1.06,1.0),ss(.28,.72,pn));
  ${o.ground || o.moss ? `float up=nz((vec4(nz(vNormal),0.)*viewMatrix).xyz).y;` : ''}
  ${o.ground ? `float st=vnoise(vec3(vWP.x*.5,vWP.y*2.4,vWP.z*.5));
  vec3 rock=mix(vec3(.20,.22,.30),vec3(.42,.43,.47),step(.5,st)*.55+st*.45); rock=mix(rock,vec3(.17,.33,.22),ss(.5,.62,vnoise(vWP*1.3+4.))*ss(-6.,1.,vWP.y)*.8);
  diffuseColor.rgb=mix(rock,diffuseColor.rgb,ss(.60,.78,up+(pn-.5)*.2)); diffuseColor.rgb*=mix(.55,1.,ss(-13.,-1.,vWP.y));` : ''}
  ${o.moss ? `float mo=ss(.5,.58,vnoise(vWP*1.7)*.6+vnoise(vWP*6.)*.4+up*.07-.02)*ss(-.3,.4,up); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.36,.17)*(.8+pn*.5),mo*.85);` : ''} }`);
      if (o.wind || o.soft || o.flag) f = f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); // 薄片两面同亮，模拟透光
      f = f.replace('#include <opaque_fragment>', `{ vec4 gm=texture2D(uGlow,vWP.xz/${GR.toFixed(1)}+.5); float gy=vWP.y-(gm.g*24.-6.); float ga=gm.r*2.*exp(-gy*gy*.10); ga=ga*.7+.18*ss(.22,.28,ga)+.2*ss(.6,.68,ga);
  vec3 wn=nz((vec4(normal,0.)*viewMatrix).xyz); outgoingLight+=diffuseColor.rgb*uLampC*ga*1.6*uLamp*(.8+.2*wn.y); outgoingLight+=diffuseColor.rgb*uFlash*(.55+.45*wn.y);
  ${o.self ? `outgoingLight+=diffuseColor.rgb*${o.self.toFixed(3)}*uLamp;` : ''} }{ float rm=1.-max(dot(nz(vViewPosition),normal),0.); outgoingLight+=uRim*ss(.55,1.,rm)*${(o.rim ?? .22).toFixed(3)}*(.4+diffuseColor.rgb); }
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`);
      s.fragmentShader = f;
    }
    s.vertexShader = v;
  };
  mat.customProgramCacheKey = () => JSON.stringify(o) + !!depth;
  return mat;
}
export const toon = (p = {}, o = {}) => patch(new THREE.MeshToonMaterial({ gradientMap: ramp, ...p }), o, false);
export const depthMat = (p, o) => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...p }), o, true);
export const solid = toon({ vertexColors: true });
export const stone = toon({ vertexColors: true }, { moss: 1 });
export { SWAY };

// ---------- 反向外壳描边 ----------
export const ink = shaderMat({
  side: THREE.BackSide, uniforms: { uInk: U.uInk, uFogC: U.uFogC, uFogR: U.uFogR },
  vertexShader: `attribute vec3 aO; varying float vD; void main(){vec4 m=modelViewMatrix*vec4(position,1.);vD=length(m.xyz);
   m.xyz+=nz(normalMatrix*aO)*clamp(vD*.00105,.0016,.055); gl_Position=projectionMatrix*m;}`,
  fragmentShader: `uniform vec3 uInk,uFogC;uniform vec2 uFogR;varying float vD;void main(){gl_FragColor=vec4(mix(uInk,uFogC,ss(uFogR.x*.6,uFogR.y,vD)),1.);}`,
});

function hullNormals(g) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i), v = [n.getX(i), n.getY(i), n.getZ(i)]; let l = m.get(k); if (!l) m.set(k, l = []);
    if (!l.some(q => q[0] * v[0] + q[1] * v[1] + q[2] * v[2] > .98)) l.push(v);
  }
  const o = new Float32Array(p.count * 3), t = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { t.set(0, 0, 0); for (const q of m.get(key(i))) t.add({ x: q[0], y: q[1], z: q[2] }); if (t.lengthSq() < 1e-6) t.set(n.getX(i), n.getY(i), n.getZ(i)); t.normalize().toArray(o, i * 3); }
  g.setAttribute('aO', new THREE.BufferAttribute(o, 3));
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

/** 把大量小零件合并成一个 draw call，并自动生成描边 */
export class Batch {
  constructor() { this.g = []; this.base = null; }
  add(geo, color, m) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (m) g.applyMatrix4(m); if (this.base) g.applyMatrix4(this.base);
    hullNormals(g);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this;
  }
  box(w, h, d, x, y, z, c, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, mat4(x, y, z, rx, ry, rz)); }
  cyl(r0, r1, h, x, y, z, c, seg = 12, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), c, mat4(x, y, z, rx, ry, rz)); }
  sph(r, x, y, z, c, sx = 1, sy = 1, sz = 1, seg = 16) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)), c, mat4(x, y, z, 0, 0, 0, sx, sy, sz)); }
  torus(r, t, x, y, z, c, rx, ry, rz, arc = Math.PI * 2, seg = 28) { return this.add(new THREE.TorusGeometry(r, t, 6, seg, arc), c, mat4(x, y, z, rx, ry, rz)); }
  rod(a, b, r, c, seg = 6, r2 = r) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return this.add(new THREE.CylinderGeometry(r2, r, L, seg), c, new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), _q, new THREE.Vector3(1, 1, 1)));
  }
  build({ outline = true, cast = true, receive = true, mat = solid } = {}) {
    const g = mergeGeometries(this.g), G = new THREE.Group(), m = new THREE.Mesh(g, mat);
    m.castShadow = cast; m.receiveShadow = receive; G.add(m);
    if (outline) G.add(new THREE.Mesh(g, ink));
    this.g = []; return G;
  }
}

/** 手写三角面 */
export class Tri {
  constructor() { this.p = []; this.n = []; this.c = []; }
  v(p, n, c) { this.p.push(...p); this.n.push(...n); if (c) this.c.push(c.r, c.g, c.b); }
  quad(a, b, c, d, na, nb = na, nc = nb, nd = na, col) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const f = (u[1] * w[2] - u[2] * w[1]) * na[0] + (u[2] * w[0] - u[0] * w[2]) * na[1] + (u[0] * w[1] - u[1] * w[0]) * na[2];
    const L = f >= 0 ? [[a, na], [b, nb], [c, nc], [a, na], [c, nc], [d, nd]] : [[a, na], [c, nc], [b, nb], [a, na], [d, nd], [c, nc]];
    for (const [p, n] of L) this.v(p, n, col);
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g;
  }
}

// ---------- 画布贴图 ----------
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.redraw = () => { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; };
  return t;
}
export const textTex = []; // 字体加载后需要重绘的贴图
export const JP = '"Yuji Syuku","Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Songti SC","SimSun",serif';
export function panel(w, h, tex, x, y, z, ry = 0, extra = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon({ map: tex, ...extra })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; return m;
}

// ---------- 灯火登记：光晕精灵与灯光图都从这里生成 ----------
export const lamps = [];
/** x,y,z 位置；r 照亮半径；i 亮度；h 光晕大小 */
export const lamp = (x, y, z, r = 3, i = .5, h = 1) => { const l = { x, y, z, r, i, h, boost: 0 }; lamps.push(l); return l; };
/** 把所有灯烘焙成一张俯视图：R 亮度，G 光源高度。几十盏灯只花一次贴图采样 */
export function bakeGlow() {
  const n = 256, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + .5) / n - .5) * GR, z = ((j + .5) / n - .5) * GR; let a = 0, y = 0, w = 1e-5;
    for (const l of lamps) { const q = ((l.x - x) ** 2 + (l.z - z) ** 2) / (l.r * l.r); if (q > 5) continue; const e = l.i * Math.exp(-q * 1.6); a += e; y += e * (l.y - .9); w += e; }
    const k = (j * n + i) * 4; d[k] = clamp(1.15 * (1 - Math.exp(-a)) / 2) * 255; d[k + 1] = clamp((y / w + 6) / 24) * 255; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uGlow.value = t;
}
/** 由函数 f(u,v)->[x,y,z] 生成有厚度的曲面（屋顶、篷布） */
export function sheet(f, nu, nv, th = .12) {
  const pos = [], idx = [], W = nu + 1, N = W * (nv + 1);
  for (const o of [0, -th]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); pos.push(p[0], p[1] + o, p[2]); }
  const q = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; q(a, a + W, a + W + 1, a + 1); q(N + a, N + a + 1, N + a + W + 1, N + a + W); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g = g.toNonIndexed();
  const e = [], P = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]], side = (a, b) => { e.push(...P(a), ...P(a + N), ...P(b + N), ...P(a), ...P(b + N), ...P(b)); };
  for (let i = 0; i < nu; i++) { side(i + 1, i); side(nv * W + i, nv * W + i + 1); } for (let j = 0; j < nv; j++) { side(j * W, j * W + W); side(j * W + W + nu, j * W + nu); }
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(e, 3)); s.computeVertexNormals(); return mergeGeometries([g, s]);
}
