import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, SAFE, safeShader, glows, textTex, JP, clamp } from './core.js';
import { S, buildSky, buildSea, buildFar } from './sky.js';
import { buildIsland, buildTrack, buildPlants, heightTexture, RANGE } from './island.js';
import { buildStation, PY } from './station.js';
import { buildTram } from './tram.js';
import { buildFX, K } from './fx.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const tick = () => new Promise(r => setTimeout(r, 0));
const step = async (p, t) => { $('bar').style.width = p + '%'; $('ltxt').textContent = t; await tick(); await tick(); };

// ---------- 三种时间的调色板 ----------
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a);
const MODES = {
  noon: { name: '夏日午后', sun: V(-.62, .72, .34), sunC: C('#fff0c4'), sunI: 2.5, hs: C('#c9e2ff'), hg: C('#e2d6c0'), hI: 2, top: C('#1f7fd6'), mid: C('#5bb6ee'), hor: C('#cdeffa'), halo: C('#fff0c0'), cLit: C('#ffffff'), cMid: C('#dcecfa'), cSh: C('#8fb8e2'), deep: C('#1583c4'), shal: C('#5fd6d6'), seaH: C('#74c3e6'), isle: C('#7fb5c9'), fog: C('#c4e8f6'), ink: C('#4b3429'), rim: C('#fff0c8'), night: 0, wet: 0, rainbow: 0, petals: 1, fire: .5, shaft: 1, rain: 0, puddle: 0, bloom: .2, tint: C('#fffaf0'), warm: .5 },
  dusk: { name: '傍晚黄昏', sun: V(.62, .17, -.80), sunC: C('#ff9a5c'), sunI: 2.5, hs: C('#cfaae2'), hg: C('#d9929a'), hI: 2.05, top: C('#4a57a8'), mid: C('#d98bb8'), hor: C('#ffc08a'), halo: C('#ffb26b'), cLit: C('#ffd9b0'), cMid: C('#f59aa0'), cSh: C('#8c6db4'), deep: C('#4d5aa6'), shal: C('#d592b4'), seaH: C('#f2a58c'), isle: C('#8a6aa8'), fog: C('#f3b19c'), ink: C('#3c2740'), rim: C('#ffb27a'), night: 1, wet: 0, rainbow: 0, petals: .8, fire: 1.5, shaft: .8, rain: 0, puddle: 0, bloom: .42, tint: C('#fff2ee'), warm: .6 },
  rain: { name: '治愈雨后', sun: V(-.55, .62, .56), sunC: C('#fff2d8'), sunI: 2.1, hs: C('#cfe2f2'), hg: C('#9db3a8'), hI: 1.75, top: C('#6aa6cf'), mid: C('#a3d2e6'), hor: C('#e6f4f2'), halo: C('#fff6dc'), cLit: C('#fbfdff'), cMid: C('#cddbe8'), cSh: C('#8ba4c0'), deep: C('#3a93b0'), shal: C('#86d5cc'), seaH: C('#a4d3da'), isle: C('#93b9c4'), fog: C('#d6ebee'), ink: C('#40383c'), rim: C('#eaf8ff'), night: .22, wet: 1, rainbow: 1, petals: .3, fire: .35, shaft: 1.25, rain: 1, puddle: 1, bloom: .26, tint: C('#f4fbff'), warm: .2 },
};
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.clone ? v.clone() : v]));
const env = copy(MODES.noon);

/** 实测显卡能否渲染半浮点缓冲及其 MSAA，不行就逐级降级（Bloom 只在半浮点可用时开启） */
function pickBuffer(renderer, want) {
  const gl = renderer.getContext(), ok = (fmt, n) => {
    while (gl.getError() !== gl.NO_ERROR && !gl.isContextLost()); const fb = gl.createFramebuffer(), rb = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    if (n) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, 8, 8); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, 8, 8); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    const r = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && gl.getError() === gl.NO_ERROR; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb); return r;
  };
  const samples = fmt => Math.min(want, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, fmt, gl.SAMPLES) || [])));
  const half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')) && ok(gl.RGBA16F, 0), fmt = half ? gl.RGBA16F : gl.RGBA8, n = samples(fmt), out = { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: n && ok(fmt, n) ? n : 0 };
  renderer.resetState(); return out;
}

async function boot(saved) {
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('ltxt').textContent = '这个浏览器没有开启 WebGL，无法显示 3D 场景。'; return; }
  let dpr = Math.min(devicePixelRatio || 1, low ? 1.5 : 2); renderer.setPixelRatio(dpr); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#c4e8f6', 70, 430); const camera = new THREE.PerspectiveCamera(36, 1, .15, 2400);
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -31, right: 31, top: 27, bottom: -27, near: 5, far: 130 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0004; sun.shadow.radius = 2; scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight('#fff', '#fff', 1.5); scene.add(hemi);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff' }); const lamps = { mat: lampMat, vend: [], dest: [], glass: null, bulb(g, x, y, z, r, sx = 1) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), lampMat); m.position.set(x, y, z); m.scale.x = sx; g.add(m); } };

  await step(12, '正在画积雨云'); const sky = buildSky(scene), far = buildFar(scene);
  await step(30, '正在铺开海面与小岛'); buildSea(scene, heightTexture(), RANGE); buildIsland(scene, low);
  await step(48, '正在铺铁轨'); buildTrack(scene);
  await step(58, '正在种向日葵与绣球花'); const plants = buildPlants(scene, low);
  await step(76, '正在搭候车亭'); const station = buildStation(scene, lamps);
  await step(86, '电车正在驶来'); const tram = buildTram(scene, lamps), fx = buildFX(scene, plants.crown, low);

  // 夜间点光
  const pl = (x, y, z, c, i, d, p = scene) => { const l = new THREE.PointLight(c, 0, d, 1.7); l.position.set(x, y, z); l.userData.i = i; p.add(l); return l; };
  const lights = [pl(-5.9, PY + 2.1, .1, '#ffbe73', 8, 11), pl(7.6, PY + 3.5, -.3, '#ffc27a', 26, 14), pl(-1.35, PY + 1.3, .3, '#cfe4ff', 3.5, 7), pl(0, 2.2, 0, '#ffcb86', 26, 13, tram.group), pl(7.4, 1.2, 0, '#ffdca0', 22, 15, tram.group)];

  // ---------- 后期 ----------
  const buf = pickBuffer(renderer, low ? 2 : 4);
  const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, buf)); comp.addPass(new RenderPass(scene, camera));
  // Bloom 会把单个坏像素逐级放大成黑块，所以先净化：坏像素取周围正常像素的平均值
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;${SAFE}
    bool bad(vec4 c){return badf(c.r)||badf(c.g)||badf(c.b)||badf(c.a);}
    void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(tDiffuse,0)-1;vec4 c=texelFetch(tDiffuse,min(p,m),0);
     if(bad(c)){vec3 s=vec3(0.);float n=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec4 q=texelFetch(tDiffuse,clamp(p+ivec2(x,y),ivec2(0),m),0);if(!bad(q)){s+=q.rgb;n+=1.;}}c=vec4(s/max(n,1.),1.);}
     gl_FragColor=vec4(fin(c).rgb,1.);}` }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .75, .93); bloom.enabled = buf.type === THREE.HalfFloatType; comp.addPass(bloom); comp.addPass(new OutputPass());
  const grade = new ShaderPass(safeShader({ uniforms: { tDiffuse: { value: null }, tint: { value: new THREE.Color() }, warm: { value: 0 }, t: { value: 0 } }, vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform vec3 tint;uniform float warm,t;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.1);c+=vec3(.05,.018,-.02)*warm*ss(.35,1.,l)*(1.-l*.5);c+=vec3(.012,.012,.045)*(1.-ss(0.,.5,l));vec2 p=v-.5;c*=1.-dot(p,p)*.34;c*=mix(vec3(1.),tint,.8);c+=(fract(sin(dot(v*917.+t,vec2(12.9898,78.233)))*43758.5)-.5)*.012;gl_FragColor=vec4(c,1.);}` })); grade.uniforms.tint.value = env.tint; comp.addPass(grade);

  const applyEnv = () => {
    const d = env.sun.clone().normalize(); sun.position.copy(d).multiplyScalar(62); sun.color.copy(env.sunC); sun.intensity = env.sunI; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; U.uSun.value.copy(d); U.uSunC.value.copy(env.sunC);
    for (const k of ['top', 'mid', 'hor', 'halo', 'cLit', 'cMid', 'cSh', 'deep', 'shal', 'seaH', 'isle']) S[k].value.copy(env[k]); S.rainbow.value = env.rainbow; scene.fog.color.copy(env.fog); U.uFogC.value.copy(env.fog); U.uInk.value.copy(env.ink); U.uRim.value.copy(env.rim); U.uWet.value = env.wet; U.uNight.value = env.night;
    for (const k in K) K[k].value = env[k]; bloom.strength = env.bloom; grade.uniforms.warm.value = env.warm;
  };

  // ---------- 状态 ----------
  let mode = 'noon', wind = saved.wind ?? (calm ? .3 : 1), windNow = wind, envTw, view = 'all', muted = false;
  function setMode(m, dur = 2.6) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); gsap.to('#dot', { left: { noon: '16.667%', dusk: '50%', rain: '83.333%' }[m], duration: dur ? .7 : 0, ease: 'back.out(1.4)' });
    const A = copy(env), B = MODES[m], o = { t: 0 }; envTw?.kill(); envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate() { for (const k in B) if (B[k]?.isColor || B[k]?.isVector3) env[k].lerpVectors ? env[k].lerpVectors(A[k], B[k], o.t) : env[k].lerpColors(A[k], B[k], o.t); else if (typeof B[k] === 'number') env[k] = A[k] + (B[k] - A[k]) * o.t; applyEnv(); } }); if (!dur) envTw.progress(1);
    audio.mix(+(m === 'noon'), +(m === 'dusk'), +(m === 'rain'));
  }

  // ---------- 电车时刻 ----------
  const STOP = 4, FAR = 285, tr = { s: STOP, door: 0 }; let phase = 'stop', tl; const flash = v => { if (view === 'ride') gsap.to('#veil', { opacity: v, duration: .9 }); };
  const setPhase = p => { phase = p; };
  function cycle(from = 0, quick = false) {
    tl?.kill(); const inT = quick ? 9 : 15; tl = gsap.timeline({ onComplete: () => cycle() });
    tl.set(tr, { s: quick ? -150 : -FAR, door: 0 }).call(() => { setPhase('in'); flash(0); }).to(tr, { s: STOP, duration: inT, ease: quick ? 'power2.out' : 'power3.out' }).addLabel('stop').call(() => { setPhase('stop'); audio.bell(); })
      .to(tr, { door: .07, duration: .18, ease: 'power1.in' }, '+=.5').to(tr, { door: .05, duration: .12 }).to(tr, { door: 1, duration: 1.1, ease: 'power2.inOut' }).to(tr, { door: 1, duration: 6 }).to(tr, { door: 0, duration: 1.2, ease: 'power2.inOut' }).addLabel('go', '+=.6').call(() => setPhase('out'), null, 'go').to(tr, { s: FAR, duration: 17, ease: 'power2.in' }, 'go').call(() => flash(1), null, '-=1').call(() => setPhase('away')).to({}, { duration: 4 });
    if (from) tl.time(from);
  }
  const call = $('call');
  function callTram() { audio.start(); audio.horn(); gsap.fromTo(call, { scale: .94 }, { scale: 1, duration: .5, ease: 'elastic.out(1,.4)' }); if (phase === 'away') cycle(0, true); else if (phase === 'stop') { tl.timeScale(1); if (tl.time() < tl.labels.go - 1.8) tl.time(tl.labels.go - 1.8); queued = true; } else if (phase === 'out') queued = true; }
  let queued = false;

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); ctl.enableDamping = true; ctl.dampingFactor = .06; ctl.minDistance = .4; ctl.maxDistance = 95; ctl.maxPolarAngle = Math.PI * .53; ctl.zoomToCursor = false; ctl.rotateSpeed = .6; ctl.zoomSpeed = .8; ctl.panSpeed = .6;
  const VIEWS = { all: [V(-17, 10.8, 31), V(1.6, 5.3, -1)], ride: [V(-.25, 2.2, -.3), V(-.95, 2.06, 1.6)], bench: [V(-3.55, 3.5, 2.3), V(-6.35, 2.95, -.9)], sun: [V(-14.6, 4.15, 15.6), V(-4.6, 3.3, 2.6)], tree: [V(-1.6, 3.3, -3.4), V(-7.6, 2.95, -8.3)] };
  let follow = false, camTw; const prevM = new THREE.Matrix4(), inv = new THREE.Matrix4(), fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, .68));
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); if (v !== 'ride') gsap.to('#veil', { opacity: 0, duration: .4 });
    follow = false; camTw?.kill(); const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [p, t] = VIEWS[v], o = { k: 0 }, P = V(), T = V(), f1 = v === 'ride' ? 58 : v === 'all' ? 36 : camera.aspect < 1 ? 56 : 44; ctl.enabled = false; if (calm) dur = 0;
    const run = () => { if (v === 'ride') { tram.group.updateMatrixWorld(); P.copy(p).applyMatrix4(tram.group.matrixWorld); T.copy(t).applyMatrix4(tram.group.matrixWorld); } else { T.copy(t); P.copy(p); if (v === 'all') P.sub(t).multiplyScalar(fit()).add(t); } camera.position.lerpVectors(p0, P, o.k); camera.position.y += Math.sin(o.k * Math.PI) * (v === 'ride' || view === 'ride' ? 1.5 : .8); ctl.target.lerpVectors(t0, T, o.k); camera.fov = f0 + (f1 - f0) * o.k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { run(); ctl.enabled = true; follow = v === 'ride'; prevM.copy(tram.group.matrixWorld); } }); if (!dur) camTw.progress(1);
  }
  $('gl').addEventListener('pointerdown', () => { if (camTw?.isActive() && view !== 'ride') { camTw.kill(); ctl.enabled = true; } $('hint').style.opacity = 0; });
  $('gl').addEventListener('wheel', () => { $('hint').style.opacity = 0; if (camTw?.isActive() && view !== 'ride') { camTw.kill(); ctl.enabled = true; } }, { passive: true });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); });
  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); audio.mix(+(mode === 'noon'), +(mode === 'dusk'), +(mode === 'rain')); goView(b.dataset.view); });
  const wtxt = () => { $('windv').textContent = wind < .1 ? '无风' : wind < .7 ? '微风' : wind < 1.5 ? '和风' : wind < 2.2 ? '清风' : '海风'; $('wind').style.setProperty('--p', wind / 3 * 100 + '%'); }; $('wind').value = wind; $('wind').oninput = e => { wind = +e.target.value; wtxt(); }; wtxt();
  call.onclick = callTram; $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 't' || e.key === 'T') callTram(); const i = '12345'.indexOf(e.key); if (e.key && i >= 0) goView(['all', 'ride', 'bench', 'sun', 'tree'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); fx.px.value = dpr * h / 900; if (view === 'all' && !camTw?.isActive() && !touched) goView('all', 0); }; let touched = false; ctl.addEventListener('start', () => touched = true);
  let lastT = performance.now(), sPrev = tr.s, acc = 0, nf = 0, stTxt = ''; const lampOff = C('#fff6e0'), lampOn = C('#ffe9b8').multiplyScalar(1.9);
  function frame(now) {
    const dt = Math.min((now - lastT) / 1000, .1); lastT = now; windNow += (wind - windNow) * Math.min(1, dt * 2.5); U.uR.value += dt; U.uT.value += dt * (.35 + windNow * .85) * (windNow > .02 ? 1 : 0); U.uWind.value = windNow; const t = U.uR.value;
    if (queued && phase === 'out') { tl.timeScale(2.6); } if (phase === 'away' && queued) { queued = false; cycle(0, true); audio.horn(); }
    const v = Math.abs(tr.s - sPrev) / Math.max(dt, .001); sPrev = tr.s; tram.set(tr.s, Math.sin(t * 9) * .006 * clamp(v / 8)); tram.open(tr.door); tram.group.scale.setScalar(view === 'ride' ? 1 : clamp((FAR + 2 - Math.abs(tr.s)) / 60, .02, 1));
    if (follow) { tram.group.updateMatrixWorld(); inv.copy(prevM).invert(); camera.position.applyMatrix4(inv).applyMatrix4(tram.group.matrixWorld); ctl.target.applyMatrix4(inv).applyMatrix4(tram.group.matrixWorld); prevM.copy(tram.group.matrixWorld); }
    if (!camTw?.isActive()) ctl.update(); if (camera.position.y < .5) camera.position.y = .5;
    sky.update(dt, .25 + windNow); far.update(dt, windNow); station.update(t, U.uT.value, windNow); fx.update();
    const n = env.night, fl = .9 + .06 * Math.sin(t * 7.3) + .05 * Math.sin(t * 17.1) * (Math.sin(t * .8) > .55 ? 2.4 : .4); lampMat.color.copy(lampOff).lerp(lampOn, n); for (const l of lights) l.intensity = l.userData.i * n * n * (l === lights[2] ? fl : 1); for (const g of glows) g.material.opacity = g.userData.k * n * .62; for (const m of lamps.vend) m.emissiveIntensity = (.16 + n * .26) * fl; for (const m of lamps.dest) m.color.setScalar(.9 + n * .5); lamps.glass.color.setRGB(.62 + n * .5, .86 - n * .12, .92 - n * .5); lamps.glass.opacity = .17 + n * .2;
    audio.update(v, clamp(1 - camera.position.distanceTo(tram.group.position) / 70), windNow);
    const L = tl.labels, T0 = tl.time(), txt = phase === 'in' ? '正在进站' : phase === 'stop' ? '停靠中，请上车' : phase === 'out' ? '驶向海平线' : `下一班 ${Math.ceil(tl.duration() - T0)} 秒后`; if (txt !== stTxt) $('stat').textContent = stTxt = txt;
    grade.uniforms.t.value = t % 10; comp.render(dt);
    if (!window.__noAdapt && document.hasFocus()) { acc += now - (frame.p || now); if (++nf === 50) { const a = acc / nf; if (a > 27 && dpr > .8) { dpr = Math.max(.8, dpr * .82); size(); } acc = nf = 0; } } frame.p = now;
  }

  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); setMode(saved.mode || 'noon', 0); cycle(12.2); tram.set(tr.s);
  if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(94, '正在调色'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '到站');
  gsap.to('#load', { opacity: 0, duration: .9, onComplete: () => $('load').remove() });
  if (!calm && !saved.view) { const o = { k: 1 }; const [p, t] = VIEWS.all; camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { const q = p.clone().sub(t).applyAxisAngle(V(0, 1, 0), o.k * -.55).multiplyScalar(fit() * (1 + o.k * .35)); q.y += o.k * 5; camera.position.copy(t).add(q); ctl.target.copy(t); camera.lookAt(t); } }); }
  lastT = performance.now(); renderer.setAnimationLoop(frame);
  // 字体到位后重绘招牌
  const all = 'ひまわり海岸駅かぜのおかしおさい時刻表夏祭り花火つめた〜いなつサイダーゆきのりば夏0123456789Himawari-Kaigan'; Promise.allSettled([500, 700].map(w => document.fonts.load(`${w} 40px "Zen Maru Gothic"`, all))).then(() => { for (const t of textTex) t.userData.redraw(); });
  window.claude?.hot?.snapshot(() => ({ mode, wind, view }));
  window.__station = { goView, setMode, tl: () => tl, tr, camera, ctl, renderer, stopAnim: () => renderer.setAnimationLoop(null), frame, scene, setWind: v => wind = v };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
