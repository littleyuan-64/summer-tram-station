import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { U, DOME, clamp, smooth } from './core.js';
import { buildReef } from './reef.js';
import { buildStation } from './station.js';
import { buildSub, beam, LAMP, AIM } from './sub.js';
import { buildWater, buildJelly, buildFish, halos, L } from './life.js';
import { buildPost, pickBuffer } from './post.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; if (t) $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a), H = (r, g, b) => new THREE.Color(r, g, b);

// ---------- 三个深度：阳光逐层消失，灯光与生物荧光接管 ----------
const MODES = {
  sun: { wt: C('#6fe3e6'), wh: C('#1f9fb4'), wd: C('#07445f'), ws: .85, sunC: C('#eafcff'), sunI: 3.3, hs: C('#8fe6ea'), hg: C('#4f95a0'), hI: 1.25, cau: 1, fog: .0135, bio: .10, warm: .75, ray: 1, snow: .45, sil: .8, beam: .30, jl: .15, exp: .92, bloom: .20 },
  dusk: { wt: C('#2ba3b8'), wh: C('#125a8c'), wd: C('#06123c'), ws: .34, sunC: C('#7fd0ee'), sunI: 1.35, hs: C('#3f9cc4'), hg: C('#2a4f8c'), hI: .95, cau: .85, fog: .0165, bio: .62, warm: 1.15, ray: .62, snow: .8, sil: 1, beam: .75, jl: .9, exp: 1.05, bloom: .38 },
  deep: { wt: C('#083a52'), wh: C('#07264a'), wd: C('#020a22'), ws: .02, sunC: C('#3f7fb8'), sunI: .34, hs: C('#164468'), hg: C('#14305c'), hI: .85, cau: .35, fog: .0190, bio: 1.35, warm: 1.35, ray: 0, snow: 1.1, sil: .7, beam: 1.35, jl: 1.7, exp: 1.15, bloom: .50 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v])), env = copy(MODES.dusk);

async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5), refK = low ? .4 : .55; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor('#0a2a4a', 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 220); scene.fog = new THREE.FogExp2('#0e3f78', .0165); // 雾的参数来源；着色器用同一公式，但颜色随视线方向变化
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 5, far: 60 }); sun.shadow.normalBias = .05; sun.shadow.bias = -.0006; sun.shadow.autoUpdate = false; const SD = V(.30, 1, .22).normalize(); sun.position.copy(SD).multiplyScalar(32); U.uSunD.value.copy(SD); scene.add(sun); const hemi = new THREE.HemisphereLight(); scene.add(hemi); sun.layers.enable(1); hemi.layers.enable(1);

  await step(12, '正在下潜'); buildWater(scene, low);
  await step(30, '抵达礁盘'); buildReef(scene, low);
  await step(58, '观测站亮灯'); const st = buildStation(scene);
  await step(74, '潜水器出坞'); const sub = buildSub(scene), jel = buildJelly(scene, low), fish = buildFish(scene, low);
  const fb = beam(17, .24, 1); fb.position.set(.80, 0, 0); st.flood.add(fb); const hk = { value: 1 }, lk = { value: 1 }; const wh = halos([{ p: [0, 4.5, 0], c: '#ffb060', s: .75 }, { p: [Math.sin(-.32) * 5.95, 2.0, Math.cos(-.32) * 5.95], c: '#ffb868', s: .32 }], hk), sh = halos([-.42, 0, .42].map(z => ({ p: [1.32, -.52, z], c: '#d8f6ff', s: .30 })), lk); scene.add(wh); sub.G.add(sh);
  const { comp, bloom, grade } = buildPost(renderer, scene, camera, low);
  // 玻璃折射用的场景快照：只拍第 1 层（不透明物体），并裁剪到穹顶所在的屏幕区域
  const RT = new THREE.WebGLRenderTarget(4, 4, { type: pickBuffer(renderer, 0).type, samples: 0 }); st.glassU.uScr.value = RT.texture; const rc = new THREE.PerspectiveCamera(), v3 = V(), bx = new THREE.Vector4();
  const snapshot = () => { const c = v3.set(0, DOME.y, 0).applyMatrix4(camera.matrixWorldInverse), d = -c.z, R = DOME.R * 1.2, W = RT.width, Hh = RT.height; let x0 = 0, y0 = 0, x1 = W, y1 = Hh; if (d < -R) return false; if (d > R * 1.3) { const e = camera.projectionMatrix.elements, k = 1 / (d - R * .35), px = c.x * e[0] / d - e[8], py = c.y * e[5] / d - e[9], rx = R * e[0] * k + .1, ry = R * e[5] * k + .1; x0 = Math.max(0, Math.floor((px - rx + 1) / 2 * W)); x1 = Math.min(W, Math.ceil((px + rx + 1) / 2 * W)); y0 = Math.max(0, Math.floor((py - ry + 1) / 2 * Hh)); y1 = Math.min(Hh, Math.ceil((py + ry + 1) / 2 * Hh)); if (x1 <= x0 || y1 <= y0) return false; }
    rc.copy(camera, false); rc.layers.set(1); rc.matrixAutoUpdate = rc.matrixWorldAutoUpdate = false; rc.matrixWorld.copy(camera.matrixWorld); rc.matrixWorldInverse.copy(camera.matrixWorldInverse); RT.scissorTest = true; RT.scissor.set(x0, y0, x1 - x0, y1 - y0); const nu = sun.shadow.needsUpdate; sun.shadow.needsUpdate = false; renderer.setRenderTarget(RT); renderer.clear(); renderer.render(scene, rc); renderer.setRenderTarget(null); sun.shadow.needsUpdate = nu; return true; };

  // ---------- 状态 ----------
  let mode = 'dusk', flow = saved.flow ?? .4, view = 'all', envTw, muted = false, touched = false, shadowDirty = true, ping = 1;
  const S = { lamp: saved.lamp === false ? 0 : 1, lampOn: saved.lamp !== false, warm: 1, warmOn: true, pt: -1, near: 0 };
  U.uLp.value[0].set(0, 4.4, 0, 8.5); U.uLp.value[1].set(0, 2.0, 0, 13); U.uLp.value[5].set(Math.sin(-.32) * 6.4, 2.2, Math.cos(-.32) * 6.4, 4.5);
  U.uLp.value[6].set(-2, -10.5, 7, 17); const cc = C('#5fd0ff');
  const wc = C('#ffab66'), setV = (v, c, k) => v.set(c.r * k, c.g * k, c.b * k);
  const lights = () => { const w = env.warm * S.warm; U.uWarm.value = w; setV(U.uLc.value[0], wc, w * 1.4); setV(U.uLc.value[1], wc, w * .38); setV(U.uLc.value[5], wc, w * .85); setV(U.uLc.value[6], cc, .25 + env.bio * .75); hk.value = w * .8; const b = (.35 + .65 * env.beam) * S.lamp; U.uSc.value[0].set(3.6 * b, 4.3 * b, 4.5 * b); sub.beam.material.uniforms.uI.value = env.beam * S.lamp * .42; sub.lens.color.setScalar(.12 + 2.6 * S.lamp); lk.value = S.lamp * (.3 + .6 * env.beam); const f = .25 + .75 * env.beam; U.uSc.value[1].set(2.3 * f, 2.9 * f, 3.1 * f); fb.material.uniforms.uI.value = env.beam * .42; st.flood.userData.lens.material.color.setScalar(.6 + 1.8 * env.beam); };
  const applyEnv = () => {
    U.uWT.value.copy(env.wt); U.uWH.value.copy(env.wh); U.uWD.value.copy(env.wd); U.uWS.value = env.ws; sun.color.copy(env.sunC); sun.intensity = env.sunI; U.uSunC.value.copy(env.sunC).multiplyScalar(env.sunI * .33); hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; U.uCau.value = env.cau; U.uFog.value = scene.fog.density = env.fog / fit(); scene.fog.color.copy(env.wh); U.uBio.value = env.bio; L.uRay.value = env.ray; L.uSnow.value = env.snow; L.uSil.value = env.sil; renderer.toneMappingExposure = env.exp; bloom.strength = env.bloom; lights();
  };
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill();
    const run = () => { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); }; envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate: run }); if (!dur) { envTw.progress(1); o.t = 1; run(); }
  }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const SH = V(8.0, 4.5, 5.6), VIEWS = { all: [V(-14.5, 8.6, 33.5), V(.3, .1, .2), 35, 5, 70, .62], in: [V(1.75, 3.55, 2.05), V(-.25, 2.45, -.35), 64, .6, 2.95, .56], sub: [V(4.4, 5.2, 13.6), V(6.9, 3.9, 5.6), 38, 2.6, 40, .62], jelly: [V(-15.8, 7.4, 13.2), V(-7.4, 7.0, 2.6), 42, 2.5, 45, .70] };
  let camTw; const P = V(), T = V(); function fit() { return Math.max(1, Math.pow(1.5 / camera.aspect, .82)); }
  const place = v => { P.copy(VIEWS[v][0]); T.copy(VIEWS[v][1]); const k = v === 'all' ? fit() * (camera.aspect >= 1 && innerWidth < 1280 ? 1.05 : 1) : v === 'in' ? 1 : camera.aspect < 1 ? 1.35 : 1; P.sub(T).multiplyScalar(k).add(T); };
  const settle = v => { const [, , , mn, mx, pol] = VIEWS[v]; ctl.minDistance = mn; ctl.maxDistance = v === 'in' ? mx : Math.max(mx, 56 * fit()); ctl.maxPolarAngle = Math.PI * pol; ctl.enablePan = v !== 'in'; ctl.rotateSpeed = v === 'in' ? .45 : .6; ctl.enabled = true; };
  function goView(v, dur = 3) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, f = VIEWS[v][2], f1 = camera.aspect < 1 && v !== 'all' ? Math.min(f + 14, 80) : f, o = { k: 0 }; place(v); const P1 = P.clone(), T1 = T.clone();
    const run = () => { const k = o.k; camera.position.lerpVectors(p0, P1, k); if (dur) camera.position.y += Math.sin(k * Math.PI) * 1.4; ctl.target.lerpVectors(t0, T1, k); camera.fov = f0 + (f1 - f0) * k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { o.k = 1; run(); settle(v); } }); if (!dur) { camTw.progress(1); o.k = 1; run(); settle(v); }
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive() && view !== 'in') { camTw.kill(); settle(view); } };

  // ---------- 互动 ----------
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.8, duration: .6 }); };
  function toggleLamp() { audio.start(); S.lampOn = !S.lampOn; audio.click(S.lampOn); say(S.lampOn ? '探照灯已打开' : '探照灯已关闭'); paint(); gsap.killTweensOf(S, 'lamp'); if (S.lampOn && !calm) gsap.to(S, { keyframes: [{ lamp: .7, duration: .06 }, { lamp: .1, duration: .09 }, { lamp: 1, duration: .5, ease: 'power2.out' }], onUpdate: lights }); else gsap.to(S, { lamp: S.lampOn ? 1 : 0, duration: .45, ease: 'power2.out', onUpdate: lights }); }
  function sendPing() { audio.ping(); say('声呐脉冲发出，珊瑚有回应'); U.uPing.value.set(0, 7.4, 0, .5); gsap.killTweensOf(U.uPing.value); gsap.to(U.uPing.value, { w: 28, duration: 5.2, ease: 'power1.out', onComplete() { U.uPing.value.w = -1; } }); const o = { k: 5 }; gsap.to(o, { k: 1, duration: 4, ease: 'power2.out', onUpdate() { ping = o.k; } }); }
  function poke(h) {
    audio.start(); if (h.kind === 'sub') return toggleLamp(); if (h.kind === 'jelly') { jel.S[h.i].ex = 1; for (const j of jel.S) if (j.p.distanceTo(jel.S[h.i].p) < 5) j.ex = Math.max(j.ex, .6); audio.shimmer(); return say('水母亮了起来'); } if (h.kind === 'sonar') return sendPing();
    if (h.kind === 'dome') { S.warmOn = !S.warmOn; audio.click(S.warmOn); say(S.warmOn ? '观测站开灯' : '观测站调暗灯光'); gsap.to(S, { warm: S.warmOn ? 1 : .22, duration: .9, ease: 'power2.out', overwrite: 'auto', onUpdate: lights }); }
  }
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null; const vis = (m, kind, i) => { m.visible = false; m.userData = { kind, i }; return m; }, box = (w, h, d, x, y, z, kind, par = scene) => { const m = vis(new THREE.Mesh(new THREE.BoxGeometry(w, h, d)), kind); m.position.set(x, y, z); par.add(m); return m; };
  const dm = vis(new THREE.Mesh(new THREE.SphereGeometry(DOME.R, 20, 14)), 'dome'); dm.position.y = DOME.y; scene.add(dm); const jb = jel.S.map((j, i) => { const m = vis(new THREE.Mesh(new THREE.SphereGeometry(1.25 * j.s, 12, 8)), 'jelly', i); scene.add(m); return m; }); const hits = [box(3.6, 2.9, 3, 0, 0, 0, 'sub', sub.G), box(2.2, 1.3, 2.2, 0, DOME.y + DOME.R + .8, 0, 'sonar'), dm, ...jb];
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) if (view !== 'in' || h !== dm) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); return r[0]?.object.userData; };
  const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const h = at(e); if (h) poke(h); } dn = null; }); cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); });
  function paint() { $('flowv').textContent = flow < .02 ? '静止' : (flow * 2.5).toFixed(1) + ' 倍'; $('flow').style.setProperty('--p', flow * 100 + '%'); $('lampt').textContent = S.lampOn ? '关探照灯' : '开探照灯'; $('lamp').setAttribute('aria-pressed', S.lampOn); }
  $('flow').value = flow; $('flow').oninput = e => { flow = +e.target.value; audio.start(); paint(); }; paint(); $('lamp').onclick = toggleLamp;
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'f' || e.key === 'F') toggleLamp(); const i = '1234'.indexOf(e.key); if (e.key && i >= 0) goView(['in', 'sub', 'jelly', 'all'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; applyEnv(); const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .40), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); RT.setSize(Math.max(4, Math.round(w * dpr * refK)), Math.max(4, Math.round(h * dpr * refK))); st.glassU.uRes.value.set(w * dpr, h * dpr); U.uPx.value = dpr * h / 2; if (!camTw?.isActive() && !touched) goView(view, 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0; const wp = V(), wd = V();
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; U.uR.value += dt; const t = U.uR.value; U.uT.value += dt * flow * 2.5; U.uAmp.value += ((.45 + flow * 1.25) - U.uAmp.value) * Math.min(1, dt * 2); const k = calm ? .3 : 1;
    st.sonar.rotation.y += dt * .55 * ping; st.flood.rotation.set(0, -t * .10 * k + 2.2, -.40 + .05 * Math.sin(t * .23), 'YXZ');
    const g = sub.G; g.position.set(SH.x + Math.sin(t * .21) * .45 * k, SH.y + Math.sin(t * .55) * .16 * k + Math.sin(t * .19) * .12 * k, SH.z + Math.cos(t * .17) * .35 * k); g.rotation.set(Math.sin(t * .43) * .035 * k, Math.PI - .10 + Math.sin(t * .13) * .10 * k, Math.sin(t * .37 + 1) * .03 * k - .02, 'YXZ'); for (const p of sub.pr) p.rotation.x += dt * (3 + 3 * Math.sin(t * .5) ** 2); g.updateMatrixWorld(true);
    wp.copy(LAMP).applyMatrix4(g.matrixWorld); wd.copy(AIM).transformDirection(g.matrixWorld); U.uSp.value[0].set(wp.x, wp.y, wp.z, 17); U.uSd.value[0].set(wd.x, wd.y, wd.z, Math.cos(.31)); st.flood.updateMatrixWorld(true); wp.set(.80, 0, 0).applyMatrix4(st.flood.matrixWorld); wd.set(1, 0, 0).transformDirection(st.flood.matrixWorld); U.uSp.value[1].set(wp.x, wp.y, wp.z, 19); U.uSd.value[1].set(wd.x, wd.y, wd.z, Math.cos(.25));
    jel.update(t, dt, flow, calm); jel.S.forEach((j, i) => { jb[i].position.copy(j.p); jb[i].updateMatrixWorld(); if (i < 3) { U.uLp.value[2 + i].set(j.p.x, j.p.y - .3, j.p.z, 5.5 * j.s + 2.5); setV(U.uLc.value[2 + i], j.col, env.jl * (.42 + .12 * Math.sin(j.ph) + j.ex * .9)); } }); fish.update(t);
    if (!camTw?.isActive()) ctl.update(); if (view === 'in' && !camTw?.isActive()) { wp.copy(camera.position).setY(camera.position.y - DOME.y); const r = wp.length(); if (r > 3.55) { wp.multiplyScalar(3.55 / r); camera.position.set(wp.x, wp.y + DOME.y, wp.z); } camera.position.y = Math.max(camera.position.y, DOME.f + .5); } camera.updateMatrixWorld(); audio.update(t, flow);
    if (shadowDirty || ++fc % 3 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } snapshot(); grade.uniforms.t.value = t % 10; comp.render(dt);
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && (dpr > .75 || refK > .3)) { dpr = Math.max(.75, dpr * .86); refK = Math.max(.3, refK * .85); size(); } acc = nf = 0; } } // 连续低于约 52 帧时降低渲染与折射分辨率
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'dusk') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(94, '舱压平衡'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '欢迎回到海底'); gsap.to('#load', { opacity: 0, duration: 1.1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view && !window.__noAdapt) { const o = { k: 1 }; place('all'); const p = P.clone(), t = T.clone(); camTw = gsap.to(o, { k: 0, duration: 6, ease: 'power3.out', onUpdate() { camera.position.copy(p).sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .55).multiplyScalar(1 + o.k * .3).add(t); camera.position.y += o.k * 9; ctl.target.copy(t); camera.lookAt(t); }, onComplete: () => settle('all') }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  window.claude?.hot?.snapshot(() => ({ mode, flow, view, lamp: S.lampOn }));
  window.__sea = { goView, setMode, poke, toggleLamp, S, st, sub, jel, hits, camera, ctl, renderer, RT, scene, U, env, applyEnv, lights, frame, gsap, set(v) { flow = v; paint(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
