import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { U, textTex, clamp, SX, SZ, CAN, WIN, RZ, edge, gh } from './core.js';
import { buildLand } from './land.js';
import { buildStation, NEON } from './station.js';
import { buildTruck } from './truck.js';
import { buildSky, halos, F } from './sky.js';
import { buildPost } from './post.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; if (t) $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = (s, k = 1) => new THREE.Color(s).multiplyScalar(k), V = (...a) => new THREE.Vector3(...a), D = (...a) => V(...a).normalize();

// ---------- 公路时刻：天空、主光、霓虹各自的数值 ----------
const MODES = {
  sunset: { t0: C('#262a5c'), t1: C('#b0486a'), t2: C('#ff8a3c', 1.05), low: C('#3a1826'), mes: C('#3b1a34'), glow: C('#ff7a2c', .85), cld: C('#ff7f55', 1.1), star: .10, mw: 0, disc: 1, dir: D(.80, .20, -.56), key: C('#ff9152'), keyI: 6.2, hs: C('#8a6a9c'), hg: C('#8a4326'), hI: 1.15, eg: C('#5a2614'), neon: .80, can: C('#fff0cf', .75), warm: C('#ffb45e', .85), moth: .35, dust: C('#ff9a5a', .16), exp: .98, bloom: .34, night: .35 },
  night: { t0: C('#03071c'), t1: C('#0b1240'), t2: C('#231c58', .9), low: C('#04050f'), mes: C('#070a1e'), glow: C('#2a1c50', .30), cld: C('#000000'), star: 1, mw: 1, disc: 0, dir: D(-.45, .70, .42), key: C('#7f9cff'), keyI: 1.25, hs: C('#33408f'), hg: C('#241423'), hI: .62, eg: C('#0b0710'), neon: 1.12, can: C('#ffefca', 1), warm: C('#ffae58', 1.05), moth: 1, dust: C('#5a6ab0', .07), exp: 1.12, bloom: .52, night: 1 },
  dawn: { t0: C('#3c5288'), t1: C('#a88fb8'), t2: C('#ffc0ae', 1.0), low: C('#3c3550'), mes: C('#5b4a6e'), glow: C('#ff9f98', .42), cld: C('#ffb3b8', .85), star: .16, mw: .06, disc: 0, dir: D(-.72, .30, -.62), key: C('#ffc6bd'), keyI: 2.5, hs: C('#a9a6cf'), hg: C('#7a4a44'), hI: 1.25, eg: C('#3a2426'), neon: .85, can: C('#fff2d6', .85), warm: C('#ffb768', .95), moth: .55, dust: C('#ffc4c4', .10), exp: 1.0, bloom: .36, night: .5 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(MODES.night);

async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor('#0a0e2c', 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 320);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 13, bottom: -11, near: 2, far: 74 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0005; sun.shadow.autoUpdate = false; sun.target.position.set(0, 1, 0); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);

  await step(12, '铺开戈壁'); const land = buildLand(scene, low);
  await step(44, '立起霓虹招牌'); const st = buildStation(scene);
  await step(66, '皮卡停好了'); const truck = buildTruck(scene), sky = buildSky(scene, low);
  const headC = { value: V() }, tailC = { value: V() }, H1 = halos(truck.heads, 1.5, headC, U.uHd.value), H2 = halos(truck.tails, .8, tailC, U.uHd.value.clone().negate()); scene.add(H1, H2);
  const { comp, bloom, grade } = buildPost(renderer, scene, camera, low);

  // ---------- 状态 ----------
  let mode = 'night', rate = saved.rate ?? 14, view = 'all', envTw, muted = false, touched = false, shadowDirty = true; const lamp = { k: saved.lamp === false ? 0 : 1 }; let lampOn = lamp.k === 1, near = 0;
  const LC = U.uLc.value, LP = U.uLp.value, NE = U.uNe.value, dip = new Float32Array(10).fill(0), seq = []; let nextF = 1.5;
  LP[0].set(CAN.x - 1.7, 3.5, CAN.z, 8.5); LP[1].set(CAN.x + 1.7, 3.5, CAN.z, 8.5); LP[2].set(SX, 7.3, SZ + 2.4, 13); LP[3].set(SX, 5.6, SZ + 1.9, 11); LP[4].set(.55, 1.7, WIN + 1.1, 5.5); LP[5].set(3.2, 1.9, WIN + .8, 3.4); LP[6].set(truck.tail.x, truck.tail.y, truck.tail.z, 3.6); LP[7].set(st.booth.x, 2.0, st.booth.z, 2.8); LP[8].set(SX + 3.0, 5.1, SZ + .9, 5);
  const setV = (v, c, k) => v.set(c.r * k, c.g * k, c.b * k), rgb = (v, a, k) => v.set(a[0] * k, a[1] * k, a[2] * k);
  const lights = t => { // 每帧：霓虹逐字亮度、棚灯、车灯
    for (let i = 0; i < 10; i++) NE[i] = env.neon * (1 - dip[i]) * (1 + (calm ? 0 : .025 * Math.sin(t * 37 + i * 2.1) * Math.sin(t * 5.3 + i))); const g = (NE[0] + NE[1] + NE[2]) / 3, d = (NE[3] + NE[4] + NE[5] + NE[6] + NE[7]) / 5;
    rgb(U.uGas.value, NEON[0], g * 1.6); rgb(U.uDin.value, NEON[3], d * 1.6); rgb(LC[2], NEON[0], g * 2.4); rgb(LC[3], NEON[3], d * .95); rgb(LC[8], NEON[9], NE[9] * .8); st.neonM.uniforms.uPow.value = 1.0;
    const L = lamp.k; setV(U.uHc.value, C('#ffdf9e'), L * 9); truck.headM.color.setRGB(.10 + 4.2 * L, .10 + 3.6 * L, .10 + 2.4 * L); truck.tailM.color.setRGB(.16 + 1.5 * L, .010 + .012 * L, .008 + .008 * L); truck.beamM.uniforms.uI.value = L * (1.25 - .55 * (1 - env.night)); rgb(LC[6], [1, .05, .03], L * 1.1); headC.value.set(1, .86, .60).multiplyScalar(L * .8); tailC.value.set(1, .10, .05).multiplyScalar(L * .5); H1.visible = H2.visible = L > .01; for (const b of truck.beams) b.visible = L > .01;
  };
  const applyEnv = () => {
    for (const [u, k] of [['uT0', 't0'], ['uT1', 't1'], ['uT2', 't2'], ['uLow', 'low'], ['uMes', 'mes'], ['uGlow', 'glow'], ['uCld', 'cld']]) F[u].value.copy(env[k]); F.uStar.value = env.star; F.uMW.value = env.mw; F.uDisc.value = env.disc; U.uSunD.value.copy(env.dir); setV(U.uSunC.value, env.key, env.keyI * .5); U.uEH.value.copy(env.t2).lerp(env.t1, .35); U.uET.value.copy(env.t0); U.uEG.value.copy(env.eg);
    sun.color.copy(env.key); sun.intensity = env.keyI; sun.position.copy(env.dir).multiplyScalar(36).add(sun.target.position); hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; setV(U.uCan.value, env.can, 1.2); setV(U.uWarm.value, env.warm, 1);
    setV(LC[0], env.can, .82); setV(LC[1], env.can, .82); setV(LC[4], env.warm, 1.1); setV(LC[5], env.warm, 1.1); setV(LC[7], env.can, .9); st.canM.color.copy(env.can).multiplyScalar(1.9); st.globeM.color.copy(env.can).multiplyScalar(1.5); st.gfM.color.copy(env.can).multiplyScalar(1.35); st.dialM.color.copy(env.can).multiplyScalar(.72); st.phM.color.copy(env.can).multiplyScalar(.95); st.phL.color.copy(env.can).multiplyScalar(1.6); st.openM.color.setScalar(1.7 * env.neon); st.bulbM.uniforms.uB.value = env.neon; sky.mothC.value = env.moth; sky.dustC.value.copy(env.dust); renderer.toneMappingExposure = env.exp; bloom.strength = env.bloom; shadowDirty = true; lights(U.uR.value);
  };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.4, duration: .6 }); };
  const slerp = (a, b, t, o) => o.copy(a).lerp(b, t).setY(Math.max(o.y, .12)).normalize();
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); const A = copy(env), Z = MODES[m], o = { t: 0 }, far = A.dir.distanceTo(Z.dir) > .02; envTw?.kill();
    const run = () => { const t = o.t; for (const k in Z) { if (k === 'dir') slerp(A.dir, Z.dir, clamp((t - .35) / .3, 0, 1), env.dir); else if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], t); else env[k] = A[k] + (Z[k] - A[k]) * t; } if (far) env.keyI *= clamp(Math.abs(t - .5) * 6 - .9, 0, 1); applyEnv(); }; // 换方向时先把主光压暗，影子不会横扫
    envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate: run }); if (!dur) { envTw.progress(1); o.t = 1; run(); }
  }
  function setLamp(v, quiet) { lampOn = v; $('lamp').setAttribute('aria-pressed', v); $('lamp').querySelector('span').textContent = v ? '车灯已开' : '车灯已关'; gsap.killTweensOf(lamp); gsap.to(lamp, { k: v ? 1 : 0, duration: v ? .28 : .45, ease: v ? 'power2.out' : 'power1.in' }); if (!quiet) { audio.lamp(v); say(v ? '车灯亮了' : '车灯灭了'); } }

  // ---------- 霓虹故障：随机挑一段灯管，短促地暗一两下 ----------
  const glitch = (i, deep = .8, n = 2) => { gsap.killTweensOf(dip, String(i)); const tl = gsap.timeline(); for (let j = 0; j < n; j++) { tl.to(dip, { [i]: deep * (.6 + Math.random() * .4), duration: calm ? .3 : .045, ease: 'none' }).to(dip, { [i]: j + 1 < n ? .15 : 0, duration: calm ? .6 : .10 + Math.random() * .18, ease: 'none' }); } seq.push(tl); if (seq.length > 24) seq.splice(0, 12); if (near > .25) audio.zap(); };
  const flicker = t => { if (rate <= 0) { nextF = t + .5; return; } if (t < nextF) return; const i = Math.floor(Math.random() * 10); glitch(i, calm ? .35 : .85, calm ? 1 : 1 + Math.floor(Math.random() * 2)); nextF = t + Math.max(.7, 60 / rate * (.4 + Math.random() * 1.2)); };
  // ---------- 流星 ----------
  let nextM = 4; const meteor = away => { if (F.uMT.value >= 0) return; const f = V(); camera.getWorldDirection(f); const a = away ? Math.random() * 6.28 : Math.atan2(f.z, f.x) + (Math.random() - .5) * .7, el = .16 + Math.random() * .38 + Math.max(0, f.y) * .7, p = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), s = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(Math.random() < .5 ? 1 : -1); F.uMA.value.copy(p); F.uMB.value.copy(s).multiplyScalar(.34 + Math.random() * .16).add(V(0, -.16 - Math.random() * .08, 0)); F.uMT.value = 0; gsap.to(F.uMT, { value: 1, duration: 1.0 + Math.random() * .5, ease: 'power1.in', onComplete() { F.uMT.value = -1; } }); audio.streak(); };

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const VIEWS = { all: [V(-8, 10.4, 35), V(-.1, 2.1, -.2), 32, 5, 90, .60], sign: [V(-4.8, 4.1, 11.2), V(1.75, 4.05, -3), 41, 2, 60, .66], truck: [V(-9.0, 1.55, 5.7), V(-5.5, .98, -.9), 40, 2, 60, .54], road: [V(-11.2, 1.3, 4.9), V(2.6, 2.1, .2), 54, 2, 60, .62], stars: [V(-4.2, 1.7, 22), V(.4, 8.4, -4), 56, 4, 60, .80] };
  let camTw, pan = .13; const P = V(), T = V(); const fit = () => Math.max(1, Math.pow(1.62 / camera.aspect, .90), 1 + Math.max(0, pan - .16) * 1.1);
  const place = v => { P.copy(VIEWS[v][0]); T.copy(VIEWS[v][1]); P.sub(T).multiplyScalar(v === 'all' ? fit() : camera.aspect < 1 ? { sign: 1.3, truck: 1.45 }[v] || 1 : 1).add(T); if (v === 'sign' && camera.aspect < 1) T.y += 2.4; };
  const settle = v => { const [, , , mn, mx, pol] = VIEWS[v]; ctl.minDistance = mn; ctl.maxDistance = Math.max(mx, 60 * fit()); ctl.maxPolarAngle = Math.PI * pol; ctl.enabled = true; };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0; place(v);
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, f1 = camera.aspect < 1 && v !== 'all' ? Math.min(VIEWS[v][2] + 16, 82) : VIEWS[v][2], o = { k: 0 }, p1 = P.clone(), t1 = T.clone();
    const run = () => { const k = o.k; camera.position.lerpVectors(p0, p1, k); if (dur) camera.position.y += Math.sin(k * Math.PI) * 1.6; ctl.target.lerpVectors(t0, t1, k); camera.fov = f0 + (f1 - f0) * k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { o.k = 1; run(); settle(v); } }); if (!dur) { camTw.progress(1); o.k = 1; run(); settle(v); }
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); settle(view); } };

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(), box = (w, h, d, x, y, z, kind, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, y, z); m.visible = false; m.userData = { kind, i }; scene.add(m); m.updateMatrixWorld(true); return m; };
  const hits = [truck.hit, ...st.pumpX.map((x, i) => box(1.0, 2.6, .9, x, 1.4, CAN.z, 'pump', i)), box(5.6, 4.2, .8, SX, 6.6, SZ, 'sign'), box(1.1, 2.7, 1.1, st.booth.x, 1.4, st.booth.z, 'phone'), box(6.4, 3.1, 3.2, SX, 1.6, -5.9, 'wall'), box(27, .4, 19, 0, -.2, 0, 'wall')];
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); const u = r[0]?.object.userData; return !u ? (ray.ray.direction.y > -.12 ? { kind: 'sky' } : null) : u.kind !== 'wall' ? u : null; };
  const pumpTw = { v: 4.85 }; const poke = u => { audio.start(); if (u.kind === 'truck') return setLamp(!lampOn); if (u.kind === 'pump') { audio.ding(); say('叮，正在加油'); const r = st.roll(); let lastD = 0; gsap.killTweensOf(pumpTw); pumpTw.v = 0; gsap.to(pumpTw, { v: r.a, duration: 3.6, ease: 'power1.inOut', onUpdate() { const n = Math.round(pumpTw.v * 100); if (n !== lastD) { lastD = n; r.set(n / 100); } }, onComplete: () => audio.ding() }); return; } if (u.kind === 'sign') { say('电流不稳'); [0, 1, 2, 3, 4, 5, 6, 7].forEach(i => gsap.delayedCall(i * .11, glitch, [i, .7, 1])); return; } if (u.kind === 'phone') { audio.ring(); say('电话响了，没有人接'); return; } if (u.kind === 'sky' && env.star > .5) meteor(false); };
  let dn = null; const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const u = at(e); if (u) poke(u); } dn = null; }); cv.addEventListener('pointercancel', () => { dn = null; }); cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; const u = at(e); cv.style.cursor = u && u.kind !== 'sky' ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); audio.click(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); }); $('lamp').onclick = () => { audio.start(); setLamp(!lampOn); };
  function paint() { $('flv').textContent = rate <= 0 ? '常亮' : `每分钟约 ${rate} 次`; $('fl').style.setProperty('--p', rate / 60 * 100 + '%'); } $('fl').value = rate; $('fl').oninput = e => { rate = +e.target.value; nextF = Math.min(nextF, U.uR.value + .25); audio.start(); paint(); }; paint(); setLamp(lampOn, true);
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey || !e.key || e.key.length > 1) return; const i = '123'.indexOf(e.key), q = e.key.toLowerCase(), k = 'asdfg'.indexOf(q); if (i >= 0) setMode(['sunset', 'night', 'dawn'][i]); else if (k >= 0) goView(['all', 'sign', 'truck', 'road', 'stars'][k]); else if (q === 'l') { audio.start(); setLamp(!lampOn); } });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; pan = ph / Math.max(h, 1); camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); U.uPx.value = dpr * h / 2; if (!camTw?.isActive() && !touched) goView(view, 0); };
  const weed = { t: -1, next: 7 }; let last = performance.now(), acc = 0, nf = 0, fc = 0; const mo = calm ? .3 : 1;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value, gust = .55 + .45 * Math.sin(t * .37) * Math.sin(t * .23 + 1);
    land.mill.rotation.z -= dt * (.5 + 1.3 * gust) * mo; land.millG.rotation.y = -.35 + .10 * Math.sin(t * .21) * mo; land.swing.rotation.x = (.05 + .10 * gust) * Math.sin(t * 1.9) * mo; land.swing.rotation.z = .018 * Math.sin(t * 1.35 + 1) * mo;
    if (weed.t < 0 && t > weed.next && !calm) { weed.t = 0; weed.z = RZ + (Math.random() - .5) * 2.6; land.weed.visible = true; } if (weed.t >= 0) { weed.t += dt; const x = -12.6 + weed.t * 2.1, z = weed.z + Math.sin(weed.t * .7) * .5, h = Math.abs(Math.sin(weed.t * 2.7)) * .34, e = clamp(Math.min(x + 12.6, 12.9 - x) / .8, .001, 1); land.weed.position.set(x, .06 + gh(x, z) + .27 * e + h, z); land.weed.scale.setScalar(e); land.weedM.rotation.z = -weed.t * 6.2; if (x > 12.8) { weed.t = -1; weed.next = t + 9 + Math.random() * 14; land.weed.visible = false; } }
    st.bulbM.uniforms.uPh.value = calm ? 0 : t * 2.2 % 3; flicker(t); if (env.star > .6 && t > nextM) { meteor(Math.random() < .25); nextM = t + 6 + Math.random() * 10; } lights(t);
    if (!camTw?.isActive()) ctl.update(); { const p = camera.position, r = Math.hypot(p.x, p.z), g = r < edge(Math.atan2(p.z, p.x)) + .6 ? Math.max(0, gh(p.x, p.z)) + .3 : -99; if (p.y < g) { p.y = g; camera.lookAt(ctl.target); } } camera.updateMatrixWorld(); near = clamp(1 - (camera.position.distanceTo(LP[2]) - 5) / 18, 0, 1); audio.update(t, env.night, (NE[0] + NE[4]) / 2, near);
    if (shadowDirty || ++fc % 3 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } grade.uniforms.t.value = t % 10; comp.render(dt);
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } } // 连续低于约 52 帧时降低渲染分辨率
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'night') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(90, '等第一颗流星'); renderer.compile(scene, camera); frame(performance.now()); Promise.all(['700 80px Saira', '700 80px "Noto Sans SC"'].map(f => document.fonts?.load(f, 'GAS前方无加油站冰块'))).then(() => { for (const t of textTex) t.userData.redraw(); }).catch(() => { });
  await step(100, '前方 120 英里没有加油站'); gsap.to('#load', { opacity: 0, duration: 1.1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view && !window.__noAdapt) { const o = { k: 1 }; place('all'); const p = P.clone(), t = T.clone(); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { camera.position.copy(p).sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .6).multiplyScalar(1 - o.k * .34).add(t); camera.position.y -= o.k * 3; ctl.target.copy(t).y += o.k * 6; camera.lookAt(ctl.target); }, onComplete: () => settle('all') }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  window.claude?.hot?.snapshot(() => ({ mode, rate, view, lamp: lampOn }));
  window.__gas = { goView, setMode, setLamp, poke, meteor, glitch, dip, land, st, truck, sky, hits, camera, ctl, renderer, scene, U, F, env, MODES, applyEnv, lights, lamp, weed, frame, gsap, set(v) { rate = v; $('fl').value = v; paint(); }, get view() { return view; }, get mode() { return mode; }, get lampOn() { return lampOn; }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
