// 体素材质：弹出与涟漪动画、像素纹理、3D 贴图里的环境遮蔽与灯光、半透明海水；附数值安全函数
import * as THREE from 'three';
import { N, H, SEA } from './world.js';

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

const num = v => ({ value: v }), vec = (...a) => ({ value: new THREE.Vector3(...a) });
export const U = { uR: num(0), uOut: num(1), uPk: { value: new THREE.Vector4(0, 0, 0, -99) }, uVx: num(null), uLit: num(0), uLC: vec(1, .6, .25), uSkyC: vec(.6, .8, 1), uGl: num(1), uPx: num(1) };
/** 占用与灯光的 3D 贴图，四周各留一格空气 */
export function voxTex(world) { const [w, h, d] = world.P, t = new THREE.Data3DTexture(world.tex, w, d, h); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; U.uVx.value = t; return t; }
const HALF = (N / 2).toFixed(1), DIM = `vec3(${N + 2}.,${N + 2}.,${H + 2}.)`;

// aD：类型、随机数、出生时刻、下落高度
const VX = /* glsl */`attribute vec4 aD;uniform float uR,uOut;uniform vec4 uPk;
vec3 vox(vec3 p){vec3 c=instanceMatrix[3].xyz;float sy=max(length(instanceMatrix[1].xyz),.001),k=clamp((uR-aD.z)/.48,0.,1.),q=1.-k,e=1.-q*q*(1.+1.9*q)*1.0+1.9*q*q*(1.-q)*1.2;e=k<=0.?0.:clamp(e,0.,1.25);p*=e*uOut;p.y+=q*q*aD.w/sy;
 float d=length(c.xz-uPk.xz),a=clamp((uR-uPk.w-d*.055)/.42,0.,1.);p.y+=sin(a*3.14159265)*.62*exp(-d*.11)/sy;return p;}
`;
const WAVE = /* glsl */`float wv(vec2 c){return .11*sin(uR*1.25+c.x*.55+c.y*.32)+.07*sin(uR*.85-c.x*.28+c.y*.61);}`;
const LOOK = /* glsl */`
uniform mediump sampler3D uVx;uniform float uLit,uR;uniform vec3 uLC,uSkyC;
vec4 vx(vec3 g){vec3 q=(g+1.).xzy/${DIM};return texture(uVx,q);}
`;
/** kind: 'vox' 地形方块，'obj' 小物件（不读取像素纹理） */
function patch(m, kind) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); const obj = kind === 'obj';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SAFE}${obj ? '' : VX}varying vec3 vG,vL,vN0;flat varying vec4 vD;flat varying vec3 vCl;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvL=position;vN0=normal;${obj ? 'vD=vec4(0.);vCl=vec3(0.);' : 'vD=aD;vCl=instanceMatrix[3].xyz;transformed=vox(transformed);'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nvG=(modelMatrix*w).xyz+vec3(${HALF},0.,${HALF});}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SAFE}${LOOK}varying vec3 vG,vL,vN0;flat varying vec4 vD;flat varying vec3 vCl;vec3 gE;float gA,gW,gR;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
gE=vec3(0.);gR=0.;vec3 nA=nz(vN0);{vec4 a=vx(vG+nA*.5),b=vx(vG+nA*1.5);gA=(1.-.50*a.r)*(1.-.14*b.r)*mix(.55,1.,a.b);gW=max(a.g,b.g*.7)*1.01;gW*=gW;}
${obj ? '' : `{int t=int(vD.x+.5);vec2 uv=abs(nA.y)>.5?vL.xz:abs(nA.x)>.5?vL.zy:vL.xy;uv=clamp(uv+.5,0.,.999);vec2 px=floor(uv*4.);float fc=nA.x*3.+nA.y*7.+nA.z*13.,s=vD.y*71.3,h=h11(px.x+px.y*7.+fc+s),h2=h11(px.x*3.1+px.y*11.+fc*1.7+s*1.9);vec3 c=diffuseColor.rgb;bool up=nA.y>.5;
 if(t==4){float fr=1.-.20-.16*h11(px.x*5.+fc+s);if(up)c*=.93+.14*h;else if(uv.y<fr)c=vec3(.38,.18,.08)*(.86+.28*h);else c*=.86+.10*h;}
 else if(t==7||t==23){float r=floor((up?uv.y:uv.y)*4.),ln=fract(uv.y*4.);c*=.86+.26*h11(r*3.+s*.7+fc);c*=ss(.0,.14,ln)*.34+.66;c*=1.-.20*step(.965,fract(uv.x+.37*r));}
 else if(t==8||t==21){vec2 q=vec2(uv.x*2.+.5*mod(floor(uv.y*4.),2.),uv.y*4.),f=fract(q);float g=min(ss(0.,.10,f.x)*ss(1.,.90,f.x),ss(0.,.18,f.y));c*=(.84+.26*h11(floor(q.x)*3.+floor(q.y)*7.+s+fc))*mix(.66,1.,g);}
 else if(t==11)c*=abs(nA.y)>.5?.9+.3*step(.5,fract(max(abs(uv.x-.5),abs(uv.y-.5))*5.)):.80+.34*h11(px.x*3.+fc+s);
 else if(t==17||t==18||t==19){vec3 o=t==17?vec3(.020,.022,.030):t==18?vec3(.95,.56,.08):vec3(.08,.66,.80);float k=step(.66,h2)*step(.12,uv.x)*step(.12,uv.y);c*=.88+.22*h;c=mix(c,o*(.8+.5*h),k);if(t!=17)gE=o*k*(.06+.10*step(.90,h11(px.x+px.y*5.+s+floor(uR*1.4))));gR=-.35*k;}
 else if(t==15||t==24){vec2 e=abs(uv-.5);float fr=t==15?max(step(.40,max(e.x,e.y)),step(min(e.x,e.y),.045)):step(.43,max(e.x,e.y))*.8;vec3 gl=t==15?vec3(1.,.66,.26):vec3(1.,.80,.42);vec3 day=mix(vec3(.20,.42,.58),vec3(.62,.82,.92),step(.5,fract((uv.x+uv.y)*1.4)));c=mix(mix(day,gl*.9,.35+.5*uLit),t==15?vec3(.20,.095,.045):vec3(.10,.10,.12),fr);gE=gl*(1.-fr)*(t==15?.16+2.2*uLit:.35+3.2*uLit);gR=-.35*(1.-fr);}
 else if(t==12){vec2 e=abs(uv-.5);float fr=step(.42,max(e.x,e.y));vec3 gl=vec3(1.,.72,.30)*(.9+.14*h);c=mix(gl,vec3(.24,.13,.06),fr);gE=gl*(1.-fr)*(.30+2.6*uLit);}
 else if(t==13)c*=up?.90+.16*h:.84+.20*step(.25,fract(uv.y*2.))+.06*h;
 else if(t==16)c*=.74+.46*h11(floor(uv.x*3.)+floor(uv.y*3.)*5.+s+fc);
 else if(t==9||t==10||t==25)c*=.84+.32*h;
 else if(t==14)c*=.96+.05*h;else c*=.88+.22*h;
 diffuseColor.rgb=c;}`}
diffuseColor.rgb=clamp(diffuseColor.rgb,vec3(.003),vec3(1.));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gR,.3,1.);')
      // 倒角：外露的棱更圆，相邻方块之间只留浅浅一道缝
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${obj ? '' : `{vec3 f=vL*2.*(1.-abs(nA)),a=abs(f),d=sign(f)*smoothstep(vec3(.80),vec3(1.),a);vec3 g=max(a.x,max(a.y,a.z))==a.x?vec3(sign(f.x),0.,0.):a.y>a.z?vec3(0.,sign(f.y),0.):vec3(0.,0.,sign(f.z));float nb=texelFetch(uVx,ivec3(clamp((vCl+g+1.).xzy,vec3(0.),${DIM}-1.)),0).r;normal=nz(normal+(viewMatrix*vec4(d,0.)).xyz*mix(.75,.14,nb));}`}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gA*mix(.5,1.,gA);reflectedLight.indirectSpecular*=gA;reflectedLight.directDiffuse*=mix(1.,gA,.5);')
      .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*uLC*gW*uLit*(.55+.45*gA)+gE;{vec3 V=nz(cameraPosition-vG+vec3(${HALF},0.,${HALF}));float fr=pw(1.-clamp(dot(nz((vec4(normal,0.)*viewMatrix).xyz),V),0.,1.),4.);outgoingLight+=uSkyC*fr*.10*gA;}\n#include <opaque_fragment>\ngl_FragColor=fin(gl_FragColor);`);
  }; m.customProgramCacheKey = () => 'vx' + kind; return m;
}
export const voxMat = patch(new THREE.MeshStandardMaterial({ roughness: .84 }), 'vox'), objMat = patch(new THREE.MeshStandardMaterial({ roughness: .84 }), 'obj');
export const voxDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); voxDepth.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VX).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=vox(transformed);'); };

/** 海水：aW = 深度、四邻是否靠岸(位)、是否水面、随机数。先只写深度，再画一次颜色，避免方块内壁重叠 */
const waterV = /* glsl */`${VX}${WAVE}attribute vec4 aW;varying vec3 vG,vL,vN0;flat varying vec4 vW;void main(){vL=position;vN0=normal;vW=aW;vec3 p=vox(position),c=instanceMatrix[3].xyz;if(aW.z>.5&&position.y>0.)p.y+=-.16+wv(floor(c.xz));p.xz*=1.0005;vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vG=w.xyz+vec3(${HALF},0.,${HALF});gl_Position=projectionMatrix*viewMatrix*w;}`;
export const waterU = { uA: num(.1), uB: num(.1), uSun: vec(1, 1, 1), uSunD: vec(0, 1, 0), uC0: vec(.1, .7, .75), uC1: vec(.02, .2, .5), uFoam: num(1) };
export const waterDepth = new THREE.ShaderMaterial(safeShader({ uniforms: U, vertexShader: waterV, fragmentShader: 'varying vec3 vG;void main(){gl_FragColor=vec4(vG*0.,1.);}' })); waterDepth.colorWrite = false;
export const waterMat = new THREE.ShaderMaterial(safeShader({ transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, uniforms: { ...U, ...waterU }, vertexShader: waterV, fragmentShader: /* glsl */`${LOOK}uniform vec3 uSun,uSunD,uC0,uC1;uniform float uFoam;varying vec3 vG,vL,vN0;flat varying vec4 vW;
void main(){vec3 n=nz(vN0),V=nz(cameraPosition-vG+vec3(${HALF},0.,${HALF}));bool up=n.y>.5;vec2 uv=clamp((up?vL.xz:abs(n.x)>.5?vL.zy:vL.xy)+.5,0.,.999),px=floor(uv*4.);vec4 a=vx(vG+n*.5);float dp=clamp(vW.x/4.5,0.,1.),h=h11(px.x+px.y*7.+vW.w*71.3);
 vec3 c=mix(uC0,uC1,up?dp:clamp(.25+(${SEA}.5-vG.y)*.16,0.,1.));c*=.92+.14*h;float al=up?mix(.60,.86,dp):.74;float fr=pw(1.-clamp(dot(n,V),0.,1.),3.);vec3 o=c*(up?1.:.80)*mix(.72,1.,1.-a.r*.8);o=mix(o,uSkyC,fr*.35);al=mix(al,1.,fr*.5);
 if(up){int b=int(vW.y+.5);float e=9.;vec2 q=(px+.5)*.25;if((b&1)!=0)e=min(e,1.-q.x);if((b&2)!=0)e=min(e,q.x);if((b&4)!=0)e=min(e,1.-q.y);if((b&8)!=0)e=min(e,q.y);float sw=.20+.22*sin(uR*1.1+vG.x*.6+vG.z*.5),f=step(e,sw+.16*h)*uFoam;o=mix(o,uSun*.55+uSkyC*.45,f*.85);al=mix(al,1.,f*.8);
  float tw=step(.985,h11(px.x+px.y*9.+vW.w*53.+floor(uR*2.2+h*3.)*1.7));o+=uSun*tw*.85;vec3 H0=nz(V+nz(uSunD));o+=uSun*pw(max(dot(nz(n+vec3(.10*(h-.5),0.,.10*(fract(h*7.)-.5))),H0),0.),90.)*.9;}
 o+=uLC*(a.g*a.g)*uLit*(.20+.5*h)*.8;gl_FragColor=vec4(o,clamp(al,0.,1.));}` }));
