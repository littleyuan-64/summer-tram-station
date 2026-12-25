import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, SAFE, safeShader, textTex, clamp } from './core.js';
import { S, buildSky } from './sky.js';
import { buildIsland, buildWet, buildPlants, buildDapple } from './world.js';
import { buildShop } from './shop.js';
import { buildStreet } from './street.js';
import { buildFX, K } from './fx.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a);

// ---------- 三种天气 ----------
const clear = {
  sun: V(-.50, .50, .62), sunC: C('#fff1cf'), sunI: 2.35, hs: C('#cbe6fb'), hg: C('#b9c9b4'), hI: 1.85, top: C('#2f8fdc'), mid: C('#74c3ee'), hor: C('#c6e9f4'), halo: C('#fff4c8'), cLit: C('#ffffff'), cMid: C('#d8e9f6'), cSh: C('#8fb4d8'), fog: C('#d2eef2'), ink: C('#3b4248'), rim: C('#eefaff'),
  wet: 1, pool: 1, lamp: .4, rainbow: .8, gloom: 0, rain: 0, drip: .6, shaft: 1, mote: 1, gold: 0, spark: 1, dap: 0, bloom: .22, warm: .22, light: 5,
};
const MODES = {
  clear,
  rain: { ...clear, sun: V(-.35, .85, .4), sunC: C('#d6e6f0'), sunI: .85, hs: C('#b9d0de'), hg: C('#8fa09c'), hI: 2, top: C('#6f93ab'), mid: C('#9dbccb'), hor: C('#cfe0e2'), halo: C('#dbe8ea'), cLit: C('#dfe9ee'), cMid: C('#adc0cc'), cSh: C('#738a9c'), fog: C('#bdd2d8'), ink: C('#323c44'), rim: C('#dff0f8'), pool: 1.1, lamp: 1, rainbow: 0, gloom: 1, rain: 1, drip: 1, shaft: 0, mote: .12, spark: 0, bloom: .26, warm: .05, light: 13 },
  sunny: { ...clear, sun: V(-.62, .44, .62), sunC: C('#ffd998'), sunI: 2.9, hs: C('#d9e4f2'), hg: C('#dcc9a0'), hI: 1.6, top: C('#3a94dc'), mid: C('#8fcdec'), hor: C('#faf3dc'), halo: C('#ffe6a0'), cLit: C('#fffaf0'), cMid: C('#f4e6dc'), cSh: C('#b0bcd8'), fog: C('#f0ecd8'), ink: C('#4b3b34'), rim: C('#fff0c0'), wet: .32, pool: .68, lamp: .25, dap: 1, rainbow: 0, drip: 0, shaft: 1.15, mote: .8, gold: 1, spark: .7, bloom: .28, warm: .75, light: 3 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(clear);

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
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#d2eef2', 60, 420); const camera = new THREE.PerspectiveCamera(34, 1, .15, 1800);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -14, near: 5, far: 90 }); sun.shadow.normalBias = .03; sun.shadow.bias = -.0005; sun.shadow.autoUpdate = false; scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);

  await step(10, '云正在散开'); const sky = buildSky(scene);
  await step(28, '正在铺湿漉漉的路面'); buildIsland(scene, low); const wet = buildWet(scene, low);
  await step(48, '绣球花正在喝水'); const crown = buildPlants(scene, low);
  await step(66, '正在拉开杂货铺的门'); const shop = buildShop(scene, low);
  await step(84, '正在接上路口的电线'); const street = buildStreet(scene), fx = buildFX(scene, crown, low); wet.hide.push(...fx.layers); const dapple = buildDapple(scene, low); const hits = [...shop.hits, ...street.hits];
  const touch = new THREE.PointLight('#ffe9a0', 0, 5, 1.6); scene.add(touch);

  // ---------- 后期：场景 → 坏像素净化 → 标准 Bloom → 标准 Output → 调色 ----------
  const buf = pickBuffer(renderer, low ? 2 : 4), comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, buf)); comp.addPass(new RenderPass(scene, camera));
  const QUAD = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: QUAD, fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;${SAFE}
    bool bad(vec4 c){return badf(c.r)||badf(c.g)||badf(c.b)||badf(c.a);}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(tDiffuse,0)-1;vec4 c=texelFetch(tDiffuse,min(p,m),0);
     if(bad(c)){vec3 s=vec3(0.);float n=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec4 q=texelFetch(tDiffuse,clamp(p+ivec2(x,y),ivec2(0),m),0);if(!bad(q)){s+=q.rgb;n+=1.;}}c=vec4(s/max(n,1.),1.);}
     gl_FragColor=vec4(fin(c).rgb,1.);}` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .22, .65, .93); bloom.enabled = buf.type === THREE.HalfFloatType; comp.addPass(bloom); comp.addPass(new OutputPass());
  const grade = new ShaderPass(safeShader({ uniforms: { tDiffuse: { value: null }, warm: { value: 0 }, t: { value: 0 } }, vertexShader: QUAD, fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform float warm,t;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.1);c+=vec3(.05,.022,-.025)*warm*ss(.3,1.,l)*(1.-l*.4);c+=vec3(.0,.016,.032)*(1.-ss(0.,.5,l));vec2 p=v-.5;c*=1.-dot(p,p)*.22;c+=(fract(sin(dot(v*917.+t,vec2(12.9898,78.233)))*43758.5)-.5)*.010;gl_FragColor=vec4(c,1.);}` })); comp.addPass(grade);

  // ---------- 状态 ----------
  let mode = 'clear', bell = saved.bell ?? (calm ? .15 : .5), pool = saved.pool ?? .62, windNow = bell * 2, view = 'all', envTw, muted = false, touched = false, shadowDirty = true;
  const applyEnv = () => {
    const d = env.sun.clone().normalize(); sun.position.copy(d).multiplyScalar(45); sun.color.copy(env.sunC); sun.intensity = env.sunI; shadowDirty = true; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; U.uSun.value.copy(d); U.uSunC.value.copy(env.sunC);
    for (const k of ['top', 'mid', 'hor', 'halo', 'cLit', 'cMid', 'cSh']) S[k].value.copy(env[k]); dapple.aim(d, env.dap); S.rainbow.value = env.rainbow; S.gloom.value = env.gloom; scene.fog.color.copy(env.fog); U.uFogC.value.copy(env.fog); U.uInk.value.copy(env.ink); U.uRim.value.copy(env.rim); U.uWet.value = env.wet; U.uLamp.value = env.lamp; shop.light.intensity = env.light;
    for (const k in K) K[k].value = env[k]; wet.u.wet.value = env.wet; wet.u.rain.value = env.rain; wet.u.drip.value = env.drip; wet.u.spark.value = env.spark; wet.u.level.value = clamp(pool * env.pool); bloom.strength = env.bloom; grade.uniforms.warm.value = env.warm;
  };
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); audio.mix(m);
    const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill(); envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate() { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else if (Z[k]?.isVector3) env[k].lerpVectors(A[k], Z[k], o.t); else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); } }); if (!dur) envTw.progress(1);
  }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, minDistance: .8, maxDistance: 70, maxPolarAngle: Math.PI * .505, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const VIEWS = { all: [V(14.6, 4.6, 19.8), V(.3, 3.9, -.6), 40], shop: [V(.9, 1.75, 8.2), V(-1.9, 2.15, -.4), 44], cat: [V(1.15, 1.3, 3.3), V(.3, .62, -.05), 40], cross: [V(9.6, 1.7, 8.8), V(3.9, 2.5, .6), 50] };
  let camTw; const fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, .8));
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [p, t, f] = VIEWS[v], P = p.clone(), o = { k: 0 }, f1 = v === 'all' ? f : camera.aspect < 1 ? f + 14 : f; if (v === 'all' && camera.aspect < 1) P.y += 6; if (v === 'all') P.sub(t).multiplyScalar(fit()).add(t); ctl.enabled = false;
    const run = () => { camera.position.lerpVectors(p0, P, o.k); camera.position.y += Math.sin(o.k * Math.PI) * 1.3; ctl.target.lerpVectors(t0, t, o.k); camera.fov = f0 + (f1 - f0) * o.k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { run(); ctl.enabled = true; } }); if (!dur) camTw.progress(1);
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); ctl.enabled = true; } };

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null;
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); return ray.intersectObjects(hits, false)[0]?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.6, duration: .6 }); };
  const TOY = ['一只小猫', '一艘小船', '一颗星星', '一只小乌龟', '一朵小花', '一块宇宙碎片'], LINES = { ice: '冰柜里有苏打冰棒和西瓜冰', soft: '香草味，今天多挤了一圈', post: '有人给夏天寄了一封信', bike: '叮铃，车筐里是刚剪的绣球花', mirror: '镜子里装着整个路口', signal: '信号灯换了颜色' };
  const flash = (x, y, z, c) => { touch.position.set(x, y + .2, z + .7); touch.color.set(c); gsap.killTweensOf(touch); gsap.fromTo(touch, { intensity: 0 }, { intensity: 5, duration: .2, ease: 'power2.out', onComplete: () => gsap.to(touch, { intensity: 0, duration: 1.6 }) }); fx.spark(x, y, z, c); };
  function poke(h) {
    audio.start(); audio.mix(mode);
    if (h.kind === 'gacha') { if (shop.spin(h.i, { onDrop: () => audio.drop(), onOpen: (p, i) => { fx.spark(p.x, .2, p.z, '#ffe070'); audio.open(); say('扭到了' + TOY[i]); } })) { audio.crank(); say('咔啦咔啦'); } }
    else if (h.kind === 'cat') { if (shop.poke()) { audio.meow(); say('喵，伸个懒腰'); fx.spark(h.x + .2, h.y + .25, h.z + .1, '#ffc0d0'); } }
    else if (h.kind === 'chime') { shop.chimes.forEach((c, i) => { const d = Math.abs(i - h.i); setTimeout(() => { c.kick = 1 / (1 + d * .7); audio.glass(i, .035 / (1 + d)); }, d * 130); }); say('叮，有风经过'); fx.spark(h.x, h.y, h.z, '#a8e8ff'); }
    else { if (h.kind === 'signal') street.next(); h.kind === 'bike' ? audio.bike() : audio.soft(); say(LINES[h.kind]); flash(h.x, h.y + (h.kind === 'soft' ? .6 : 0), h.z + .3, { signal: '#8fffd8', ice: '#a8e8ff', mirror: '#ffffff' }[h.kind] || '#ffe58a'); }
  }
  const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const h = at(e); if (h) poke(h); } dn = null; }); cv.addEventListener('pointermove', e => { if (!dn && e.pointerType === 'mouse') cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); audio.mix(mode); goView(b.dataset.view); });
  const paint = () => { $('poolv').textContent = pool < .05 ? '干了' : pool < .35 ? '零星' : pool < .7 ? '浅浅' : '满满'; $('pool').style.setProperty('--p', pool * 100 + '%'); $('bellv').textContent = bell < .03 ? '安静' : bell < .4 ? '轻响' : bell < .75 ? '清脆' : '热闹'; $('bell').style.setProperty('--p', bell * 100 + '%'); audio.level(bell); wet.u.level.value = clamp(pool * env.pool); };
  $('pool').value = pool; $('bell').value = bell; $('pool').oninput = e => { pool = +e.target.value; paint(); }; $('bell').oninput = e => { bell = +e.target.value; audio.start(); paint(); }; paint();
  $('snd').onclick = () => { audio.start(); audio.mix(mode); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; const i = '1234'.indexOf(e.key); if (e.key && i >= 0) goView(['shop', 'cat', 'cross', 'all'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); wet.size(w * dpr, h * dpr); fx.px.value = dpr * h / 900; if (view === 'all' && !camTw?.isActive() && !touched) goView('all', 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; windNow += (bell * 2.2 - windNow) * Math.min(1, dt * 2.5); U.uR.value += dt; U.uT.value += dt * (windNow > .02 ? .35 + windNow * .8 : 0); U.uWind.value = windNow; const t = U.uR.value;
    if (!camTw?.isActive()) ctl.update(); if (camera.position.y < .25) camera.position.y = .25; sky.update(dt, .3 + windNow); dapple.sway(U.uT.value, windNow); shop.update(t, U.uT.value, windNow, dt); street.update(dt); fx.update(); audio.update(windNow); wet.mesh.visible = camera.position.y > .02;
    if (shadowDirty || ++fc % 2 === 0) { renderer.shadowMap.needsUpdate = sun.shadow.needsUpdate = true; shadowDirty = false; } // 阴影隔帧更新
    street.mirror(renderer, [wet.mesh, ...fx.layers]); grade.uniforms.t.value = t % 10; comp.render(dt);
    // 自适应清晰度：连续低于约 52 帧就降低渲染分辨率
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } }
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'clear') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(95, '正在挂好风铃'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '雨停了'); gsap.to('#load', { opacity: 0, duration: 1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view) { const o = { k: 1 }, [p, t] = VIEWS.all; camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { const q = p.clone().sub(t).applyAxisAngle(V(0, 1, 0), o.k * .55).multiplyScalar(fit() * (1 + o.k * .3)); q.y += o.k * 5; camera.position.copy(t).add(q); ctl.target.copy(t); camera.lookAt(t); } }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  const all = 'あまやどり商店駄菓子かき氷日用品アイスガチャねこふねほしかめはな宇宙雨あがり坂すぐ止まれ注意〒なつやすみ探検隊鉄人ンまほうのミルカ星ロケットソーダ味円ラムネ冷えてます毎週土曜よる七時ッ♪・→0123456789'; Promise.allSettled(['"Dela Gothic One"', '"Yusei Magic"'].map(f => document.fonts.load(`400 40px ${f}`, all))).then(() => { for (const x of textTex) x.userData.redraw(); });
  window.claude?.hot?.snapshot(() => ({ mode, bell, pool, view }));
  window.__shop = { goView, setMode, poke, fx, shop, street, wet, hits, camera, ctl, renderer, scene, U, frame, setPool(v) { pool = v; paint(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
