import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, SAFE, safeShader, textTex, clamp, bakeGlow } from './core.js';
import { S, buildSky } from './sky.js';
import { buildIsland, buildStream, buildPlants } from './island.js';
import { buildShrine } from './shrine.js';
import { buildFX, buildMist, K } from './fx.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a);

// ---------- 三种时刻 ----------
const night = {
  sun: V(-.5, .72, .48), sunC: C('#8fb2ff'), sunI: 1.5, hs: C('#5a78c8'), hg: C('#3a4470'), hI: 1.75, top: C('#0a1440'), mid: C('#1b3478'), hor: C('#3f64a8'), halo: C('#8fb0ff'), cLit: C('#8fa9e0'), cMid: C('#4866ac'), cSh: C('#223a78'), mount: C('#122456'), fog: C('#2f5096'), ink: C('#0e1430'), rim: C('#7fa0ff'), deep: C('#0f3a66'), shal: C('#2f86a4'), lampC: C('#ff9a45'),
  stars: 1, moon: 1, lamp: 1, fire: 1, sky: 1, mote: 1, mist: 0, halo2: 1, bloom: .34, warm: .15,
};
const MODES = {
  night,
  dawn: { ...night, sun: V(.72, .26, -.5), sunC: C('#ffd2b0'), sunI: 1.7, hs: C('#b4cdf2'), hg: C('#8a92b4'), hI: 2.2, top: C('#4a78bd'), mid: C('#93b9e0'), hor: C('#f4d3c6'), halo: C('#ffc9a0'), cLit: C('#ffe6d8'), cMid: C('#c3cdea'), cSh: C('#8299cb'), mount: C('#6683b6'), fog: C('#cfd9ea'), ink: C('#26305a'), rim: C('#ffe0cc'), deep: C('#3b7fa6'), shal: C('#8cc9d6'), stars: .08, moon: 0, lamp: .3, fire: .22, sky: .35, mote: .5, mist: 1, halo2: .5, bloom: .2, warm: .1 },
  fireworks: { ...night, hI: 1.6, sunI: 1.3, stars: .8, bloom: .42 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(night);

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
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.4 : 1.75); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#2f5096', 50, 330); const camera = new THREE.PerspectiveCamera(36, 1, .2, 1800);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 24, bottom: -22, near: 5, far: 110 }); sun.shadow.normalBias = .04; sun.shadow.bias = -.0005; sun.shadow.autoUpdate = false; scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);

  await step(10, '正在点亮星河'); const sky = buildSky(scene, low);
  await step(28, '正在垒起浮岛与青苔石阶'); buildIsland(scene, low); const water = buildStream(scene);
  await step(48, '正在唤醒御神木'); buildPlants(scene, low);
  await step(68, '正在挂起提灯'); const shrine = buildShrine(scene); bakeGlow();
  await step(84, '正在放飞萤火虫'); const fx = buildFX(scene, low), fogC = { value: C('#cfd9ea') }; buildMist(scene, fogC);
  // 只用一盏真实点光源，给点击互动
  const touch = new THREE.PointLight('#ffb45a', 0, 13, 1.6); scene.add(touch);

  // ---------- 后期：场景 → 坏像素净化 → 标准 UnrealBloom → 标准 Output → 调色 ----------
  const buf = pickBuffer(renderer, low ? 2 : 4), comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, buf)); comp.addPass(new RenderPass(scene, camera));
  const QUAD = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: QUAD, fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;${SAFE}
    bool bad(vec4 c){return badf(c.r)||badf(c.g)||badf(c.b)||badf(c.a);}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(tDiffuse,0)-1;vec4 c=texelFetch(tDiffuse,min(p,m),0);
     if(bad(c)){vec3 s=vec3(0.);float n=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec4 q=texelFetch(tDiffuse,clamp(p+ivec2(x,y),ivec2(0),m),0);if(!bad(q)){s+=q.rgb;n+=1.;}}c=vec4(s/max(n,1.),1.);}
     gl_FragColor=vec4(fin(c).rgb,1.);}` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .34, .7, .82); bloom.enabled = buf.type === THREE.HalfFloatType; comp.addPass(bloom); comp.addPass(new OutputPass());
  const grade = new ShaderPass(safeShader({ uniforms: { tDiffuse: { value: null }, warm: { value: 0 }, t: { value: 0 } }, vertexShader: QUAD, fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float warm,t;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.1);c+=vec3(.045,.015,-.02)*warm*ss(.3,1.,l);c+=vec3(.0,.008,.03)*(1.-ss(0.,.45,l));vec2 p=v-.5;c*=1.-dot(p,p)*.42;c+=(fract(sin(dot(v*917.+t,vec2(12.9898,78.233)))*43758.5)-.5)*.012;gl_FragColor=vec4(c,1.);}` })); comp.addPass(grade);

  const applyEnv = () => {
    const d = env.sun.clone().normalize(); sun.position.copy(d).multiplyScalar(55); sun.color.copy(env.sunC); sun.intensity = env.sunI; sun.shadow.needsUpdate = true; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; U.uSun.value.copy(d); U.uSunC.value.copy(env.sunC);
    for (const k of ['top', 'mid', 'hor', 'halo', 'cLit', 'cMid', 'cSh', 'mount']) S[k].value.copy(env[k]); S.stars.value = env.stars; S.moon.value = env.moon; scene.fog.color.copy(env.fog); U.uFogC.value.copy(env.fog); fogC.value.copy(env.fog); U.uInk.value.copy(env.ink); U.uRim.value.copy(env.rim); U.uLampC.value.copy(env.lampC); water.deep.value.copy(env.deep); water.shal.value.copy(env.shal);
    U.uLamp.value = env.lamp; for (const k of ['fire', 'sky', 'mote', 'mist']) K[k].value = env[k]; K.halo.value = env.halo2; bloom.strength = env.bloom; grade.uniforms.warm.value = env.warm;
  };

  // ---------- 状态 ----------
  let mode = 'night', wind = saved.wind ?? (calm ? .3 : 1), windNow = wind, ff = saved.ff ?? .6, view = 'all', envTw, muted = false, nextFw = 5, queue = [];
  const fw = (big, delay = 0) => queue.push({ t: U.uR.value + delay, big });
  function setMode(m, dur = 2.8) {
    if (!MODES[m]) return; const again = m === mode && m === 'fireworks'; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); audio.mix(m);
    if (m === 'fireworks') { for (let i = 0; i < 6; i++) fw(i === 5 ? 1.35 : 1, i * .42); nextFw = U.uR.value + 4; } else { queue = []; nextFw = U.uR.value + 6; } if (again) return;
    const A = copy(env), B = MODES[m], o = { t: 0 }; envTw?.kill(); envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate() { for (const k in B) if (B[k]?.isColor) env[k].lerpColors(A[k], B[k], o.t); else if (B[k]?.isVector3) env[k].lerpVectors(A[k], B[k], o.t); else env[k] = A[k] + (B[k] - A[k]) * o.t; applyEnv(); } }); if (!dur) envTw.progress(1);
  }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, minDistance: 1, maxDistance: 85, maxPolarAngle: Math.PI * .56, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const VIEWS = { all: [V(-19, 9.4, 42), V(-.8, 6.6, 0), 36], steps: [V(.35, 2.75, 15.2), V(-.1, 4.5, 0), 48], bridge: [V(-4.5, 3.4, 15.1), V(3.3, 1.7, 8.2), 50], hall: [V(-1.7, 6.2, .9), V(.15, 7.2, -10), 46], sky: [V(9, 43, 27), V(0, 0, 0), 40] };
  let camTw, touched = false; const fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, .8));
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [p, t, f] = VIEWS[v], P = p.clone(), o = { k: 0 }, f1 = v === 'all' || v === 'sky' ? f : camera.aspect < 1 ? f + 14 : f; if (v === 'all' || v === 'sky') P.sub(t).multiplyScalar(fit()).add(t); ctl.enabled = false;
    const run = () => { camera.position.lerpVectors(p0, P, o.k); camera.position.y += Math.sin(o.k * Math.PI) * 2.2; ctl.target.lerpVectors(t0, t, o.k); camera.fov = f0 + (f1 - f0) * o.k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { run(); ctl.enabled = true; } }); if (!dur) camTw.progress(1);
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); ctl.enabled = true; } };

  // ---------- 点击灯笼 / 摊位 / 神铃 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null;
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); return ray.intersectObjects(shrine.hits, false)[0]?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.6, duration: .6 }); };
  const LINES = { toro: ['石灯笼亮了一下，萤火虫飞了出来', '#c8ff6a', '#fff6b0', '#ffc060'], tako: ['章鱼烧刚出炉，小心烫', '#ffb04a', '#ffe9b0', '#ffa84a'], ringo: ['苹果糖，又脆又甜', '#ff5a6a', '#ffd0d8', '#ff7a6a'], furin: ['叮铃，风从山那边来', '#8fe0ff', '#ffffff', '#9fd8ff'], kingyo: ['捞到一尾小金鱼', '#ff8a4a', '#bff0ff', '#ffb070'], bell: ['二礼二拍手一礼，愿望已送达', '#ffd25a', '#fff6d0', '#ffcf70'], water: ['清水洗净双手与心', '#7fdcff', '#eaffff', '#8fd0ff'], ema: ['绘马上写着：愿今年夏天慢一点', '#ffc27a', '#fff0d0', '#ffb870'], tree: ['御神木轻轻回应了你', '#7affc0', '#fff0a0', '#9fffc8'] };
  function poke(h) {
    audio.start(); audio.mix(mode); const [t, c1, c2, l] = LINES[h.kind]; say(t); fx.spark(h.x, h.ly, h.z, c1, c2, h.kind === 'tree' ? 6 : 3.6); touch.position.set(h.x, h.ly + .3, h.z + .9); touch.color.set(l); gsap.killTweensOf(touch); gsap.fromTo(touch, { intensity: 0 }, { intensity: 34, duration: .22, ease: 'power2.out', onComplete: () => gsap.to(touch, { intensity: 0, duration: 2.6, ease: 'power2.inOut' }) });
    if (h.lamp) { gsap.killTweensOf(h.lamp); gsap.fromTo(h.lamp, { boost: 1 }, { boost: 0, duration: 2.8, ease: 'power2.inOut', onUpdate: () => fx.boost(h.lamp, h.lamp.boost) }); }
    if (h.kind === 'bell') { shrine.ring(); audio.bell(); setTimeout(() => audio.clap(), 1200); } else if (h.kind === 'furin') audio.glass(); else if (h.kind === 'water' || h.kind === 'kingyo') audio.water(); else audio.soft();
  }
  const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const h = at(e); if (h) poke(h); } dn = null; }); cv.addEventListener('pointermove', e => { if (!dn && e.pointerType === 'mouse') cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); audio.mix(mode); goView(b.dataset.view); });
  const paint = () => { $('windv').textContent = wind < .1 ? '无风' : wind < .7 ? '微风' : wind < 1.5 ? '和风' : wind < 2.2 ? '清风' : '山风'; $('wind').style.setProperty('--p', wind / 3 * 100 + '%'); $('ffv').textContent = Math.round(ff * fx.max) + ' 只'; $('ff').style.setProperty('--p', ff * 100 + '%'); fx.setFire(ff); };
  $('wind').value = wind; $('ff').value = ff; $('wind').oninput = e => { wind = +e.target.value; paint(); }; $('ff').oninput = e => { ff = +e.target.value; paint(); }; paint();
  $('snd').onclick = () => { audio.start(); audio.mix(mode); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'f' || e.key === 'F') { audio.start(); fw(1.1); } const i = '12345'.indexOf(e.key); if (e.key && i >= 0) goView(['all', 'steps', 'bridge', 'hall', 'sky'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; // 画面重心上移，避开底部面板
    const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); fx.px.value = dpr * h / 900; if (view === 'all' && !camTw?.isActive() && !touched) goView('all', 0); };
  let last = performance.now(), acc = 0, nf = 0; const g0 = C('#5a5668'), g1 = C('#ffb765').multiplyScalar(1.22);
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; windNow += (wind - windNow) * Math.min(1, dt * 2.5); U.uR.value += dt; U.uT.value += dt * (windNow > .02 ? .35 + windNow * .8 : 0); U.uWind.value = windNow; const t = U.uR.value;
    if (t > nextFw && mode !== 'dawn') { fw(mode === 'fireworks' ? 1.1 : .8); if (mode === 'fireworks' && Math.random() < .5) fw(.9, .35); nextFw = t + (mode === 'fireworks' ? .9 + Math.random() * 1.1 : 8 + Math.random() * 8); }
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].t <= t) { const q = queue.splice(i, 1)[0]; audio.whistle(); fx.launch(q.big, camera, () => audio.boom(q.big * .8)); }
    if (!camTw?.isActive()) ctl.update(); sky.update(dt, windNow); shrine.update(dt, t, U.uT.value, windNow); fx.update(); shrine.glowMat.color.copy(g0).lerp(g1, Math.min(1, env.lamp * (.97 + .03 * Math.sin(t * 5)))); audio.update(windNow);
    grade.uniforms.t.value = t % 10; comp.render(dt);
    // 自适应清晰度：连续低于约 52 帧就降低渲染分辨率
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } }
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'night') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(95, '正在擦亮神铃'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '祭典开始'); gsap.to('#load', { opacity: 0, duration: 1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view) { const o = { k: 1 }, [p, t] = VIEWS.all; camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { const q = p.clone().sub(t).applyAxisAngle(V(0, 1, 0), o.k * -.6).multiplyScalar(fit() * (1 + o.k * .3)); q.y += o.k * 7; camera.position.copy(t).add(q); ctl.target.copy(t); camera.lookAt(t); } }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  const all = '螢神社祭奉納賽銭手水舍願夏夜典火大五穀豊穣たこ焼きりんご飴風鈴金魚すくい'; document.fonts.load('400 40px "Yuji Syuku"', all).catch(() => 0).then(() => { for (const x of textTex) x.userData.redraw(); });
  window.claude?.hot?.snapshot(() => ({ mode, wind, ff, view }));
  window.__shrine = { goView, setMode, poke, fx, shrine, camera, ctl, renderer, scene, U, frame, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
