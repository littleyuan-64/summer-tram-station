import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { U, textTex, clamp, land, kEdge, POOL } from './core.js';
import { buildGobo } from './leaves.js';
import { buildMech } from './mech.js';
import { buildGrove } from './grove.js';
import { buildFx, F } from './fx.js';
import { buildPost } from './post.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; if (t) $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = (s, k = 1) => new THREE.Color(s).multiplyScalar(k), V = (...a) => new THREE.Vector3(...a), D = (...a) => V(...a).normalize();

// ---------- 林间时间：天空、阳光、光束、雾、孢子与夜光各自的数值 ----------
const MODES = {
  dawn: { fil: C('#a9b9b6', .55), t0: C('#6f8790'), t1: C('#a3b0a4'), t2: C('#ead2a8', .92), low: C('#6d7a70'), tr: C('#47574c'), star: 0, bk: .5, dir: D(-.66, .44, .54), key: C('#ffd3a0'), keyI: 3.2, hs: C('#b4c4c6'), hg: C('#5f5c48'), hI: 1.6, eg: C('#2c2f22'), beam: 1.25, beC: C('#ffd9a6'), poC: C('#ffdf9c', .9), spG: .30, mist: .9, miC: C('#d5d8c8', .80), mo: .8, glow: .10, wind: .6, idle: .8, bird: .9, bug: 0, tint: 1, exp: 1.0, bloom: .30 },
  noon: { fil: C('#a7b58a', .55), t0: C('#6b7f62'), t1: C('#9aa57c'), t2: C('#e6dca6', .92), low: C('#46543c'), tr: C('#33452f'), star: 0, bk: 1, dir: D(-.44, .66, .58), key: C('#ffe6b4'), keyI: 4.6, hs: C('#c3d0b2'), hg: C('#6b5f42'), hI: 1.7, eg: C('#2b2e1c'), beam: 1.0, beC: C('#ffe3a8'), poC: C('#ffe08c', 1), spG: .22, mist: .45, miC: C('#dcdcbc', .85), mo: .75, glow: .08, wind: 1, idle: .7, bird: .75, bug: .1, tint: 1, exp: 1.0, bloom: .30 },
  dusk: { fil: C('#6a78a8', .75), t0: C('#1d2440'), t1: C('#3d3f5c'), t2: C('#a8705e', .62), low: C('#171c26'), tr: C('#161d28'), star: .8, bk: .10, dir: D(.60, .46, .42), key: C('#e0a08c'), keyI: 1.5, hs: C('#7482b4'), hg: C('#3a3840'), hI: 1.25, eg: C('#12141a'), beam: .22, beC: C('#ffb08a'), poC: C('#ffc27a', .42), spG: 1.25, mist: .8, miC: C('#5a6284', .62), mo: 1.5, glow: 1.5, wind: .5, idle: 1.15, bird: .05, bug: .9, tint: .7, exp: 1.24, bloom: .52 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(MODES.noon);

async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor('#2a3326', 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 320);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -12, near: 2, far: 78 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0005; sun.shadow.autoUpdate = false; sun.target.position.set(0, 1, 0); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);

  camera.layers.enable(1); // layer 1 是粒子与光束，水面反射的相机看不到，省一半绘制

  await step(12, '拼起锈蚀的装甲'); const mech = buildMech(scene, low);
  await step(48, '藤蔓爬上肩头'); const grove = buildGrove(scene, low, mech);
  await step(74, '阳光穿过树冠'); const fx = buildFx(scene, low, mech), gobo = buildGobo(scene);
  const { comp, bloom, grade } = buildPost(renderer, scene, camera, low);

  // ---------- 状态 ----------
  let mode = 'noon', den = saved.den ?? 60, view = 'all', envTw, muted = false, touched = false, shadowDirty = true, awake = null, nextB = 2.5;
  const E = { k: .04, c: 0, lift: 0, yaw: 0, scan: 0, sweep: 0 }, AMB = C('#ffa63a'), ICE = C('#8fdcff'), eyeC = C('#fff'); // k 亮度，c 琥珀→淡蓝，lift/yaw 抬头与转头，sweep 扫描角
  const LC = U.uLc.value, LP = U.uLp.value, setV = (v, c, k) => v.set(c.r * k, c.g * k, c.b * k), Zf = V(), Xf = V(), eP = U.uScP.value; LP[1].set(mech.shoulder.x, mech.shoulder.y + .3, mech.shoulder.z, 3.4); [[-6.8, -3], [6.8, 5.2], [-1.6, 4.4]].forEach(([x, z], i) => LP[2 + i].set(x, land(x, z) + .55, z, 2.6));
  const pose = t => { // 头部姿态、独眼颜色、扫描面
    const h = mech.head, r = mech.rest, br = calm ? 0 : Math.sin(t * .45) * .006; h.rotation.set(r.x - E.lift * .24 + br, r.y + E.yaw * .34, r.z * (1 - E.lift * .6)); h.updateMatrixWorld(true); mech.eye.getWorldPosition(eP); eyeC.copy(AMB).lerp(ICE, E.c); const k = E.k * env.idle * 1.35; mech.eyeM.color.setRGB(.010 + eyeC.r * k * 2.1, .010 + eyeC.g * k * 2.1, .009 + eyeC.b * k * 2.1); setV(fx.eC.value, eyeC, k * .62); fx.halo.visible = k > .01;
    Zf.set(0, 0, 1).transformDirection(h.matrixWorld); LP[0].set(eP.x + Zf.x * .5, eP.y + Zf.y * .5, eP.z + Zf.z * .5, 3.2 + E.scan * 3); setV(LC[0], eyeC, k * .8); const a = E.sweep; Zf.y = -.34; Zf.applyAxisAngle(camera.up, a).normalize(); Xf.set(Zf.z, 0, -Zf.x).normalize(); U.uScD.value.copy(Zf); U.uScN.value.copy(Xf); U.uSc.value = E.scan; fx.scan.visible = E.scan > .005;
  };
  const lights = t => { const q = .82 + .18 * Math.sin(t * 1.7); LC[1].set(.9, .75, .36).multiplyScalar(env.mo * q * .55); for (let i = 2; i < 5; i++) LC[i].set(.28, .95, .72).multiplyScalar(env.glow * (.85 + .15 * Math.sin(t * .8 + i)) * .85); pose(t); };
  const dens = () => { const d = den / 100; F.uSp.value = d; F.uBeam.value = env.beam * (.72 + .46 * d); };
  const applyEnv = () => {
    for (const [u, k] of [['uT0', 't0'], ['uT1', 't1'], ['uT2', 't2'], ['uLow', 'low'], ['uTr', 'tr'], ['uBeC', 'beC'], ['uPoC', 'poC'], ['uMiC', 'miC']]) F[u].value.copy(env[k]); F.uStar.value = env.star; F.uBk.value = env.bk; F.uSpG.value = env.spG; F.uMist.value = env.mist; F.uMo.value = env.mo; U.uGlow.value = env.glow; U.uWind.value = calm ? .2 : env.wind; U.uSunD.value.copy(env.dir); setV(U.uSunC.value, env.key, env.keyI * .42); setV(U.uFil.value, env.fil, 1); U.uEH.value.copy(env.t2).lerp(env.t1, .6); U.uET.value.copy(env.t0); U.uEG.value.copy(env.eg); grove.tint.value.setScalar(env.tint);
    sun.color.copy(env.key); sun.intensity = env.keyI; sun.position.copy(env.dir).multiplyScalar(38).add(sun.target.position); gobo.position.copy(env.dir).multiplyScalar(26).add(sun.target.position); gobo.lookAt(sun.target.position); gobo.updateMatrixWorld(true); hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; renderer.toneMappingExposure = env.exp; bloom.strength = env.bloom; shadowDirty = true; dens(); lights(U.uR.value);
  };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.4, duration: .6 }); };
  const slerp = (a, b, t, o) => o.copy(a).lerp(b, t).setY(Math.max(o.y, .12)).normalize();
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); const A = copy(env), Z = MODES[m], o = { t: 0 }, far = A.dir.distanceTo(Z.dir) > .02; envTw?.kill();
    const run = () => { const t = o.t; for (const k in Z) { if (k === 'dir') slerp(A.dir, Z.dir, clamp((t - .35) / .3, 0, 1), env.dir); else if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], t); else env[k] = A[k] + (Z[k] - A[k]) * t; } if (far) env.keyI *= clamp(Math.abs(t - .5) * 6 - .9, 0, 1); applyEnv(); }; // 换方向时先把主光压暗，影子不会横扫
    envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate: run }); if (!dur) { envTw.progress(1); o.t = 1; run(); }
  }

  // ---------- 独眼 ----------
  /** 待机时偶尔闪一下：多为琥珀色，间或淡蓝 */
  function blink() { E.c = Math.random() < .68 ? 0 : 1; gsap.killTweensOf(E); const p = .35 + Math.random() * .35; gsap.timeline().to(E, { k: p, duration: .5, ease: 'sine.out' }).to(E, { k: p * .35, duration: .09 }, '+=.25').to(E, { k: p * 1.1, duration: .12 }).to(E, { k: p * .9, duration: .9, ease: 'sine.inOut' }).to(E, { k: .03, duration: 1.3, ease: 'sine.in' }); }
  function wake() {
    if (awake) return; gsap.killTweensOf(E); audio.wake(); say('独眼重新亮起'); E.c = 0; const s = calm ? 0 : 1;
    awake = gsap.timeline({ onComplete: () => { awake = null; nextB = U.uR.value + 6; } })
      .to(E, { k: .8, duration: .08 }, .1).to(E, { k: .06, duration: .10 }).to(E, { k: .9, duration: .06 }, '+=.16').to(E, { k: .25, duration: .14 }).to(E, { k: 1.15, duration: .5, ease: 'power2.out' })
      .to(E, { lift: s, duration: 1.5, ease: 'power2.inOut' }, .55).to(E, { c: 1, duration: .7 }, 1.35)
      .add(() => audio.scan(), 1.75).set(E, { sweep: -.62 }, 1.7).to(E, { scan: 1, duration: .35 }, 1.75).to(E, { sweep: .66, duration: 2.5, ease: 'sine.inOut' }, 1.9).to(E, { yaw: .7 * s, duration: 2.5, ease: 'sine.inOut' }, 1.9).to(E, { sweep: -.15, yaw: -.1 * s, duration: 1.5, ease: 'sine.inOut' }, 4.5).to(E, { scan: 0, duration: .55 }, 5.6)
      .add(() => audio.sleep(), 6.4).to(E, { c: 0, duration: .6 }, 6.0).to(E, { lift: 0, yaw: 0, duration: 2, ease: 'power2.inOut' }, 6.4).to(E, { k: .5, duration: .7 }, 6.3).to(E, { k: .7, duration: .07 }, 7.6).to(E, { k: .03, duration: .9, ease: 'power2.in' }, 7.8);
  }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const wp = (v, o) => o.clone().applyMatrix4(mech.M.matrixWorld), eye0 = mech.eye.getWorldPosition(V());
  const VIEWS = { all: [V(7.8, 9.6, 30.6), V(.1, 4.0, 0), 32, 5, 90, .56], eye: [eye0.clone().add(V(4.1, .15, 5.6)), eye0.clone().add(V(-.35, -.55, -.3)), 38, 1.6, 60, .62], pool: [V(6.0, 3.3, 8.3), V(3.35, .62, 4.0), 56, 1.5, 60, .53], arm: [V(-9.6, 4.3, 10.6), V(-4.5, 3.1, 1.3), 42, 1.5, 60, .55] };
  let camTw, pan = .13; const P = V(), T = V(); const fit = () => Math.max(1, Math.pow(1.62 / camera.aspect, .92), 1 + Math.max(0, pan - .16) * 1.1);
  const place = v => { P.copy(VIEWS[v][0]); T.copy(VIEWS[v][1]); P.sub(T).multiplyScalar(v === 'all' ? fit() : camera.aspect < 1 ? 1.25 : 1).add(T); };
  const settle = v => { const [, , , mn, mx, pol] = VIEWS[v]; ctl.minDistance = mn; ctl.maxDistance = Math.max(mx, 60 * fit()); ctl.maxPolarAngle = Math.PI * pol; ctl.enabled = true; };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0; place(v);
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, f1 = camera.aspect < 1 && v !== 'all' ? Math.min(VIEWS[v][2] + 16, 82) : VIEWS[v][2], o = { k: 0 }, p1 = P.clone(), t1 = T.clone();
    const run = () => { const k = o.k; camera.position.lerpVectors(p0, p1, k); if (dur) camera.position.y += Math.sin(k * Math.PI) * 1.6; ctl.target.lerpVectors(t0, t1, k); camera.fov = f0 + (f1 - f0) * k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { o.k = 1; run(); settle(v); } }); if (!dur) { camTw.progress(1); o.k = 1; run(); settle(v); }
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); settle(view); } };

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(), hits = [mech.hit, grove.pool];
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); const h = r[0]; if (!h || h.object.userData.kind === 'pool' && land(h.point.x, h.point.z) > POOL.y) return null; return { kind: h.object.userData.kind, p: h.point }; };
  const poke = u => { audio.start(); if (u.kind === 'head') wake(); else if (u.kind === 'pool') { grove.rip.value.set(u.p.x, u.p.z, U.uR.value, 1); audio.plop(); } };
  let dn = null; const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const u = at(e); if (u) poke(u); } dn = null; }); cv.addEventListener('pointercancel', () => { dn = null; }); cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; const u = at(e); cv.style.cursor = u ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); audio.click(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); }); $('wake').onclick = () => { audio.start(); wake(); };
  function paint() { $('dnv').textContent = den <= 0 ? '无' : Math.round(den) + '%'; $('dn').style.setProperty('--p', den + '%'); } $('dn').value = den; $('dn').oninput = e => { den = +e.target.value; audio.start(); paint(); dens(); }; paint();
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey || !e.key || e.key.length > 1) return; const i = '123'.indexOf(e.key), q = e.key.toLowerCase(), k = 'asdf'.indexOf(q); if (i >= 0) setMode(['dawn', 'noon', 'dusk'][i]); else if (k >= 0) goView(['all', 'eye', 'pool', 'arm'][k]); else if (q === 'e') { audio.start(); wake(); } });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; pan = ph / Math.max(h, 1); camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); U.uPx.value = dpr * h / 2; if (!camTw?.isActive() && !touched) goView(view, 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0;
  const floorY = (x, z) => kEdge(x, z) > 1.03 ? -99 : Math.max(land(x, z), POOL.y) + .35;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value;
    if (!awake && t > nextB) { if (!document.hidden) blink(); nextB = t + 4.5 + Math.random() * 5; } lights(t); if (awake) shadowDirty = true;
    if (!camTw?.isActive()) ctl.update(); { const p = camera.position, g = floorY(p.x, p.z); if (p.y < g && p.y > g - 5) { p.y = g; camera.lookAt(ctl.target); } } camera.updateMatrixWorld(); { const p = camera.position; audio.update(t, env.bird, env.bug, clamp(1 - (Math.hypot(p.x - POOL.x, p.y - .4, p.z - POOL.z) - 3) / 16), E.k > .3 ? E.k : 0); }
    if (shadowDirty) { sun.shadow.needsUpdate = true; shadowDirty = false; } grade.uniforms.t.value = t % 10; comp.render(dt);
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } } // 连续低于约 52 帧时降低渲染分辨率
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'noon') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(90, '孢子飘起来了'); renderer.compile(scene, camera); frame(performance.now()); Promise.all([document.fonts?.load('700 80px "Noto Sans SC"', '危险重型机甲作业区'), document.fonts?.load('400 80px "Saira Stencil One"', '07')]).then(() => { for (const t of textTex) t.userData.redraw(); }).catch(() => { });
  await step(100, '它还在那里'); gsap.to('#load', { opacity: 0, duration: 1.1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view && !window.__noAdapt) { const o = { k: 1 }; place('all'); const p = P.clone(), t = T.clone(); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { camera.position.copy(p).sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .6).multiplyScalar(1 - o.k * .34).add(t); camera.position.y -= o.k * 2; ctl.target.copy(t).y += o.k * 2; camera.lookAt(ctl.target); }, onComplete: () => settle('all') }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  window.claude?.hot?.snapshot(() => ({ mode, den, view }));
  window.__mech = { goView, setMode, wake, blink, poke, mech, grove, fx, gobo, E, hits, camera, ctl, renderer, scene, U, F, env, MODES, applyEnv, lights, frame, gsap, dirty() { shadowDirty = true; }, set(v) { den = v; $('dn').value = v; paint(); dens(); }, get view() { return view; }, get mode() { return mode; }, get awake() { return awake; }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
