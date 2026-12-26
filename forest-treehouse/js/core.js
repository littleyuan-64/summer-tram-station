// 共享工具：赛璐璐材质、描边、几何批处理、防 NaN 函数、噪声、画布贴图
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- 全局 uniform（所有材质共用同一份引用） ----------
export const U = {
  uT: { value: 0 }, uR: { value: 0 }, uWind: { value: 1 },             // 风的相位、真实时间、风的幅度
  uWet: { value: 0 }, uLamp: { value: .5 },                            // 湿润程度、室内灯光
  uRim: { value: new THREE.Color('#eaf8ff') }, uInk: { value: new THREE.Color('#3b4248') },
  uFogC: { value: new THREE.Color('#d6ebee') }, uFogR: { value: new THREE.Vector2(60, 420) },
  uDap: { value: .3 },                                                 // 林间光斑强度
  uMu: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uMc: { value: Array.from({ length: 10 }, () => new THREE.Vector3()) }, // 蘑菇照亮四周：位置+半径、颜色×亮度
  uSun: { value: new THREE.Vector3(-.5, .7, .4) }, uSunC: { value: new THREE.Color('#fff') },
};

let seed = 19890729;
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
    Object.assign(s.uniforms, U, mat.userData.u || {});
    let v = s.vertexShader;
    v = v.replace('#include <common>', `#include <common>
uniform float uT,uWind; varying vec3 vWP; ${o.leaf ? 'attribute vec3 aN; attribute float aRot;' : ''} ${SAFE} ${SWAY} ${o.mg && !depth ? 'uniform vec4 uMu[10]; uniform vec3 uMc[10]; varying vec3 vMG;' : ''}`);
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
#endif
${o.mg ? 'vMG=vec3(0.); for(int i=0;i<10;i++){ vec3 md=vWP-uMu[i].xyz; vMG+=uMc[i]*exp(-min(dot(md,md)/max(uMu[i].w*uMu[i].w,1e-3),30.)); }' : ''}`);
      let f = s.fragmentShader;
      f = f.replace('#include <common>', `#include <common>
uniform float uLamp,uWet,uT,uDap${o.wave ? ',uWind' : ''}; ${o.mg ? 'varying vec3 vMG;' : ''} ${o.mush ? 'uniform float uG; uniform vec3 uGC;' : ''} uniform vec3 uRim,uSunC,uSun; varying vec3 vWP; ${SAFE} ${NOISE}`);
      f = f.replace('#include <color_fragment>', `#include <color_fragment>
{ float pn=vnoise(vWP*vec3(1.1,1.7,1.1))*.5+vnoise(vWP*vec3(4.,2.4,4.)+7.)*.32+vnoise(vWP*vec3(15.,5.,15.))*.18;
  diffuseColor.rgb*=mix(vec3(.90,.93,1.0),vec3(1.09,1.06,1.0),ss(.28,.72,pn));
  ${o.ground || o.moss ? `float up=nz((vec4(nz(vNormal),0.)*viewMatrix).xyz).y;` : ''}
  ${o.ground ? `float st=vnoise(vec3(vWP.x*.6,vWP.y*2.6,vWP.z*.6)),dy=-vWP.y+(pn-.5)*.5;
  vec3 rk=mix(vec3(.36,.30,.28),vec3(.62,.53,.45),ss(.35,.65,st)*.8); rk=mix(rk,vec3(.38,.48,.32),ss(.45,.75,vnoise(vWP*1.2+4.))*ss(4.,1.,dy)*.7);
  rk=mix(vec3(.45,.34,.27)*(.85+st*.3),rk,ss(.85,1.,dy)); rk=mix(vec3(.60,.59,.56),rk,ss(.22,.28,dy)); diffuseColor.rgb=rk*mix(1.,.62,ss(2.,10.,dy));` : ''}
  ${o.wave ? `{ float gp=uT*.7-vWP.x*.16-vWP.z*.07+(n2(vWP.xz*.35)-.5)*1.6,gb=ss(.45,1.,sin(gp))*ss(.25,.7,n2(vWP.xz*vec2(.5,.9)-vec2(uT*.5,uT*.2))); diffuseColor.rgb*=1.+gb*min(uWind,1.6)*${o.wave.toFixed(3)}*vec3(1.05,1.,.55); }` : ''}
  ${o.road ? `diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.71,.79),uWet);` : `diffuseColor.rgb*=mix(vec3(1.),vec3(.90,.94,.97),uWet);`}
  ${o.moss ? `float mo=ss(.57,.67,vnoise(vWP*1.7)*.6+vnoise(vWP*6.)*.4+up*.07-.02)*ss(-.3,.4,up); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.43,.19)*(.8+pn*.5),mo*.85);` : ''} }`);
      if (o.wind || o.soft || o.flag) f = f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); // 薄片两面同亮，模拟透光
      f = f.replace('#include <opaque_fragment>', `{ vec3 hv=nz(nz(vViewPosition)+nz((viewMatrix*vec4(uSun,0.)).xyz)); float hl=max(dot(normal,hv),0.);
  ${o.gloss ? `outgoingLight+=uSunC*ss(.90,.965,hl${o.leaf ? '*(.82+.3*vnoise(vWP*7.))' : ''})*${o.gloss.toFixed(3)}*(.2+.8*uWet);` : ''}
  ${o.trans ? `{ vec3 sv=nz((viewMatrix*vec4(uSun,0.)).xyz); float bl=pw(max(dot(-nz(vViewPosition),sv),0.),2.)*.75+.25; outgoingLight+=diffuseColor.rgb*vec3(.12,.15,.02)*(.4+.6*uSunC); outgoingLight+=diffuseColor.rgb*uSunC*bl*${o.trans.toFixed(3)}*(.55+.45*vnoise(vWP*2.3)); }` : ''}
  ${o.self ? `outgoingLight+=diffuseColor.rgb*vec3(1.,.82,.55)*${o.self.toFixed(3)}*uLamp;` : ''} }{ float rm=1.-max(dot(nz(vViewPosition),normal),0.); outgoingLight+=uRim*ss(.55,1.,rm)*${(o.rim ?? .22).toFixed(3)}*(.4+diffuseColor.rgb); }
${o.leaf ? '' : `{ vec2 dq=vWP.xz-uSun.xz/max(uSun.y,.3)*vWP.y; float da=ss(.50,.62,n2(dq*.62+uT*.05)*.62+n2(dq*1.7-uT*.07)*.38); outgoingLight+=diffuseColor.rgb*uSunC*da*uDap*(.25+.75*max(dot(normal,nz((viewMatrix*vec4(uSun,0.)).xyz)),0.)); }`}
${o.mg ? 'outgoingLight+=vMG*(diffuseColor.rgb*1.1+.06);' : ''}
${o.mush ? '{ float lu=dot(diffuseColor.rgb,vec3(.3,.59,.11)),mr=1.-max(dot(nz(vViewPosition),normal),0.),gl=ss(.30,.95,lu); outgoingLight=outgoingLight*(1.-.55*min(uG,1.))+uG*mix(uGC*.20,mix(uGC,vec3(1.),.22),gl)*(.34+.66*gl+.34*mr*mr); }' : ''}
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
    const fn = typeof color === 'function', cs = []; if (fn && color.v) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) cs.push(color(p.getX(i), p.getY(i), p.getZ(i))); } else if (fn) { const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) cs.push(color((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3)); }
    if (m) g.applyMatrix4(m); if (this.base) g.applyMatrix4(this.base);
    { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (!(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 1e-4)) n.setXYZ(i, 0, 1, 0); } // 退化三角面：零法线兜底
    hullNormals(g);
    const c = new THREE.Color(), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { if (fn && color.v) c.copy(cs[i]); else if (i % 3 === 0) c.set(fn ? cs[i / 3] : color); c.toArray(a, i * 3); }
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
export const JP = '"Dela Gothic One","Hiragino Maru Gothic ProN","Yu Gothic","Noto Sans JP","PingFang SC","Microsoft YaHei",sans-serif';
export const HAND = '"Yusei Magic","Hiragino Maru Gothic ProN","Yu Gothic","Noto Sans JP","PingFang SC","Microsoft YaHei",sans-serif';
export const txt = (w, h, f) => { const t = canvasTex(w, h, f); textTex.push(t); return t; };
export function panel(w, h, tex, x, y, z, ry = 0, extra = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon({ map: tex, ...extra })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; return m;
}

/** 有厚度的曲面：屋顶、篷布 */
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

// ---------- 灯光光晕 ----------
export const glowTex = canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
export const glows = [];
export function glow(size, color, x, y, z, k = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }));
  s.scale.setScalar(size); s.position.set(x, y, z); s.userData.k = k; glows.push(s); return s;
}
