import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { U, textTex, clamp, smooth, RS, LAMPN, POOL, land, cols, riv, bnd, kEdge } from './core.js';
import { buildIsland } from './island.js';
import { buildPier } from './pier.js';
import { buildFx, halo, F } from './fx.js';
import { buildPost } from './post.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; if (t) $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = (s, k = 1) => new THREE.Color(s).multiplyScalar(k), V = (...a) => new THREE.Vector3(...a), D = (...a) => V(...a).normalize();

// ---------- 地质活跃度：天空、天光、熔岩热度、粒子各自的数值 ----------
const MODES = {
  calm: { fil: C('#a9c6e0', .8), t0: C('#5f86ab'), t1: C('#9fbfd4'), t2: C('#dfe6e8', .95), low: C('#93a9b8'), mnt: C('#8ba3b8'), cld: C('#dbe4ea', .92), vol: C('#000000'), aur: 0, star: 0, dir: D(.52, .62, .58), key: C('#fff1de'), keyI: 2.5, hs: C('#bcd4e6'), hg: C('#5b6470'), hI: 1.15, eg: C('#3b4650'), amb: C('#dfeaf0', .92), heat: .22, flow: .28, spark: .10, steam: .72, snowf: .6, lamp: .5, exp: .98, bloom: .30 },
  active: { fil: C('#7f9fd8', 1.5), t0: C('#142238'), t1: C('#2f3f5e'), t2: C('#7d6a78', .72), low: C('#141a28'), mnt: C('#1e2b44'), cld: C('#3a4560', .8), vol: C('#ff6a2a', .36), aur: 0, star: 0, dir: D(.66, .50, .52), key: C('#a9c6ea'), keyI: 1.55, hs: C('#6f8fbd'), hg: C('#3a2a30'), hI: .85, eg: C('#1c1a22'), amb: C('#a9c3dc', .62), heat: 1, flow: 1, spark: 1, steam: 1, snowf: .45, lamp: 1, exp: 1.05, bloom: .46 },
  night: { fil: C('#6fb4d0', 1.7), t0: C('#020617'), t1: C('#071638'), t2: C('#123054', .8), low: C('#030814'), mnt: C('#0b1a36'), cld: C('#0a1530', .6), vol: C('#ff6020', .16), aur: .95, star: 1, dir: D(.50, .72, .46), key: C('#a6c4f2'), keyI: .85, hs: C('#3f5f92'), hg: C('#141623'), hI: .62, eg: C('#070a14'), amb: C('#7fb0dc', .30), heat: 1.12, flow: .8, spark: .8, steam: .9, snowf: .35, lamp: 1.15, exp: 1.14, bloom: .56 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(MODES.active);

async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor('#1c202e', 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 320);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 13, bottom: -11, near: 2, far: 74 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0005; sun.shadow.autoUpdate = false; sun.target.position.set(0, 1, 0); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);

  await step(12, '玄武岩冷却成柱'); const isl = buildIsland(scene, low);
  await step(48, '搭起木栈桥'); const pier = buildPier(scene);
  await step(70, '冰川开始融化'); const fx = buildFx(scene, low, isl.water.uniforms.uAmb), lampC = { value: V() }, hl = halo(pier.lampP, 1.5, lampC); scene.add(hl);
  const { comp, bloom, grade } = buildPost(renderer, scene, camera, low);

  // ---------- 状态 ----------
  let mode = 'active', den = saved.den ?? 60, view = 'all', envTw, muted = false, touched = false, shadowDirty = true; const lit = { k: saved.lamp === false ? 0 : 1 }; let lampOn = lit.k === 1;
  const LC = U.uLc.value, LP = U.uLp.value, LI = [16, 38, 62, 84, 104, 126, 148, 170, 196]; LI.forEach((i, k) => { const p = RS[i].p; LP[k].set(p.x, p.y + .75, p.z, k < 2 ? 5.5 : 7.2); }); LP[9].set(pier.lampP.x, pier.lampP.y, pier.lampP.z + .1, 4.6); LP[10].set(POOL.x, .9, POOL.z, 5.5); LP[11].set(0, -99, 0, 8);
  const setV = (v, c, k) => v.set(c.r * k, c.g * k, c.b * k);
  const lights = t => { // 每帧：熔岩光随流动明灭，涌动时更亮
    const h = env.heat, su = U.uSu.value; for (let i = 0; i < LAMPN; i++) { const w = calm ? 1 : .86 + .14 * Math.sin(U.uFl.value * 1.3 + i * 1.9) * Math.sin(U.uFl.value * .47 + i), k = h * w * 2.9; LC[i].set(k, k * (.13 + .15 * h), k * .022 * h); }
    LP[11].set(su.x, su.y + 1.3, su.z, 9.5); LC[11].set(su.w * 3.4, su.w * .95, su.w * .10); const L = lit.k * env.lamp; LC[9].set(L * 2.3, L * 1.45, L * .62); setV(LC[10], C('#4fe0dc'), .22 + .16 * env.hI); pier.lampM.color.setRGB(.25 + 3.4 * L, .22 + 2.3 * L, .16 + 1.05 * L); lampC.value.set(1, .66, .30).multiplyScalar(L * .75); hl.visible = L > .01;
  };
  const dens = () => { const d = den / 100; U.uDen.value = d; F.uSp.value = d * env.spark; F.uSt.value = d * env.steam * 1.15; };
  const applyEnv = () => {
    for (const [u, k] of [['uT0', 't0'], ['uT1', 't1'], ['uT2', 't2'], ['uLow', 'low'], ['uMnt', 'mnt'], ['uCld', 'cld'], ['uVol', 'vol']]) F[u].value.copy(env[k]); F.uAur.value = env.aur; F.uStar.value = env.star; F.uSf.value = env.snowf; U.uSunD.value.copy(env.dir); setV(U.uSunC.value, env.key, env.keyI * .5); setV(U.uFil.value, env.fil, 1); U.uEH.value.copy(env.t2).lerp(env.t1, .5); U.uET.value.copy(env.t0); U.uEG.value.copy(env.eg); U.uHeat.value = env.heat; setV(F.uAmb.value, env.amb, 1);
    sun.color.copy(env.key); sun.intensity = env.keyI; sun.position.copy(env.dir).multiplyScalar(36).add(sun.target.position); hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; renderer.toneMappingExposure = env.exp; bloom.strength = env.bloom; shadowDirty = true; dens(); lights(U.uR.value);
  };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.4, duration: .6 }); };
  const slerp = (a, b, t, o) => o.copy(a).lerp(b, t).setY(Math.max(o.y, .12)).normalize();
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); const A = copy(env), Z = MODES[m], o = { t: 0 }, far = A.dir.distanceTo(Z.dir) > .02; envTw?.kill();
    const run = () => { const t = o.t; for (const k in Z) { if (k === 'dir') slerp(A.dir, Z.dir, clamp((t - .35) / .3, 0, 1), env.dir); else if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], t); else env[k] = A[k] + (Z[k] - A[k]) * t; } if (far) env.keyI *= clamp(Math.abs(t - .5) * 6 - .9, 0, 1); applyEnv(); }; // 换方向时先把主光压暗，影子不会横扫
    envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate: run }); if (!dur) { envTw.progress(1); o.t = 1; run(); }
  }
  function setLamp(v) { lampOn = v; gsap.killTweensOf(lit); gsap.to(lit, { k: v ? 1 : 0, duration: .4 }); audio.lamp(); say(v ? '路标灯亮了' : '路标灯灭了'); }

  // ---------- 岩浆涌动 ----------
  let slot = 0, nextE = 5; const su = U.uSu.value;
  function erupt(p, a = 1) {
    if (!p) { const r = RS[Math.floor(50 + Math.random() * 130)]; p = r.p; } gsap.killTweensOf(su); gsap.killTweensOf(U.uSr); su.x = p.x; su.y = p.y; su.z = p.z; const k = a * (.55 + .45 * Math.min(1, env.heat)); gsap.to(su, { w: k, duration: calm ? .7 : .32, ease: 'power2.out', onComplete: () => gsap.to(su, { w: 0, duration: 2.6, ease: 'power2.inOut' }) }); U.uSr.value = 0; gsap.to(U.uSr, { value: 8, duration: 2.8, ease: 'power1.out' });
    const b = fx.bursts[slot = 1 - slot], o = b.u.uO.value; gsap.killTweensOf(o); o.set(p.x, p.y + .05, p.z, 0); b.u.uA.value = .62 + .38 * a; b.m.visible = true; gsap.to(o, { w: 3.3, duration: 3.3, ease: 'none', onComplete() { o.w = -1; b.m.visible = false; } }); audio.erupt(a);
  }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const VIEWS = { all: [V(4.6, 11.6, 30.6), V(-.1, .15, .3), 32, 5, 90, .62], rift: [V(-2.2, 5.6, 10.4), V(-5.6, 1.2, -.6), 44, 1.5, 60, .55], spring: [V(8.4, 4.6, 9.6), V(3.6, .5, 1.9), 42, 1.5, 60, .53], pier: [V(2.9, 2.9, 8.8), V(-1.5, 1.6, 1.9), 42, 1.5, 60, .53] };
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
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(), hits = [isl.hit, isl.wm, pier.hit];
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); const h = r[0]; if (!h) return null; if (h.object.userData.kind === 'pool' && land(h.point.x, h.point.z) > POOL.y) return null; return { kind: h.object.userData.kind, p: h.point }; };
  const poke = u => { audio.start(); if (u.kind === 'lava') { let q = RS[0], b = 1e9; for (const r of RS) { const d = r.p.distanceToSquared(u.p); if (d < b) { b = d; q = r; } } erupt(q.p, 1); say('岩浆涌上来了'); } else if (u.kind === 'pool') { isl.rip.value.set(u.p.x, u.p.z, U.uR.value, 1); audio.plop(); } else if (u.kind === 'lamp') setLamp(!lampOn); };
  let dn = null; const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const u = at(e); if (u) poke(u); } dn = null; }); cv.addEventListener('pointercancel', () => { dn = null; }); cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; const u = at(e); cv.style.cursor = u ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); audio.click(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); }); const surge = () => { audio.start(); erupt(null, 1); say('岩浆涌上来了'); }; $('surge').onclick = surge;
  function paint() { $('dnv').textContent = den <= 0 ? '无' : Math.round(den) + '%'; $('dn').style.setProperty('--p', den + '%'); } $('dn').value = den; $('dn').oninput = e => { den = +e.target.value; audio.start(); paint(); dens(); }; paint();
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey || !e.key || e.key.length > 1) return; const i = '123'.indexOf(e.key), q = e.key.toLowerCase(), k = 'asdf'.indexOf(q); if (i >= 0) setMode(['calm', 'active', 'night'][i]); else if (k >= 0) goView(['all', 'rift', 'spring', 'pier'][k]); else if (q === 'e') surge(); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; pan = ph / Math.max(h, 1); camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); U.uPx.value = dpr * h / 2; if (!camTw?.isActive() && !touched) goView(view, 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0;
  const floorY = (x, z) => { if (kEdge(x, z) > 1.03) return -99; const r = riv(x, z); return Math.max(land(x, z), x < bnd(z) + .4 ? Math.max(cols(x, z, r) + .3, r.d < .2 ? r.y : -9) : -9) + .35; };
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value; U.uFl.value += dt * env.flow * (calm ? .4 : 1) * (1 + su.w * 1.6);
    if (t > nextE && !calm && env.heat > .8) { if (su.w < .02 && !document.hidden) erupt(null, .35 + Math.random() * .25); nextE = t + (mode === 'active' ? 6 : 9) + Math.random() * 7; } lights(t);
    if (!camTw?.isActive()) ctl.update(); { const p = camera.position, g = floorY(p.x, p.z); if (p.y < g && p.y > g - 5) { p.y = g; camera.lookAt(ctl.target); } } camera.updateMatrixWorld(); { const p = camera.position; let d = 1e9; for (const i of LI) d = Math.min(d, p.distanceTo(RS[i].p)); audio.update(t, env.heat, clamp(1 - (d - 3) / 16), clamp(1 - (Math.hypot(p.x - POOL.x, p.y - .4, p.z - POOL.z) - 3) / 14)); }
    if (shadowDirty) { sun.shadow.needsUpdate = true; shadowDirty = false; } grade.uniforms.t.value = t % 10; comp.render(dt);
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } } // 连续低于约 52 帧时降低渲染分辨率
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'active') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(90, '岩浆升温'); renderer.compile(scene, camera); frame(performance.now()); document.fonts?.load('700 80px "Noto Sans SC"', '熔岩裂谷冰蓝温泉').then(() => { for (const t of textTex) t.userData.redraw(); }).catch(() => { });
  await step(100, '小心脚下'); gsap.to('#load', { opacity: 0, duration: 1.1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view && !window.__noAdapt) { const o = { k: 1 }; place('all'); const p = P.clone(), t = T.clone(); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { camera.position.copy(p).sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .6).multiplyScalar(1 - o.k * .34).add(t); camera.position.y -= o.k * 2; ctl.target.copy(t).y += o.k * 2; camera.lookAt(ctl.target); }, onComplete: () => settle('all') }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  window.claude?.hot?.snapshot(() => ({ mode, den, view, lamp: lampOn }));
  window.__rift = { goView, setMode, setLamp, poke, erupt, isl, pier, fx, hits, camera, ctl, renderer, scene, U, F, env, MODES, applyEnv, lights, frame, gsap, set(v) { den = v; $('dn').value = v; paint(); dens(); }, get view() { return view; }, get mode() { return mode; }, get lampOn() { return lampOn; }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
