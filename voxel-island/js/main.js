import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { World, N, H, SEA, T, idx, inside, clamp, PI } from './world.js';
import { U, waterU, waterMat } from './voxmat.js';
import { buildRender, COL } from './render.js';
import { buildProps, BG, cloudMat, smokeMat } from './props.js';
import { buildPost } from './post.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; if (t) $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = (s, k = 1) => new THREE.Color(s).multiplyScalar(k), V = (...a) => new THREE.Vector3(...a), D = (...a) => V(...a).normalize(), W = N / 2, SEED = 20260;

// ---------- 昼夜 ----------
const MODES = {
  noon: { top: C('#a9d8ec'), bot: C('#dff0ee'), mid: C('#f2f9f4'), star: 0, dir: D(-.46, .80, .40), key: C('#fff3dc'), keyI: 3.3, hs: C('#d4ecff'), hg: C('#e6d6b4'), hI: 2.25, lit: 0, sky: C('#cfeaff'), c0: C('#45d6d0'), c1: C('#1480c4'), wl: C('#ffffff', 1.0), cem: C('#dfeaf2', .30), sem: C('#a9adb8', .16), sh: .20, exp: 1.0, bloom: .10 },
  dusk: { top: C('#f2a184'), bot: C('#ffdcb2'), mid: C('#ffe8c4'), star: 0, dir: D(-.84, .36, .42), key: C('#ffab62'), keyI: 4.0, hs: C('#d9a6c0'), hg: C('#c89080'), hI: 1.9, lit: .42, sky: C('#ffc49a'), c0: C('#4fb9b8'), c1: C('#2c5c9c'), wl: C('#ffd09a', 1.05), cem: C('#ff9c86', .26), sem: C('#b0847c', .14), sh: .30, exp: 1.0, bloom: .24 },
  night: { top: C('#141d44'), bot: C('#2c3a70'), mid: C('#3a4a88'), star: 1, dir: D(-.40, .78, .30), key: C('#94aef0'), keyI: 1.05, hs: C('#5068b8'), hg: C('#454478'), hI: 1.6, lit: 1, sky: C('#4560b0'), c0: C('#1f6f9c'), c1: C('#12285e'), wl: C('#8fb0f0', .62), cem: C('#4b5c9a', .22), sem: C('#3c4468', .2), sh: .34, exp: 1.06, bloom: .46 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(MODES.noon);
const MATS = { grass: T.GRASS, sand: T.SAND, wood: T.WOOD, brick: T.BRICK, water: T.WATER, leaf: T.LEAF, lamp: T.LAMP };

async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.setClearColor('#cfe8ee', 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 1, 420), sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 170 }); sun.shadow.normalBias = .05; sun.shadow.bias = -.0004; sun.shadow.radius = 3; sun.target.position.set(0, 6, 0); scene.add(sun, sun.target, hemi);

  await step(20, '捏一座小岛'); const world = new World(); let seed = saved.seed ?? SEED; world.generate(seed); if (saved.cells) world.c.set(saved.cells);
  await step(50, '把方块码整齐'); const view3 = buildRender(scene, world, low), { G } = view3; view3.rebuild();
  await step(75, '放小船下水'); const props = buildProps(scene, low), { comp, bloom, grade } = buildPost(renderer, scene, camera, low);

  // ---------- 状态 ----------
  let mode = 'noon', view = 'all', tool = 'look', mat = 'grass', envTw, muted = false, touched = false, busy = null, base = world.snapshot(); const undo = [], hop = { boat: 0, show: 1 };
  const setV = (v, c, k = 1) => v.set(c.r * k, c.g * k, c.b * k);
  const applyEnv = () => {
    BG.uTop.value.copy(env.top); BG.uBot.value.copy(env.bot); BG.uMid.value.copy(env.mid); BG.uStar.value = env.star; U.uLit.value = env.lit; setV(U.uLC.value, C('#ffa24a'), 1.9); setV(U.uSkyC.value, env.sky); setV(waterU.uC0.value, env.c0); setV(waterU.uC1.value, env.c1); setV(waterU.uSun.value, env.wl); setV(view3.bits.material.uniforms.uSun.value, env.wl); waterU.uSunD.value.copy(env.dir); cloudMat().emissive.copy(env.cem); smokeMat().emissive.copy(env.sem); props.floor.material.opacity = env.sh;
    sun.color.copy(env.key); sun.intensity = env.keyI; sun.position.copy(env.dir).multiplyScalar(85).add(sun.target.position); hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; renderer.toneMappingExposure = env.exp; bloom.strength = env.bloom;
  };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .25 }); gsap.to('#say', { opacity: 0, delay: 1.9, duration: .5 }); };
  function setMode(m, dur = 2.4) {
    if (!MODES[m]) return; mode = m; document.body.dataset.time = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill();
    const run = () => { const t = o.t; for (const k in Z) { if (k === 'dir') env.dir.copy(A.dir).lerp(Z.dir, t).normalize(); else if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], t); else env[k] = A[k] + (Z[k] - A[k]) * t; } applyEnv(); };
    envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate: run }); if (!dur) { envTw.progress(1); o.t = 1; run(); }
  }

  // ---------- 生成与重置 ----------
  const settleBusy = () => { if (busy) { busy.progress(1); busy = null; view3.still(); view3.rebuild(); } };
  /** 旧岛缩下去，换数据，新岛一格格落下来 */
  function swap(change, text) {
    settleBusy(); props.aim(null); say(text); audio.sink(); const go = () => { change(); if (calm) view3.still(); else view3.reveal(U.uR.value + .05); view3.rebuild(); U.uOut.value = 1; hop.show = 0; audio.grow(); if (view !== 'all') goView(view); };
    if (calm) { go(); hop.show = 1; return; } busy = gsap.timeline({ onComplete() { busy = null; view3.still(); } }).to(U.uOut, { value: .001, duration: .42, ease: 'back.in(1.4)' }).add(go).to(hop, { show: 1, duration: .6, ease: 'back.out(1.8)' }, '+=2.2').to({}, { duration: 1.6 });
  }
  const keep = e => { undo.push(e); if (undo.length > 80) undo.shift(); $('undo').disabled = false; };
  const randomize = s => { settleBusy(); keep({ snap: world.snapshot(), base, seed }); swap(() => { seed = s ?? (Math.random() * 1e9 | 0); world.generate(seed); base = world.snapshot(); }, '生成新的小岛'); };
  const reset = () => { settleBusy(); keep({ snap: world.snapshot(), base, seed }); swap(() => world.restore(base), '恢复成原来的样子'); };
  function back() { settleBusy(); const e = undo.pop(); $('undo').disabled = !undo.length; if (!e) return; if (e.snap) { world.restore(e.snap); base = e.base; seed = e.seed; view3.still(); view3.rebuild(); if (view !== 'all') goView(view); } else { for (const [i, a] of [...e.log].reverse()) { world.c[i] = a; view3.pop(i, U.uR.value); } view3.rebuild(); } audio.click(); }

  // ---------- 编辑 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(), xyz = i => [i % N, i / (N * N) | 0, (i / N | 0) % N];
  const cast = (e, skip) => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const { origin: o, direction: d } = ray.ray; return world.pick([o.x + W, o.y, o.z + W], [d.x, d.y, d.z], skip); };
  /** 当前工具指向的格子：{ c: [x,y,z] } 或 { err } */
  function aimAt(e) {
    if (tool === 'place') { const h = cast(e); if (!h) return null; if (h.t === T.WATER && mat !== 'water') return { c: [h.x, h.y, h.z] }; const c = [h.x + h.n[0], h.y + h.n[1], h.z + h.n[2]]; if (!inside(...c) || c[1] > H - 3) return { err: c[1] > H - 3 ? '已经堆到最高了' : '超出沙盘边界了' }; const k = world.get(...c); return k && k !== T.WATER ? null : { c }; }
    const h = cast(e, (t, y) => t === T.WATER && y <= SEA); return h ? h.y === 0 ? { err: '最底下的基岩挖不动' } : { c: [h.x, h.y, h.z], t: h.t } : null;
  }
  function act(e) {
    settleBusy(); const a = aimAt(e); if (!a) return; if (a.err) { say(a.err); audio.deny(); return; } const [x, y, z] = a.c; let log;
    if (tool === 'place') { log = world.set(x, y, z, MATS[mat]); if (!log.length) return; view3.pop(log[0][0], calm ? -99 : U.uR.value); audio.place(Math.min(y, 20)); if (mat === 'water') audio.splash(); } else { log = world.set(x, y, z, T.AIR); props.burst(x + .5, y + .5, z + .5, COL[a.t]); audio.remove(); for (const [i, , v] of log.slice(1)) if (v === T.WATER) view3.pop(i, U.uR.value + .1); if (world.get(x, y, z) === T.WATER) audio.splash(); }
    keep({ log }); view3.rebuild(); hover(e);
  }
  /** 浏览模式下点一下：方块像波浪一样跳起来 */
  const nudge = e => { const h = cast(e); if (!h) return; U.uPk.value.set(h.x + .5, 0, h.z + .5, calm ? -99 : U.uR.value); audio.hop(); gsap.killTweensOf(hop, 'boat'); gsap.timeline().to(hop, { boat: .9, duration: .22, ease: 'power2.out', delay: .05 * Math.hypot(h.x - world.meta.boat[0], h.z - world.meta.boat[2]) * .9 }).to(hop, { boat: 0, duration: .5, ease: 'bounce.out' }); };
  const hover = e => { if (tool === 'look' || e.pointerType !== 'mouse' || busy) { props.aim(null); return; } const a = aimAt(e); props.aim(a?.c, tool, MATS[mat]); };
  function setTool(t) { tool = t; document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t)); $('mats').classList.toggle('hide', t !== 'place'); $('gl').style.cursor = t === 'look' ? '' : 'crosshair'; props.aim(null); $('hint').textContent = { look: '拖动旋转，滚轮缩放，点一下小岛会跳', place: '点方块表面往上堆，拖动仍可旋转', remove: '点方块把它挖掉，拖动仍可旋转' }[t]; $('hint').style.opacity = 1; size(); }
  function setMat(m) { mat = m; document.querySelectorAll('[data-mat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mat === m)); props.aim(null); }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .07, rotateSpeed: .65, zoomSpeed: .9, panSpeed: .7 });
  const g2w = p => V(p[0] - W, p[1], p[2] - W), VIEWS = { all: () => [V(91, 80, 91), V(0, 11.6, 0), 20], pier: () => { const p = g2w(world.meta.pier), m = world.meta.mir; return [p.clone().add(m ? V(17, 8.5, 12) : V(12, 8.5, 17)), p.clone().add(V(m ? -1 : .6, .8, m ? .6 : -1)), 32]; }, peak: () => { const p = g2w(world.meta.peak); return [p.clone().add(world.meta.mir ? V(-7, 30, -17) : V(-17, 30, -7)), V(1, 6, 1), 42]; } };
  let camTw, pan = .13; const fit = () => Math.max(1, 1.02 / camera.aspect, 1 + Math.max(0, pan - .2) * 1.3), lim = () => { ctl.minDistance = 9; ctl.maxDistance = 170 * fit(); ctl.maxPolarAngle = PI * .495; ctl.enabled = true; };
  const place = v => { const [p, t, f] = VIEWS[v](); p.sub(t).multiplyScalar(v === 'all' ? fit() : camera.aspect < 1 ? 1.3 : 1).add(t); return [p, t, f]; };
  function goView(v, dur = 2.2) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0; const [p1, t1, f1] = place(v), p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, o = { k: 0 };
    const s0 = new THREE.Spherical().setFromVector3(p0.clone().sub(t0)), s1 = new THREE.Spherical().setFromVector3(p1.clone().sub(t1)), da = Math.atan2(Math.sin(s1.theta - s0.theta), Math.cos(s1.theta - s0.theta)), q = V(); // 绕着沙盘转过去，不会穿过岛
    const run = () => { const k = o.k; q.setFromSphericalCoords(s0.radius + (s1.radius - s0.radius) * k, s0.phi + (s1.phi - s0.phi) * k, s0.theta + da * k); ctl.target.lerpVectors(t0, t1, k); camera.position.copy(ctl.target).add(q); camera.fov = f0 + (f1 - f0) * k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { o.k = 1; run(); lim(); } }); if (!dur) { camTw.progress(1); o.k = 1; run(); lim(); }
  }
  const grab = () => { if (tool === 'look') $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); lim(); } };
  let dn = null; const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = e.isPrimary && !e.button ? [e.clientX, e.clientY] : null; grab(); }); cv.addEventListener('wheel', grab, { passive: true }); cv.addEventListener('pointercancel', () => { dn = null; }); cv.addEventListener('pointerleave', () => props.aim(null)); cv.addEventListener('pointermove', e => { if (!dn) hover(e); else if (Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 6) props.aim(null); });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { audio.start(); tool === 'look' ? nudge(e) : act(e); } dn = null; });

  // ---------- 面板 ----------
  const on = (s, f) => document.querySelectorAll(s).forEach(b => b.onclick = () => { audio.start(); audio.click(); f(b); }); on('[data-mode]', b => setMode(b.dataset.mode)); on('[data-view]', b => goView(b.dataset.view)); on('[data-tool]', b => setTool(b.dataset.tool)); on('[data-mat]', b => setMat(b.dataset.mat)); on('#rand', () => randomize()); on('#reset', reset); $('undo').onclick = () => { audio.start(); back(); };
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (!e.key) return; const q = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && q === 'z') { e.preventDefault(); back(); return; } if (e.metaKey || e.ctrlKey || e.altKey || e.key.length > 1) return; const k = { 1: () => setMode('noon'), 2: () => setMode('dusk'), 3: () => setMode('night'), v: () => setTool('look'), b: () => setTool('place'), x: () => setTool('remove'), z: back, r: () => randomize(), a: () => goView('all'), s: () => goView('pier'), d: () => goView('peak') }[q]; k?.(); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const r = $('tools').getBoundingClientRect(), ph = $('panel').classList.contains('folded') ? 0 : h - Math.min(r.top || h, $('panel').getBoundingClientRect().top); pan = ph / Math.max(h, 1); camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); if (!camTw?.isActive() && !touched) goView(view, 0); };
  let last = performance.now(), acc = 0, nf = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value; props.update(calm ? 3 : t, dt, world.meta, hop, camera.position); if (!camTw?.isActive()) ctl.update(); { const d = camera.position.distanceTo(ctl.target); camera.near = clamp((d - 60) * .8, .8, 400); camera.far = d + 320; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); audio.update(t, env.lit); grade.uniforms.t.value = t % 10; comp.render(dt);
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } } // 连续低于约 52 帧时降低渲染分辨率
  }
  applyEnv(); addEventListener('resize', size); setMat('grass'); setTool('look'); goView('all', 0); size(); setMode(saved.mode || 'noon', 0);
  await step(92, '等最后一块落下'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '好了');
  gsap.to('#load', { opacity: 0, duration: .7, onComplete: () => $('load').remove() }); if (!calm && !window.__noAdapt && !saved.cells) { view3.reveal(U.uR.value + .3); view3.rebuild(); hop.show = 0; busy = gsap.timeline({ onComplete() { busy = null; view3.still(); } }).to(hop, { show: 1, duration: .6, ease: 'back.out(1.8)' }, 2.8).to({}, { duration: 1.4 }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  window.claude?.hot?.snapshot(() => ({ mode, seed, cells: Array.from(world.c) }));
  window.__vox = { goView, setMode, setTool, setMat, randomize, reset, back, world, view3, props, camera, ctl, renderer, scene, U, env, applyEnv, frame, gsap, hop, undo, T, idx, settleBusy, get view() { return view; }, get mode() { return mode; }, get tool() { return tool; }, get mat() { return mat; }, get seed() { return seed; }, get busy() { return !!busy; }, get tl() { return busy; }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
