import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, SAFE, safeShader, glows, textTex } from './core.js';
import { S, buildSky } from './sky.js';
import { buildRoom, GL } from './room.js';
import { buildPlants } from './plants.js';
import { buildFurniture, TABLE, BENCH } from './furniture.js';
import { buildCat } from './cat.js';
import { buildFX, K, P as PT } from './fx.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a);

// ---------- 三种阳光角度 ----------
const noon = {
  sun: V(-.44, .80, .24), sunC: C('#ffefcc'), sunI: 3.35, hs: C('#f6f4ee'), hg: C('#ecd9bb'), hI: 1.66, top: C('#a9d8ea'), mid: C('#f3f3da'), gA: C('#93bd7d'), gB: C('#d5e2a0'), low: C('#e6e3bd'), bok: C('#fff3c4'), halo: C('#ffeab0'), bokK: 1, steamC: C('#fffaf0'), fog: C('#ecd9b6'), fogN: 40, fogF: 160, ink: C('#6b4a38'), rim: C('#fff6dc'), tint: C('#e2f3ea'), glass: 1,
  shaft: 1, dustK: 1, lamp: .1, bloom: .16, warm: .2, dark: 0,
};
const MODES = { noon,
  dawn: { ...noon, sun: V(-.82, .46, .30), sunC: C('#fff4e2'), sunI: 2.65, hs: C('#eaf2f8'), hg: C('#e2cfb4'), hI: 1.75, top: C('#bcdcec'), mid: C('#f4f3ea'), gA: C('#a3c6a4'), gB: C('#d8e6c6'), low: C('#e3e8d6'), bok: C('#fffbea'), halo: C('#fff6e0'), bokK: .8, fog: C('#ebe0cc'), rim: C('#fffdf2'), tint: C('#e6f3f6'), shaft: .85, dustK: .75, bloom: .15, warm: .12 },
  dusk: { ...noon, sun: V(.80, .44, .26), sunC: C('#ffb48c'), sunI: 2.2, hs: C('#cdbbd8'), hg: C('#cba58c'), hI: 1.42, top: C('#8b93c8'), mid: C('#f6bfae'), gA: C('#73708f'), gB: C('#c08f94'), low: C('#a08399'), bok: C('#ffc48c'), halo: C('#ff9f78'), bokK: 1.35, steamC: C('#ffe9da'), fog: C('#d6a08a'), ink: C('#4f3038'), rim: C('#ffc4a4'), tint: C('#ffd6c8'), glass: 1.15, shaft: .95, dustK: 1.05, lamp: 1, bloom: .32, warm: .12, dark: 1 },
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
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#ecd9b6', 30, 92); const camera = new THREE.PerspectiveCamera(30, 1, .08, 900);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -9.5, right: 9.5, top: 8.5, bottom: -8.5, near: 5, far: 60 }); sun.shadow.normalBias = .02; sun.shadow.bias = -.0005; sun.shadow.autoUpdate = false; sun.target.position.set(0, 1.6, 0); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);
  const lamps = { paper: [] };

  await step(10, '院子里的树影晃了晃'); buildSky(scene);
  await step(26, '把玻璃擦得亮亮的'); buildRoom(scene, low);
  await step(46, '给每一盆都浇过水了'); const plants = buildPlants(scene, low);
  await step(68, '咖啡正在慢慢滴'); const fur = buildFurniture(scene, lamps);
  await step(84, '猫占好了最暖的位置'); const cat = buildCat(scene), fx = buildFX(scene, fur.steam, low), hits = [...cat.hits, ...fur.hits, ...plants.hits];
  const LS = fur.sites.map(([p, r, c, k], i) => { U.uLp.value[i].set(p.x, p.y, p.z, r); const q = C(c); return new THREE.Vector3(q.r, q.g, q.b).multiplyScalar(k); });
  const pl = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, 0, d, 1.6); l.position.set(x, y, z); l.userData.i = i; scene.add(l); return l; }, lights = [pl(TABLE.x, 2.9, TABLE.z, '#ffb25e', 4, 8), pl(-3.2, 2.8, .5, '#ffb25e', 4.5, 7), pl(-2.3, 2.6, -2.6, '#ffb25e', 3, 6)];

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
  let mode = 'noon', dust = saved.dust ?? (calm ? .3 : .55), view = 'all', envTw, muted = false, touched = false, shadowDirty = true;
  const applyEnv = () => {
    const d = env.sun.clone().normalize(), L2 = env.lamp * env.lamp, q = fit(); sun.position.copy(d).multiplyScalar(28).add(sun.target.position); sun.color.copy(env.sunC); sun.intensity = env.sunI; shadowDirty = true; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; U.uSun.value.copy(d); U.uSunC.value.copy(env.sunC); U.uDap.value = 0;
    for (const k in S) if (env[k]?.isColor) S[k].value.copy(env[k]); else S[k].value = env[k]; PT.steamC.value.copy(env.steamC); GL.tint.value.copy(env.tint); GL.k.value = env.glass;
    scene.fog.color.copy(env.fog); scene.fog.near = env.fogN * q; scene.fog.far = env.fogF * q; U.uFogC.value.copy(env.fog); U.uFogR.value.set(env.fogN * q, env.fogF * q); U.uInk.value.copy(env.ink); U.uRim.value.copy(env.rim); U.uLamp.value = L2;
    for (const k in K) K[k].value = env[k]; bloom.strength = env.bloom; grade.uniforms.warm.value = env.warm; for (const g of glows) g.material.opacity = g.userData.k * L2 * .42; for (const m of lamps.paper) m.color.copy(m.userData.day).lerp(m.userData.night, env.lamp); for (const l of lights) l.intensity = l.userData.i * L2; LS.forEach((v, i) => U.uLc.value[i].copy(v).multiplyScalar(L2 * .36)); audio.night(env.dark);
  };
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
    const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill(); envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate() { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else if (Z[k]?.isVector3) env[k].lerpVectors(A[k], Z[k], o.t); else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); } }); if (!dur) envTw.progress(1);
  }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, minDistance: 1, maxDistance: 46, maxPolarAngle: Math.PI * .495, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const VIEWS = { all: [V(8.4, 7.5, 23.6), V(-1.35, 2.75, 0), 30], table: [V(2.9, 3.25, 4.6), V(1.2, 1.42, .72), 42], cat: [V(-1.35, 2.2, 2.35), V(-4.1, 1.1, .5), 40], leaf: [V(-.1, 2.7, .1), V(3.0, 1.85, -2.7), 54] };
  let camTw; const P = V(), T = V(); function fit() { return Math.max(1, Math.pow(1.5 / camera.aspect, .82)); }
  const frameAll = (P, T) => { if (camera.aspect < 1) { P.x += 1; T.x += 1; T.y += .4; } else if (innerWidth < 1280) { P.sub(T).multiplyScalar(1.12).add(T); T.y += .7; P.y += .7; } P.sub(T).multiplyScalar(fit()).add(T); };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [p, t, f] = VIEWS[v], o = { k: 0 }, f1 = v === 'all' ? f : camera.aspect < 1 ? Math.min(f + 14, 70) : f; P.copy(p); T.copy(t); if (v === 'all') frameAll(P, T); else if (camera.aspect < 1) { if (v === 'cat') { P.z += .5; T.z += .42; } P.sub(T).multiplyScalar(v === 'cat' ? 1.42 : 1.12).add(T); } const P1 = P.clone(), T1 = T.clone();
    const run = () => { camera.position.lerpVectors(p0, P1, o.k); camera.position.y += Math.sin(o.k * Math.PI) * .7; ctl.target.lerpVectors(t0, T1, o.k); camera.fov = f0 + (f1 - f0) * o.k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { run(); ctl.enabled = true; } }); if (!dur) camTw.progress(1);
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); ctl.enabled = true; } };

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null;
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); return r[0]?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.8, duration: .6 }); };
  const LINES = { coffee: '刚冲好的，先闻一闻再喝', cake: '草莓蛋糕，最后一颗草莓留给你', chair: '藤椅吱呀一声，坐下来就不想走了', lamp: '吊灯晃了晃，影子也跟着散步', sign: '今日招牌：晒太阳', bar: '豆子刚磨好，满屋子都是香气', can: '再给角落那盆浇一点点', bowl: '小鱼干味的，吃完了还舔过碗', fig: '琴叶榕又悄悄长高了一片叶子', mon: '龟背竹的新叶刚刚展开', succ: '多肉挤在一起，胖乎乎的', flower: '窗台上的小花都朝着太阳', hang: '藤蔓轻轻晃，叶尖碰到了光' };
  const PET = { wag: '尾巴摇了摇，它知道你来了', stretch: '伸个懒腰，打个大哈欠，接着睡' };
  function pet() { audio.start(); const k = cat.pet(); if (!k) return; say(PET[k]); audio.purr(); if (k === 'stretch') audio.meow(); const h = cat.hits[0].userData; fx.spark(h.x + .2, h.y, h.z, '#ffc8b0'); }
  const swing = o => { gsap.killTweensOf(o); gsap.timeline().to(o, { k: .16, duration: .35, ease: 'power2.out' }).to(o, { k: 0, duration: 5, ease: 'power1.out' }); };
  function poke(h) { audio.start(); if (h.kind === 'cat') return pet();
    ({ coffee() { audio.clink(); gsap.killTweensOf(PT.puff); gsap.timeline().to(PT.puff, { value: 1, duration: .5 }).to(PT.puff, { value: 0, duration: 3.5 }); }, cake: () => audio.clink(), bar: () => audio.clink(), bowl: () => audio.clink(), chair: () => audio.creak(), lamp() { audio.bell(); swing(fur.pend[h.i]); }, hang() { audio.leaf(); swing(plants.hang[h.i]); }, fig: () => audio.leaf(), mon: () => audio.leaf(), can: () => audio.drip() }[h.kind] || (() => audio.soft()))(); say(LINES[h.kind]); fx.spark(h.x, h.y + .2, h.z + .2); }
  const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const h = at(e); if (h) poke(h); } dn = null; });
  cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); });
  const paint = () => { $('dustv').textContent = dust < .04 ? '空气静静的' : dust < .35 ? '零星几粒' : dust < .72 ? '金色浮动' : '满屋微光'; $('dust').style.setProperty('--p', dust * 100 + '%'); audio.wind(.4); };
  $('dust').value = dust; $('dust').oninput = e => { dust = +e.target.value; audio.start(); paint(); }; paint(); $('pet').onclick = pet;
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'c' || e.key === 'C') pet(); const i = '1234'.indexOf(e.key); if (e.key && i >= 0) goView(['table', 'cat', 'leaf', 'all'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; ctl.maxDistance = Math.max(46, 30 * fit()); applyEnv(); const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); fx.px.value = dpr * h / 900; if (view === 'all' && !camTw?.isActive() && !touched) goView('all', 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value, gust = .7 + .3 * Math.sin(t * .31) + .15 * Math.sin(t * .77 + 1); PT.dust.value += (dust - PT.dust.value) * Math.min(1, dt * 2.5); PT.wind.value = .35 * gust;
    U.uT.value += dt * .75; U.uWind.value = .75 * gust; plants.update(t, .35 * gust); fur.update(t); cat.update(t);
    if (!camTw?.isActive()) ctl.update(); audio.update();
    if (shadowDirty || ++fc % 2 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } // 阴影隔帧更新
    grade.uniforms.t.value = t % 10; comp.render(dt);
    // 自适应清晰度：连续低于约 52 帧就降低渲染分辨率
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } }
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'noon') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(95, '阳光正好照进来'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '欢迎光临'); gsap.to('#load', { opacity: 0, duration: 1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view) { const o = { k: 1 }, p = VIEWS.all[0].clone(), t = VIEWS.all[1].clone(); frameAll(p, t); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { const q = p.clone().sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .5).multiplyScalar(1 + o.k * .3); q.y += o.k * 3; camera.position.copy(t).add(q); ctl.target.copy(t); camera.lookAt(t); } }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  Promise.allSettled([document.fonts.load('400 40px "Yusei Magic"', 'ひだまり珈琲ケーキとコヒ猫はおるね中z')]).then(() => { for (const x of textTex) x.userData.redraw(); });
  window.claude?.hot?.snapshot(() => ({ mode, dust, view }));
  window.__cafe = { goView, setMode, poke, pet, cat, plants, fur, PT, fx, hits, camera, ctl, renderer, scene, U, S, env, applyEnv, frame, set(d) { dust = PT.dust.value = d; paint(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
