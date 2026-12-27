// 共享工具：全局 uniform、防 NaN 函数、噪声贴图、井内分析光照（灯带、植物灯、局部灯）、混凝土/金属/岩土材质、几何批处理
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


// ---------- 井筒尺寸（单位：米） ----------
export const NL = 7, PI = Math.PI, DEG = PI / 180, R = 6, RO = 6.9, LV = 3.4, TOP = 17.2, HOLE = 3.15, CUT = 80; // 内径、外径、层高、井口高度、井口半径、剖面半角
export const FLOORS = [4, 3, 2, 1, 0].map(i => i * LV), LIFT_A = 108; // B1…B5 的标高；电梯所在角度
export const T0 = 1.9, TS = 1.75, NT = 6, TR = 2.75; // 水培塔：首层高度、层距、层数、半径
export const SUN = new THREE.Vector3(-.300, .866, .400).normalize(), SHX = SUN.x / SUN.y, SHZ = SUN.z / SUN.y;

// ---------- 全局 uniform（所有材质共用同一份引用） ----------
export const U = {
  uR: num(0), uPx: num(1), uN: { value: noiseTex }, uStrip: vec(1, 1, 1), uSpot: num(0), uGA: vec(1, 1, 1), uGB: vec(1, 1, 1), uAmb: col('#456'), uBeam: vec(1, 1, 1), uFan: num(0),
  uLp: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) }, // 局部灯：位置+半径、颜色×亮度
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


const f3 = v => v.toFixed(4);
/** 井内光照：灯带照亮井壁与走廊，植物灯照亮各层作物，另有少量局部灯。全部解析计算，不增加阴影贴图 */
export const LIGHT = /* glsl */`
uniform vec3 uStrip,uGA,uGB,uAmb,uBeam;uniform float uSpot;uniform vec4 uLp[${NL}];uniform vec3 uLc[${NL}];
float ang(vec3 p){return atan(p.x,abs(p.x)+abs(p.z)<1e-4?1.:-p.z);} // 0 在井筒正后方，断点落在剖开的一侧
vec3 tierC(float i){return mod(i,2.)<.5?uGA:uGB;}
float pool(float a){return mix(1.,pw(.5+.5*cos(a*9.),4.)*1.9,uSpot);} // 夜间只亮部分灯段
vec3 siloL(vec3 p,vec3 n){float r=length(p.xz);vec3 q=vec3(nz(p.xz),0.),c=vec3(0.);
 float y=p.y+.24,d=${f3(LV)}-mod(y,${f3(LV)}),in1=ss(6.30,5.96,r)*ss(2.4,5.3,r)*ss(-.6,-.1,p.y)*ss(16.6,16.3,p.y);
 float fc=.22+.42*max(n.y,0.)+.70*max(-dot(n.xz,q.xy),0.);c+=uStrip*in1*fc*(1.05*exp(-d*.85)+.13)*pool(ang(p));
 float k=(p.y-${f3(T0)}+.02)/${f3(TS)},i=floor(k),h=(1.-fract(k))*${f3(TS)},in2=ss(3.10,2.72,r)*ss(-.02,0.,k)*ss(${f3(NT + .02)},${f3(NT)},k);
 c+=tierC(i)*in2*(.30+.80*max(n.y,0.)+.30*max(dot(n.xz,q.xy),0.))*1.7/(1.+h*h*.9);
 return c;}
vec3 envE(vec3 d,vec3 p,float rf){float y=clamp(d.y,-1.,1.);vec3 q=vec3(nz(p.xz),0.);float c=max(-dot(d.xz,q.xy),0.);return uAmb*(.35+.65*ss(-.7,.9,y))+(uStrip*.30*exp(-abs(y-.35)/(.06+rf*.5))+(uGA+uGB)*.16*c*c*(1.-rf*.5))*ss(7.2,6.2,length(p.xz));}
void lamps(vec3 p,vec3 n,vec3 v,float sh,out vec3 df,out vec3 sp){df=sp=vec3(0.);for(int i=0;i<${NL};i++){vec3 l=uLp[i].xyz-p;float d2=dot(l,l),r2=max(uLp[i].w*uLp[i].w,.01),a=1./(1.+6.*d2/r2);a*=ss(1.,.15,d2/r2);vec3 L=nz(l);df+=uLc[i]*a*(.15+.85*max(dot(n,L),0.));sp+=uLc[i]*a*pw(max(dot(n,nz(L+v)),0.),sh);}}
float occ(vec3 p){float r=length(p.xz);return r>6.95||p.y>${f3(TOP - .1)}?1.:mix(.34,.80,ss(0.,17.,p.y))*mix(.75,1.,ss(6.,5.3,r));} // 越深越暗
float lineAA(float x,float w){float f=abs(fract(x-.5)-.5),a=max(fwidth(x),1e-4);return (1.-ss(w-a,w+a,f))*clamp(w*2./a+.1,0.,1.);}
`;
export const WP = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec2 vQ;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvQ=uv;{vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nvWP=(modelMatrix*w).xyz;}');
const KIND = {
  // 清水混凝土：模板缝、对拉螺栓孔、水渍；内壁下段有灰绿色墙裙和黄色腰线
  con: `float a=ang(vWP),r=length(vWP.xz);vec4 n1=texture2D(uN,vQ*.09),n2=texture2D(uN,vQ*.61),n3=texture2D(uN,vQ*2.3);float v=.72+.34*n1.r+.16*(n2.r-.5)+.14*(n3.r-.5);
bool wall=abs(r-6.)<.03&&vWP.y>.02&&vWP.y<16.38;if(wall){vec2 g=vec2(a*6./1.5708,vWP.y/1.7);float s=max(lineAA(g.x,.007),lineAA(g.y,.007));vec2 h=abs(fract(g*2.)-.5);float hd=length((h-.0)*vec2(.785,.85));v*=1.-.50*s;v*=1.-.55*ss(.045,.030,hd);
float st=texture2D(uN,vec2(a*2.6,vWP.y*.035)).r;v*=1.-.42*ss(.52,.78,st);float ly=mod(vWP.y,${f3(LV)});float w=ss(1.12,1.10,ly),wr=ss(.30,.62,n2.r+n3.r*.3);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.150,.140),w*.86*wr);float yl=ss(1.10,1.11,ly)*ss(1.20,1.19,ly);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.48,.03),yl*wr);}
else {float ag=ss(.60,.72,texture2D(uN,vQ*1.4+.3).r);v*=1.+.20*ag;}diffuseColor.rgb*=v;`,
  // 拉丝金属：沿一个方向拉长的细纹 + 划痕与积灰
  met: `vec4 n1=texture2D(uN,vQ*.35);float br=texture2D(uN,vQ*vec2(.5,14.)).r,sc=ss(.66,.80,texture2D(uN,vQ*1.1+.4).g);diffuseColor.rgb*=.80+.30*n1.r+.13*(br-.5);diffuseColor.rgb*=1.-.22*sc;gR=(br-.5)*.20+(n1.r-.5)*.22+sc*.14;`,
  // 警示条纹：45° 黄黑斜纹，漆面有磨损
  haz: `float s=fract((vQ.x+vQ.y)*2.4),e=max(fwidth((vQ.x+vQ.y)*2.4),1e-4);float k=ss(.5-e,.5+e,s)*ss(1.,1.-e*2.,s);float wr=ss(.70,.58,texture2D(uN,vQ*.9).r*.7+texture2D(uN,vQ*3.7).r*.3);diffuseColor.rgb=mix(vec3(.16,.17,.17),mix(vec3(.86,.53,.02),vec3(.025),k),wr);`,
  // 岩土剖面：横向沉积纹理
  soil: `vec4 n1=texture2D(uN,vQ*vec2(.10,.42)),n2=texture2D(uN,vQ*.8);float b=texture2D(uN,vec2(vQ.x*.025,vWP.y*.55)).r;diffuseColor.rgb*=.52+.50*n1.r+.42*(b-.5)+.42*n2.r;gR=.0;`,
  dec: ``,
};
/** 主材质。kind：con 混凝土，met 金属，haz 警示条纹，soil 岩土，dec 贴花 */
export function surf(kind, p = {}, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0, ...p }), bump = o.bump ?? .02;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = WP(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vQ;uniform sampler2D uN;float gR;${SAFE}${LIGHT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ngR=0.;{${KIND[kind]}}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gR,.12,1.);')
      // 自写凹凸：全程用 nz 防零，不使用内置 bumpMap（其 normalize 在退化像素上可能得到 NaN）
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump ? `{vec2 g=(texture2D(uN,vQ*${f3(o.bs ?? .8)}).ba-.5)+(texture2D(uN,vQ*${f3((o.bs ?? .8) * 3.7)}).ba-.5)*.7;vec3 t=nz(cross(normal,abs(normal.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(normal,t);vec3 nn=nz(normal-(t*g.x+b*g.y)*${f3(bump * 20)});if(dot(nn,nn)>.5)normal=nn;}` : ''}`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=occ(vWP);')
      .replace('#include <opaque_fragment>', `{vec3 nW=nz((vec4(normal,0.)*viewMatrix).xyz),V=nz(cameraPosition-vWP),R=reflect(-V,nW);float nv=clamp(dot(nW,V),0.,1.),Fr=pw(1.-nv,5.);vec3 df,sp;lamps(vWP,nW,V,28.,df,sp);
vec3 f0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor),alb=diffuseColor.rgb*(1.-metalnessFactor*.55);outgoingLight+=alb*(df+siloL(vWP,nW))+sp*(f0+.03)*(1.-roughnessFactor)*1.4;outgoingLight+=envE(R,vWP,roughnessFactor)*(f0+(1.-f0)*Fr*(1.-roughnessFactor)*.7)*occ(vWP)*1.5;}
#include <opaque_fragment>
gl_FragColor=fin(gl_FragColor);`);
  }; m.customProgramCacheKey = () => 'surf' + kind + JSON.stringify(o); return m;
}
export const concrete = surf('con', { roughness: .92 }, { bump: .012 }), metal = surf('met', { roughness: .42, metalness: .72 }, { bump: 0 }), paint = surf('met', { roughness: .52, metalness: .08 }, { bump: 0 }), hazard = surf('haz', { roughness: .55 }, { bump: 0 }), soil = surf('soil', { roughness: 1 }, { bump: .035, bs: .5 });
/** 自发光件（灯带、LED、指示灯）：颜色 × 亮度；strip 为真时跟随灯带颜色与夜间分段 */
export const glow = (k = 1) => new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(k, k, k) });
export const stripMat = shaderMat({ uniforms: U, vertexShader: `varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`, fragmentShader: `varying vec3 w;${LIGHT}void main(){gl_FragColor=vec4(uStrip*(.04+1.75*pool(ang(w))*mix(1.,.85,uSpot))+.02,1.);}` });

/** 角度制扇形实体，uv 以米为单位；o: n 分段，end 是否封两端，rf(a,y) 外表面半径，ny 竖向分段 */
export function sector(r0, r1, y0, y1, a0, a1, o = {}) {
  const n = o.n ?? Math.max(1, Math.ceil(Math.abs(a1 - a0) / 5)), ny = o.ny ?? 1, P = [], N = [], T = [], full = Math.abs(a1 - a0) >= 359.9, rf = o.rf || (() => r1), A = i => (a0 + (a1 - a0) * i / n) * DEG, Y = j => y0 + (y1 - y0) * j / ny;
  const pt = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r], quad = (p, nr, uv) => { const [a, b, c] = p, e = [0, 1, 2].map(i => b[i] - a[i]), f = [0, 1, 2].map(i => c[i] - a[i]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const nn = nr.length === 4 ? nr : [nr, nr, nr, nr], flip = x[0] * nn[0][0] + x[1] * nn[0][1] + x[2] * nn[0][2] < 0;
    let F = nn; if (o.rf) { const l = Math.max(1e-6, Math.hypot(...x)) * (flip ? -1 : 1), q = x.map(v => v / l); F = [q, q, q, q]; } for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { P.push(...p[i]); N.push(...F[i]); T.push(...uv[i]); } };
  for (let i = 0; i < n; i++) { const a = A(i), b = A(i + 1), na = pt(1, a, 0), nb = pt(1, b, 0), rm = Math.max(r0, r1), U0 = a * rm, U1 = b * rm;
    for (let j = 0; j < ny; j++) { const y = Y(j), z = Y(j + 1); quad([pt(rf(a, y), a, y), pt(rf(b, y), b, y), pt(rf(b, z), b, z), pt(rf(a, z), a, z)], [na, nb, nb, na], [[U0, y], [U1, y], [U1, z], [U0, z]]); if (r0 > .001 && !o.noIn) { const m = v => v.map(k => -k); quad([pt(r0, a, y), pt(r0, b, y), pt(r0, b, z), pt(r0, a, z)], [m(na), m(nb), m(nb), m(na)], [[U0, y], [U1, y], [U1, z], [U0, z]]); } }
    for (const [y, s] of [[y0, -1], [y1, 1]]) { const p = [pt(r0, a, y), pt(rf(a, y), a, y), pt(rf(b, y), b, y), pt(r0, b, y)]; if (r0 < .001) { p[3] = p[0]; } const uv = p.map(q => [q[0], q[2]]); if (r0 < .001) { for (const k of (s > 0 ? [0, 1, 2] : [0, 2, 1])) { P.push(...p[k]); N.push(0, s, 0); T.push(...uv[k]); } } else { const s2 = o.rf; o.rf = null; quad(p, [0, s, 0], uv); o.rf = s2; } } }
  if (!full && o.end !== false) for (const [i, s] of [[0, -1], [n, 1]]) { const a = A(i), nr = [Math.cos(a) * s, 0, -Math.sin(a) * s]; for (let j = 0; j < ny; j++) { const y = Y(j), z = Y(j + 1); quad([pt(r0, a, y), pt(rf(a, y), a, y), pt(rf(a, z), a, z), pt(r0, a, z)], nr, [[r0, y], [rf(a, y), y], [rf(a, z), z], [r0, z]]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); return g;
}
export const polar = (a, r, y) => new THREE.Matrix4().makeRotationY(a * DEG).multiply(new THREE.Matrix4().makeTranslation(0, y, r));
export const pol = (a, r, y) => new THREE.Vector3(Math.sin(a * DEG) * r, y, Math.cos(a * DEG) * r);
const _q = new THREE.Quaternion();
export const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));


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
  /** 环形扇段（走廊、护栏、井壁）：角度制，0° 朝向镜头，90° 在右侧 */
  arc(r0, r1, y0, y1, a0, a1, c, o) { return this.add(sector(r0, r1, y0, y1, a0, a1, o), c); }
  /** 以井壁上某一点为原点摆放：x 沿切向，z 朝外 */
  at(a, r, y, f) { const b = this.base; this.base = polar(a, r, y); f(this); this.base = b; return this; }
  build(mat = metal, cast = true) { const m = new THREE.Mesh(mergeGeometries(this.g), mat); this.g = []; m.castShadow = cast; m.receiveShadow = true; return m; }
}

// ---------- 画布贴图 ----------
export const textTex = []; // 字体加载后需要重绘的贴图
export function canvasTex(w, h, draw, text = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.redraw = () => { x.clearRect(0, 0, w, h); draw(x, w, h); t.needsUpdate = true; }; if (text) textTex.push(t); return t;
}
