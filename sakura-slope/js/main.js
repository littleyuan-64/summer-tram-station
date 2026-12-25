import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, SAFE, safeShader, textTex, clamp, glows } from './core.js';
import { S, buildSky, buildFar } from './sky.js';
import { buildTown } from './town.js';
import { buildTerrain } from './terrain.js';
import { buildTrees, buildDapple } from './trees.js';
import { buildShop, MINCHO } from './bookshop.js';
import { buildProps } from './props.js';
import { buildFX, K, P as PT } from './fx.js';
import { BOOKS } from './books.js';
import { fromShop } from './path.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a);

// ---------- 三种时间与光线 ----------
const noon = {
  sun: V(-.42, .80, .46), glit: V(.62, .52, -.58), sunK: .55, sunC: C('#fff3e0'), sunI: 2.5, hs: C('#d4e4fb'), hg: C('#f3cfd6'), hI: 1.95, top: C('#3f93e0'), mid: C('#8ccbf2'), hor: C('#e6f1f6'), halo: C('#fff1dc'), cLit: C('#fffafa'), cMid: C('#f9e2ea'), cSh: C('#c6c2e4'),
  isle: C('#7fa8b0'), snow: C('#ffffff'), fog: C('#dcebf4'), ink: C('#5a4048'), rim: C('#fff0ee'), haze: 0, cloudA: 1, fogN: 60, fogF: 820, shaft: .55, mote: .35, lamp: .12, bloom: .16, warm: .25, dap: 1,
};
const MODES = { noon,
  dawn: { ...noon, sun: V(.74, .46, .20), glit: V(.70, .24, -.66), sunK: 1, sunC: C('#ffdfd2'), sunI: 2.15, hs: C('#dfe0f8'), hg: C('#f6cdd4'), hI: 2.1, top: C('#86b6e6'), mid: C('#c6dcf2'), hor: C('#ffe9e4'), halo: C('#ffe0cc'), cLit: C('#fff6f2'), cMid: C('#fbdbe2'), cSh: C('#cdbfe0'), isle: C('#9db0c6'), fog: C('#f6e3e4'), rim: C('#ffe6e6'), haze: .5, cloudA: .85, fogN: 36, fogF: 520, shaft: 1, mote: .5, lamp: .3, bloom: .24, warm: .3 },
  dusk: { ...noon, sun: V(-.80, .30, .34), glit: V(-.62, .11, -.78), sunK: 1, sunC: C('#ffa07c'), sunI: 2.1, hs: C('#b9a8e6'), hg: C('#d88aa6'), hI: 1.75, top: C('#5560ae'), mid: C('#b98fce'), hor: C('#ffb9a4'), halo: C('#ff9f78'), cLit: C('#ffc4b4'), cMid: C('#e092b4'), cSh: C('#7f6cb4'), isle: C('#7a6aa8'), snow: C('#ffd0d0'), fog: C('#d9a4bc'), ink: C('#40304a'), rim: C('#ffb6b4'), haze: .15, fogN: 44, fogF: 640, shaft: .5, mote: .7, lamp: 1, bloom: .36, warm: .35, dap: .5 },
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
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#dcebf4', 60, 820); const camera = new THREE.PerspectiveCamera(36, 1, .15, 2400);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 19, bottom: -17, near: 5, far: 110 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0006; sun.shadow.autoUpdate = false; sun.target.position.set(0, 2, -.5); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff' }), lamps = { mat: lampMat, dim: [], self: [], glass: null, bulb(g, x, y, z, r) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), lampMat); m.position.set(x, y, z); g.add(m); } };

  await step(10, '天空正在放晴'); const sky = buildSky(scene); buildFar(scene);
  await step(24, '小镇的屋顶亮起来了'); const town = buildTown(scene, low);
  await step(38, '正在铺坡道和石墙'); buildTerrain(scene, low);
  await step(56, '樱花一夜之间全开了'); const crowns = buildTrees(scene, low), dapple = buildDapple(scene, low);
  await step(72, '书屋正在挂布帘'); const shop = buildShop(scene, lamps, BOOKS), props = buildProps(scene, lamps), hits = [...shop.hits, ...props.hits];
  await step(86, '起风了'); const fx = buildFX(scene, crowns, low);
  const pl = (p, c, i, d) => { const l = new THREE.PointLight(c, 0, d, 1.6); l.position.copy(p); l.userData.i = i; scene.add(l); return l; }, lights = [pl(fromShop(-1.4, 2.1, 3.7), '#ffc27a', 8, 9), pl(fromShop(1.9, 2.1, 3.7), '#ffc27a', 8, 9), pl(fromShop(0, 1.7, 1.5), '#ffcf90', 2.5, 6), pl(V(2, 4.4, 5), '#ff9f98', 6, 9), pl(V(-4.2, 3.6, 8.2), '#ffc88a', 6, 8)];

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
  let mode = 'noon', rain = saved.rain ?? (calm ? .15 : .5), wind = saved.wind ?? (calm ? .1 : .4), rainNow = rain, windNow = wind, view = 'all', envTw, muted = false, touched = false, shadowDirty = true, reading = -1;
  const lampOff = C('#fff4e0'), lampOn = C('#ffdf9e').multiplyScalar(1.7);
  const applyEnv = () => {
    const d = env.sun.clone().normalize(); sun.position.copy(d).multiplyScalar(48).add(sun.target.position); sun.color.copy(env.sunC); sun.intensity = env.sunI; shadowDirty = true; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; U.uSun.value.copy(d); U.uSunC.value.copy(env.sunC); dapple.aim(d, env.dap);
    for (const k in S) if (env[k]?.isColor) S[k].value.copy(env[k]); S.glit.value.copy(env.glit).normalize(); S.sunK.value = env.sunK; S.haze.value = env.haze; S.cloudA.value = env.cloudA; scene.fog.color.copy(env.fog); scene.fog.near = env.fogN; scene.fog.far = env.fogF; U.uFogC.value.copy(env.fog); U.uFogR.value.set(env.fogN, env.fogF); U.uInk.value.copy(env.ink); U.uRim.value.copy(env.rim); U.uLamp.value = env.lamp;
    for (const k in K) K[k].value = env[k]; bloom.strength = env.bloom; grade.uniforms.warm.value = env.warm; lampMat.color.copy(lampOff).lerp(lampOn, env.lamp); for (const g of glows) g.material.opacity = g.userData.k * env.lamp * env.lamp * .42; for (const m of lamps.dim) m.color.setScalar(1 - env.lamp * .35); for (const m of lamps.self) m.emissive?.setRGB(env.lamp * .3, env.lamp * .23, env.lamp * .12); lamps.glass.opacity = .30 - env.lamp * .22; for (const l of lights) l.intensity = l.userData.i * env.lamp * env.lamp;
  };
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; audio.dusk(m === 'dusk' ? 1 : 0); document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
    const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill(); envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate() { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else if (Z[k]?.isVector3) env[k].lerpVectors(A[k], Z[k], o.t); else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); } }); if (!dur) envTw.progress(1);
  }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, minDistance: 1, maxDistance: 62, maxPolarAngle: Math.PI * .56, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const VIEWS = { all: [V(-3.8, 10.2, 34), V(.4, 3.7, -2), 37], slope: [V(-1.35, 1.25, 12.6), V(-1.25, 3.75, -3), 58], shop: [fromShop(.1, 1.8, 9.3), fromShop(-.9, 2.65, 1.5), 52], bench: [V(-3.3, 3.6, 5.2), V(-12, .7, 2.6), 54], town: [V(-4.6, 12, 13.5), V(-33, -13, -35), 50] };
  let camTw; const fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, .74)), P = V(), T = V();
  const frameAll = (P, T) => { if (camera.aspect < 1) { P.y -= .4; T.y += 2.2; } else if (innerWidth < 1280) { P.y += .6; T.y += 2; } P.sub(T).multiplyScalar(fit()).add(T); };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [p, t, f] = VIEWS[v], o = { k: 0 }, f1 = v === 'all' ? f : camera.aspect < 1 ? Math.min(f + 14, 70) : f; P.copy(p); T.copy(t); if (v === 'all') frameAll(P, T); else if (v === 'shop' && camera.aspect < 1) { P.copy(fromShop(-1.1, 1.8, 9.3)); T.copy(fromShop(-1.35, 2.3, 1.5)); } const P1 = P.clone(), T1 = T.clone();
    const run = () => { camera.position.lerpVectors(p0, P1, o.k); camera.position.y += Math.sin(o.k * Math.PI) * 1.8; ctl.target.lerpVectors(t0, T1, o.k); camera.fov = f0 + (f1 - f0) * o.k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { run(); ctl.enabled = true; } }); if (!dur) camTw.progress(1);
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); ctl.enabled = true; } };

  // ---------- 翻书 ----------
  const rd = $('reader'); let back = null;
  const drawBook = i => { const k = BOOKS[i], c = $('cover'), x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); k.art(x, c.width, c.height); c.setAttribute('aria-label', `《${k.t}》封面`); $('btitle').textContent = k.t; $('btext').replaceChildren(...k.p.map(t => Object.assign(document.createElement('p'), { textContent: t }))); $('bnum').textContent = `${i + 1} / ${BOOKS.length}`; };
  function openBook(i) {
    const first = reading < 0; if (!first) shop.open(reading, false); else back = document.activeElement; reading = i; audio.page(); shop.open(i, true); const h = hits.find(h => h.userData.kind === 'book' && h.userData.i === i).userData; fx.spark(h.x, h.y + .2, h.z + .2);
    if (first) { drawBook(i); rd.style.display = 'flex'; gsap.killTweensOf([rd, '#book']); gsap.fromTo(rd, { opacity: 0 }, { opacity: 1, duration: calm ? 0 : .45, delay: calm ? 0 : .45 }); gsap.fromTo('#book', { y: 40, rotationX: 14, scale: .92 }, { y: 0, rotationX: 0, scale: 1, duration: calm ? 0 : .7, delay: calm ? 0 : .45, ease: 'back.out(1.3)' }); $('bclose').focus({ preventScroll: true }); }
    else { gsap.killTweensOf('#leaf'); gsap.timeline().to('#leaf', { opacity: 0, x: -14, duration: calm ? 0 : .16 }).call(() => drawBook(i)).fromTo('#leaf', { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: calm ? 0 : .3 }); }
  }
  function closeBook() { if (reading < 0) return; shop.open(reading, false); reading = -1; audio.page(); gsap.killTweensOf([rd, '#book']); gsap.to(rd, { opacity: 0, duration: calm ? 0 : .3, onComplete: () => rd.style.display = 'none' }); back?.focus?.({ preventScroll: true }); }
  const turn = d => openBook((reading + d + BOOKS.length) % BOOKS.length);
  $('bclose').onclick = closeBook; $('bprev').onclick = () => turn(-1); $('bnext').onclick = () => turn(1); rd.addEventListener('pointerdown', e => { if (e.target === rd) closeBook(); });

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null, last5 = -1;
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); const bk = r.find(q => q.object.userData.kind === 'book'); return (bk && bk.distance - r[0].distance < .8 ? bk : r[0])?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.8, duration: .6 }); };
  const LINES = { bench: '坐这里，可以看见整个小镇', moto: '嘀嘀，店主今天骑车来的', lamp: '天黑以后，灯会一盏盏亮起来', menu: '樱花拿铁，今天还有最后两杯', cafe: '咖啡还温着，书翻到第三十页', cart: '一百元一本，翻到喜欢的就带走', picnic: '三色团子给你留了一串', cat: '呼噜，呼噜……' };
  function poke(h) { audio.start(); if (h.kind === 'book') return openBook(h.i); if (h.kind === 'shelf') { last5 = (last5 + 1) % BOOKS.length; return openBook(last5); } h.kind === 'moto' ? audio.moto() : h.kind === 'cat' ? audio.purr() : audio.soft(); say(LINES[h.kind]); fx.spark(h.x, h.y + .3, h.z + .2); }
  const cv = $('gl'); let hot = null; cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const h = at(e); if (h) poke(h); } dn = null; });
  cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; const h = at(e), k = h?.kind === 'book' ? h.i : null; cv.style.cursor = h ? 'pointer' : ''; if (k !== hot && reading < 0) { if (hot !== null) gsap.to(shop.minis[hot].position, { z: shop.minis[hot].userData.home.z, duration: .25 }); if (k !== null) gsap.to(shop.minis[k].position, { z: shop.minis[k].userData.home.z + .1, duration: .25 }); hot = k; } });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); });
  const word = (v, w) => v < .04 ? w[0] : v < .35 ? w[1] : v < .72 ? w[2] : w[3];
  const paint = () => { $('rainv').textContent = word(rain, ['花未落', '零星几瓣', '花瓣纷飞', '漫天花雨']); $('windv').textContent = word(wind, ['无风', '微风', '和风', '春风阵阵']); $('rain').style.setProperty('--p', rain * 100 + '%'); $('wind').style.setProperty('--p', wind * 100 + '%'); audio.wind(wind); };
  $('rain').value = rain; $('wind').value = wind; $('rain').oninput = e => { rain = +e.target.value; audio.start(); paint(); }; $('wind').oninput = e => { wind = +e.target.value; audio.start(); paint(); }; paint();
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (reading >= 0) { if (e.key === 'Escape') closeBook(); if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); if (e.key === 'Tab') { const f = [$('bprev'), $('bnext'), $('bclose')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? 2 : 1)) % 3].focus(); } return; } if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'b' || e.key === 'B') { audio.start(); poke({ kind: 'shelf' }); } const i = '12345'.indexOf(e.key); if (e.key && i >= 0) goView(['slope', 'shop', 'bench', 'town', 'all'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); fx.px.value = dpr * h / 900; if (view === 'all' && !camTw?.isActive() && !touched) goView('all', 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; const e = Math.min(1, dt * 1.8); rainNow += (rain - rainNow) * e; windNow += (wind - windNow) * e; U.uR.value += dt; const t = U.uR.value, gust = .75 + .25 * Math.sin(t * .37) + .2 * Math.sin(t * .83 + 1);
    U.uT.value += dt * (.35 + windNow * 1.25); U.uWind.value = (.18 + windNow * 1.75) * gust; PT.k.value = Math.pow(rainNow, 1.35); PT.wind.value = windNow; PT.fall.value += dt * (.45 + rainNow * 1.5); PT.drift.value += dt * (.12 + windNow * 3.4) * gust;
    if (!camTw?.isActive()) ctl.update(); sky.update(dt, .6 + windNow); town.update(t); dapple.sway(t, U.uWind.value); audio.update();
    if (shadowDirty || ++fc % 2 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } // 阴影隔帧更新
    grade.uniforms.t.value = t % 10; comp.render(dt);
    // 自适应清晰度：连续低于约 52 帧就降低渲染分辨率
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } }
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'noon') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(95, '花瓣落下来了'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '欢迎光临'); gsap.to('#load', { opacity: 0, duration: 1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view) { const o = { k: 1 }, p = VIEWS.all[0].clone(), t = VIEWS.all[1].clone(); frameAll(p, t); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { const q = p.clone().sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .5).multiplyScalar(1 + o.k * .3); q.y += o.k * 3; camera.position.copy(t).add(q); ctl.target.copy(t); camera.lookAt(t); } }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  const all = '花坂書房古本屋と珈琲さくら坂見徐行春のメニューラテゼリー草もち一緒にどうぞご自由均一円この先0123456789〒'; Promise.allSettled([['"Dela Gothic One"', 400], ['"Yusei Magic"', 400], ['"Kaisei Decol"', 700]].map(([f, w]) => document.fonts.load(`${w} 40px ${f}`, all))).then(() => { for (const x of textTex) x.userData.redraw(); }); document.fonts.load('400 40px "ZCOOL XiaoWei"', BOOKS.map(b => b.t).join('')).then(() => shop.redraw()).catch(() => {});
  window.claude?.hot?.snapshot(() => ({ mode, rain, wind, view }));
  window.__sakura = { goView, setMode, poke, openBook, closeBook, fx, hits, camera, ctl, renderer, scene, U, S, env, applyEnv, frame, set(r, w) { rain = rainNow = r; wind = windNow = w; paint(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
