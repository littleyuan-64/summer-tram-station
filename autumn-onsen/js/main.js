import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { U, SAFE, safeShader, clamp, glows, textTex } from './core.js';
import { S, buildSky } from './sky.js';
import { buildLand, buildPlants, fromInn, WL, PC, SHI, LANTERN } from './land.js';
import { W, ripple, buildPool } from './pool.js';
import { buildTrees, TREES } from './maple.js';
import { buildInn } from './inn.js';
import { buildShishi } from './shishi.js';
import { buildFX, K, P as PT } from './fx.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 480, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const step = async (p, t) => { $('bar').style.width = p + '%'; $('ltxt').textContent = t; await new Promise(r => setTimeout(r, 16)); };
const C = s => new THREE.Color(s), V = (...a) => new THREE.Vector3(...a);

// ---------- 三种时间氛围 ----------
const noon = {
  sun: V(-.52, .74, .50), glit: V(-.50, .46, -.74), sunK: .55, star: 0, moon: 0, disc: 0, sunC: C('#fff0d2'), sunI: 2.75, hs: C('#d6e6f4'), hg: C('#e2c795'), hI: 1.8, top: C('#4f9fdc'), mid: C('#a6d3ec'), hor: C('#f1f1e2'), low: C('#ebe7da'), halo: C('#ffe9b8'), cLit: C('#fffdf6'), cSh: C('#c5d3e4'), hill: C('#7f8fa0'), hillT: C('#ffffff'), haze: .1,
  shal: C('#9fe2da'), deep: C('#45a9b4'), refl: C('#c4e6ee'), leafC: C('#ec9a62'), glitW: .8, mistC: C('#eaf1f0'), lit: C('#000000'), fog: C('#ecdfc8'), fogN: 60, fogF: 460, ink: C('#4a3a36'), rim: C('#fff4dc'), dap: .30, shaft: .55, spore: .45, mist: .5, lamp: .12, bloom: .16, warm: .32, dark: 0, steamK: .85,
};
const MODES = { noon,
  dusk: { ...noon, sun: V(-.80, .40, .34), glit: V(-.045, .056, -.98), sunK: .85, disc: 1, sunC: C('#ffb26a'), sunI: 2.6, hs: C('#d3b4cc'), hg: C('#e7a26c'), hI: 1.55, top: C('#6b7fb8'), mid: C('#e8a68a'), hor: C('#ffcf8a'), low: C('#f0b98c'), halo: C('#ffa550'), cLit: C('#ffd9a0'), cSh: C('#b07f9c'), hill: C('#9a7488'), hillT: C('#ffd0a0'), haze: .22, shal: C('#93d0c6'), deep: C('#4a98a4'), refl: C('#f6cfa4'), leafC: C('#f07a42'), glitW: 1.25, mistC: C('#ffeedb'), fog: C('#f0b98c'), fogN: 46, fogF: 360, ink: C('#4c2f33'), rim: C('#ffcf90'), dap: .40, shaft: 1.0, spore: .8, mist: .6, lamp: .62, bloom: .30, warm: .5, dark: .45, steamK: .75 },
  night: { ...noon, sun: V(-.50, .72, .48), glit: V(-.045, .074, -.97), sunK: .22, star: 1, moon: 1, sunC: C('#92a8e8'), sunI: 1.15, hs: C('#6c80bc'), hg: C('#6a5670'), hI: 1.28, top: C('#111d48'), mid: C('#2a3a72'), hor: C('#6a6a98'), low: C('#4c5480'), halo: C('#c8c0dc'), cLit: C('#8b94c4'), cSh: C('#3a4678'), hill: C('#35406c'), hillT: C('#5a5480'), haze: .08, shal: C('#7fb9c4'), deep: C('#33708c'), refl: C('#8fa6cc'), leafC: C('#a85a58'), glitW: .45, mistC: C('#b4c2dc'), lit: C('#5a3216'), fog: C('#4c5480'), fogN: 44, fogF: 320, ink: C('#1f1e3a'), rim: C('#a8bcf4'), dap: .16, shaft: .12, spore: .35, mist: .5, lamp: 1, bloom: .42, warm: .22, dark: 1, steamK: 1.05 },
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
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#ecdfc8', 60, 460); const camera = new THREE.PerspectiveCamera(34, 1, .15, 1600);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1536 : 3072); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -14, near: 5, far: 100 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0006; sun.shadow.autoUpdate = false; sun.target.position.set(-.5, 2, 0); scene.add(sun, sun.target); const hemi = new THREE.HemisphereLight(); scene.add(hemi);
  const lamps = { paper: [], andon: new THREE.MeshBasicMaterial() }; lamps.andon.userData = { day: C('#f2e2c0'), night: C('#ffd48c').multiplyScalar(1.5) }; lamps.paper.push(lamps.andon);

  await step(10, '山一层一层红起来了'); buildSky(scene);
  await step(26, '石头被晒得暖暖的'); buildLand(scene, low); const pool = buildPool(scene, low);
  await step(44, '枫叶正在变色'); const crown = buildTrees(scene, low); buildPlants(scene, low, TREES);
  await step(66, '挂上暖帘，今天开始营业'); const inn = buildInn(scene, lamps, low);
  await step(82, '热气升起来了'); const fx = buildFX(scene, crown, inn.tea, low), shi = buildShishi(scene, fx, audio), hits = [...shi.hits, ...inn.hits, ...pool.hits];
  const LS = inn.sites.map(([p, r, c, k], i) => { U.uLp.value[i].set(p.x, p.y, p.z, r); const q = C(c); return new THREE.Vector3(q.r, q.g, q.b).multiplyScalar(k); });
  const pl = (p, c, i, d) => { const l = new THREE.PointLight(c, 0, d, 1.6); l.position.copy(p); l.userData.i = i; scene.add(l); return l; }, lights = [pl(fromInn(-1.3, 2.3, 2.5), '#ffb060', 5, 8), pl(fromInn(3.6, 2.2, 2.4), '#ffb060', 4, 7), pl(V(LANTERN[0][0] - .5, 2.1, LANTERN[0][1] + .7), '#ffac58', 4, 7)];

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
  let mode = 'noon', leaf = saved.leaf ?? (calm ? .12 : .4), leafNow = leaf, steam = saved.steam ?? .55, view = 'all', envTw, muted = false, touched = false, shadowDirty = true;
  const applyEnv = () => {
    const d = env.sun.clone().normalize(), L2 = env.lamp * env.lamp; sun.position.copy(d).multiplyScalar(46).add(sun.target.position); sun.color.copy(env.sunC); sun.intensity = env.sunI; shadowDirty = true; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hI; U.uSun.value.copy(d); U.uSunC.value.copy(env.sunC); U.uDap.value = env.dap;
    for (const k in S) if (env[k]?.isColor) S[k].value.copy(env[k]); else if (typeof env[k] === 'number') S[k].value = env[k]; S.glit.value.copy(env.glit).normalize(); for (const k of ['shal', 'deep', 'refl', 'leafC']) W[k].value.copy(env[k]); W.glit.value = env.glitW; W.trough.color.copy(env.refl); PT.mistC.value.copy(env.mistC); PT.lit.value.copy(env.lit);
    scene.fog.color.copy(env.fog); scene.fog.near = env.fogN; scene.fog.far = env.fogF; U.uFogC.value.copy(env.fog); U.uFogR.value.set(env.fogN, env.fogF); U.uInk.value.copy(env.ink); U.uRim.value.copy(env.rim); U.uLamp.value = env.lamp;
    for (const k in K) K[k].value = env[k]; bloom.strength = env.bloom; grade.uniforms.warm.value = env.warm; for (const g of glows) g.material.opacity = g.userData.k * L2 * .42; for (const m of lamps.paper) m.color.copy(m.userData.day).lerp(m.userData.night, env.lamp); for (const l of lights) l.intensity = l.userData.i * L2; LS.forEach((v, i) => U.uLc.value[i].copy(v).multiplyScalar(L2 * .8)); audio.night(env.dark);
  };
  function setMode(m, dur = 3) {
    if (!MODES[m]) return; mode = m; document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
    const A = copy(env), Z = MODES[m], o = { t: 0 }; envTw?.kill(); envTw = gsap.to(o, { t: 1, duration: dur, ease: 'sine.inOut', onUpdate() { for (const k in Z) if (Z[k]?.isColor) env[k].lerpColors(A[k], Z[k], o.t); else if (Z[k]?.isVector3) env[k].lerpVectors(A[k], Z[k], o.t); else env[k] = A[k] + (Z[k] - A[k]) * o.t; applyEnv(); } }); if (!dur) envTw.progress(1);
  }

  // ---------- 相机 ----------
  const ctl = new OrbitControls(camera, $('gl')); Object.assign(ctl, { enableDamping: true, dampingFactor: .06, minDistance: 1.6, maxDistance: 60, maxPolarAngle: Math.PI * .56, rotateSpeed: .6, zoomSpeed: .8, panSpeed: .6 });
  const T0 = TREES[0], VIEWS = { all: [V(-6.4, 9.2, 40), V(-2.7, 4, 0), 34], pool: [V(-4.4, 3.3, 10.4), V(.9, .75, 1.6), 46], eng: [fromInn(1.5, 1.95, 6.6), fromInn(-.1, 1.75, .6), 46], tree: [V(-.6, 4.4, 7.2), V(5.4, 6.2, -2.6), 46] };
  let camTw; const fit = () => Math.max(1, Math.pow(1.5 / camera.aspect, .74)), P = V(), T = V();
  const frameAll = (P, T) => { if (camera.aspect < 1) { P.x += 2.4; T.x += 2.4; T.y += 1; } else if (innerWidth < 1280) { T.y += 1; P.sub(T).multiplyScalar(1.1).add(T); } P.sub(T).multiplyScalar(fit()).add(T); };
  function goView(v, dur = 2.8) {
    if (!VIEWS[v]) return; view = v; touched = false; document.querySelectorAll('[data-view]').forEach(b => { const on = b.dataset.view === v; b.setAttribute('aria-pressed', on); if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 60, behavior: 'smooth' }); }); camTw?.kill(); ctl.enabled = false; if (calm) dur = 0;
    const p0 = camera.position.clone(), t0 = ctl.target.clone(), f0 = camera.fov, [p, t, f] = VIEWS[v], o = { k: 0 }, f1 = v === 'all' ? f : camera.aspect < 1 ? Math.min(f + 14, 70) : f; P.copy(p); T.copy(t); if (v === 'all') frameAll(P, T); else if (camera.aspect < 1) P.sub(T).multiplyScalar(1.12).add(T); const P1 = P.clone(), T1 = T.clone();
    const run = () => { camera.position.lerpVectors(p0, P1, o.k); camera.position.y += Math.sin(o.k * Math.PI) * 1.8; ctl.target.lerpVectors(t0, T1, o.k); camera.fov = f0 + (f1 - f0) * o.k; camera.updateProjectionMatrix(); camera.lookAt(ctl.target); };
    camTw = gsap.to(o, { k: 1, duration: dur, ease: 'power2.inOut', onUpdate: run, onComplete() { run(); ctl.enabled = true; } }); if (!dur) camTw.progress(1);
  }
  const grab = () => { $('hint').style.opacity = 0; touched = true; if (camTw?.isActive()) { camTw.kill(); ctl.enabled = true; } };

  // ---------- 点击 ----------
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let dn = null, hitPt;
  const at = e => { m2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(m2, camera); const r = []; for (const h of hits) h.raycast(ray, r); r.sort((a, b) => a.distance - b.distance); hitPt = r[0]?.point; return r[0]?.object.userData; };
  const say = t => { $('say').textContent = t; gsap.killTweensOf('#say'); gsap.fromTo('#say', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .35 }); gsap.to('#say', { opacity: 0, delay: 2.8, duration: .6 }); };
  const LINES = { noren: '掀开暖帘，热气就扑到脸上来了', lamp: '灯笼上写着「湯」，晚上最好认', tea: '焙茶刚好不烫口，再配一颗小团子', oke2: '咔嗒，木桶叠得整整齐齐', oke: '小木桶载着毛巾，慢慢漂远了', lantern: '石灯笼摸上去，还是温的', floor: '地灯照着落叶，像铺了一小块地毯', capy: '水豚眯起眼睛，它说再泡五分钟', water: '水温四十一度，刚刚好', spout: '泉水从山里来，一路都是热的' };
  const KON = ['咚——竹筒低头，水面一圈圈漾开', '叮咚，叮咚，水珠跳进池子里', '咚。然后，院子更安静了'];
  function tip() { audio.start(); if (shi.tip(true)) { say(KON[shi.st.n % 3]); fx.spark(shi.land.x, WL + .3, shi.land.z, '#c8f4f0'); } }
  function poke(h, pt) { audio.start(); if (h.kind === 'shishi') return tip(); const p = pt || h;
    ({ capy() { audio.capy(); gsap.fromTo(pool.cap.rotation, { z: 0 }, { z: .22, duration: .35, yoyo: true, repeat: 3, ease: 'sine.inOut' }); ripple(h.x, h.z, .9); }, water() { ripple(p.x, p.z, 1.1); ripple(p.x, p.z, .6, .35); audio.drip(Math.floor(Math.abs(p.x) * 2)); fx.splash(p.x, WL + .03, p.z); }, oke() { audio.clack(); ripple(h.x, h.z, .8); }, oke2: () => audio.clack(), lamp: () => audio.bell(), noren: () => audio.bell(), spout() { audio.pour(true); gsap.killTweensOf(PT.burst); gsap.timeline().to(PT.burst, { value: 1, duration: .8 }).to(PT.burst, { value: 0, duration: 5 }); } }[h.kind] || (() => audio.soft()))(); say(LINES[h.kind]); if (h.kind !== 'water') fx.spark(h.x, h.y + .25, h.z + .2); }
  const cv = $('gl'); cv.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; grab(); }); cv.addEventListener('wheel', grab, { passive: true });
  cv.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6) { const h = at(e); if (h) poke(h, hitPt); } dn = null; });
  cv.addEventListener('pointermove', e => { if (dn || e.pointerType !== 'mouse') return; cv.style.cursor = at(e) ? 'pointer' : ''; });

  // ---------- 面板 ----------
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { audio.start(); setMode(b.dataset.mode); }); document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { audio.start(); goView(b.dataset.view); });
  const word = (v, w) => v < .04 ? w[0] : v < .35 ? w[1] : v < .72 ? w[2] : w[3];
  const bind = (id, get, set, words) => { const paint = () => { $(id + 'v').textContent = word(get(), words); $(id).style.setProperty('--p', get() * 100 + '%'); audio.wind(leaf * .8); }; $(id).value = get(); $(id).oninput = e => { set(+e.target.value); audio.start(); paint(); }; paint(); return paint; };
  const p1 = bind('steam', () => steam, v => steam = v, ['水面清亮', '薄薄一层', '热气腾腾', '白雾茫茫']), p2 = bind('leaf', () => leaf, v => leaf = v, ['叶子停着', '偶尔一片', '缓缓飘落', '红叶如雨']); $('tip').onclick = tip;
  $('snd').onclick = () => { audio.start(); muted = !muted; audio.mute(muted); $('snd').setAttribute('aria-pressed', !muted); $('snd').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); };
  $('fold').onclick = () => { const h = $('panel').classList.toggle('folded'); size(); $('fold').setAttribute('aria-expanded', !h); $('fold').setAttribute('aria-label', h ? '展开面板' : '收起面板'); };
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'k' || e.key === 'K') tip(); const i = '1234'.indexOf(e.key); if (e.key && i >= 0) goView(['pool', 'eng', 'tree', 'all'][i]); });

  // ---------- 渲染循环 ----------
  const size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; ctl.maxDistance = Math.max(60, 46 * fit()); const ph = $('panel').classList.contains('folded') ? 0 : $('panel').offsetHeight; camera.setViewOffset(w, h, 0, Math.round(ph * .42), w, h); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); fx.px.value = dpr * h / 900; if (view === 'all' && !camTw?.isActive() && !touched) goView('all', 0); };
  let last = performance.now(), acc = 0, nf = 0, fc = 0;
  function frame(now) {
    const raw = now - last, dt = Math.min(raw / 1000, .1); last = now; const e = Math.min(1, dt * 1.8); leafNow += (leaf - leafNow) * e; PT.steam.value += (steam * env.steamK * 1.5 - PT.steam.value) * e; PT.leafN.value = leafNow < .02 ? 0 : .06 + leafNow * .94; const windNow = .12 + leafNow * .62; U.uR.value += dt; const t = U.uR.value, gust = .75 + .25 * Math.sin(t * .37) + .2 * Math.sin(t * .83 + 1);
    U.uT.value += dt * (.4 + windNow * 1.1); U.uWind.value = (.10 + windNow * 1.3) * gust; PT.wind.value += (windNow * .7 * gust - PT.wind.value) * Math.min(1, dt * .8); PT.fall.value += dt * (.10 + leafNow * 1.35); PT.drift.value += dt * (.05 + leafNow * 1.5) * gust; pool.update(t, dt, leafNow); shi.update(t);
    if (!camTw?.isActive()) ctl.update(); audio.update();
    if (shadowDirty || ++fc % 2 === 0) { sun.shadow.needsUpdate = true; shadowDirty = false; } // 阴影隔帧更新
    grade.uniforms.t.value = t % 10; comp.render(dt);
    // 自适应清晰度：连续低于约 52 帧就降低渲染分辨率
    if (!window.__noAdapt && !document.hidden && raw < 250) { acc += raw; if (++nf === 45) { if (acc / nf > 19.2 && dpr > .75) { dpr = Math.max(.75, dpr * .86); size(); } acc = nf = 0; } }
  }
  applyEnv(); addEventListener('resize', size); size(); goView('all', 0); if (saved.mode && saved.mode !== 'noon') setMode(saved.mode, 0); if (saved.view && saved.view !== 'all') goView(saved.view, 0);
  await step(95, '水温刚刚好'); renderer.compile(scene, camera); frame(performance.now()); await step(100, '欢迎光临'); gsap.to('#load', { opacity: 0, duration: 1, onComplete: () => $('load').remove() });
  if (!calm && !saved.view) { const o = { k: 1 }, p = VIEWS.all[0].clone(), t = VIEWS.all[1].clone(); frameAll(p, t); camTw = gsap.to(o, { k: 0, duration: 5.5, ease: 'power3.out', onUpdate() { const q = p.clone().sub(t).applyAxisAngle(V(0, 1, 0), -o.k * .5).multiplyScalar(1 + o.k * .3); q.y += o.k * 3; camera.position.copy(t).add(q); ctl.target.copy(t); camera.lookAt(t); } }); }
  last = performance.now(); renderer.setAnimationLoop(frame);
  Promise.allSettled([document.fonts.load('400 40px "Yuji Syuku"', 'もみじ湯ゆ')]).then(() => { for (const x of textTex) x.userData.redraw(); });
  window.claude?.hot?.snapshot(() => ({ mode, leaf, steam, view }));
  window.__onsen = { goView, setMode, poke, tip, shi, pool, W, PT, fx, hits, camera, ctl, renderer, scene, U, S, env, applyEnv, frame, set(l, s) { leaf = leafNow = l; if (s != null) steam = s; PT.steam.value = steam * env.steamK * 1.5; p1(); p2(); }, stopAnim: () => renderer.setAnimationLoop(null) };
}
const go = d => boot(d || {}).catch(e => { console.error(e); $('ltxt').textContent = '场景没有加载成功，请刷新页面再试一次。'; });
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
