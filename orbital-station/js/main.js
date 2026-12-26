import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { U, DIP, textTex, smooth, clamp } from './core.js';
import { E, bakeEarth, buildSky } from './earth.js';
import { buildStation, PORT, CUP, TY } from './station.js';
import { buildCargo, JETS } from './cargo.js';
import { buildFX, lampPoints, capt, F } from './fx.js';
import { buildPost } from './post.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; if (t) $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a), H = (r, g, b) => new THREE.Color(r, g, b);
const dir = (az, el) => { az *= Math.PI / 180; el *= Math.PI / 180; return V(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); }; // 方位角自 −z 向 +x，仰角自轨道面
const ED = Math.asin(DIP) * 180 / Math.PI; // 地平俯角（度）

// ---------- 三种轨道光影：全场只有一盏太阳直射灯，暗面只剩地球反照 ----------
const MODES = {
  rise: { sun: dir(14, -ED + 1.25), key: dir(-60, 12), keyC: C('#ffd3a0'), keyI: 5.2, fill: C('#2c62b8'), fillI: .34, earthC: H(.020, .055, .15), limbC: H(1.5, .85, .42), gain: 1.15, city: 1.2, air: .10, twi: 1.35, sunG: 1, star: .75, win: .85, lamp: .14, exp: 1.0, bloom: .42, alpha: Math.PI + .30 },
  day: { sun: dir(118, 46), key: dir(146, 37), keyC: C('#fff6ea'), keyI: 5.6, fill: C('#7fb2ea'), fillI: .85, earthC: H(.26, .42, .66), limbC: H(.35, .62, 1), gain: .80, city: 0, air: 0, twi: .6, sunG: 1, star: .16, win: .16, lamp: 0, exp: .86, bloom: .22, alpha: -.66 },
  dark: { sun: dir(150, -62), key: dir(142, 40), keyC: C('#a9c2f0'), keyI: .75, fill: C('#1b2a44'), fillI: .5, earthC: H(.008, .012, .022), limbC: H(.03, .055, .04), gain: 1.1, city: 4.5, air: 1, twi: 1, sunG: 0, star: 1.25, win: 1.5, lamp: 1, exp: 1.18, bloom: .46, alpha: -.70 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(MODES.rise);

async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor(0, 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .2, 400);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 4, far: 86 }); sun.shadow.normalBias = .025; sun.shadow.bias = -.0004; sun.shadow.autoUpdate = false; sun.target.position.set(0, .5, 1); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(0, 0, 1); scene.add(hemi);

  await step(8, '正在绘制云层与大陆'); await bakeEarth(renderer, low, async k => step(8 + k * 42)); buildSky(scene, low);
  await step(54, '正在对接舱段'); const st = buildStation(scene); st.G.add(lampPoints(st.lamps));
  await step(74, '货运飞船进入接近走廊'); const cg = buildCargo(scene); cg.G.add(lampPoints(cg.lamps)); const fx = buildFX(scene, cg.G, low);
  const { comp, bloom, grade } = buildPost(renderer, scene, camera, low);

  const LT = [[PORT.x, 1.9, 9.6, 6.5, '#ffe2b8', 1.7], [-3.4, TY + 1.7, 2.2, 8, '#dfe9ff', 1.5], [4.2, TY + 1.7, 2.2, 8, '#dfe9ff', 1.3], [CUP.x, CUP.y - .5, CUP.z, 2.6, '#ffc58a', .55], [0, 2.4, -7.5, 7, '#ffe2b8', 1.1], [0, 0, 12, 6, '#eaf2ff', 1.2]].map(([x, y, z, r, c, k], i) => { U.uLp.value[i].set(x, y, z, r); const q = C(c); return { c: V(q.r, q.g, q.b).multiplyScalar(k), v: U.uLc.value[i] }; });

  // ---------- 状态 ----------
  let mode = 'rise', spin = saved.spin ?? .4, view = 'all', envTw, muted = false, touched = false, shadowDirty = true, vis = 1, radar = 1;
  const S = { d: 12.5, state: 'drift', wait: 0, tilt: 0, sweep: 0, rise: 0, jet: new Float32Array(JETS.length), v: 0 };
  const applyEnv = () => {
    const s = env.sun.clone(); if (S.rise) s.y -= S.rise * .16; s.normalize(); U.uSun.value.copy(s); vis = smooth(-DIP - .010, -DIP + .012, s.y); E.uVis.value = vis * smooth(0, .3, env.sunG); E.uSunG.value = env.sunG;
    const kd = env.key.clone().normalize(), up = 1 - (1 - vis) * clamp(S.rise * 3) * .93; sun.position.copy(kd).multiplyScalar(44).add(sun.target.position); sun.color.copy(env.keyC); sun.intensity = env.keyI * up; U.uKeyD.value.copy(kd); U.uKeyC.value.copy(env.keyC).multiplyScalar(env.keyI * up * .3); shadowDirty = true;
    hemi.color.set(0); hemi.groundColor.copy(env.fill); hemi.intensity = env.fillI; U.uEarthC.value.copy(env.earthC); U.uLimbC.value.copy(env.limbC).multiplyScalar(.25 + .75 * up);
    E.uGain.value = env.gain; E.uCity.value = env.city; E.uAir.value = env.air; E.uTwi.value = env.twi; E.uStar.value = env.star; U.uWin.value = env.win; F.uDust.value = clamp(env.keyI / 5) * .8 * up; F.uNav.value = .55 + env.lamp * .45; st.win.material.color.setRGB(.05 + env.win * 1.5, .05 + env.win * 1.4, .06 + env.win * 1.2); for (const q of LT) q.v.copy(q.c).multiplyScalar(env.lamp);
    renderer.toneMappingExposure = env.exp; bloom.strength = env.bloom;
  };
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill(); gsap.killTweensOf(S, 'rise');
    const run = () => { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else if (Z[k]?.isVector3) { env[k].lerpVectors(A[k], Z[k], o.t); if (env[k].lengthSq() < .02) env[k].y += .2; } else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); }; // 两个方向相反时避开零向量
    envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate: run }); if (!dur) { S.rise = 0; envTw.progress(1); run(); } else if (m === 'rise') gsap.to(S, { rise: 1, duration: dur * .6, ease: 'sine.inOut', onComplete: () => sunrise(7) }); else gsap.to(S, { rise: 0, duration: dur * .5 });
  }
  function sunrise(t = 7) { if (calm) { S.rise = 0; applyEnv(); return; } gsap.to(S, { rise: 0, duration: t, ease: 'power1.out', onUpdate: applyEnv }); }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const wp = CUP.clone().add(V(0, -.20, .16)), wd = dir(14, -21); // 视角：[机位, 目标, 视场, 近裁面, 最近, 最远]
  const VIEWS = { all: [V(-20, 14.2, 36.5), V(.4, -1.9, .6), 35, .2, 4, 90], wing: [V(-23.5, 5.6, 15), V(-10.5, 1.2, -3), 46, .15, 3, 90], win: [wp, wp.clone().addScaledVector(wd, .14), 66, .03, .06, .22], top: [V(-7, 27, 15), V(0, 0, 1.6), 44, .2, 4, 90] };
  let camTw; const P = V(), T = V(); const fit = () => Math.max(1, Math.pow(1.6 / camera.aspect, .86));
  const place = v => { P.copy(VIEWS[v][0]); T.copy(VIEWS[v][1]); if (v === 'all' && camera.aspect < 1) P.set(-14.5, 14.2, 38.9); /* 竖屏让太阳留在画面内 */ if (v === 'all' || v === 'top') P.sub(T).multiplyScalar(fit() * (camera.aspect >= 1 && innerWidth < 1280 ? 1.06 : 1)).add(T); else if (v === 'wing' && camera.aspect < 1) P.sub(T).multiplyScalar(1.3).add(T); };
  function goView(v, dur = 3) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [, , f, near, mn, mx] = VIEWS[v], o = { k: 0 }, f1 = camera.aspect < 1 && v !== 'all' && v !== 'top' ? f + 10 : f; place(v); const P1 = P.clone(), T1 = T.clone(), d0 = p0.clone().sub(t0), d1 = P1.clone().sub(T1), q = V(), far = Math.max(d0.length(), 4); camera.near = Math.min(camera.near, near);
    const run = () => { const k = o.k; camera.position.lerpVectors(p0, P1, k); if (dur) { const out = Math.sin(k * Math.PI) * (v === 'win' || d0.length() < 1 ? 5 : 2); camera.position.addScaledVector(q.set(-.35, .1, .9), out); } ctl.target.lerpVectors(t0, T1, k); camera.fov = f0 + (f1 - f0) * k; camera.updateProjectionMatrix(); q.lerpVectors(d0.clone().divideScalar(Math.max(d0.length(), 1e-3)), d1.clone().divideScalar(Math.max(d1.length(), 1e-3)), k); if (d0.length() < 1 || d1.length() < 1) camera.lookAt(q.lengthSq() < 1e-4 ? ctl.target : camera.position.clone().sub(q)); else camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { o.k = 1; run(); settle(v); } }); if (!dur) { camTw.progress(1); o.k = 1; run(); settle(v); }
  }
  const settle = v => { const [, , , near, mn, mx] = VIEWS[v]; camera.near = near; camera.updateProjectionMatrix(); ctl.minDistance = mn; ctl.maxDistance = mx > 1 ? Math.max(mx, 60 * fit()) : mx; ctl.enablePan = mx > 1; ctl.rotateSpeed = mx > 1 ? .6 : -.35; ctl.enabled = true; };
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive() && view !== 'win') { camTw.kill(); settle(view); } };

  // ---------- 货运飞船：缓慢接近 → 停靠 → 撤离 ----------
  let dockTw; const puff = (i, a = 1, t = .35) => { S.jet[i] = a; gsap.to(S.jet, { [i]: 0, duration: t, ease: 'power2.in', overwrite: false }); };
  const docked = () => { S.state = 'docked'; S.d = 0; shadowDirty = true; say('锁合完成，货运飞船已停靠'); audio.latch(); paint(); };
  function toggleDock() {
    audio.start(); if (S.state === 'dock') { say('正在停靠，保持姿态'); audio.radio(); return; } if (S.state === 'leave') { say('飞船正在撤离，稍等'); audio.radio(); return; } audio.radio(); dockTw?.kill();
    if (S.state === 'docked') { S.state = 'leave'; say('解除锁合，飞船撤离'); audio.latch(); for (let i = 0; i < 3; i++) gsap.delayedCall(.5 + i * .7, () => { puff(4); puff(5); audio.puff(); }); dockTw = gsap.to(S, { d: 13.5, duration: 9, delay: .5, ease: 'sine.inOut', onComplete() { S.state = 'drift'; S.wait = 4; paint(); say('退到安全距离，准备再次接近'); } }); }
    else { S.state = 'dock'; say('批准停靠，沿走廊前进'); puff(6, 1, 1.1); const t = 4 + S.d * .42; for (const k of [.55, .68, .80, .90]) gsap.delayedCall(t * k, () => { if (S.state === 'dock') { puff(4, .8); puff(5, .8); audio.puff(); } }); dockTw = gsap.to(S, { d: 0, duration: t, ease: 'power2.inOut', onComplete: docked }); }
    paint();
  }

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null;
  const box = (w, h, d, x, y, z, kind, par = scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, y, z); m.visible = false; m.userData = { kind }; par.add(m); return m; };
  const hits = [box(5.4, 5.4, 4.6, 0, 0, 2.1, 'cargo', cg.G), ...st.wings.map(w => box(3.6, 10, .3, 0, 5.6, 0, 'wing', w)), box(.9, 1.5, .9, 0, .1, 0, 'eva', st.eva), box(2.4, 2.4, 2.4, -1.7, TY + 1.5, .1, 'radar'), box(1.8, .9, 1.8, CUP.x, CUP.y - .4, CUP.z, 'cup'), box(2.4, 2.2, 18, 0, 0, -1.6, 'hab'), box(9.6, 2.2, 2.2, -.6, 0, 5.95, 'hab')];
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); return r[0]?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 3, duration: .6 }); };
  function poke(h) {
    audio.start(); if (h.kind === 'cargo') return toggleDock(); audio.radio(); if (h.kind === 'wing') { if (gsap.isTweening(S)) gsap.killTweensOf(S, 'sweep'); audio.servo(); say('太阳翼转向，重新对日'); gsap.fromTo(S, { sweep: S.sweep % (Math.PI * 2) }, { sweep: Math.PI * 2, duration: calm ? .01 : 12, ease: 'sine.inOut', onComplete() { S.sweep = 0; } }); }
    else if (h.kind === 'radar') { say('通信雷达加速扫描'); const o = { k: 7 }; gsap.to(o, { k: 1, duration: 5, ease: 'power2.out', onUpdate() { radar = o.k; } }); } else if (h.kind === 'eva') say('舱外作业中，安全绳已系好'); else if (h.kind === 'cup') { say('进入穹顶观察窗'); goView('win'); } else say('舱压正常，乘组正在工作');
  }
  const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6 && view !== 'win') { const h = at(e); if (h) poke(h); } dn = null; });
  cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; cv.style.cursor = view !== 'win' && at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); });
  function paint() { $('spinv').textContent = spin < .02 ? '静止' : (spin * 2.5).toFixed(1) + ' 倍'; $('spin').style.setProperty('--p', spin * 100 + '%'); $('dockt').textContent = S.state === 'docked' ? '飞船撤离' : S.state === 'dock' ? '停靠中' : S.state === 'leave' ? '撤离中' : '开始停靠'; }
  $('spin').value = spin; $('spin').oninput = e => { spin = +e.target.value; audio.start(); paint(); }; paint(); $('dock').onclick = toggleDock;
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'f' || e.key === 'F') toggleDock(); const i = '1234'.indexOf(e.key); if (e.key && i >= 0) goView(['all', 'wing', 'win', 'top'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .36), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); U.uPx.value = dpr * h / 2; if (!camTw?.isActive() && !touched) goView(view, 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0, nextPuff = 3, tele = '';
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value, sp = spin * spin * 6.25; // 滑块 0.4 为 1 倍
    E.uRot.value = (E.uRot.value + dt * .0011 * sp) % 1; E.uCl.value = (E.uCl.value + dt * .00142 * sp) % 1;
    st.radars[0].rotation.y += dt * .42 * spin * 2.5 * radar; st.radars[1].rotation.y -= dt * .27 * spin * 2.5 * radar;
    // 太阳翼：缓慢对日摆动，高光从翼面扫过
    const sway = Math.sin(t * .13) * .22; for (let i = 0; i < 2; i++) st.alpha[i].rotation.x = env.alpha + (i ? .06 : 0) + sway + S.sweep; st.wings.forEach((w, i) => { w.rotation.y = (i % 2 ? -1 : 1) * (.10 + .05 * Math.sin(t * .21 + i)); });
    st.arm.rotation.y = .55 + Math.sin(t * .09) * .16; st.a1.rotation.z = -.50 + Math.sin(t * .11) * .05; st.a2.rotation.z = -1.02 + Math.sin(t * .08 + 1) * .08; st.eva.rotation.set(Math.sin(t * .5) * .08, .5 + Math.sin(t * .23) * .25, Math.sin(t * .37) * .06);
    // 飞船
    const d0 = S.d; if (S.state === 'drift') { if (S.wait > 0) S.wait -= dt; else { S.d -= clamp(S.d * .022, .035, .24) * dt; if (S.d <= .004) docked(); } if (t > nextPuff) { const i = Math.random() * 4 | 0; puff(i, .55, .28); nextPuff = t + 2.5 + Math.random() * 4; } }
    const k = smooth(.2, 9, S.d); cg.G.position.set(PORT.x + Math.sin(t * .23) * .32 * k, PORT.y + Math.sin(t * .31 + 1) * .22 * k + k * .35, PORT.z + .22 + S.d); cg.G.rotation.set(Math.sin(t * .19) * .035 * k, Math.sin(t * .27 + 2) * .05 * k, Math.sin(t * .11) * .16 * k); capt.value += ((S.d < .01 ? 1 : 0) - capt.value) * Math.min(1, dt * 4); fx.jets(S.jet); U.uLp.value[5].set(cg.G.position.x, cg.G.position.y + .8, Math.max(PORT.z + .3, cg.G.position.z - .6), 5);
    const v = dt > .001 ? (d0 - S.d) / dt : 0; S.v += (v - S.v) * Math.min(1, dt * 3); const s = S.state === 'docked' ? '货运飞船已停靠' : `货运飞船距对接口 ${(S.d * 2).toFixed(1)} 米`; if (s !== tele) $('tele').textContent = tele = s;
    if (!camTw?.isActive()) ctl.update(); camera.updateMatrixWorld();
    if (shadowDirty || ++fc % 2 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } grade.uniforms.t.value = t % 10; comp.render(dt);
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } } // 连续低于约 52 帧时降低渲染分辨率
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'rise') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(94, '等待日出'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '进入轨道'); gsap.to('#load', { opacity: 0, duration: 1.2, onComplete: () => $('load').remove() });
  if (!calm && !saved.view && !window.__noAdapt) { S.rise = .55; applyEnv(); sunrise(9); const o = { k: 1 }; place('all'); const p = P.clone(), t = T.clone(); camTw = gsap.to(o, { k: 0, duration: 7, ease: 'power3.out', onUpdate() { camera.position.copy(p).sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .5).multiplyScalar(1 + o.k * .25).add(t); ctl.target.copy(t); camera.lookAt(t); }, onComplete: () => settle('all') }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  Promise.allSettled([document.fonts.load('600 40px "Saira"', 'ORBITAL 01')]).then(() => { for (const x of textTex) x.userData.redraw(); });
  window.claude?.hot?.snapshot(() => ({ mode, spin, view }));
  window.__orb = { goView, setMode, poke, toggleDock, sunrise, S, st, cg, hits, camera, ctl, renderer, scene, U, E, env, applyEnv, frame, gsap, get view() { return view; }, get tw() { return dockTw; }, set(v) { spin = v; paint(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
