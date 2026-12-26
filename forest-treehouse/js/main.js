import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, SAFE, safeShader, clamp, glows } from './core.js';
import { S, buildSky } from './sky.js';
import { buildLand, buildPlants, fromHouse, fromBridge, HS } from './land.js';
import { W, buildCreek } from './creek.js';
import { buildTree } from './tree.js';
import { buildHouse } from './house.js';
import { buildMushrooms } from './mushrooms.js';
import { buildFX, K, P as PT } from './fx.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a);

// ---------- 三种林间光影 ----------
const noon = {
  sun: V(-.46, .80, .46), glit: V(.42, .52, -.74), sunK: .8, star: 0, moon: 0, sunC: C('#fff3cf'), sunI: 2.85, hs: C('#cfeee0'), hg: C('#d6cf9c'), hI: 1.95, top: C('#5fb6dc'), mid: C('#a9dcd2'), hor: C('#dff0c4'), low: C('#cfe8c4'), halo: C('#fff2b8'), far: C('#5fa06c'), haze: .12,
  shal: C('#a6e6d6'), deep: C('#3fa6ae'), refl: C('#dff6ee'), glitW: 1.15, fish: .6, mistC: C('#f2fbea'), fog: C('#cfe8c8'), fogN: 60, fogF: 420, ink: C('#3f3a30'), rim: C('#f4ffd8'), dap: .42, shaft: .55, spore: .5, fire: 0, mist: .34, lamp: .16, mush: .06, bloom: .16, warm: .28, dark: 0, smoke: .7,
};
const MODES = { noon,
  dawn: { ...noon, sun: V(-.78, .56, .20), glit: V(-.62, .34, -.70), sunK: 1.25, sunC: C('#ffe2ab'), sunI: 2.35, hs: C('#cfe4e2'), hg: C('#c6cf98'), hI: 1.72, top: C('#9ccbd0'), mid: C('#dbead2'), hor: C('#fbf0c8'), low: C('#dfe8cc'), halo: C('#ffe09a'), far: C('#5f937a'), haze: .36, shal: C('#b4e2d4'), deep: C('#5a9fa4'), refl: C('#f6f0d6'), glitW: .8, fish: .5, mistC: C('#fbf6e2'), fog: C('#e8ecd0'), fogN: 26, fogF: 170, ink: C('#4c473a'), rim: C('#fff0bf'), dap: .34, shaft: 1.35, spore: .95, mist: .95, lamp: .34, mush: .16, bloom: .26, warm: .42 },
  night: { ...noon, sun: V(-.48, .72, .50), glit: V(.36, .40, -.84), sunK: .28, star: 1, moon: 1, sunC: C('#86b4e6'), sunI: 1.3, hs: C('#5d8fb4'), hg: C('#37665c'), hI: 1.3, top: C('#0d2444'), mid: C('#1b4560'), hor: C('#3d7478'), low: C('#285a5e'), halo: C('#a8d4e0'), far: C('#1f4f54'), haze: .06, shal: C('#4f9fb0'), deep: C('#1b4d6e'), refl: C('#7fb6cc'), glitW: .5, fish: 1.15, mistC: C('#7fb0b4'), fog: C('#2f6064'), fogN: 40, fogF: 260, ink: C('#132430'), rim: C('#9fd4e8'), dap: .20, shaft: .22, spore: .5, fire: 1, mist: .36, lamp: 1, mush: 1, bloom: .42, warm: .1, dark: 1, smoke: .5 },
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
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#cfe8c8', 60, 420); const camera = new THREE.PerspectiveCamera(36, 1, .15, 1400);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -15, near: 5, far: 100 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0006; sun.shadow.autoUpdate = false; sun.target.position.set(-.5, 4, 0); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff' }), lamps = { mat: lampMat, win: [], bulb(g, x, y, z, r) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), lampMat); m.position.set(x, y, z); g.add(m); } };

  await step(10, '雾从林子里漫上来'); buildSky(scene, low);
  await step(26, '苔藓正在铺开'); buildLand(scene, low); const creek = buildCreek(scene, low);
  await step(44, '老树伸了个懒腰'); const crown = buildTree(scene, low);
  await step(62, '树屋里有人点了灯'); const house = buildHouse(scene, lamps, low);
  await step(76, '蘑菇冒出来了'); const mush = buildMushrooms(scene); buildPlants(scene, low, mush.list.map(c => ({ x: c.x, z: c.z, r: 1.5 * c.s })));
  await step(86, '孢子飘起来了'); const fx = buildFX(scene, crown, low), hits = [...mush.hits, ...house.hits];
  for (const s of [40, 78, 112, 140, 166]) { const [x, y, z] = creek.at(s, 0), h = new THREE.Mesh(new THREE.BoxGeometry(2.1, .3, 2.1)); h.position.set(x, y, z); h.userData = { kind: 'creek', x, y, z }; h.updateMatrixWorld(true); hits.push(h); }
  const pl = (p, c, i, d) => { const l = new THREE.PointLight(c, 0, d, 1.6); l.position.copy(p); l.userData.i = i; scene.add(l); return l; }, lights = [pl(fromHouse(-.2, 1.9, 2.5), '#ffb25e', 4.2, 7.5), pl(fromHouse(2.9, .9, 2.9), '#ffae58', 5, 9), pl(fromBridge(2.2, 1.3, -.7), '#ffb868', 2.6, 6)];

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
  let mode = 'noon', wind = saved.wind ?? (calm ? .1 : .36), windNow = wind, view = 'all', envTw, muted = false, touched = false, shadowDirty = true;
  const lampOff = C('#fff0cf'), lampOn = C('#ffd48a').multiplyScalar(1.7), winOff = C('#c9b48e'), winOn = C('#ffffff').multiplyScalar(1.22);
  const applyEnv = () => {
    const d = env.sun.clone().normalize(); sun.position.copy(d).multiplyScalar(46).add(sun.target.position); sun.color.copy(env.sunC); sun.intensity = env.sunI; shadowDirty = true; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; U.uSun.value.copy(d); U.uSunC.value.copy(env.sunC); U.uDap.value = env.dap;
    for (const k in S) if (env[k]?.isColor) S[k].value.copy(env[k]); else if (typeof env[k] === 'number') S[k].value = env[k]; S.glit.value.copy(env.glit).normalize(); for (const k of ['shal', 'deep', 'refl']) W[k].value.copy(env[k]); W.glit.value = env.glitW; W.fish.value = env.fish; PT.mistC.value.copy(env.mistC); PT.smoke.value = env.smoke;
    scene.fog.color.copy(env.fog); scene.fog.near = env.fogN; scene.fog.far = env.fogF; U.uFogC.value.copy(env.fog); U.uFogR.value.set(env.fogN, env.fogF); U.uInk.value.copy(env.ink); U.uRim.value.copy(env.rim); U.uLamp.value = env.lamp;
    for (const k in K) K[k].value = env[k]; bloom.strength = env.bloom; grade.uniforms.warm.value = env.warm; lampMat.color.copy(lampOff).lerp(lampOn, env.lamp); for (const g of glows) g.material.opacity = g.userData.k * env.lamp * env.lamp * .42; for (const m of lamps.win) m.color.copy(winOff).lerp(winOn, env.lamp); for (const l of lights) l.intensity = l.userData.i * env.lamp * env.lamp; audio.night(env.dark);
  };
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
    const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill(); envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate() { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else if (Z[k]?.isVector3) env[k].lerpVectors(A[k], Z[k], o.t); else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); } }); if (!dur) envTw.progress(1);
  }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, minDistance: 1.6, maxDistance: 62, maxPolarAngle: Math.PI * .60, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const M0 = mush.list[0], VIEWS = { all: [V(-6.5, 15, 47), V(-4.6, 6.1, 0), 34], win: [fromHouse(1.9, 1.75, 7.6), fromHouse(.25, 1.55, 1.2), 44], bridge: [fromBridge(-1.6, 2.9, 7.4), fromBridge(-.1, .55, 0), 44], mush: [V(M0.x + 1.3, M0.y + 1.5, M0.z + 5.4), V(M0.x + .3, M0.y + .72, M0.z), 44] };
  let camTw; const fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, .74)), P = V(), T = V();
  const frameAll = (P, T) => { if (camera.aspect < 1) { P.x += 2.2; T.x += 2.2; T.y += 2; } else if (innerWidth < 1280) { T.y += 3; P.sub(T).multiplyScalar(1.1).add(T); } P.sub(T).multiplyScalar(fit()).add(T); };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [p, t, f] = VIEWS[v], o = { k: 0 }, f1 = v === 'all' ? f : camera.aspect < 1 ? Math.min(f + 14, 70) : f; P.copy(p); T.copy(t); if (v === 'all') frameAll(P, T); else if (camera.aspect < 1) P.sub(T).multiplyScalar(1.12).add(T); const P1 = P.clone(), T1 = T.clone();
    const run = () => { camera.position.lerpVectors(p0, P1, o.k); camera.position.y += Math.sin(o.k * Math.PI) * 1.8; ctl.target.lerpVectors(t0, T1, o.k); camera.fov = f0 + (f1 - f0) * o.k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { run(); ctl.enabled = true; } }); if (!dur) camTw.progress(1);
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); ctl.enabled = true; } };

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null;
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); return r[0]?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.8, duration: .6 }); };
  const LINES = { door: '笃笃，门没锁，进来坐坐吧', window: '炉子上煮着橡子汤，暖洋洋的', lamp: '挂灯晃了晃，像一颗小月亮', ladder: '一共十二级，最后几级长了青苔', book: '书停在第七页，讲的正是这棵树', owl: '咕——它白天也不太想睡', bridge: '木桥软软的，青苔比人先走了一百年', swing: '风也想荡一会儿秋千', mail: '有一封用树叶写的信', creek: '小鱼一闪一闪地游开了' };
  const GLOW = ['蘑菇轻轻呼吸，把光传给了邻居', '亮了，暗了，像在说悄悄话', '嘘，它正在做一个发光的梦'];
  function wake() { audio.start(); const t = U.uR.value; [...mush.list].sort((a, b) => a.x - b.x).forEach((c, k) => { mush.breathe(c.i, t + k * .28, false, 12); audio.mush(k, .03, k * .28); }); say('整座林子的蘑菇都醒了'); }
  function poke(h) { audio.start(); if (h.kind === 'mush') { const c = mush.list[h.i]; mush.breathe(h.i, U.uR.value); audio.mush(h.i); mush.list.forEach(o => { const d = Math.hypot(o.x - c.x, o.z - c.z); if (o !== c && d < 7.5) audio.mush(o.i, .014, d * .22); }); say(GLOW[h.i % 3]); fx.spark(h.x, h.y + .1, h.z, c.blue ? '#7fd0ff' : '#ffc46a'); return; }
    ({ door: () => audio.knock(), window: () => audio.soft(), owl: () => { audio.hoot(); gsap.fromTo(house.owl.scale, { y: 1.05 }, { y: 1.25, duration: .7, ease: 'elastic.out(1,.4)' }); }, bridge: () => audio.creak(), ladder: () => audio.creak(), swing() { audio.creak(); const u = house.sw.userData; gsap.killTweensOf(u); gsap.timeline().to(u, { k: .42, duration: .9 }).to(u, { k: 0, duration: 7, ease: 'power1.out' }); }, creek() { audio.plop(); gsap.killTweensOf(creek.scare); gsap.timeline().to(creek.scare, { value: 1, duration: .15 }).to(creek.scare, { value: 0, duration: 2.4 }); } }[h.kind] || (() => audio.soft()))(); say(LINES[h.kind]); fx.spark(h.x, h.y + .25, h.z + .2); }
  const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const h = at(e); if (h) poke(h); } dn = null; });
  cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); });
  const word = (v, w) => v < .04 ? w[0] : v < .35 ? w[1] : v < .72 ? w[2] : w[3];
  const paint = () => { $('windv').textContent = word(wind, ['林子静静的', '微风', '枝叶轻摇', '风穿过树冠']); $('wind').style.setProperty('--p', wind * 100 + '%'); audio.wind(wind); };
  $('wind').value = wind; $('wind').oninput = e => { wind = +e.target.value; audio.start(); paint(); }; paint(); $('wake').onclick = wake;
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'g' || e.key === 'G') wake(); const i = '1234'.indexOf(e.key); if (e.key && i >= 0) goView(['win', 'bridge', 'mush', 'all'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); fx.px.value = creek.px.value = mush.px.value = dpr * h / 900; if (view === 'all' && !camTw?.isActive() && !touched) goView('all', 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; const e = Math.min(1, dt * 1.8); windNow += (wind - windNow) * e; U.uR.value += dt; const t = U.uR.value, gust = .75 + .25 * Math.sin(t * .37) + .2 * Math.sin(t * .83 + 1);
    U.uT.value += dt * (.4 + windNow * 1.2); U.uWind.value = (.12 + windNow * 1.6) * gust; PT.wind.value += (windNow * gust - PT.wind.value) * Math.min(1, dt * .8); PT.fall.value += dt * (.42 + windNow * .55); PT.drift.value += dt * (.06 + windNow * 2.7) * gust; creek.update(dt, t, windNow); house.update(t, dt, windNow); mush.update(t, env.mush);
    if (!camTw?.isActive()) ctl.update(); audio.update();
    if (shadowDirty || ++fc % 2 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } // 阴影隔帧更新
    grade.uniforms.t.value = t % 10; comp.render(dt);
    // 自适应清晰度：连续低于约 52 帧就降低渲染分辨率
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } }
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'noon') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(95, '阳光穿过了树冠'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '欢迎光临'); gsap.to('#load', { opacity: 0, duration: 1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view) { const o = { k: 1 }, p = VIEWS.all[0].clone(), t = VIEWS.all[1].clone(); frameAll(p, t); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { const q = p.clone().sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .5).multiplyScalar(1 + o.k * .3); q.y += o.k * 3; camera.position.copy(t).add(q); ctl.target.copy(t); camera.lookAt(t); } }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  window.claude?.hot?.snapshot(() => ({ mode, wind, view }));
  window.__forest = { goView, setMode, poke, wake, mush, house, creek, fx, hits, camera, ctl, renderer, scene, U, S, env, applyEnv, frame, set(w) { wind = windNow = PT.wind.value = w; paint(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
