import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, SAFE, safeShader, textTex, clamp, glows } from './core.js';
import { S, swell, buildSky, buildFar, buildSea } from './sea.js';
import { buildCoast, buildPlants } from './coast.js';
import { track, trackY } from './track.js';
import { buildTrain, LIVERY } from './train.js';
import { buildCrossing } from './crossing.js';
import { buildFX, K } from './fx.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a);

// ---------- 三种光影时间 ----------
const noon = {
  sun: V(-.50, .62, .52), glit: V(-.30, .42, -.86), glitK: .5, sunK: .3, sunC: C('#fff2d6'), sunI: 2.35, hs: C('#cfe4f6'), hg: C('#d8cdb8'), hI: 1.9, top: C('#4b9ad6'), mid: C('#93cbe9'), hor: C('#e3f1f2'), halo: C('#fff3cf'), cLit: C('#fffdf8'), cMid: C('#e2ebf3'), cSh: C('#a9c1d8'),
  deep: C('#2a79b2'), shal: C('#79c9cf'), seaH: C('#a5cfe2'), isle: C('#6f9db4'), snow: C('#fdfeff'), fog: C('#dbebf0'), ink: C('#4a4040'), rim: C('#fff4dc'), haze: 0, cloudA: .95, fogN: 70, fogF: 460, mist: 0, mote: .35, gullY: 1, lamp: 0, bloom: .2, warm: .35,
};
const MODES = { noon,
  mist: { ...noon, sun: V(-.72, .34, -.42), glit: V(-.52, .20, -.83), glitK: .42, sunK: 1, sunC: C('#ffdcc0'), sunI: 1.5, hs: C('#d4deee'), hg: C('#cfc4bd'), hI: 2.15, top: C('#9fbfd8'), mid: C('#cfdce4'), hor: C('#f7e6d8'), halo: C('#ffd9b4'), cLit: C('#fff3e8'), cMid: C('#ecdedd'), cSh: C('#bfc4d4'), deep: C('#6f9fb8'), shal: C('#a9d0d0'), seaH: C('#e6dfd8'), isle: C('#93a9ba'), snow: C('#fff1ea'), fog: C('#ecdfd8'), ink: C('#5a5054'), rim: C('#ffe6d2'), haze: 1, cloudA: .5, fogN: 26, fogF: 170, mist: 1, mote: .2, gullY: .34, lamp: .75, bloom: .3, warm: .3 },
  dusk: { ...noon, sun: V(-.24, .2, -.93), glit: V(-.05, .125, -.99), glitK: 1.1, sunK: 1, sunC: C('#ff9c5c'), sunI: 2.7, hs: C('#c9b4dc'), hg: C('#e0a088'), hI: 1.95, top: C('#7183b8'), mid: C('#e2a4a0'), hor: C('#ffc890'), halo: C('#ffb060'), cLit: C('#ffd0a0'), cMid: C('#f09a8c'), cSh: C('#8f70a8'), deep: C('#b0647a'), shal: C('#f2ab84'), seaH: C('#ffb884'), isle: C('#7c6088'), snow: C('#ffcfb8'), fog: C('#f3b795'), ink: C('#43303f'), rim: C('#ffb884'), cloudA: 1, fogN: 60, fogF: 380, mote: .6, gullY: .8, lamp: 1, bloom: .32, warm: .6 },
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
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#dbebf0', 70, 460); const camera = new THREE.PerspectiveCamera(38, 1, .15, 2400);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -27, right: 24, top: 17, bottom: -17, near: 5, far: 120 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0005; sun.shadow.autoUpdate = false; sun.target.position.set(-3, 0, 1); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff' }), lamps = { mat: lampMat, dest: [], glass: null, bulb(g, x, y, z, r, sx = 1) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), lampMat); m.position.set(x, y, z); m.scale.x = sx; g.add(m); } };

  await step(10, '天快亮了'); const sky = buildSky(scene), far = buildFar(scene);
  await step(26, '潮水正在涨上来'); buildSea(scene, low);
  await step(40, '正在砌海堤和隧道'); buildCoast(scene, low);
  await step(56, '草丛被海风吹弯了'); buildPlants(scene, low);
  await step(72, '正在检查踏切'); const cross = buildCrossing(scene, lamps), hits = cross.hits;
  await step(84, '电车正在出库'); const train = buildTrain(scene, lamps), fx = buildFX(scene, low);
  const pl = (x, y, z, c, i, d, p = scene) => { const l = new THREE.PointLight(c, 0, d, 1.7); l.position.set(x, y, z); l.userData.i = i; p.add(l); return l; }, lights = [pl(7.4, 3, -4.1, '#ffc27a', 16, 11), pl(-3.7, 3, 5.6, '#ffc27a', 14, 10), pl(0, 2.2, 0, '#ffce90', 22, 12, train.cars[0]), pl(0, 2.2, 0, '#ffce90', 22, 12, train.cars[1])], alarmL = pl(-2.6, 2.4, 3.1, '#ff5a40', 7, 7);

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
  let mode = 'noon', wave = saved.wave ?? (calm ? .15 : .5), waveNow = wave, view = 'all', envTw, muted = false, touched = false, shadowDirty = true;
  const lampOff = C('#fff8e8'), lampOn = C('#ffe6b4').multiplyScalar(1.7);
  const applyEnv = () => {
    const d = env.sun.clone().normalize(); sun.position.copy(d).multiplyScalar(55).add(sun.target.position); sun.color.copy(env.sunC); sun.intensity = env.sunI; shadowDirty = true; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; U.uSun.value.copy(d); U.uSunC.value.copy(env.sunC);
    for (const k in S) if (env[k]?.isColor) S[k].value.copy(env[k]); S.glit.value.copy(env.glit).normalize(); S.glitK.value = env.glitK; S.sunK.value = env.sunK; S.haze.value = env.haze; S.cloudA.value = env.cloudA; scene.fog.color.copy(env.fog); scene.fog.near = env.fogN; scene.fog.far = env.fogF; U.uFogC.value.copy(env.fog); U.uFogR.value.set(env.fogN, env.fogF); U.uInk.value.copy(env.ink); U.uRim.value.copy(env.rim); U.uLamp.value = env.lamp;
    for (const k in K) K[k].value = env[k]; bloom.strength = env.bloom; grade.uniforms.warm.value = env.warm; lampMat.color.copy(lampOff).lerp(lampOn, env.lamp); for (const g of glows) g.material.opacity = g.userData.k * env.lamp * .62; for (const m of lamps.dest) m.color.setScalar(.92 + env.lamp * .35); lamps.glass.color.setRGB(.70 + env.lamp * .4, .88 - env.lamp * .06, .95 - env.lamp * .35); far.update();
  };
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
    const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill(); envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate() { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else if (Z[k]?.isVector3) env[k].lerpVectors(A[k], Z[k], o.t); else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); } }); if (!dur) envTw.progress(1);
  }

  // ---------- 列车时刻：dir=1 从隧道驶向海平线，dir=-1 从海上回来 ----------
  const tr = { s: -40, v: 0, dir: 1, fade: 1, phase: 'idle', wait: 0, t: 0, trip: 0, pend: false }, END = 236, st = cross.st; let barTw, statTxt = '';
  const bars = up => { barTw?.kill(); barTw = gsap.to(st, { up: +up, duration: up ? 2.4 : 2.8, ease: up ? 'sine.inOut' : 'power1.inOut' }); };
  function depart(quick) { // 警报先响，栏杆落下，列车再进入画面
    tr.phase = 'warn'; tr.t = 0; tr.fade = 1; st.on = 1; st.dir = tr.dir; tr.quick = quick; train.paint.color.set(tr.trip % 4 < 2 ? LIVERY.red : LIVERY.blue); tr.s = tr.dir > 0 ? (view === 'ride' ? -24 : -28) : quick ? 92 : 170; tr.v = tr.dir > 0 ? 0 : quick ? 11 : 15; setTimeout(() => tr.phase !== 'idle' && bars(false), 700);
  }
  function ring() { // 踏切警报按钮
    audio.start(); gsap.fromTo('#call', { scale: .94 }, { scale: 1, duration: .5, ease: 'elastic.out(1,.4)' }); audio.horn(); if (tr.phase === 'idle') depart(true); else if (tr.phase === 'away') { tr.pend = true; say('下一班马上就来'); } else say('电车就要来了');
  }
  function drive(dt) {
    if (tr.phase === 'idle') { tr.wait -= dt; if (tr.wait <= 0 && !calm) depart(view !== 'ride'); return; } tr.t += dt; const a = tr.s * tr.dir;
    let vt = tr.dir > 0 ? (tr.s < 22 ? 5.6 : 17) : tr.s > 46 ? 14 : 5.6; if (tr.phase === 'warn') { if (tr.dir > 0 && tr.t < 1.9) vt = 0; } tr.v += (vt - tr.v) * Math.min(1, dt * (vt < tr.v ? .8 : .55)); tr.s += tr.v * dt * tr.dir;
    if (tr.phase === 'warn' && a > (tr.dir > 0 ? -12 : -26) && tr.t > .5) { tr.phase = 'pass'; audio.horn(); }
    if (tr.phase === 'pass' && a > 14.5) { tr.phase = 'away'; st.on = 0; bars(true); }
    if (tr.phase === 'away') { if (tr.pend && tr.dir > 0 && a > 80) { tr.fade -= dt * 3; if (tr.fade <= 0) { tr.pend = false; next(); depart(true); } } else if (tr.dir > 0 ? tr.s > END : tr.s < -30) { next(); tr.phase = 'idle'; tr.wait = view === 'ride' ? .4 : tr.pend ? 0 : 9; tr.pend = false; tr.v = 0; } }
    if (view === 'ride') { const e = tr.dir > 0 ? END - 14 : 16; if (tr.phase === 'away' && a > e && !tr.veil) { tr.veil = true; gsap.to('#veil', { opacity: 1, duration: .8 }); } }
  }
  const next = () => { tr.dir = -tr.dir; tr.trip++; if (tr.veil) { tr.veil = false; gsap.to('#veil', { opacity: 0, duration: 1, delay: .5 }); } };

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, minDistance: .6, maxDistance: 80, maxPolarAngle: Math.PI * .52, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const VIEWS = { all: [V(9.5, 11, 35), V(-2.4, 3, -3), 36], bench: [V(8.1, 1.9, 7.6), V(3.3, 1.35, -1.5), 46], ride: [V(3.72, 2.12, -.42), V(9, 1.86, -.12), 58], sea: [V(12.6, 2.05, -5.75), V(1, -.5, -10.4), 52] };
  let camTw, follow = false; const fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, .72)), P = V(), T = V(), rp = V(), rt = V(), A0 = V(), prevM = new THREE.Matrix4(), inv = new THREE.Matrix4(), lead = () => tr.dir > 0 ? train.cars[0] : train.cars[1];
  // 驾驶室：第二节已掉头，所以前进方向的那一节朝向本地 -x
  const cab = (p, t) => { const c = lead(), k = tr.dir; c.updateMatrixWorld(); p.copy(VIEWS.ride[0]); t.copy(VIEWS.ride[1]); p.x *= k; t.x *= k; p.z *= k; t.z *= k; p.applyMatrix4(c.matrixWorld); t.applyMatrix4(c.matrixWorld); };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; const was = view; view = v; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); follow = false; ctl.enabled = false; if (calm) dur = 0; if (v !== 'ride') { gsap.to('#veil', { opacity: 0, duration: .4 }); tr.veil = false; }
    if (v === 'ride' && (tr.phase === 'idle' || (tr.phase === 'away' && Math.abs(tr.s) > 120))) { if (tr.phase === 'away') { tr.dir = 1; tr.trip++; } depart(true); }
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [p, t, f] = VIEWS[v], o = { k: 0 }, f1 = v === 'all' ? f : camera.aspect < 1 ? Math.min(f + 14, 68) : f;
    const run = () => { if (v === 'ride') cab(P, T); else { P.copy(p); T.copy(t); if (v === 'all') { if (camera.aspect < 1) { P.y -= .5; T.y += 3.5; } P.sub(T).multiplyScalar(fit()).add(T); } } camera.position.lerpVectors(p0, P, o.k); camera.position.y += Math.sin(o.k * Math.PI) * 1.4; ctl.target.lerpVectors(t0, T, o.k); camera.fov = f0 + (f1 - f0) * o.k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { run(); ctl.enabled = true; follow = v === 'ride'; rp.set(0, 0, 0); } }); if (!dur) camTw.progress(1);
  }
  // 乘车时：相机随车移动，仍可拖动环顾
  let look = null; const ride = () => { cab(P, T); if (!look || look.dir !== tr.dir) { look = { dir: tr.dir }; camera.position.copy(P); ctl.target.copy(T); } else { const c = lead(); inv.copy(prevM).invert(); camera.position.applyMatrix4(inv).applyMatrix4(c.matrixWorld); ctl.target.applyMatrix4(inv).applyMatrix4(c.matrixWorld); } prevM.copy(lead().matrixWorld); };
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive() && view !== 'ride') { camTw.kill(); ctl.enabled = true; } };

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null;
  const at = e => { if (view === 'ride') return; m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); return ray.intersectObjects(hits, false)[0]?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.6, duration: .6 }); };
  const LINES = { bench: '坐一会儿吧，罐装红茶还是热的', post: '寄一张明信片，写上今天的海', moto: '嘀嘀，后备箱里是热乎乎的鲷鱼烧', lamp: '海风把路灯吹出了锈，灯还是亮的' };
  function poke(h) { audio.start(); if (h.kind === 'alarm') return ring(); h.kind === 'moto' ? audio.moto() : audio.soft(); say(LINES[h.kind]); fx.spark(h.x, h.y + (h.kind === 'post' ? .8 : .3), h.z + .3, '#ffe9b0'); }
  const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const h = at(e); if (h) poke(h); } dn = null; }); cv.addEventListener('pointermove', e => { if (!dn && e.pointerType === 'mouse') cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); });
  const paint = () => { $('wavev').textContent = wave < .06 ? '如镜' : wave < .35 ? '微澜' : wave < .7 ? '轻浪' : '涌浪'; $('wave').style.setProperty('--p', wave * 100 + '%'); audio.swell(wave); }; $('wave').value = wave; $('wave').oninput = e => { wave = +e.target.value; audio.start(); paint(); }; paint();
  $('call').onclick = ring; $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 't' || e.key === 'T') ring(); const i = '1234'.indexOf(e.key); if (e.key && i >= 0) goView(['bench', 'ride', 'sea', 'all'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); fx.px.value = dpr * h / 900; if (view === 'all' && !camTw?.isActive() && !touched) goView('all', 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0, kan = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; waveNow += (wave - waveNow) * Math.min(1, dt * 1.8); swell.value = waveNow; U.uR.value += dt; U.uT.value += dt * (.28 + waveNow * 1.15); U.uWind.value = .45 + waveNow * .9; const t = U.uR.value;
    drive(dt); const sc = clamp(((tr.dir > 0 ? END : 178) - tr.s) / 46, .001, 1) * clamp(tr.fade, .001, 1); train.set(tr.s, Math.sin(t * 9) * .006 * clamp(tr.v / 6), view === 'ride' ? 1 : sc, view === 'ride'); train.cars.forEach(c => { if (tr.phase === 'idle' && view !== 'ride') c.visible = false; }); train.heads.forEach((h, i) => h.material.opacity = view === 'ride' ? 0 : i === (tr.dir > 0 ? 0 : 1) ? .32 + env.lamp * .5 : .06); lamps.glass.opacity = view === 'ride' ? .05 : .16 + env.lamp * .14;
    if (follow) ride(); else look = null; if (!camTw?.isActive()) ctl.update(); if (camera.position.y < -.9) camera.position.y = -.9;
    const ph = cross.update(t); alarmL.intensity = st.on * (ph ? 7 : 2.5) * (.35 + env.lamp * .65); if (st.on && ph !== kan) audio.kan(clamp(1.25 - camera.position.length() / 48, .15, 1)); kan = ph;
    for (const l of lights) l.intensity = l.userData.i * env.lamp * env.lamp; sky.update(dt, .8); fx.update(t); A0.copy(lead().position); audio.update(lead().visible ? tr.v : 0, clamp(1 - camera.position.distanceTo(A0) / 60));
    const s = tr.phase === 'idle' ? '点一下，等电车来' : tr.phase === 'warn' ? '栏杆正在落下' : tr.phase === 'pass' ? '电车通过中' : tr.dir > 0 ? '电车驶向海平线' : '电车驶入隧道'; if (s !== statTxt) $('stat').textContent = statTxt = s;
    if (shadowDirty || ++fc % 2 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } // 阴影隔帧更新
    grade.uniforms.t.value = t % 10; comp.render(dt);
    // 自适应清晰度：连续低于约 52 帧就降低渲染分辨率
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } }
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'noon') setMode(saved.mode, 0);
  // 开场：电车刚好驶出隧道，正要通过道口
  Object.assign(tr, { phase: 'warn', t: 9, s: -13, v: 5.2 }); st.on = 1; st.up = 0; if (calm) Object.assign(tr, { s: 1 }); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(95, '栏杆落下来了'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '看，海'); gsap.to('#load', { opacity: 0, duration: 1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view) { const o = { k: 1 }, [p] = VIEWS.all; camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { const q = p.clone(), t = VIEWS.all[1].clone(); if (camera.aspect < 1) { q.y -= .5; t.y += 3.5; } q.sub(t).applyAxisAngle(V(0, 1, 0), o.k * .5).multiplyScalar(fit() * (1 + o.k * .3)); q.y += o.k * 3; camera.position.copy(t).add(q); ctl.target.copy(t); camera.lookAt(t); } }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  const all = 'しおみ海岸かぜ冬のは、あたたかい汐見隧道ふみきり注意非常止まれ〒海0123456789'; Promise.allSettled(['"Dela Gothic One"', '"Yusei Magic"'].map(f => document.fonts.load(`400 40px ${f}`, all))).then(() => { for (const x of textTex) x.userData.redraw(); });
  window.claude?.hot?.snapshot(() => ({ mode, wave, view }));
  window.__coast = { goView, setMode, poke, ring, fx, tr, st, hits, camera, ctl, renderer, scene, U, S, env, applyEnv, frame, setWave(v) { wave = waveNow = v; paint(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
