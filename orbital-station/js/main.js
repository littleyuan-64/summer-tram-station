import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { U, DIP, textTex, smooth, clamp } from './core.js';
import { E, bakeEarth, buildSky } from './earth.js';
import { buildStation, PORT, CUP, TY } from './station.js';
import { buildCargo, JETS } from './cargo.js';
import { buildFX, lampPoints, capt, F } from './fx.js';
import { buildPost } from './post.js';
import { buildCabin } from './cabin.js';
import { buildEva } from './eva.js';
import { buildAssembly } from './assemble.js';
import { buildShuttle, BERTH } from './shuttle.js';
import { buildRocket } from './rocket.js';
import { buildPilot } from './pilot.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; if (t) $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a), H = (r, g, b) => new THREE.Color(r, g, b);
const dir = (az, el) => { az *= Math.PI / 180; el *= Math.PI / 180; return V(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); }; // 方位角自 −z 向 +x，仰角自轨道面
const ED = Math.asin(DIP) * 180 / Math.PI; // 地平俯角（度）

// ---------- 三种轨道光影：全场只有一盏太阳直射灯，暗面只剩地球反照 ----------
const MODES = {
  rise: { sun: dir(14, -ED + 1.25), key: dir(-60, 12), keyC: C('#ffd3a0'), keyI: 5.2, fill: C('#2c62b8'), fillI: .34, earthC: H(.020, .055, .15), limbC: H(1.5, .85, .42), gain: 1.15, city: 1.2, air: .10, twi: 1.35, sunG: 1, star: .75, win: .85, lamp: .14, exp: 1.0, bloom: .42, alpha: Math.PI + .30, aur: .12 },
  day: { sun: dir(118, 46), key: dir(146, 37), keyC: C('#fff6ea'), keyI: 5.6, fill: C('#7fb2ea'), fillI: .85, earthC: H(.26, .42, .66), limbC: H(.35, .62, 1), gain: .80, city: 0, air: 0, twi: .6, sunG: 1, star: .16, win: .16, lamp: 0, exp: .86, bloom: .22, alpha: -.66, aur: 0 },
  dark: { sun: dir(150, -62), key: dir(142, 40), keyC: C('#a9c2f0'), keyI: 1.05, fill: C('#24406a'), fillI: .8, earthC: H(.010, .022, .030), limbC: H(.05, .16, .11), gain: 1.1, city: 4.5, air: 1, twi: 1, sunG: 0, star: 1.25, win: 1.5, lamp: 1, exp: 1.18, bloom: .46, alpha: -.70, aur: 1 },
};
// 轨道巡航：一圈 90 秒的关键帧 [相位, 取自哪种光影, 覆盖项]；太阳沿弧线升起、越过头顶、在另一侧落下
const X = MODES, CRUISE = [
  [0, X.rise, {}],
  [.05, X.rise, { sun: dir(16, -ED + 6), key: dir(-58, 15), keyC: C('#ffe4c4'), gain: 1, city: .3, twi: 1.1, star: .4, win: .5, lamp: .05, exp: .94, bloom: .34, alpha: 3.95, aur: 0 }],
  [.18, X.day, { sun: dir(70, 34), key: dir(20, 48), alpha: 5.1 }], [.27, X.day, { alpha: 5.62 }], [.38, X.day, { sun: dir(84, 36), key: dir(128, 32), alpha: 7.2 }],
  [.47, X.day, { sun: dir(48, -ED + 7), key: dir(88, 20), keyC: C('#ffe2bd'), earthC: H(.12, .18, .28), limbC: H(.9, .75, .6), twi: 1, star: .3, win: .4, exp: .92, bloom: .32, alpha: 8.9 }],
  [.525, X.rise, { sun: dir(44, -ED + 1.2), key: dir(64, 12), keyC: C('#ffb984'), keyI: 4.6, alpha: 9.72, aur: 0 }],
  [.565, X.rise, { sun: dir(43, -ED - 4), key: dir(66, 14), keyC: C('#ff9a70'), keyI: .30, city: 2.6, air: .5, star: 1, win: 1.2, lamp: .7, gain: 1.1, exp: 1.1, alpha: 10.0, aur: .4 }],
  [.63, X.dark, { sun: dir(70, -58), key: dir(128, 34), alpha: 10.8 }], [.76, X.dark, { alpha: 11.87 }], [.90, X.dark, { sun: dir(22, -52), alpha: 14.4 }],
  [.93, X.dark, { sun: dir(16, -40), key: dir(30, 66), keyI: .35, alpha: 14.9, aur: .9 }],
  [.968, X.rise, { sun: dir(14, -ED - 4), keyI: .22, city: 2.8, air: .5, star: 1.05, win: 1.2, lamp: .6, alpha: 15.6, aur: .45 }], [1, X.rise, { alpha: Math.PI * 5 + .30 }],
].map(([t, m, o]) => [t, { ...m, ...o }]);
const tmp = Object.fromEntries(Object.entries(MODES.rise).map(([k, v]) => [k, v?.clone ? v.clone() : v]));
function cruiseAt(p) { let i = 0; while (i < CRUISE.length - 2 && CRUISE[i + 1][0] <= p) i++; const [t0, a] = CRUISE[i], [t1, b] = CRUISE[i + 1], u = clamp((p - t0) / (t1 - t0)); for (const k in tmp) if (tmp[k]?.isColor) tmp[k].lerpColors(a[k], b[k], u); else if (tmp[k]?.isVector3) { tmp[k].lerpVectors(a[k], b[k], u); if (tmp[k].lengthSq() < .02) tmp[k].y += .2; tmp[k].normalize(); } else tmp[k] = a[k] + (b[k] - a[k]) * u; return tmp; }
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(MODES.rise);

async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor(0, 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, .2, 400);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 4, far: 86 }); sun.shadow.normalBias = .025; sun.shadow.bias = -.0004; sun.shadow.autoUpdate = false; sun.target.position.set(0, .5, 1); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(0, 0, 1); scene.add(hemi);

  await step(8, '正在绘制云层与大陆'); await bakeEarth(renderer, low, async k => step(8 + k * 42)); buildSky(scene, low);
  await step(54, '正在对接舱段'); const st = buildStation(scene); st.points = lampPoints(st.lamps); st.G.add(st.points);
  await step(74, '货运飞船进入接近走廊'); const cg = buildCargo(scene); cg.G.add(lampPoints(cg.lamps)); const fx = buildFX(scene, cg.G, low);
  const cabin = buildCabin(scene), eva = buildEva(st, t => say(t), () => paint()), asm = buildAssembly(st, t => say(t)), sh = buildShuttle(scene, st, t => say(t), () => paint()), rocket = buildRocket(scene, ED); let busy = false;
  const { comp, bloom, grade } = buildPost(renderer, scene, camera, low);

  const LT = [[PORT.x, 1.9, 9.6, 6.5, '#ffe2b8', 1.7], [-3.4, TY + 1.7, 2.2, 8, '#dfe9ff', 1.5], [4.2, TY + 1.7, 2.2, 8, '#dfe9ff', 1.3], [CUP.x, CUP.y - .5, CUP.z, 2.6, '#ffc58a', .55], [0, 2.4, -7.5, 7, '#ffe2b8', 1.1], [0, 0, 12, 6, '#eaf2ff', 1.2]].map(([x, y, z, r, c, k], i) => { U.uLp.value[i].set(x, y, z, r); const q = C(c); return { c: V(q.r, q.g, q.b).multiplyScalar(k), v: U.uLc.value[i] }; });

  // ---------- 状态 ----------
  let mode = 'rise', phase = 0, phName = '', off = null, pLamp = false, metT = 4, rockT = 45, spin = saved.spin ?? .4, view = 'all', envTw, muted = false, touched = false, shadowDirty = true, vis = 1, radar = 1;
  const S = { d: 12.5, state: 'drift', wait: 0, tilt: 0, sweep: 0, rise: 0, jet: new Float32Array(JETS.length), v: 0, x: 0, y: 0, r: 0, sway: 1 };
  const applyEnv = (quiet = false) => {
    const s = env.sun.clone(); if (S.rise) s.y -= S.rise * .16; s.normalize(); U.uSun.value.copy(s); vis = smooth(-DIP - .010, -DIP + .012, s.y); E.uVis.value = vis * smooth(0, .3, env.sunG); E.uSunG.value = env.sunG;
    const kd = env.key.clone().normalize(), up = 1 - (1 - vis) * clamp(S.rise * 3) * .93; sun.position.copy(kd).multiplyScalar(44).add(sun.target.position); sun.color.copy(env.keyC); sun.intensity = env.keyI * up; U.uKeyD.value.copy(kd); U.uKeyC.value.copy(env.keyC).multiplyScalar(env.keyI * up * .3); if (!quiet) shadowDirty = true;
    hemi.color.set(0); hemi.groundColor.copy(env.fill); hemi.intensity = env.fillI; U.uEarthC.value.copy(env.earthC); U.uLimbC.value.copy(env.limbC).multiplyScalar(.25 + .75 * up);
    E.uGain.value = env.gain; E.uCity.value = env.city; E.uAir.value = env.air; E.uTwi.value = env.twi; E.uStar.value = env.star; E.uAur.value = env.aur; U.uWin.value = env.win; F.uDust.value = clamp(env.keyI / 5) * .8 * up; F.uNav.value = .55 + env.lamp * .45; st.win.material.color.setRGB(.05 + env.win * 1.5, .05 + env.win * 1.4, .06 + env.win * 1.2); for (const q of LT) q.v.copy(q.c).multiplyScalar(env.lamp);
    renderer.toneMappingExposure = env.exp; bloom.strength = env.bloom;
  };
  function setMode(m, dur = 3) {
    if (!MODES[m] && m !== 'cruise') return; if (m === 'cruise') { phase = mode === 'day' ? .27 : mode === 'dark' ? .70 : mode === 'cruise' ? phase : 0; phName = ''; } mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); const cr = m === 'cruise', A = copy(env), o = { t: 0 }; let Z = cr ? cruiseAt(phase) : MODES[m]; A.alpha += Math.PI * 2 * Math.round((Z.alpha - A.alpha) / (Math.PI * 2)); envTw?.kill(); gsap.killTweensOf(S, 'rise');
    const run = () => { if (cr) Z = cruiseAt(phase); for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else if (Z[k]?.isVector3) { env[k].lerpVectors(A[k], Z[k], o.t); if (env[k].lengthSq() < .02) env[k].y += .2; } else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); }; // 两个方向相反时避开零向量
    envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate: run }); if (!dur) { S.rise = 0; envTw.progress(1); run(); } else if (cr) gsap.to(S, { rise: 0, duration: dur * .5 }); else if (m === 'rise') gsap.to(S, { rise: 1, duration: dur * .6, ease: 'sine.inOut', onComplete: () => sunrise(7) }); else gsap.to(S, { rise: 0, duration: dur * .5 });
  }
  function sunrise(t = 7) { if (calm) { S.rise = 0; applyEnv(); return; } gsap.to(S, { rise: 0, duration: t, ease: 'power1.out', onUpdate: applyEnv }); }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const wp = CUP.clone().add(V(0, -.20, .16)), wd = dir(14, -21); // 视角：[机位, 目标, 视场, 近裁面, 最近, 最远]
  const cp = V(-1.86, .40, 6.34);
  const VIEWS = { all: [V(-20, 14.2, 36.5), V(.4, -1.9, .6), 35, .2, 4, 90], wing: [V(-23.5, 5.6, 15), V(-10.5, 1.2, -3), 46, .15, 3, 90], win: [wp, wp.clone().addScaledVector(wd, .14), 66, .03, .06, .22], top: [V(-7, 27, 15), V(0, 0, 1.6), 44, .2, 4, 90], ship: [V(-9.6, .5, 17.2), V(1.0, -2.7, 5.0), 44, .2, 4, 90], cab: [cp, cp.clone().addScaledVector(dir(-54, -27), .14), 74, .02, .06, .22] };
  let camTw, rig = null, fadeTw; const P = V(), T = V(); const fit = () => Math.max(1, Math.pow(1.6 / camera.aspect, .86));
  const place = v => { P.copy(VIEWS[v][0]); T.copy(VIEWS[v][1]); if (v === 'all' && camera.aspect < 1) P.set(-14.5, 14.2, 38.9); /* 竖屏让太阳留在画面内 */ if (v === 'all' || v === 'top') P.sub(T).multiplyScalar(fit() * (camera.aspect >= 1 && innerWidth < 1280 ? 1.06 : 1)).add(T); else if ((v === 'wing' || v === 'ship') && camera.aspect < 1) P.sub(T).multiplyScalar(1.3).add(T); };
  /** 黑场切换：进出舱内时用，避免镜头穿墙 */
  const fade = fn => { fadeTw?.kill(); ctl.enabled = false; fadeTw = gsap.timeline().to('#veil', { opacity: 1, duration: .4 }).call(fn).to('#veil', { opacity: 0, duration: .7 }, '+=.08'); };
  const mark = v => document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); });
  function goView(v, dur = 3) {
    { const p = camera.aspect < 1; VIEWS.cab[1].copy(cp).addScaledVector(dir(p ? -76 : -54, p ? -24 : -27), .14); VIEWS.cab[2] = p ? 84 : 74; } // 竖屏时镜头偏向乘员
    if (busy) return; if (v === 'eva') return goEva(dur); if (v === 'deck') return goDeck(); if (!VIEWS[v]) return; if (((v === 'cab') !== (view === 'cab') || view === 'deck') && dur && !calm) { mark(v); return fade(() => goView(v, 0)); }
    const rq = view === 'pilot' || rig ? camera.quaternion.clone() : null; if (view === 'pilot') endPilot(); if (rig) endEva(); view = v; touched = false; cabin.G.visible = v === 'cab'; document.body.classList.toggle('inside', v === 'cab'); U.uAsm.value[3].w = v === 'cab' ? 1 : 0; for (const m of st.movers) if (m.part === 3) m.obj.visible = v !== 'cab'; st.win.visible = fx.dust.visible = v !== 'cab'; mark(v); document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [, , f, near, mn, mx] = VIEWS[v], o = { k: 0 }, f1 = camera.aspect < 1 && v !== 'all' && v !== 'top' ? f + 10 : f; place(v); const P1 = P.clone(), T1 = T.clone(), d0 = p0.clone().sub(t0), d1 = P1.clone().sub(T1), q = V(), far = Math.max(d0.length(), 4); camera.near = Math.min(camera.near, near);
    const q3 = new THREE.Quaternion(), run = () => { const k = o.k; camera.position.lerpVectors(p0, P1, k); if (dur) { const out = Math.sin(k * Math.PI) * (v === 'win' || d0.length() < 1 ? 5 : 2); camera.position.addScaledVector(q.set(-.35, .1, .9), out); } ctl.target.lerpVectors(t0, T1, k); camera.fov = f0 + (f1 - f0) * k; camera.updateProjectionMatrix(); q.lerpVectors(d0.clone().divideScalar(Math.max(d0.length(), 1e-3)), d1.clone().divideScalar(Math.max(d1.length(), 1e-3)), k); if (d0.length() < 1 || d1.length() < 1) camera.lookAt(q.lengthSq() < 1e-4 ? ctl.target : camera.position.clone().sub(q)); else camera.lookAt(ctl.target); if (rq) { q3.copy(camera.quaternion); camera.quaternion.slerpQuaternions(rq, q3, smooth(0, .7, k)); } };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { o.k = 1; run(); settle(v); } }); if (!dur) { camTw.progress(1); o.k = 1; run(); settle(v); }
  }
  const settle = v => { const [, , , near, mn, mx] = VIEWS[v]; camera.near = near; camera.updateProjectionMatrix(); ctl.minDistance = mn; ctl.maxDistance = mx > 1 ? Math.max(mx, 60 * fit()) : mx; ctl.enablePan = mx > 1; ctl.rotateSpeed = mx > 1 ? .6 : -.35; ctl.enabled = true; };
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive() && view !== 'win' && view !== 'cab' && !rig && view !== 'pilot') { camTw.kill(); settle(view); } };

  // ---------- 货运飞船：缓慢接近 → 停靠 → 撤离 ----------
  let dockTw; const puff = (i, a = 1, t = .35) => { S.jet[i] = a; gsap.to(S.jet, { [i]: 0, duration: t, ease: 'power2.in', overwrite: false }); };
  const docked = () => { S.state = 'docked'; S.d = 0; shadowDirty = true; say('锁合完成，货运飞船已停靠'); audio.latch(); paint(); };
  function toggleDock() {
    if (view === 'pilot' || busy) return; audio.start(); if (S.state === 'dock') { say('正在停靠，保持姿态'); audio.radio(); return; } if (S.state === 'leave') { say('飞船正在撤离，稍等'); audio.radio(); return; } audio.radio(); dockTw?.kill();
    if (S.state === 'docked') { S.state = 'leave'; say('解除锁合，飞船撤离'); audio.latch(); for (let i = 0; i < 3; i++) gsap.delayedCall(.5 + i * .7, () => { puff(4); puff(5); audio.puff(); }); dockTw = gsap.to(S, { d: 13.5, duration: 9, delay: .5, ease: 'sine.inOut', onComplete() { S.state = 'drift'; S.wait = 4; paint(); say('退到安全距离，准备再次接近'); } }); }
    else { S.state = 'dock'; say('批准停靠，沿走廊前进'); puff(6, 1, 1.1); const t = 4 + S.d * .42; for (const k of [.55, .68, .80, .90]) gsap.delayedCall(t * k, () => { if (S.state === 'dock') { puff(4, .8); puff(5, .8); audio.puff(); } }); dockTw = gsap.to(S, { d: 0, duration: t, ease: 'power2.inOut', onComplete: docked }); }
    paint();
  }

  // ---------- 手动驾驶：镜头固定在对接环中心 ----------
  const pilot = buildPilot({ S, target: V(PORT.x, PORT.y, PORT.z - .1), camera, say: t => say(t), onDock: () => docked(), onExit: () => goView('all') });
  function goPilot() {
    if (view === 'pilot' || busy) return; audio.start(); if (view === 'cab' || view === 'deck') return fade(() => { goView('all', 0); goPilot(); }); if (rig) endEva(); document.activeElement?.blur?.(); dockTw?.kill(); envHold(); view = 'pilot'; touched = true; $('hint').style.opacity = 0; camTw?.kill(); ctl.enabled = false; document.body.classList.add('piloting'); pilot.start(); size(); paint();
    const p0 = camera.position.clone(), q0 = camera.quaternion.clone(), f0 = camera.fov, o = { k: 0 }, q = new THREE.Quaternion(); camera.near = .04; pilot.cam = () => { const k = o.k, f1 = camera.aspect < 1 ? 76 : 56; cg.G.updateMatrixWorld(true); P.set(0, 0, -.14).applyMatrix4(cg.G.matrixWorld); if (k < 1) P.x += Math.sin(k * Math.PI) * 2.2, P.y += Math.sin(k * Math.PI) * 1.6; camera.position.lerpVectors(p0, P, k); q.copy(cg.G.quaternion); camera.quaternion.slerpQuaternions(q0, q, k); if (pilot.shake) { const a = pilot.shake ** 2 * .02, t = U.uR.value * 50; camera.rotateX(Math.sin(t) * a); camera.rotateY(Math.cos(t * 1.3) * a); } const f = f0 + (f1 - f0) * k; if (Math.abs(f - camera.fov) > .001) { camera.fov = f; camera.updateProjectionMatrix(); } };
    pilot.tw = camTw = gsap.to(o, { k: 1, duration: calm ? .01 : 2.4, ease: 'power2.inOut' });
  }
  const envHold = () => { if (camera.position.distanceTo(CUP) < 1.2) camera.position.addScaledVector(V(-.3, -.4, .9), 2); }; // 从舷窗内出发时先退到舱外
  function endPilot() { pilot.stop(); pilot.cam = null; document.body.classList.remove('piloting'); ctl.target.copy(camera.position).addScaledVector(camera.getWorldDirection(V()), 8); view = 'all'; size(); paint(); }

  // ---------- 头盔视角：跟随航天员，拖动可以转头 ----------
  function goEva(dur = 3) {
    if (view === 'eva') return; if ((view === 'cab' || view === 'deck') && dur && !calm) { mark('eva'); return fade(() => { goView('all', 0); goEva(0); }); } if (view === 'pilot') endPilot(); if (view === 'cab' || view === 'deck') goView('all', 0); if (view === 'win') camera.position.y -= 1; if (calm) dur = 0; view = 'eva'; touched = true; mark('eva'); camTw?.kill(); ctl.enabled = false; eva.view = true; eva.lx = eva.ly = 0; eva.start(); document.body.classList.add('helmet'); ofsG = ofsT();
    const p0 = camera.position.clone(), q0 = camera.quaternion.clone(), f0 = camera.fov, o = { k: 0 }, q = new THREE.Quaternion(); camera.near = .03; rig = () => { const k = o.k, f = f0 + ((camera.aspect < 1 ? 82 : 68) - f0) * k; eva.pose(P, q); if (k < 1) P.y += Math.sin(k * Math.PI) * 2.5; camera.position.lerpVectors(p0, P, k); camera.quaternion.slerpQuaternions(q0, q, k); if (Math.abs(f - camera.fov) > .001) camera.fov = f; camera.updateProjectionMatrix(); $('visor').style.opacity = smooth(.85, 1, k); };
    camTw = gsap.to(o, { k: 1, duration: dur || .01, ease: 'power2.inOut' }); if (!dur) camTw.progress(1);
  }
  /** 航天飞机驾驶舱：随机体移动，拖动可以转头；不在场时先把它叫来 */
  function goDeck(now) {
    if (view === 'deck' || busy) return; mark('deck'); const f = () => { goView('all', 0); if (sh.state === 'away') sh.come(); view = 'deck'; touched = true; mark('deck'); ctl.enabled = false; camTw?.kill(); eva.lx = eva.ly = 0; sh.deck.visible = true; camera.fov = camera.aspect < 1 ? 88 : 76; camera.near = .02; ofsG = ofsT(); camera.updateProjectionMatrix(); rig = () => sh.pose(camera.position, camera.quaternion, eva.lx, eva.ly); }; calm || now ? f() : fade(f);
  }
  sh.onAway = () => { if (view === 'deck') goView('all'); };
  const toggleShuttle = () => { if (busy) return; audio.start(); if (sh.state === 'away' && !['deck', 'ship', 'top', 'cab', 'pilot'].includes(view)) goView('ship'); sh.toggle(); };
  function launch(d) { const az = Math.atan2(d.x, -d.z) * 180 / Math.PI, el = Math.asin(clamp(d.y, -1, 1)) * 180 / Math.PI; if (rocket.launch(az, el)) { say('看，一枚火箭正在升空'); audio.radio(); audio.burst(120, 5, .10); } else say('上一枚火箭还在飞'); }
  function endEva() { rig = null; sh.deck.visible = false; eva.view = false; view = 'all'; $('visor').style.opacity = 0; document.body.classList.remove('helmet'); ctl.target.copy(camera.position).addScaledVector(camera.getWorldDirection(V()), 8); }

  // ---------- 组装动画：约 25 秒，界面隐藏，方便录屏 ----------
  function assemble() {
    if (busy) return; audio.start(); fade(() => {
      goView('all', 0); eva.reset(); busy = true; touched = true; document.body.classList.add('showing'); $('hint').style.opacity = 0; ctl.enabled = false; camTw?.kill(); cg.G.visible = false; sh.pause(true); size(); setOfs(0); asm.begin(); document.activeElement?.blur?.(); place('all'); const p = P.clone(), t = T.clone(), o = { k: 0 };
      const cam = () => { const e = 1 - o.k; camera.position.copy(p).sub(t).applyAxisAngle(V(0, 1, 0), -e * (calm ? 0 : 1.15)).multiplyScalar(1.04 + e * .10).add(t); camera.position.y += Math.sin(o.k * Math.PI) * (calm ? 0 : 4); camera.lookAt(t); camera.updateMatrixWorld(); }; cam(); camTw = gsap.to(o, { k: 1, duration: 25, ease: 'sine.inOut', onUpdate: cam }); asm.play(() => { say('空间站组装完成'); audio.radio(); endAsm(3.2); });
    });
  }
  function endAsm(wait = 0) { if (!busy) return; asm.end(); cg.G.visible = true; sh.pause(false); if (S.state === 'drift') S.d = Math.max(S.d, 13); shadowDirty = true; const fin = () => { busy = false; document.body.classList.remove('showing'); size(); goView('all', wait ? 2 : 0); }; if (wait) gsap.delayedCall(wait, () => { if (busy && !asm.on) fin(); }); else { camTw?.kill(); fin(); } }
  $('skip').onclick = () => endAsm();

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null;
  const box = (w, h, d, x, y, z, kind, par = scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, y, z); m.visible = false; m.userData = { kind }; par.add(m); return m; };
  const hits = [box(5.4, 5.4, 4.6, 0, 0, 2.1, 'cargo', cg.G), box(10, 1.8, 2.2, 1.3, -.8, 0, 'shuttle', sh.G), box(3.4, .5, 6.2, 3.9, -1.35, 0, 'shuttle', sh.G), ...st.wings.map(w => box(3.6, 10, .3, 0, 5.6, 0, 'wing', w)), box(.9, 1.5, .9, 0, .1, 0, 'eva', st.eva), box(2.4, 2.4, 2.4, -1.7, TY + 1.5, .1, 'radar'), box(1.8, .9, 1.8, CUP.x, CUP.y - .4, CUP.z, 'cup'), box(2.4, 2.2, 18, 0, 0, -1.6, 'hab'), box(9.6, 2.2, 2.2, -.6, 0, 5.95, 'hab')];
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of view === 'cab' ? cabin.hits : hits) if (h.userData.kind !== 'shuttle' || sh.here) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); return r[0]?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 3, duration: .6 }); };
  function poke(h) {
    audio.start(); if (h.kind === 'float') { const k = cabin.push(h.i, ray.ray.direction); k === 'water' ? audio.tone(520, .01, .25, .05, 'sine', 0, 900) : k === 'crew' ? audio.radio() : audio.burst(500, .12, .06); return say({ crew: '嗨，欢迎来到实验舱', water: '水在失重里会缩成一颗球', wrench: '扳手慢悠悠地飘走了', camera: '相机里全是地球的照片', apple: '这是补给飞船带来的苹果', book: '睡前读物，飘到哪读到哪', pouch: '橙汁要用吸管喝' }[k]); } if (h.kind === 'cargo') return toggleDock(); if (h.kind === 'shuttle') return toggleShuttle(); audio.radio(); if (h.kind === 'wing') { if (gsap.isTweening(S)) gsap.killTweensOf(S, 'sweep'); audio.servo(); say('太阳翼转向，重新对日'); gsap.fromTo(S, { sweep: S.sweep % (Math.PI * 2) }, { sweep: Math.PI * 2, duration: calm ? .01 : 12, ease: 'sine.inOut', onComplete() { S.sweep = 0; } }); }
    else if (h.kind === 'radar') { say('通信雷达加速扫描'); const o = { k: 7 }; gsap.to(o, { k: 1, duration: 5, ease: 'power2.out', onUpdate() { radar = o.k; } }); } else if (h.kind === 'eva') toggleEva(); else if (h.kind === 'cup') { say('进入穹顶观察窗'); goView('win'); } else say('舱压正常，乘组正在工作');
  }
  const toggleEva = () => { if (busy) return; audio.start(); if (eva.on) { if (view === 'eva') goView('all'); eva.stop(); } else eva.start(); };
  const cv = $('gl'); let lk = null; cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; lk = [e.clientX, e.clientY]; if (rig) cv.setPointerCapture(e.pointerId); if (!busy) grab(); });
  cv.addEventListener('pointermove', e => { if (!rig || !dn || !lk) return; const s = .0032; eva.lx = clamp(eva.lx + (e.clientX - lk[0]) * s, -1.1, 1.1); eva.ly = clamp(eva.ly + (e.clientY - lk[1]) * s, -.75, .7); lk = [e.clientX, e.clientY]; }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6 && view !== 'pilot' && !rig && !busy) { const h = at(e); if (h && view !== 'win') poke(h); else if (view !== 'cab' && ray.ray.direction.y < -DIP) { audio.start(); launch(ray.ray.direction); } } dn = null; });
  cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; if (view === 'pilot' || rig || busy) { cv.style.cursor = rig ? 'grab' : 'default'; return; } cv.style.cursor = view !== 'win' && at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); });
  function paint() { $('spinv').textContent = spin < .02 ? '静止' : (spin * 2.5).toFixed(1) + ' 倍'; $('spin').style.setProperty('--p', spin * 100 + '%'); $('dockt').textContent = S.state === 'docked' ? '飞船撤离' : S.state === 'dock' ? '停靠中' : S.state === 'leave' ? '撤离中' : '开始停靠'; $('sht').textContent = { away: '航天飞机', come: '接近中', work: '吊装中', docked: '飞机返航', go: '离开中' }[sh.state]; $('evat').textContent = eva.on ? '返回待命' : '太空行走'; }
  $('spin').value = spin; $('spin').oninput = e => { spin = +e.target.value; audio.start(); paint(); }; paint(); $('dock').onclick = toggleDock; $('fly').onclick = goPilot; $('eva').onclick = toggleEva; $('asm').onclick = assemble; $('shu').onclick = toggleShuttle;
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (busy) { if (e.key === 'Escape') endAsm(); return; } if (view === 'pilot' || e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'f' || e.key === 'F') toggleDock(); if (e.key === 'm' || e.key === 'M') goPilot(); if (e.key === 'e' || e.key === 'E') toggleEva(); if (e.key === 'h' || e.key === 'H') toggleShuttle(); if (e.key === 'r' || e.key === 'R') { const d = camera.getWorldDirection(V()); d.y = Math.min(d.y, -.42); launch(d.normalize()); } const i = '12345678'.indexOf(e.key); if (e.key && i >= 0) goView(['all', 'wing', 'win', 'top', 'cab', 'eva', 'ship', 'deck'][i]); });

  // ---------- 渲染循环 ----------
  const ofsT = () => view === 'pilot' || busy || $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight * .36, setOfs = v => { off = v; camera.setViewOffset(innerWidth, innerHeight, 0, Math.round(v), innerWidth, innerHeight); };
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; ofsG = ofsT(); setOfs(off === null || view !== 'pilot' && !camTw?.isActive() ? ofsG : off); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); U.uPx.value = dpr * h / 2; if (!camTw?.isActive() && !touched && !busy) goView(view, 0); };
  let ofsG = 0, last = performance.now(), acc = 0, nf = 0, fc = 0, nextPuff = 3, tele = '', orb = '';
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value, sp = spin * spin * 6.25; // 滑块 0.4 为 1 倍
    if (mode === 'cruise') { const rate = spin * 2.5; phase = (phase + dt / 90 * rate) % 1; const p = phase, n = p < .10 ? '日出' : p < .46 ? '阳照区' : p < .53 ? '太阳西沉' : p < .56 ? '日落' : p < .95 ? '地球阴影区' : '黎明'; if (n !== phName) { if (phName && view !== 'pilot' && !busy) say({ 日出: '太阳升起', 太阳西沉: '太阳落向地平线', 地球阴影区: '进入地球阴影区' }[n] || ''); phName = n; } if (!envTw?.isActive()) { Object.assign(env, copy(cruiseAt(phase))); applyEnv(true); } const left = p < .53 ? .53 - p : 1 - p; orb = `\n轨道巡航：${n}${rate < .04 ? '，已暂停' : `，${Math.ceil(left * 90 / rate)} 秒后${p < .53 ? '日落' : '日出'}`}`; } else orb = '';
    // 流星：只在夜里，从镜头前方的地平线附近划过
    if (env.air > .5 && (metT -= dt) < 0) { metT = 5 + Math.random() * 8; camera.getWorldDirection(P); const az = Math.atan2(P.x, -P.z) * 180 / Math.PI + (Math.random() - .5) * 44, el = -ED + 2 + Math.random() * 9, s = Math.random() < .5 ? -1 : 1, len = 7 + Math.random() * 7, m = { k: 0 }, at0 = k => dir(az + s * len * k, el - len * .42 * k); gsap.to(m, { k: 1, duration: .75, ease: 'none', onUpdate() { E.uM1.value.copy(at0(m.k)); E.uM0.value.copy(at0(Math.max(0, m.k - .55))); E.uMI.value = Math.sin(m.k * Math.PI) * 1.5; }, onComplete() { E.uMI.value = 0; } }); }
    E.uRot.value = (E.uRot.value + dt * .0011 * sp) % 1; E.uCl.value = (E.uCl.value + dt * .00142 * sp) % 1;
    st.radars[0].rotation.y += dt * .42 * spin * 2.5 * radar; st.radars[1].rotation.y -= dt * .27 * spin * 2.5 * radar;
    // 太阳翼：缓慢对日摆动，高光从翼面扫过
    const sway = Math.sin(t * .13) * .22; for (let i = 0; i < 2; i++) st.alpha[i].rotation.x = env.alpha + (i ? .06 : 0) + sway + S.sweep; st.wings.forEach((w, i) => { w.rotation.y = (i % 2 ? -1 : 1) * (.10 + .05 * Math.sin(t * .21 + i)); });
    eva.update(t, dt, env.lamp); if (cabin.G.visible) cabin.update(t, dt, env, vis);
    sh.update(t, dt, env.lamp);
    if (!calm && !busy && (rockT -= dt) < 0) { rockT = 80 + Math.random() * 60; if (!rocket.on && !['pilot', 'cab', 'deck', 'eva'].includes(view)) { camera.getWorldDirection(P); rocket.launch(Math.atan2(P.x, -P.z) * 180 / Math.PI + (Math.random() - .5) * 26, -ED - 3 - Math.random() * 5); say('远处有一枚火箭升空'); } }
    // 飞船
    const d0 = S.d; if (S.state === 'drift') { if (S.wait > 0) S.wait -= dt; else { S.d -= clamp(S.d * .022, .035, .24) * dt; if (S.d <= .004) docked(); } if (t > nextPuff) { const i = Math.random() * 4 | 0; puff(i, .55, .28); nextPuff = t + 2.5 + Math.random() * 4; } }
    pilot.update(dt); const k = smooth(.2, 9, S.d) * S.sway; cg.G.position.set(PORT.x + S.x + Math.sin(t * .23) * .32 * k, PORT.y + S.y + Math.sin(t * .31 + 1) * .22 * k + k * .35, PORT.z + .22 + S.d); cg.G.rotation.set(Math.sin(t * .19) * .035 * k, Math.sin(t * .27 + 2) * .05 * k, Math.sin(t * .11) * .16 * k + S.r); capt.value += ((S.d < .01 ? 1 : 0) - capt.value) * Math.min(1, dt * 4); fx.jets(S.jet); U.uLp.value[5].set(cg.G.position.x, cg.G.position.y + .8, Math.max(PORT.z + .3, cg.G.position.z - (view === 'pilot' ? .1 : .6)), view === 'pilot' ? 9 : 5); if (view === 'pilot') U.uLc.value[5].copy(LT[5].c).multiplyScalar(Math.max(env.lamp, 1.5)); else if (pLamp) U.uLc.value[5].copy(LT[5].c).multiplyScalar(env.lamp); pLamp = view === 'pilot'; // 驾驶时打开飞船照明灯
    const v = dt > .001 ? (d0 - S.d) / dt : 0; S.v += (v - S.v) * Math.min(1, dt * 3); let s = S.state === 'docked' ? '货运飞船已停靠' : `货运飞船距对接口 ${(S.d * 2).toFixed(1)} 米`; if (sh.state === 'come' || sh.state === 'go') s += `\n航天飞机距泊位 ${(sh.dist * 2).toFixed(0)} 米`; s += orb; if (s !== tele) $('tele').textContent = tele = s;
    if (Math.abs(off - ofsG) > .4) setOfs(off + (ofsG - off) * Math.min(1, dt * 3)); if (pilot.cam) pilot.cam(); else if (rig) rig(); else if (!camTw?.isActive() && !busy) ctl.update(); camera.updateMatrixWorld();
    if (shadowDirty || ++fc % 2 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } grade.uniforms.t.value = t % 10; comp.render(dt);
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } } // 连续低于约 52 帧时降低渲染分辨率
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'rise') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(94, '等待日出'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '进入轨道'); gsap.to('#load', { opacity: 0, duration: 1.2, onComplete: () => $('load').remove() });
  if (!calm && !saved.view && !window.__noAdapt) { S.rise = .55; applyEnv(); sunrise(9); const o = { k: 1 }; place('all'); const p = P.clone(), t = T.clone(); camTw = gsap.to(o, { k: 0, duration: 7, ease: 'power3.out', onUpdate() { camera.position.copy(p).sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .5).multiplyScalar(1 + o.k * .25).add(t); ctl.target.copy(t); camera.lookAt(t); }, onComplete: () => settle('all') }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  Promise.allSettled([document.fonts.load('600 40px "Saira"', 'ORBITAL 01')]).then(() => { for (const x of textTex) x.userData.redraw(); });
  window.claude?.hot?.snapshot(() => ({ mode, spin, view: view === 'pilot' || view === 'eva' || view === 'deck' ? 'all' : view }));
  window.__orb = { goView, goPilot, pilot, eva, asm, cabin, sh, rocket, launch, toggleShuttle, goDeck, assemble, endAsm, toggleEva, get busy() { return busy; }, get camTw() { return camTw; }, setMode, poke, get phase() { return phase; }, set phase(v) { phase = v; }, toggleDock, sunrise, S, st, cg, hits, camera, ctl, renderer, scene, U, E, env, applyEnv, frame, gsap, get view() { return view; }, get tw() { return dockTw; }, set(v) { spin = v; paint(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
