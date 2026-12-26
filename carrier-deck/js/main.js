import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, SAFE, safeShader, textTex } from './core.js';
import { S, buildSky } from './sky.js';
import { SC, SPEED, uT, buildSea, waveY } from './sea.js';
import { buildShip, REF, CAT, JBD, ELEV } from './ship.js';
import { buildJet, JLAMPS } from './jet.js';
import { buildIsland } from './island.js';
import { buildFX, lampPoints, P as FX } from './fx.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a);

const H = (r, g, b) => new THREE.Color(r, g, b);

// ---------- 三种海况与时间 ----------
const storm = {
  sun: V(-.55, .72, .42), sunC: C('#9dbbe6'), sunI: 1.5, hs: C('#54749a'), hg: C('#2b3c4c'), hI: 1.45, skyT: C('#0b121c'), skyH: C('#1f2f40'), glowD: V(.36, .035, -.93), glowC: H(.03, .05, .075), haze: .0052, cdark: C('#080d14'), clit: C('#33475c'), gapC: H(.10, .15, .20), gapH: .035, cover: 1,
  deep: C('#050c14'), sub: C('#10404a'), foam: C('#b4c6d2'), sea: 1.22, rain: 1, wet: 1, deck: 1, lamp: 1, bolt: 1, exp: 1.15, bloom: .42, warm: .1, cold: 1,
};
const MODES = { storm,
  dusk: { ...storm, sun: V(.42, .34, -.85), sunC: C('#ffab66'), sunI: 1.5, hs: C('#7f97b4'), hg: C('#333c47'), hI: 1.6, skyT: C('#1d2733'), skyH: C('#46535f'), glowD: V(.36, .045, -.93), glowC: H(1.15, .50, .13), haze: .0040, cdark: C('#131a24'), clit: C('#52606f'), gapC: H(3.0, 1.55, .48), gapH: .085, deep: C('#0a141d'), sub: C('#1f4a4c'), foam: C('#c4ccd0'), sea: 1.0, rain: .55, wet: 1, deck: .85, lamp: .9, bolt: .22, exp: 1.0, bloom: .28, warm: .14, cold: .9 },
  dawn: { ...storm, sun: V(.55, .46, -.62), sunC: C('#d9e8ff'), sunI: 2.0, hs: C('#9fc0e0'), hg: C('#46525e'), hI: 1.5, skyT: C('#35557e'), skyH: C('#7fa3be'), glowD: V(.40, .06, -.91), glowC: H(.42, .36, .30), haze: .0030, cdark: C('#4b627c'), clit: C('#a9bfd0'), gapC: H(1.25, 1.08, .92), gapH: .12, cover: .30, deep: C('#0c2536'), sub: C('#2a6e7c'), foam: C('#d8e4ea'), sea: .34, rain: 0, wet: .55, deck: .45, lamp: .55, bolt: 0, exp: .92, bloom: .22, warm: .05, cold: .35 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(storm);

/** 实测显卡能否渲染半浮点缓冲及其 MSAA，不行就降级（Bloom 只在半浮点可用时开启） */
function pickBuffer(renderer, want) {
  const gl = renderer.getContext(), ok = (fmt, n) => {
    for (let i = 0; i < 8 && gl.getError() !== gl.NO_ERROR; i++); const fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    if (n) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, 8, 8); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, 8, 8); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    const r = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && gl.getError() === gl.NO_ERROR; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb); return r;
  };
  const samples = f => Math.min(want, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES) || [])));
  const half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) && ok(gl.RGBA16F, 0), fmt = half ? gl.RGBA16F : gl.RGBA8, n = samples(fmt), r = { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: n && ok(fmt, n) ? n : 0 };
  renderer.resetState(); return r;
}


async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.autoUpdate = true;
  // 舰体固定在原点，海天随浪摇晃：镜头像架在舰上一样稳，地平线会倾斜
  const scene = new THREE.Scene(), world = new THREE.Group(); scene.add(world); const camera = new THREE.PerspectiveCamera(34, 1, .15, 900);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 26, bottom: -26, near: 5, far: 110 }); sun.shadow.normalBias = .05; sun.shadow.bias = -.0006; sun.shadow.autoUpdate = false; sun.target.position.set(0, 0, -3); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi); sun.layers.enable(1); hemi.layers.enable(1);

  await step(12, '低气压正在靠近'); const sky = buildSky(world); buildSea(world, low);
  await step(34, '甲板清场'); const ship = buildShip(scene);
  await step(58, '塔台上线'); const isl = buildIsland(scene);
  await step(74, '一号弹射器挂弹射梭'); const jet = buildJet(), jet2 = buildJet({ fold: 1 }); scene.add(jet.G, jet2.G); jet.G.add(lampPoints(JLAMPS)); jet2.G.position.set(7.2, 0, -14.6); jet2.G.rotation.y = .42; jet2.flame(0, 1);
  buildFX(scene, world, [...ship.lamps, ...isl.lamps], low);

  // ---------- 局部灯光（着色器内计算，不增加 draw call） ----------
  const LT = [['ab', 0, 0, 0, 7.5, '#ff7a30', 2.9], ['jbd', JBD.x, 1.6, 10.2, 8, '#ff6a22', 3.2], ['lamp', 6.6, 3.4, .8, 10, '#ffb061', 2.2], ['lamp', 6.8, 3.2, 6.6, 9, '#ffb061', 1.9], ['lamp', -4.5, -2.0, 15, 11, '#ffc37c', 2.6], ['lamp', 5, -2.0, 12, 11, '#ffc37c', 2.4], ['deck', 0, 1.6, -23, 12, '#3c74ff', 1.1], ['deck', JBD.x + 1, 1.2, 15.6, 7, '#ff3a22', 1.0], ['deck', CAT.x, 1.6, -9, 11, '#ffae3a', .95], ['lamp', -17, -2.5, -13, 24, '#9dbfe0', 1.5]].map(([g, x, y, z, r, c, k], i) => { U.uLp.value[i].set(x, y, z, r); const q = C(c); return { g, k, c: V(q.r, q.g, q.b), v: U.uLc.value[i] }; });
  const lights = () => { const d = env.deck, l = env.lamp, a = J.ab; for (const q of LT) q.v.copy(q.c).multiplyScalar(q.k * (q.g === 'ab' ? a * (J.vis ? 1 : 0) : q.g === 'jbd' ? a * J.jbd * J.on : q.g === 'deck' ? d : l)); };

  // ---------- 甲板平面反射：把镜头镜像到甲板下方，半分辨率渲染机体、舰岛和灯 ----------
  let refK = low ? .35 : .5; const RT = new THREE.WebGLRenderTarget(4, 4, { type: pickBuffer(renderer, 0).type, samples: 0 }); REF.uRef.value = RT.texture; const vc = new THREE.PerspectiveCamera(); vc.layers.set(1); vc.matrixAutoUpdate = false; const cc = new THREE.Color(), rp = V(), rl = V(), ru = V();
  const reflect = () => { if (camera.position.y < .15 || U.uWet.value < .02) return; camera.updateMatrixWorld(); rp.setFromMatrixPosition(camera.matrixWorld); rl.set(0, 0, -1).transformDirection(camera.matrixWorld); ru.set(0, 1, 0).transformDirection(camera.matrixWorld); rp.y *= -1; rl.y *= -1; ru.y *= -1;
    vc.position.copy(rp); vc.up.copy(ru); vc.matrixWorld.setPosition(rp); vc.updateMatrix(); vc.matrixWorld.copy(vc.matrix); vc.lookAt(rl.add(rp)); vc.updateMatrix(); vc.matrixWorld.copy(vc.matrix); vc.matrixWorldInverse.copy(vc.matrixWorld).invert(); vc.projectionMatrix.copy(camera.projectionMatrix); vc.projectionMatrixInverse.copy(camera.projectionMatrixInverse); vc.matrixWorldAutoUpdate = false;
    REF.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse); renderer.getClearColor(cc); const ca = renderer.getClearAlpha(), px = U.uPx.value, au = renderer.shadowMap.autoUpdate; U.uPx.value = px * refK; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0, 0); renderer.setRenderTarget(RT); renderer.clear(); renderer.render(scene, vc); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); renderer.shadowMap.autoUpdate = au; U.uPx.value = px; };

  // ---------- 后期：场景 → 坏像素净化 → 标准 Bloom → 标准 Output → 调色 ----------
  const buf = pickBuffer(renderer, low ? 2 : 4), comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, buf)); comp.addPass(new RenderPass(scene, camera));
  const QUAD = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: QUAD, fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;${SAFE}
    bool bad(vec4 c){return badf(c.r)||badf(c.g)||badf(c.b)||badf(c.a)||max(c.r,max(c.g,c.b))>1e3;}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(tDiffuse,0)-1;vec4 c=texelFetch(tDiffuse,min(p,m),0);
     if(bad(c)){vec3 s=vec3(0.);float n=0.;for(int r=1;r<=128&&n<1.;r*=2)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec4 q=texelFetch(tDiffuse,clamp(p+ivec2(x,y)*r,ivec2(0),m),0);if(!bad(q)){s+=q.rgb;n+=1.;}}c=vec4(s/max(n,1.),1.);} // 坏像素：逐圈向外找正常像素填补，不留黑块
     gl_FragColor=vec4(fin(c).rgb,1.);}` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .4, .55, .95); bloom.enabled = buf.type === THREE.HalfFloatType; comp.addPass(bloom); comp.addPass(new OutputPass());
  const grade = new ShaderPass(safeShader({ uniforms: { tDiffuse: { value: null }, warm: { value: 0 }, cold: { value: 1 }, t: { value: 0 } }, vertexShader: QUAD, fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float warm,cold,t;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.06);c+=vec3(.05,.018,-.03)*warm*ss(.35,1.,l);c+=vec3(-.012,.010,.030)*cold*(1.-ss(.0,.55,l));c+=vec3(.010,.016,.024);vec2 p=v-.5;c*=1.-dot(p,p)*.42;c+=(fract(sin(dot(v*917.+t,vec2(12.9898,78.233)))*43758.5)-.5)*.018;gl_FragColor=vec4(c,1.);}` })); comp.addPass(grade);

  // ---------- 状态 ----------
  let mode = 'storm', power = saved.power ?? .65, view = 'all', envTw, muted = false, touched = false, shadowDirty = true, boltAt = 2.2;
  const J = { x: CAT.x, y: 0, z: CAT.z0, ry: 0, rx: 0, rz: 0, fold: 0, ab: .24, len: 1.5, jbd: 0, elev: 0, arm: 0, steam: .4, sh: CAT.z0 - 3.05, on: 1, vis: true, busy: false, shake: 0 };
  const level = () => { U.uSea.value += (env.sea * (.22 + 1.2 * power) - U.uSea.value) * lk; U.uRain.value += (env.rain * Math.pow(power, .8) * 1.15 - U.uRain.value) * lk; }; let lk = 1;
  const applyEnv = () => {
    const d = env.sun.clone().normalize(); sun.position.copy(d).multiplyScalar(55).add(sun.target.position); sun.color.copy(env.sunC); sun.intensity = env.sunI; shadowDirty = true; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI;
    U.uSunD.value.copy(d); U.uSunC.value.copy(env.sunC).multiplyScalar(env.sunI * .33); U.uGlowD.value.copy(env.glowD).normalize(); U.uGlowC.value.copy(env.glowC); U.uSkyT.value.copy(env.skyT); U.uSkyH.value.copy(env.skyH); U.uHaze.value = env.haze / Math.sqrt(fit()); U.uWet.value = env.wet; U.uDeckL.value = env.deck; U.uLamp.value = env.lamp;
    for (const k in S) if (env[k]?.isColor) S[k].value.copy(env[k]); else S[k].value = env[k]; for (const k in SC) SC[k].value.copy(env[k]); for (const w of isl.wins) w.material.color.setScalar(.35 + env.lamp * 1.35); renderer.toneMappingExposure = env.exp; bloom.strength = env.bloom; grade.uniforms.warm.value = env.warm; grade.uniforms.cold.value = env.cold;
  };
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
    const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill(); envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate() { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else if (Z[k]?.isVector3) env[k].lerpVectors(A[k], Z[k], o.t); else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); } }); if (!dur) envTw.progress(1);
  paint(); }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, minDistance: 2.5, maxDistance: 90, maxPolarAngle: Math.PI * .60, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const VIEWS = { all: [V(-26, 9.6, 46.5), V(1.2, -1.2, 1), 33], jet: [V(-10.2, 1.25, 12.6), V(-1.9, 1.75, .6), 42], tower: [V(-3.2, 8.4, 13.5), V(9.6, 6.6, 1.6), 38], sea: [V(-30, -3.4, -36), V(-3, -2.6, -11), 42] };
  let camTw; const P = V(), T = V(); function fit() { return Math.max(1, Math.pow(1.5 / camera.aspect, .82)); }
  const frameAll = (P, T) => { if (camera.aspect < 1) { T.y += 1; } else if (innerWidth < 1280) P.sub(T).multiplyScalar(1.1).add(T); P.sub(T).multiplyScalar(fit()).add(T); };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [p, t, f] = VIEWS[v], o = { k: 0 }, f1 = v === 'all' ? f : camera.aspect < 1 ? Math.min(f + 14, 70) : f; P.copy(p); T.copy(t); if (v === 'all') frameAll(P, T); else if (camera.aspect < 1) P.sub(T).multiplyScalar(v === 'sea' ? 1.25 : 1.12).add(T); const P1 = P.clone(), T1 = T.clone();
    const run = () => { camera.position.lerpVectors(p0, P1, o.k); camera.position.y += Math.sin(o.k * Math.PI) * 1.6; ctl.target.lerpVectors(t0, T1, o.k); camera.fov = f0 + (f1 - f0) * o.k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { run(); ctl.enabled = true; } }); if (!dur) camTw.progress(1);
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); ctl.enabled = true; } };

  // ---------- 弹射流程 ----------
  function fire() {
    audio.start(); if (J.busy) { say(J.vis && J.elev === 0 && J.z > 3 ? '正在弹射，请离开尾流区' : '下一架正在就位，稍等'); audio.radio(); return false; } J.busy = true; const tl = gsap.timeline({ onComplete() { J.busy = false; say('一号弹射器就绪'); audio.clunk(); } }); J.tl = tl;
    tl.call(() => { say('挡焰板升起'); audio.horn(); audio.hydraulic(); }, null, 0).to(J, { jbd: 1, duration: 1.5, ease: 'power2.inOut' }, .1).call(() => say('加力全开'), null, 1.5).to(J, { ab: 1, len: 2.5, duration: 1.3, ease: 'power2.in' }, 1.3).to(J, { steam: 1, duration: 1 }, 1.5).to(J, { rx: -.022, y: -.03, duration: .5, ease: 'power2.out' }, 2.2).to(J, { arm: 1, duration: .45, ease: 'power2.inOut' }, 2.6)
      .call(() => { say('弹射！'); audio.launch(); }, null, 3.2).to(J, { len: 4.6, shake: calm ? 0 : 1, duration: .3 }, 3.2).to(J, { z: CAT.z1 - 1, duration: 1.75, ease: 'power2.in' }, 3.2).to(J, { sh: CAT.z1 - .2, duration: 1.70, ease: 'power2.in' }, 3.2).to(J, { on: 0, duration: .8 }, 3.6).to(J, { rx: .06, duration: .5, ease: 'power1.out' }, 4.75).to(J, { shake: 0, duration: 1.2 }, 4.7)
      .to(J, { z: -200, duration: 4.6, ease: 'none' }, 4.95).to(J, { y: -.9, duration: .55, ease: 'sine.out' }, 4.95).to(J, { y: 46, duration: 4.05, ease: 'power2.in' }, 5.5).to(J, { rx: .30, duration: 1.8, ease: 'sine.inOut' }, 5.3).to(J, { rz: .75, duration: 2.4, ease: 'sine.inOut' }, 6.4).to(J, { x: -62, duration: 3.4, ease: 'power2.in' }, 6.15).to(J, { arm: 0, duration: .8 }, 6).to(J, { steam: .4, duration: 3 }, 5.4).to(J, { sh: CAT.z0 - 3.05, duration: 3, ease: 'sine.inOut' }, 6)
      .call(() => audio.hydraulic(), null, 5.8).to(J, { jbd: 0, duration: 1.6, ease: 'power2.inOut' }, 5.8).to(J, { elev: 1, duration: 2.2, ease: 'sine.inOut' }, 6.6)
      .call(() => { Object.assign(J, { x: ELEV.x, y: ELEV.y, z: ELEV.z, ry: Math.PI / 2, rx: 0, rz: 0, fold: 1, ab: .06, len: .6, on: 0 }); }, null, 9.6).call(() => { say('下一架从机库升上来了'); audio.hydraulic(); }, null, 9.8).to(J, { elev: 0, y: 0, duration: 2.4, ease: 'sine.inOut' }, 9.8);
    const path = new THREE.CatmullRomCurve3([[16, 14], [12, 14.05], [7, 14.7], [1.4, 15.2], [-2.6, 13.4], [-3.5, 9.6], [-3.5, 6.4], [-3.5, 4]].map(([x, z]) => V(x, 0, z)), false, 'centripetal'), o = { k: 0 }, p = V(), t = V();
    tl.to(o, { k: 1, duration: 6.4, ease: 'sine.inOut', onUpdate() { path.getPointAt(o.k, p); path.getTangentAt(o.k, t); J.x = p.x; J.z = p.z; J.ry = Math.atan2(-t.x, -t.z); } }, 12.4).to(J, { fold: 0, duration: 2.6, ease: 'power1.inOut' }, 16).to(J, { ab: .24, len: 1.5, on: 1, ry: 0, duration: 1 }, 18.9); return true;
  }

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null;
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); return r[0]?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.8, duration: .6 }); };
  const box = (w, h, d, x, y, z, kind, par = scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, y, z); m.visible = false; m.userData = { kind }; par.add(m); m.updateMatrixWorld(true); return m; };
  const hits = [box(5, 2.2, 9.4, 0, 1.2, 0, 'jet', jet.G), box(4.8, 3, 9.4, 0, 1.5, 0, 'jet2', jet2.G), box(4.4, 8, 10.8, 10.2, 4, 1.8, 'tower'), box(6, .3, 3.4, JBD.x, .1, JBD.z + 1.5, 'jbd'), box(18, 4.2, 14, 0, -3.4, 13, 'hangar')];
  let radar = 1; function poke(h) { audio.start(); if (h.kind === 'jet') return fire(); if (h.kind === 'jet2') { say('二号机待命，先送一号机走'); return fire(); } if (h.kind === 'jbd' && !J.busy) { gsap.killTweensOf(J, 'jbd'); audio.hydraulic(); say(J.jbd > .5 ? '挡焰板放下' : '挡焰板升起'); gsap.to(J, { jbd: J.jbd > .5 ? 0 : 1, duration: 1.5, ease: 'power2.inOut' }); return; } audio.radio(); if (h.kind === 'tower') { say('塔台收到，雷达加速扫描'); const o = { k: 6 }; gsap.to(o, { k: 1, duration: 5, ease: 'power2.out', onUpdate() { radar = o.k; } }); } else say(h.kind === 'hangar' ? '机库里还有一架在检修' : '甲板正在作业'); }
  const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const h = at(e); if (h) poke(h); } dn = null; });
  cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); });
  function paint() { const v = power, w = ['微浪', '中浪', '巨浪', '狂涛'], r = ['小雨', '中雨', '暴雨', '大暴雨'], k = mode === 'dawn' ? (v > .6 ? 1 : 0) : v < .25 ? 0 : v < .5 ? 1 : v < .8 ? 2 : 3; $('powv').textContent = w[k] + '，' + (MODES[mode].rain ? r[Math.max(0, k - (mode === 'dusk' ? 1 : 0))] : '雨已停'); $('pow').style.setProperty('--p', power * 100 + '%'); }
  $('pow').value = power; $('pow').oninput = e => { power = +e.target.value; audio.start(); paint(); }; paint(); $('fire').onclick = fire;
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'f' || e.key === 'F') fire(); const i = '1234'.indexOf(e.key); if (e.key && i >= 0) goView(['jet', 'tower', 'sea', 'all'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; ctl.maxDistance = Math.max(90, 62 * fit()); applyEnv(); const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); RT.setSize(Math.max(4, Math.round(w * dpr * refK)), Math.max(4, Math.round(h * dpr * refK))); U.uPx.value = dpr * h / 2; if (view === 'all' && !camTw?.isActive() && !touched) goView('all', 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value; uT.value += dt * (.55 + .5 * Math.min(1, U.uSea.value)); level(); lk = Math.min(1, dt * 1.6); const s = Math.min(1.5, U.uSea.value) * (calm ? .3 : 1);
    world.rotation.set(Math.sin(t * .52) * .020 * s, 0, Math.sin(t * .39 + 1) * .024 * s); world.position.y = Math.sin(t * .52 + 1.1) * .55 * s;
    // 闪电
    if (env.bolt > .02 && t > boltAt && !window.__noBolt) { const p = .55 + Math.random() * .45, a = Math.atan2(ctl.target.x - camera.position.x, camera.position.z - ctl.target.z); sky.strike(a + (Math.random() - .5) * 1.1, p); audio.thunder(p * Math.min(1, env.bolt + .3)); boltAt = t + (2.5 + Math.random() * 6) / Math.max(.12, env.bolt * (.45 + power * .8)); } sky.update(dt, calm);
    // 战机、挡焰板、升降机
    const g = jet.G, on = J.z > -190; J.vis = on; g.visible = on; g.position.set(J.x, J.y, J.z); g.rotation.set(J.rx, J.ry, J.rz, 'YXZ'); jet.setFold(J.fold); jet.flame(J.ab, J.len); U.uAb.value = J.ab; FX.jbd.value = J.jbd; FX.plume.value = J.on; FX.steam.value = J.steam; g.updateMatrixWorld(true); FX.noz.value.set(0, 1.07, 4.5).applyMatrix4(g.matrixWorld); U.uLp.value[0].set(FX.noz.value.x, FX.noz.value.y + .1, FX.noz.value.z, 7.5); U.uLp.value[0].z += 1.1 * Math.cos(J.ry); U.uLp.value[0].x += 1.1 * Math.sin(J.ry); U.uLp.value[1].y = .4 + 1.3 * J.jbd; lights();
    ship.setJBD(J.jbd); ship.elev.position.y = ELEV.y * J.elev; ship.shuttle.position.z = J.sh; ship.arm.rotation.set(.2 - 1.75 * J.arm, 0, .4 * (1 - J.arm)); isl.update(dt * radar);
    if (!camTw?.isActive()) ctl.update(); const cy = waveY(camera.position.x, camera.position.z) + world.position.y + 1.3; if (camera.position.y < cy) camera.position.y = cy; const sh = J.shake * .035; if (sh) { camera.position.x += (Math.random() - .5) * sh; camera.position.y += (Math.random() - .5) * sh; } camera.updateMatrixWorld();
    audio.level({ sea: Math.min(1, U.uSea.value * .7), rain: Math.min(1, U.uRain.value), ab: J.vis ? J.ab * Math.min(1, 26 / Math.max(1, camera.position.distanceTo(g.position))) : 0 }); audio.update(t);
    if (shadowDirty || ++fc % 3 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } // 阴影隔帧更新
    reflect(); if (fc % 3 === 0) sun.shadow.needsUpdate = false; grade.uniforms.t.value = t % 10; comp.render(dt);
    // 自适应清晰度：连续低于约 52 帧就降低渲染分辨率与反射分辨率
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && (dpr > .75 || refK > .3)) { dpr = Math.max(.75, dpr * .86); refK = Math.max(.3, refK * .85); size(); } acc = nf = 0; } }
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'storm') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(95, '发动机点火'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '准许弹射'); gsap.to('#load', { opacity: 0, duration: 1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view) { const o = { k: 1 }, p = VIEWS.all[0].clone(), t = VIEWS.all[1].clone(); frameAll(p, t); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { const q = p.clone().sub(t).applyAxisAngle(V(0, 1, 0), o.k * .55).multiplyScalar(1 + o.k * .3); q.y -= o.k * 7; camera.position.copy(t).add(q); ctl.target.copy(t); camera.lookAt(t); } }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  Promise.allSettled([document.fonts.load('400 40px "Saira Stencil One"', '88 CAT')]).then(() => { for (const x of textTex) x.userData.redraw(); });
  window.claude?.hot?.snapshot(() => ({ mode, power, view }));
  window.__deck = { goView, setMode, poke, fire, J, jet, ship, sky, hits, camera, ctl, renderer, RT, scene, world, U, S, env, applyEnv, frame, set(v) { power = v; paint(); lk = 1; level(); }, snap() { lk = 1; level(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
