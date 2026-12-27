import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { U, textTex, clamp, FLOORS, SUN, SHX, SHZ, TOP } from './core.js';
import { buildSilo, NAMES } from './silo.js';
import { buildFarm } from './farm.js';
import { buildLift, CAB } from './lift.js';
import { buildFx, halos, F } from './fx.js';
import { buildPost } from './post.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; if (t) $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = (s, k = 1) => new THREE.Color(s).multiplyScalar(k), V = (...a) => new THREE.Vector3(...a);

// ---------- 三种运行模式：灯带、植物灯、井口天光各自独立变化 ----------
const MODES = {
  day: { strip: C('#cfe6f5', 1.05), spot: 0, ga: C('#e8c6ff', 1.0), gb: C('#ffe9c8', 1.05), amb: C('#5d7078', .42), beam: C('#e6f2f6', 1.7), sun: C('#f2f8fb'), sunI: 10, fillI: 1.15, hs: C('#a9c0cc'), hg: C('#4a5358'), hI: .95, lamp: 1, cab: C('#fff1dc', 1.0), red: 0, dust: 1, top: C('#59686f'), bot: C('#20282c'), exp: .95, bloom: .26 },
  night: { strip: C('#ff9526', 1.35), spot: 1, ga: C('#b48cff', .012), gb: C('#ffd9a0', .012), amb: C('#1c2a3a', .32), beam: C('#5f86b4', .75), sun: C('#7fa4cf'), sunI: 3, fillI: .5, hs: C('#4d6684'), hg: C('#2a2e33'), hI: .85, lamp: .55, cab: C('#ffb45a', .75), red: 0, dust: .8, top: C('#243140'), bot: C('#0d1116'), exp: 1.15, bloom: .42 },
  alert: { strip: C('#ff2414', .78), spot: .12, ga: C('#c89cff', .22), gb: C('#ffdcb0', .22), amb: C('#3a2024', .34), beam: C('#a8b4bc', .8), sun: C('#c8d2d8'), sunI: 3.2, fillI: .6, hs: C('#5a4c50'), hg: C('#241a1b'), hI: .50, lamp: .8, cab: C('#ffd9b8', .8), red: 1, dust: 1, top: C('#3a2729'), bot: C('#140e0f'), exp: 1.05, bloom: .42 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(MODES.day);

async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor('#20282c', 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .08, 300);
  // 阳光：只从井口进入；补光只照亮模型外侧与剖面
  const sun = new THREE.DirectionalLight(), tg = V(0, 8, 0); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 2, far: 64 }); sun.shadow.normalBias = .04; sun.shadow.bias = -.0005; sun.shadow.autoUpdate = false; sun.target.position.copy(tg); sun.position.copy(SUN).multiplyScalar(32).add(tg); scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#dfe9ee'); fill.position.set(9, 13, 26); scene.add(fill); const back = new THREE.DirectionalLight('#b8cbd6'); back.position.set(-16, 14, -22); scene.add(back); const hemi = new THREE.HemisphereLight(); scene.add(hemi);

  await step(14, '浇筑井壁'); const silo = buildSilo(scene);
  await step(46, '播下第一批种子'); const farm = buildFarm(scene, low);
  await step(70, '电梯通电'); const lift = buildLift(scene), fx = buildFx(scene, low), redG = halos(silo.bcn, 1.5, F.uHalo); scene.add(redG);
  const { comp, bloom, grade } = buildPost(renderer, scene, camera, low);

  // ---------- 状态 ----------
  let mode = 'day', speed = saved.speed ?? 1.2, view = 'all', envTw, muted = false, touched = false, shadowDirty = true, alarmAt = 0, fanV = 1; const LC = U.uLc.value, LP = U.uLp.value;
  LP[0].set(0, 3.4, 0, 9); LP[1].set(0, 7.0, 0, 9.5); LP[2].set(0, 10.6, 0, 9); LP[4].set(0, 1.0, 2.6, 4.5); { const h = 9.6; LP[5].set(-SHX * h, TOP - h, -SHZ * h, 7.5); } LP[6].set(0, 15.2, 0, 8);
  const setV = (v, c, k) => v.set(c.r * k, c.g * k, c.b * k);
  const lights = (t = 0) => { // 每帧：警戒脉冲与轿厢灯
    const s = calm ? .72 : .5 - .5 * Math.cos(t * 2 * Math.PI / 3.6), p = 1 + env.red * (.22 + .98 * s * s * (3 - 2 * s) - 1); setV(U.uStrip.value, env.strip, p); const e = env.red * p; silo.beaconM.color.setRGB(.10 + 3.2 * e, .012 + .16 * e, .01 + .10 * e); F.uHalo.value.set(1.1 * e, .10 * e, .06 * e); redG.visible = e > .01;
    setV(LC[3], env.cab, 1.0); const mv = lift.state === 'move', bl = mv ? (Math.sin(t * 9) > 0 ? 1 : .12) : .25; lift.indM.color.setRGB(2.4 * bl, 1.25 * bl, .15 * bl); if (mv && !calm) { LC[3].x += .35 * bl; LC[3].y += .18 * bl; } lift.lampM.color.copy(env.cab).multiplyScalar(1.7); return e;
  };
  const applyEnv = () => {
    setV(U.uGA.value, env.ga, 1); setV(U.uGB.value, env.gb, 1); U.uSpot.value = env.spot; U.uAmb.value.copy(env.amb); setV(U.uBeam.value, env.beam, 1); sun.color.copy(env.sun); sun.intensity = env.sunI; fill.intensity = env.fillI; back.intensity = env.fillI * 1.5; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; F.uTop.value.copy(env.top); F.uBot.value.copy(env.bot); F.uDust.value = env.dust;
    farm.ledM[0].color.copy(env.ga).multiplyScalar(2.1).addScalar(.03); farm.ledM[1].color.copy(env.gb).multiplyScalar(1.9).addScalar(.03); const k = .62; for (const [i, a, w] of [[0, .45, .9], [1, .15, .8], [2, .4, .75]]) LC[i].set(env.gb.r + (env.ga.r - env.gb.r) * a, env.gb.g + (env.ga.g - env.gb.g) * a, env.gb.b + (env.ga.b - env.gb.b) * a).multiplyScalar(k * w); setV(LC[4], env.ga, .35); setV(LC[5], env.beam, .42); setV(LC[6], env.beam, .28); renderer.toneMappingExposure = env.exp; bloom.strength = env.bloom; lights(U.uR.value);
  };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.6, duration: .6 }); };
  function setMode(m, dur = 2.4) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill();
    const run = () => { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); }; envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate: run }); if (!dur) { envTw.progress(1); o.t = 1; run(); }
  }

  // ---------- 相机：电梯井与乘梯视角会跟随轿厢升降 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const cx = CAB.x, cz = CAB.z, VIEWS = { all: [V(-9, 14, 42), V(0, 9.0, 0), 31, 4, 90, .60], grow: [V(-3.6, 8.15, 7.4), V(.1, 6.35, 0), 44, 1.2, 60, .72], lift: [V(1.9, 3.3, 5.7), V(cx - .15, .85, cz), 50, 1.6, 60, .85], ride: [V(cx * 1.09, 1.72, cz * 1.09), V(cx * .93, 1.55, cz * .93), 72, .3, .95, .80], vent: [V(-7.6, 25.6, 11.5), V(.3, 14.6, -.6), 42, 3, 60, .62] }, FOL = v => v === 'lift' || v === 'ride';
  let camTw, fy = 0, pan = .13; const P = V(), T = V(); function fit() { return Math.max(1, Math.pow(1.05 / camera.aspect, .92), 1 + Math.max(0, pan - .16) * 1.1); }
  const place = v => { P.copy(VIEWS[v][0]); T.copy(VIEWS[v][1]); const k = v === 'all' ? fit() : v === 'ride' ? 1 : camera.aspect < 1 ? 1.3 : 1; P.sub(T).multiplyScalar(k).add(T); if (FOL(v)) { P.y += lift.y; T.y += lift.y; } };
  const settle = v => { const [, , , mn, mx, pol] = VIEWS[v]; ctl.minDistance = mn; ctl.maxDistance = v === 'ride' ? mx : Math.max(mx, 70 * fit()); ctl.maxPolarAngle = Math.PI * pol; ctl.enablePan = v !== 'ride'; ctl.rotateSpeed = v === 'ride' ? .4 : .6; ctl.enabled = true; fy = lift.y; };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, f1 = camera.aspect < 1 && v !== 'all' ? Math.min(VIEWS[v][2] + 14, 84) : VIEWS[v][2], o = { k: 0 };
    const run = () => { const k = o.k; place(v); camera.position.lerpVectors(p0, P, k); if (dur && v !== 'ride') camera.position.addScaledVector(T.set(camera.position.x, 0, camera.position.z).normalize(), Math.sin(k * Math.PI) * 1.2); place(v); ctl.target.lerpVectors(t0, T, k); camera.fov = f0 + (f1 - f0) * k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { o.k = 1; run(); settle(v); } }); if (!dur) { camTw.progress(1); o.k = 1; run(); settle(v); }
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive() && view !== 'ride') { camTw.kill(); settle(view); } };

  // ---------- 电梯 ----------
  const paintF = () => document.querySelectorAll('[data-floor]').forEach(b => { const i = +b.dataset.floor; b.setAttribute('aria-pressed', lift.to === i); b.classList.toggle('here', lift.state === 'open' && lift.at === i); });
  function call(i) { audio.start(); audio.click(); if (lift.state === 'open' && lift.at === i) { lift.call(i); say(`电梯已在 B${i + 1}`); } else { lift.call(i); say(speed < .001 ? '电梯已暂停，调高速度后出发' : `前往 B${i + 1} ${NAMES[i]}`); } paintF(); }
  const on = { close() { audio.door(); paintF(); }, start: paintF, arrive(i) { audio.ding(); audio.door(); paintF(); if (!lift.auto || view === 'ride') say(`B${i + 1} ${NAMES[i]}`); } };
  let teleT = ''; const tele = () => { const k = lift.near() + 1, s = lift.state === 'move' ? (speed < .001 ? `电梯暂停在 B${k} 附近` : `电梯${FLOORS[lift.to] > lift.y ? '上行' : '下行'}，经过 B${k}`) : `电梯停靠 B${lift.at + 1} ${NAMES[lift.at]}`; if (s !== teleT) $('tele').textContent = teleT = s; };

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null; const vis = (m, kind) => { m.visible = false; m.userData = { kind }; scene.add(m); m.updateMatrixWorld(true); return m; };
  const tower = vis(new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 10.6, 20).translate(0, 7.1, 0)), 'farm'), fanH = vis(new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, .5, 24).translate(0, 16.95, 0)), 'fan'), wall = vis(new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.4, 17, 40, 1, true, 80 * Math.PI / 180, 200 * Math.PI / 180).translate(0, 8.5, 0), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), 'wall'), hits = [...lift.calls.map(c => c.h), lift.hit, tower, fanH, wall];
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) if (view !== 'ride' || h !== lift.hit) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); const u = r[0]?.object.userData; return u && u.kind !== 'wall' ? u : null; };
  const poke = u => { if (u.kind === 'call') return call(u.i); audio.start(); if (u.kind === 'cab') { const n = lift.state === 'open' ? lift.at : lift.to; return call(n === 4 ? 0 : n + 1); } if (u.kind === 'fan') { say('通风扇加速'); gsap.killTweensOf(fanO); fanO.k = 6; gsap.to(fanO, { k: 1, duration: 6, ease: 'power2.out' }); return; } if (u.kind === 'farm') { say('巡检机械臂开始巡视'); gsap.killTweensOf(botO); botO.k = 7; gsap.to(botO, { k: 1, duration: 5, ease: 'power2.inOut' }); } };
  const fanO = { k: 1 }, botO = { k: 1 }, cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const u = at(e); if (u) poke(u); } dn = null; }); cv.addEventListener('pointercancel', () => { dn = null; }); cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); audio.click(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); }); document.querySelectorAll('[data-floor]').forEach(b => b.onclick = () => call(+b.dataset.floor));
  function paint() { $('spv').textContent = speed < .001 ? '暂停' : speed.toFixed(1) + ' 米/秒'; $('sp').style.setProperty('--p', speed / 3 * 100 + '%'); } $('sp').value = speed; $('sp').oninput = e => { speed = +e.target.value; audio.start(); paint(); }; paint(); paintF();
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey || !e.key || e.key.length > 1) return; const i = '12345'.indexOf(e.key), k = 'asdfg'.indexOf(e.key.toLowerCase()); if (i >= 0) call(i); else if (k >= 0) goView(['all', 'grow', 'lift', 'ride', 'vent'][k]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; pan = ph / Math.max(h, 1); camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); U.uPx.value = dpr * h / 2; if (!camTw?.isActive() && !touched) goView(view, 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value;
    lift.update(dt, speed, on); if (FOL(view) && !camTw?.isActive()) { const d = lift.y - fy; camera.position.y += d; ctl.target.y += d; } fy = lift.y; LP[3].set(CAB.x, lift.y + 1.9, CAB.z, 5.2);
    fanV += (fanO.k * (mode === 'night' ? .35 : 1) - fanV) * Math.min(1, dt * 2); U.uFan.value += dt * .32 * fanV * (calm ? .3 : 1); silo.fan.rotation.y = U.uFan.value; farm.bot.rotation.y += dt * .10 * botO.k * (calm && botO.k < 1.1 ? .3 : 1);
    const e = lights(t); setV(U.uBeam.value, env.beam, view === 'ride' ? .5 : 1); if (env.red > .6 && e > .9 && t > alarmAt) { audio.alarm(); alarmAt = t + 7.2; } tele();
    if (!camTw?.isActive()) ctl.update(); camera.updateMatrixWorld(); audio.update(t, lift.v, env.ga.r);
    const cb = Math.hypot(camera.position.x + SHX * (TOP - camera.position.y), camera.position.z + SHZ * (TOP - camera.position.y)) < 3.3 && camera.position.y < TOP + .2; fx.beam.material.side = cb ? THREE.BackSide : THREE.FrontSide; fx.beam.material.depthTest = !cb; // 镜头进入光柱后改画背面
    if (shadowDirty || ++fc % 3 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } grade.uniforms.t.value = t % 10; comp.render(dt);
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } } // 连续低于约 52 帧时降低渲染分辨率
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'day') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(92, '植物灯预热'); renderer.compile(scene, camera); frame(performance.now()); document.fonts?.ready.then(() => { for (const t of textTex) t.userData.redraw(); }); Promise.all(['700 80px Saira', '900 80px "Noto Sans SC"'].map(f => document.fonts?.load(f, 'B1通风控制育苗间水培温室采收分拣循环水池'))).then(() => { for (const t of textTex) t.userData.redraw(); }).catch(() => { });
  await step(100, '欢迎来到井下'); gsap.to('#load', { opacity: 0, duration: 1.1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view && !window.__noAdapt) { const o = { k: 1 }; place('all'); const p = P.clone(), t = T.clone(); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { camera.position.copy(p).sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .5).multiplyScalar(1 - o.k * .28).add(t); camera.position.y += o.k * 13; ctl.target.copy(t).y += o.k * 5; camera.lookAt(ctl.target); }, onComplete: () => settle('all') }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  window.claude?.hot?.snapshot(() => ({ mode, speed, view }));
  window.__silo = { goView, setMode, call, poke, lift, silo, farm, fx, hits, camera, ctl, renderer, scene, U, env, MODES, applyEnv, lights, frame, gsap, set(v) { speed = v; $('sp').value = v; paint(); }, get view() { return view; }, get mode() { return mode; }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
