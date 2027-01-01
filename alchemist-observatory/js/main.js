import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { U, textTex, clamp, edge, CORE, NL } from './core.js';
import { buildDais } from './dais.js';
import { buildArmillary } from './armillary.js';
import { buildStudy } from './study.js';
import { buildFx, F } from './fx.js';
import { buildPost } from './post.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; if (t) $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = (s, k = 1) => new THREE.Color(s).multiplyScalar(k), V = (...a) => new THREE.Vector3(...a), D = (...a) => V(...a).normalize();

// ---------- 星象氛围 ----------
const MODES = {
  nebula: { t0: C('#0d0b2a'), t1: C('#241a52'), t2: C('#6446ac'), t3: C('#c98ad8'), low: C('#0c0a26'), star: 1.1, neb: 1, aur: 0, sea: 0, sunG: 0, d1: C('#9a5cff', 1.15), d2: C('#ffc25e', 1.1), dust: 1, dir: D(-.52, .72, .46), key: C('#a9a4ff'), keyI: 1.35, hs: C('#6f66c8'), hg: C('#3a2a52'), hI: 1.25, fil: C('#8a74e0', .8), eg: C('#150f2c'), coK: 1, lamp: 1, glow: 1, exp: 1.12, bloom: .5 },
  aurora: { t0: C('#050d26'), t1: C('#0d2848'), t2: C('#2c5288'), t3: C('#6f9ab8'), low: C('#06121f'), star: 1.3, neb: .42, aur: 1, sea: 0, sunG: 0, d1: C('#4fd8b8', .95), d2: C('#b58cff', 1.15), dust: .9, dir: D(-.30, .84, -.10), key: C('#a9dcd8'), keyI: 1.15, hs: C('#5f9db4'), hg: C('#3a3458'), hI: 1.3, fil: C('#7f9cc8', .9), eg: C('#0c1526'), coK: 1, lamp: 1, glow: 1.15, exp: 1.14, bloom: .5 },
  dawn: { t0: C('#3a4a94'), t1: C('#8a74b4'), t2: C('#eaa49c'), t3: C('#ffae62'), low: C('#6a5590'), star: .28, neb: .30, aur: 0, sea: 1, sunG: 1, d1: C('#c98cff', .75), d2: C('#ffcf7a', 1.15), dust: .8, dir: D(.74, .30, -.34), key: C('#ffc890'), keyI: 3.3, hs: C('#b3a4dc'), hg: C('#6c5068'), hI: 1.6, fil: C('#c08cc8', .7), eg: C('#3a2c50'), coK: .8, lamp: .7, glow: .75, exp: 1.0, bloom: .34 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(MODES.nebula);

async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor('#0e0b2a', 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 320);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -12, near: 2, far: 70 }); sun.shadow.normalBias = .03; sun.shadow.bias = -.0005; sun.shadow.autoUpdate = false; sun.target.position.set(0, 1, 0); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);

  await step(12, '铺好刻着星轨的石砖'); const dais = buildDais(scene, low);
  await step(38, '给星象仪上发条'); const arm = buildArmillary(scene, low);
  await step(58, '把书一本本放回架上'); const study = buildStudy(scene, low);
  await step(80, '洒一把星尘'); const fx = buildFx(scene, low, study);
  const { comp, bloom, grade } = buildPost(renderer, scene, camera, low);

  // ---------- 状态 ----------
  let mode = 'nebula', spd = saved.spd ?? 50, view = 'all', envTw, muted = false, touched = false, shadowDirty = true, spin = 2.2, surgeTl = null, flipTw = null, nextFlip = 4, nextStar = 6, nextOwl = 5;
  const E = { sp: 1, boost: 0, core: 1, ru: .55, pot: 0 }, MAXB = 9, LC = U.uLc.value, LP = U.uLp.value, setV = (v, c, k) => v.set(c.r * k, c.g * k, c.b * k), rate = v => Math.pow(v / 50, 1.6);
  const wp = (o, x, y, z) => V(x, y, z).applyMatrix4(o); // 固定灯位：药水架两盏、工作台、烛火四处
  const LAMPS = [[study.home, 3.2, C('#ffb25a', 1.5), 'ru'], [study.rp.clone().add(V(.5, .5, .35)), 2.8, C('#2fe89a', 1.5), 'pot'], [study.rp.clone().add(V(.25, -.5, .6)), 2.6, C('#4a7dff', 1.7), 'pot'], [study.bench, 2.8, C('#ffa04a', 2.0)], [V(-5.6, .8, 5.1), 3.2, C('#ff9a42', 1.9)], [V(6.05, .8, 3.0), 3.0, C('#ff9a42', 1.7)], [V(-.3, 4.9, -6.4), 3.6, C('#ffa04a', 1.8)], [V(1.75, .7, 6.5), 2.6, C('#ff9a42', 1.5)], [V(5.0, 3.6, -5.0), 3.4, C('#ffa04a', 1.5)]]; LAMPS.slice(0, NL).forEach(([p, r], i) => LP[i].set(p.x, p.y, p.z, r));
  const lights = t => { const fl = calm ? 1 : .94 + .04 * Math.sin(t * 2.3) + .02 * Math.sin(t * 7.1), k = E.core * fl; setV(U.uCoC.value, C('#ffa448'), 10.5 * env.coK * k); arm.cu.uK.value = .74 * (.55 + .45 * k); fx.hk.value = k * (.55 + .45 * env.coK); LAMPS.forEach(([, , c, s], i) => { const q = s === 'ru' ? E.ru * 1.5 : s === 'pot' ? env.glow * (.9 + .1 * Math.sin(t * 1.3 + i)) * (1 + 1.5 * E.pot) : env.lamp * (calm ? 1 : .88 + .08 * Math.sin(t * 9 + i * 2) + .06 * Math.sin(t * 5.3 + i)); setV(LC[i], c, q); }); F.uRu.value = E.ru; study.liqU.uP.value = E.pot; };
  const applyEnv = () => {
    for (const [u, k] of [['uT0', 't0'], ['uT1', 't1'], ['uT2', 't2'], ['uT3', 't3'], ['uLow', 'low'], ['uD1', 'd1'], ['uD2', 'd2']]) F[u].value.copy(env[k]); F.uStar.value = env.star; F.uNeb.value = env.neb; F.uAur.value = env.aur; F.uSea.value = env.sea; F.uSunG.value = env.sunG; F.uDust.value = env.dust; U.uGlow.value = env.glow; U.uSunD.value.copy(env.dir); setV(U.uSunC.value, env.key, env.keyI * .40); setV(U.uFil.value, env.fil, 1); U.uEH.value.copy(env.t2).lerp(env.t3, .35).multiplyScalar(.8); U.uET.value.copy(env.t1); U.uEG.value.copy(env.eg);
    sun.color.copy(env.key); sun.intensity = env.keyI; sun.position.copy(env.dir).multiplyScalar(34).add(sun.target.position); hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; renderer.toneMappingExposure = env.exp; bloom.strength = env.bloom; shadowDirty = true; lights(U.uR.value);
  };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.2, duration: .6 }); };
  const slerp = (a, b, t, o) => o.copy(a).lerp(b, t).setY(Math.max(o.y, .12)).normalize();
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); const A = copy(env), Z = MODES[m], o = { t: 0 }, far = A.dir.distanceTo(Z.dir) > .02; envTw?.kill();
    const run = () => { const t = o.t; for (const k in Z) { if (k === 'dir') slerp(A.dir, Z.dir, clamp((t - .35) / .3), env.dir); else if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], t); else env[k] = A[k] + (Z[k] - A[k]) * t; } if (far) env.keyI *= clamp(Math.abs(t - .5) * 6 - .9); applyEnv(); }; // 换方向时先把主光压暗，影子不会横扫
    envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate: run }); if (!dur) { envTw.progress(1); o.t = 1; run(); }
  }

  // ---------- 星象仪：加速与星光迸发 ----------
  function surge() {
    audio.surge(); say('群星加速'); surgeTl?.kill(); F.uBt.value = 0; const k = calm ? 1.5 : MAXB;
    surgeTl = gsap.timeline({ onComplete: () => { surgeTl = null; } }).to(E, { boost: k, duration: .9, ease: 'power2.out' }, 0).to(E, { boost: 0, duration: 4.4, ease: 'power2.inOut' }, 1.5).to(E, { core: 2.3, duration: .22, ease: 'power2.out' }, 0).to(E, { core: 1, duration: 3.2, ease: 'power2.out' }, .35).to(F.uBk, { value: 1, duration: .5 }, .1).to(F.uBk, { value: 0, duration: 3.5 }, 1.6);
  }
  const turn = () => { if (flipTw?.isActive()) return; const o = { k: 0 }; flipTw = gsap.to(o, { k: 1, duration: calm ? .01 : 1.5, ease: 'sine.inOut', onUpdate: () => study.flip(1 - o.k), onComplete: () => study.flip(0) }); };
  const star = () => { const a = camera.getWorldDirection(V()), r = V(-a.z, 0, a.x).normalize(), s = Math.random() < .5 ? -1 : 1, y = Math.max(a.y, -.1) + .25 + Math.random() * .12; F.uMa.value.set(a.x, 0, a.z).normalize().addScaledVector(r, -s * (.25 + Math.random() * .2)).setY(y + .12); F.uMb.value.set(a.x, 0, a.z).normalize().addScaledVector(r, s * .35).setY(y - .14); F.uMt.value = 0; };
  const glowPot = () => { gsap.killTweensOf(E, 'pot'); gsap.timeline().to(E, { pot: 1, duration: .3 }).to(E, { pot: 0, duration: 2.6, ease: 'sine.in' }, .9); }, openBook = () => { turn(); gsap.killTweensOf(E, 'ru'); gsap.timeline().to(E, { ru: 1.7, duration: .4 }).to(E, { ru: .55, duration: 2.8, ease: 'sine.inOut' }, 1.2); }, hoot = () => { const h = study.head.rotation; gsap.killTweensOf(h); gsap.timeline().to(h, { y: 1.5, duration: .5, ease: 'power2.inOut' }).to(h, { z: .35, duration: .3 }, .7).to(h, { y: 0, z: 0, duration: .7, ease: 'power2.inOut' }, 1.8); };

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const VIEWS = { all: [V(5.8, 8.2, 32), V(0, -.35, 0), 32, 5, 80, .72], orb: [V(3.6, 5.6, 8.6), V(0, 3.45, 0), 42, 3.4, 60, .60], potion: [V(-2.7, 2.5, .15), V(-6.0, 1.75, -3.9), 48, 1.4, 60, .55], scope: [V(.9, 2.5, 7.9), V(4.9, 2.55, 2.7), 50, 1.6, 60, .60] };
  let camTw, pan = .13; const P = V(), T = V(); const fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, .92), 1 + Math.max(0, pan - .16) * 1.1);
  const place = v => { P.copy(VIEWS[v][0]); T.copy(VIEWS[v][1]); P.sub(T).multiplyScalar(v === 'all' ? fit() : v === 'orb' && camera.aspect < 1 ? 1.3 : 1).add(T); };
  const settle = v => { const [, , , mn, mx, pol] = VIEWS[v]; ctl.minDistance = mn; ctl.maxDistance = Math.max(mx, 55 * fit()); ctl.maxPolarAngle = Math.PI * pol; ctl.enabled = true; };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0; place(v);
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, f1 = camera.aspect < 1 && v !== 'all' ? Math.min(VIEWS[v][2] + 16, 82) : VIEWS[v][2], o = { k: 0 }, p1 = P.clone(), t1 = T.clone();
    const run = () => { const k = o.k; camera.position.lerpVectors(p0, p1, k); if (dur) camera.position.y += Math.sin(k * Math.PI) * 2.2; ctl.target.lerpVectors(t0, t1, k); camera.fov = f0 + (f1 - f0) * k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { o.k = 1; run(); settle(v); } }); if (!dur) { camTw.progress(1); o.k = 1; run(); settle(v); }
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); settle(view); } };

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(), hits = [arm.hit, ...study.hits];
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); return r[0]?.object.userData.kind || null; };
  const ACT = { core: surge, book() { audio.page(); openBook(); }, potion() { audio.potion(); glowPot(); }, scope() { audio.star(); star(); }, owl() { audio.owl(); hoot(); } }, poke = k => { audio.start(); ACT[k]?.(); };
  let dn = null; const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const k = at(e); if (k) poke(k); } dn = null; }); cv.addEventListener('pointercancel', () => { dn = null; }); cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); audio.click(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); }); $('surge').onclick = () => poke('core');
  const paint = () => { const r = rate(spd); $('spv').textContent = spd <= 0 ? '静止' : r.toFixed(1) + ' 倍'; $('sp').style.setProperty('--p', spd + '%'); gsap.to(E, { sp: r, duration: .8, overwrite: 'auto' }); }; $('sp').value = spd; $('sp').oninput = e => { spd = +e.target.value; audio.start(); paint(); }; paint();
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey || !e.key || e.key.length > 1) return; const i = '123'.indexOf(e.key), q = e.key.toLowerCase(), k = 'asdf'.indexOf(q); if (i >= 0) setMode(['nebula', 'aurora', 'dawn'][i]); else if (k >= 0) goView(['all', 'orb', 'potion', 'scope'][k]); else if (q === 'e') poke('core'); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; pan = ph / Math.max(h, 1); camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); U.uPx.value = dpr * h / 2; if (!camTw?.isActive() && !touched) goView(view, 0); };
  let last = performance.now(), acc = 0, nf = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value, w = E.sp * (1 + E.boost) + E.boost * .35; spin += dt * w; U.uOrb.value += dt * (E.sp * (1 + E.boost * .45) + E.boost * .2); arm.spin(spin); if (F.uBt.value < 9) F.uBt.value += dt; if (F.uMt.value < 9) F.uMt.value += dt; fx.burst.visible = fx.wave.visible = F.uBt.value < 4.4;
    { const b = study.bookG; b.position.y = study.home.y + (calm ? 0 : Math.sin(t * .9) * .13); b.rotation.set(.34 + Math.sin(t * .6) * .03, .12 + Math.sin(t * .37) * .10, Math.sin(t * .7) * .035); F.uBoP.value.copy(b.position); LP[0].set(b.position.x, b.position.y + .45, b.position.z + .1, 3.2); }
    if (!calm && !document.hidden) { if (t > nextFlip) { turn(); nextFlip = t + 6 + Math.random() * 6; } if (t > nextStar) { star(); nextStar = t + 7 + Math.random() * 9; } if (t > nextOwl) { if (!gsap.isTweening(study.head.rotation)) gsap.to(study.head.rotation, { y: (Math.random() - .5) * 1.8, duration: .5, ease: 'power2.inOut' }); nextOwl = t + 3 + Math.random() * 5; } }
    lights(t); if (!camTw?.isActive()) ctl.update(); { const p = camera.position, r = Math.hypot(p.x, p.z), a = r < 1e-4 ? 0 : Math.atan2(p.z, p.x); if (r < edge(a) && p.y < .35 && p.y > -4) { p.y = .35; camera.lookAt(ctl.target); } } camera.updateMatrixWorld(); audio.update(t, w);
    if (shadowDirty) { sun.shadow.needsUpdate = true; shadowDirty = false; } grade.uniforms.t.value = t % 10; comp.render(dt);
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } } // 连续低于约 52 帧时降低渲染分辨率
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'nebula') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(92, '点上蜡烛'); renderer.compile(scene, camera); frame(performance.now()); for (const t of textTex) t.userData.redraw();
  await step(100, '门开了'); gsap.to('#load', { opacity: 0, duration: 1.1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view && !window.__noAdapt) { const o = { k: 1 }; place('all'); const p = P.clone(), t = T.clone(); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { camera.position.copy(p).sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .8).multiplyScalar(1 - o.k * .34).add(t); ctl.target.copy(t).y += o.k * 2; camera.lookAt(ctl.target); }, onComplete: () => settle('all') }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  window.claude?.hot?.snapshot(() => ({ mode, spd, view }));
  window.__alch = { goView, setMode, surge, star, turn, poke, arm, study, fx, dais, E, hits, camera, ctl, renderer, scene, U, F, env, MODES, applyEnv, lights, frame, gsap, size, set(v) { spd = v; $('sp').value = v; paint(); E.sp = rate(v); }, spinTo(v) { spin = v; }, get spin() { return spin; }, get view() { return view; }, get mode() { return mode; }, get surging() { return !!surgeTl; }, get tl() { return surgeTl; }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
