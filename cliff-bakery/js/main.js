import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, SAFE, safeShader, textTex, clamp, glows } from './core.js';
import { S, swell, buildSky, buildFar, buildSea } from './sea.js';
import { buildLand, fromBake, LH, SEA } from './land.js';
import { buildTrees } from './trees.js';
import { buildLight, LAMP_Y } from './lighthouse.js';
import { buildBakery, BOOK } from './bakery.js';
import { buildProps } from './props.js';
import { buildFX, K, W3, P as PT } from './fx.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a);

// ---------- 三种时间与光线 ----------
const noon = {
  sun: V(-.50, .78, .52), glit: V(.50, .62, -.60), glitK: .3, sunK: .5, star: 0, sunC: C('#fff4de'), sunI: 2.65, hs: C('#cfe6fb'), hg: C('#dfe6b4'), hI: 1.85, top: C('#2f86de'), mid: C('#74bff2'), hor: C('#d4eef8'), halo: C('#fff3d8'), cLit: C('#ffffff'), cMid: C('#eaf3fb'), cSh: C('#a9c6e6'),
  deep: C('#1f7fc4'), shal: C('#5fd0d6'), seaH: C('#8accec'), isle: C('#5f9fa6'), snow: C('#ffffff'), fog: C('#cfe8f4'), ink: C('#54433f'), rim: C('#f4fbff'), haze: 0, cloudA: 1, fogN: 70, fogF: 900, mote: .75, lamp: .12, bloom: .16, warm: .2, dark: 0,
};
const MODES = { noon,
  gold: { ...noon, sun: V(-.84, .34, .42), glit: V(-.58, .13, -.80), glitK: 1.1, sunK: 1, sunC: C('#ffb070'), sunI: 2.5, hs: C('#c9b6e2'), hg: C('#e8a878'), hI: 1.6, top: C('#5b86cc'), mid: C('#f0b98e'), hor: C('#ffd79a'), halo: C('#ffb060'), cLit: C('#ffe3b4'), cMid: C('#f7ab86'), cSh: C('#a583ac'), deep: C('#2f78ae'), shal: C('#7fcabe'), seaH: C('#ecb893'), isle: C('#8a7f9c'), fog: C('#f4c79c'), ink: C('#50343a'), rim: C('#ffd09a'), haze: .2, fogN: 50, fogF: 620, mote: .95, lamp: .72, bloom: .32, warm: .4, dark: .5 },
  blue: { ...noon, sun: V(-.62, .62, .50), glit: V(-.52, .05, -.84), glitK: .55, sunK: .30, star: .9, sunC: C('#8fb0f0'), sunI: 1.12, hs: C('#6f8fd8'), hg: C('#47609a'), hI: 1.42, top: C('#142a66'), mid: C('#34569f'), hor: C('#8f9fd0'), halo: C('#ffb48c'), cLit: C('#a9b4e4'), cMid: C('#6d7fc0'), cSh: C('#3b4c8c'), deep: C('#16356e'), shal: C('#3f7fa6'), seaH: C('#6077b4'), isle: C('#34497f'), snow: C('#c0ccf0'), fog: C('#6178b4'), ink: C('#1d2444'), rim: C('#9fbcff'), haze: .1, fogN: 50, fogF: 620, mote: .5, lamp: 1, bloom: .42, warm: .12, dark: 1 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(noon);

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
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#cfe8f4', 70, 900); const camera = new THREE.PerspectiveCamera(36, 1, .15, 2400);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 5, far: 110 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0006; sun.shadow.autoUpdate = false; sun.target.position.set(-.5, .5, 0); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff' }), lamps = { mat: lampMat, dim: [], self: [], glass: null, bulb(g, x, y, z, r) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), lampMat); m.position.set(x, y, z); g.add(m); } };

  await step(10, '云从海上升起来了'); const sky = buildSky(scene); buildFar(scene);
  await step(26, '正在给海水调颜色'); buildSea(scene, low);
  await step(42, '悬崖上长满了草'); buildLand(scene, low); buildTrees(scene, low);
  await step(62, '第一炉面包出炉了'); const light = buildLight(scene), bake = buildBakery(scene, lamps, low);
  await step(80, '单车停在小径旁'); const props = buildProps(scene, low), hits = [...light.hits, ...bake.hits, ...props.hits], fx = buildFX(scene, bake.chimney, low);
  const pl = (p, c, i, d) => { const l = new THREE.PointLight(c, 0, d, 1.6); l.position.copy(p); l.userData.i = i; scene.add(l); return l; }, lights = [pl(fromBake(-1.3, 1.9, 3.7), '#ffc27a', 3.6, 8), pl(fromBake(1.8, 1.7, 3.3), '#ffc27a', 4.2, 8), pl(fromBake(3.6, 2.2, 4.9), '#ffbe74', 4, 7)];

  // ---------- 后期：场景 → 坏像素净化 → 标准 Bloom → 标准 Output → 调色 ----------
  const buf = pickBuffer(renderer, low ? 2 : 4), comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, buf)); comp.addPass(new RenderPass(scene, camera));
  const QUAD = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: QUAD, fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;${SAFE}
    bool bad(vec4 c){return badf(c.r)||badf(c.g)||badf(c.b)||badf(c.a);}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(tDiffuse,0)-1;vec4 c=texelFetch(tDiffuse,min(p,m),0);
     if(bad(c)){vec3 s=vec3(0.);float n=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec4 q=texelFetch(tDiffuse,clamp(p+ivec2(x,y),ivec2(0),m),0);if(!bad(q)){s+=q.rgb;n+=1.;}}c=vec4(s/max(n,1.),1.);}
     gl_FragColor=vec4(fin(c).rgb,1.);}` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .2, .65, .93); bloom.enabled = buf.type === THREE.HalfFloatType; comp.addPass(bloom); comp.addPass(new OutputPass());
  const grade = new ShaderPass(safeShader({ uniforms: { tDiffuse: { value: null }, warm: { value: 0 }, t: { value: 0 } }, vertexShader: QUAD, fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float warm,t;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.02);c+=vec3(.045,.02,-.022)*warm*ss(.3,1.,l)*(1.-l*.4);c+=vec3(.012,.018,.036)*(1.-ss(0.,.5,l));vec2 p=v-.5;c*=1.-dot(p,p)*.2;c+=(fract(sin(dot(v*917.+t,vec2(12.9898,78.233)))*43758.5)-.5)*.010;gl_FragColor=vec4(c,1.);}` })); comp.addPass(grade);

  // ---------- 状态 ----------
  let mode = 'noon', wind = saved.wind ?? (calm ? .1 : .42), windNow = wind, view = 'all', envTw, muted = false, touched = false, shadowDirty = true;
  const lampOff = C('#fff4e0'), lampOn = C('#ffdf9e').multiplyScalar(1.7);
  const applyEnv = () => {
    const d = env.sun.clone().normalize(); sun.position.copy(d).multiplyScalar(48).add(sun.target.position); sun.color.copy(env.sunC); sun.intensity = env.sunI; shadowDirty = true; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; U.uSun.value.copy(d); U.uSunC.value.copy(env.sunC);
    for (const k in S) if (env[k]?.isColor) S[k].value.copy(env[k]); S.glit.value.copy(env.glit).normalize(); S.glitK.value = env.glitK; S.star.value = env.star; S.sunK.value = env.sunK; S.haze.value = env.haze; S.cloudA.value = env.cloudA; scene.fog.color.copy(env.fog); scene.fog.near = env.fogN; scene.fog.far = env.fogF; U.uFogC.value.copy(env.fog); U.uFogR.value.set(env.fogN, env.fogF); U.uInk.value.copy(env.ink); U.uRim.value.copy(env.rim); U.uLamp.value = env.lamp;
    for (const k in K) K[k].value = env[k]; bloom.strength = env.bloom; grade.uniforms.warm.value = env.warm; lampMat.color.copy(lampOff).lerp(lampOn, env.lamp); for (const g of glows) if (!g.userData.own) g.material.opacity = g.userData.k * env.lamp * env.lamp * .30; for (const m of lamps.dim) m.color.setScalar(1 - env.lamp * .35); for (const m of lamps.self) m.emissive?.setRGB(env.lamp * .3, env.lamp * .23, env.lamp * .12); lamps.glass.opacity = .34 - env.lamp * .24; for (const l of lights) l.intensity = l.userData.i * env.lamp * env.lamp;
  };
  const beamOn = (v, dur) => { light.set(v, dur); $('beam').setAttribute('aria-pressed', v); $('beamt').textContent = v ? '灯塔亮着' : '点亮灯塔'; };
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; beamOn(m !== 'noon', dur ? 1.6 : 0); document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
    const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill(); envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate() { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else if (Z[k]?.isVector3) env[k].lerpVectors(A[k], Z[k], o.t); else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); } }); if (!dur) envTw.progress(1);
  }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, minDistance: 1.5, maxDistance: 64, maxPolarAngle: Math.PI * .56, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const L0 = V(LH.x, LH.y, LH.z), VIEWS = { all: [V(-12.5, 11.6, 42.5), V(-4.5, 2.2, 0), 34], door: [fromBake(-.7, 1.75, 10.4), fromBake(-1.5, 2.75, 1.5), 48], light: [V(-13.5, 7.4, 17.5), V(-8.3, 6.6, .6), 48], sea: [V(-10, SEA + 1.2, 26.5), V(-5.2, 2.7, 0), 50] };
  let camTw; const fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, .74)), P = V(), T = V();
  const frameAll = (P, T) => { if (camera.aspect < 1) { P.x += 1.9; T.x += 1.9; T.y += 2.6; P.sub(T).multiplyScalar(1.1).add(T); } else if (innerWidth < 1280) { P.y += .6; T.y += 6; P.sub(T).multiplyScalar(1.12).add(T); } P.sub(T).multiplyScalar(fit()).add(T); };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [p, t, f] = VIEWS[v], o = { k: 0 }, f1 = v === 'all' ? f : camera.aspect < 1 ? Math.min(f + 14, 70) : f; P.copy(p); T.copy(t); if (v === 'all') frameAll(P, T); else if (camera.aspect < 1) { if (v === 'door') { P.copy(fromBake(-1.6, 1.9, 9.8)); T.copy(fromBake(-.7, 2.5, 1.5)); } if (v === 'sea') { P.x += 1; T.x += 1.1; P.z += 5; } if (v === 'light') T.y += 1.4; } const P1 = P.clone(), T1 = T.clone();
    const run = () => { camera.position.lerpVectors(p0, P1, o.k); camera.position.y += Math.sin(o.k * Math.PI) * 1.8; ctl.target.lerpVectors(t0, T1, o.k); camera.fov = f0 + (f1 - f0) * o.k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { run(); ctl.enabled = true; } }); if (!dur) camTw.progress(1);
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); ctl.enabled = true; } };

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null;
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); return r[0]?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.8, duration: .6 }); };
  const LINES = { bell: '叮铃，欢迎光临，今天的面包刚出炉', bread: '焦糖色的可颂，还冒着热气', bike: '叮叮，筐里的长棍是给灯塔看守人的', cat: '喵。它在等海风把鱼的味道送来', table: '坐下来吧，热牛奶马上就好', menu: '鲱鱼派今天也有', lamp: '天一暗，灯串就会一颗颗亮起来', smoke: '呼——又一炉面包进了烤箱', broom: '一把普通的扫帚，大概', balcony: '推开窗，整片海都在楼下', sign: '往左是灯塔，往右是面包香', mail: '有一封从海对岸寄来的信', wash: '被太阳晒过的床单，有云的味道', boat: '小帆船慢慢地走，不着急靠岸' };
  function toggleBeam() { audio.start(); const v = !light.st.want; beamOn(v, 1.4); audio.clunk(v); say(v ? '灯塔亮了，光慢慢扫过海面' : '灯塔熄了，晚安'); const p = light.hits[0].userData; fx.spark(p.x, p.y + .4, p.z + .6); }
  function poke(h) { audio.start(); if (h.kind === 'light') return toggleBeam(); ({ bell: () => audio.bell(), bike: () => audio.ring(), cat: () => audio.meow(), boat: () => audio.gull(.03), smoke() { audio.soft(); gsap.killTweensOf(fx.puff); gsap.timeline().to(fx.puff, { value: 1.6, duration: .5 }).to(fx.puff, { value: 0, duration: 3.5 }); } }[h.kind] || (() => audio.soft()))(); say(LINES[h.kind]); fx.spark(h.x, h.y + .3, h.z + .2); }
  const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const h = at(e); if (h) poke(h); } dn = null; });
  cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); });
  const word = (v, w) => v < .04 ? w[0] : v < .35 ? w[1] : v < .72 ? w[2] : w[3];
  const paint = () => { $('windv').textContent = word(wind, ['风停了', '微风', '海风拂面', '大风天']); $('wind').style.setProperty('--p', wind * 100 + '%'); audio.wind(wind); };
  $('wind').value = wind; $('wind').oninput = e => { wind = +e.target.value; audio.start(); paint(); }; paint(); $('beam').onclick = toggleBeam;
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'l' || e.key === 'L') toggleBeam(); const i = '1234'.indexOf(e.key); if (e.key && i >= 0) goView(['door', 'light', 'sea', 'all'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); fx.px.value = dpr * h / 900; if (view === 'all' && !camTw?.isActive() && !touched) goView('all', 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; const e = Math.min(1, dt * 1.8); windNow += (wind - windNow) * e; U.uR.value += dt; const t = U.uR.value, gust = .75 + .25 * Math.sin(t * .37) + .2 * Math.sin(t * .83 + 1);
    U.uT.value += dt * (.45 + windNow * 1.25); U.uWind.value = (.14 + windNow * 1.9) * gust; swell.value = .22 + windNow * .7; W3.value += (windNow * gust - W3.value) * Math.min(1, dt * .8); PT.value += dt * (.1 + windNow * 2.6) * gust; light.update(dt, t, env.dark, windNow); props.update(t, windNow);
    if (!camTw?.isActive()) ctl.update(); if (camera.position.y < SEA + .7) { camera.position.y = SEA + .7; camera.lookAt(ctl.target); } sky.update(dt, .6 + windNow); fx.update(t); audio.update();
    if (shadowDirty || ++fc % 2 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } // 阴影隔帧更新
    grade.uniforms.t.value = t % 10; comp.render(dt);
    // 自适应清晰度：连续低于约 52 帧就降低渲染分辨率
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } }
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'noon') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(95, '海风吹过来了'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '欢迎光临'); gsap.to('#load', { opacity: 0, duration: 1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view) { const o = { k: 1 }, p = VIEWS.all[0].clone(), t = VIEWS.all[1].clone(); frameAll(p, t); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { const q = p.clone().sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .5).multiplyScalar(1 + o.k * .3); q.y += o.k * 3; camera.position.copy(t).add(q); ctl.target.copy(t); camera.lookAt(t); } }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  Promise.allSettled([document.fonts.load(`400 40px "Fondamento"`, 'Sea Breeze Bakery')]).then(() => { for (const x of textTex) x.userData.redraw(); });
  window.claude?.hot?.snapshot(() => ({ mode, wind, view }));
  window.__cliff = { goView, setMode, poke, toggleBeam, light, fx, hits, camera, ctl, renderer, scene, U, S, env, applyEnv, frame, set(w) { wind = windNow = W3.value = w; paint(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
