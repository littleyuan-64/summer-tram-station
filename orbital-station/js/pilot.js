// 手动驾驶：飞船第一视角、六向姿控、瞄准标线与对接判定。1 个场景单位 = 2 米
import * as THREE from 'three';
import gsap from 'gsap';
import { clamp } from './core.js';
import { audio } from './audio.js';

const $ = id => document.getElementById(id), DEG = 180 / Math.PI;
export const LIM = { v: .30, off: .16, roll: 5 / DEG }; // 接触时的上限：速度 0.6 米/秒、偏差 0.32 米、滚转 5 度
const KEYS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', w: 'f', s: 'b', a: 'ql', d: 'qr' };

export function buildPilot({ S, target, camera, onDock, onExit, say }) {
  const P = { on: false, ready: false, held: new Set(), jx: 0, jy: 0, vx: 0, vy: 0, vd: 0, vr: 0, time: 0, tries: 0, shake: 0, beep: 0 }, v = new THREE.Vector3();
  const clear = () => { P.held.clear(); P.jx = P.jy = 0; $('stick').firstElementChild.style.transform = ''; }, card = o => { $('card').hidden = !o; if (o) { $('cardt').textContent = o; $('again').focus({ preventScroll: true }); } };
  /** 把飞船放到走廊起点：每次的偏差和滚转都不同 */
  P.start = () => {
    clear(); card(null); gsap.killTweensOf(S, 'd,x,y,r,sway'); P.on = true; P.ready = false; P.vx = P.vy = P.vd = P.vr = P.time = P.tries = P.shake = 0; const sg = () => Math.random() < .5 ? -1 : 1, near = S.d < 6;
    if (S.state === 'docked') audio.latch(); S.state = 'manual'; S.jet.fill(0); say(near ? '后退到走廊起点' : '切换到手动驾驶');
    gsap.to(S, { d: 11.5, x: sg() * (1.5 + Math.random() * .7), y: sg() * (.8 + Math.random() * .6), r: sg() * (.18 + Math.random() * .12), sway: 0, duration: near ? 4 : 2.6, ease: 'sine.inOut', onComplete() { P.ready = true; say('控制权交给你，对准十字慢慢靠近'); } });
  };
  P.stop = () => { clear(); card(null); P.on = P.ready = false; audio.thrust(0); if (S.state === 'manual') { gsap.killTweensOf(S, 'd,x,y,r,sway'); S.jet.fill(0); S.state = 'drift'; S.wait = 5; gsap.to(S, { x: 0, y: 0, r: 0, sway: 1, d: Math.max(S.d, 7), duration: 5, ease: 'sine.inOut' }); } };
  const bounce = why => { P.tries++; P.vd = clamp(P.vd * -.55, -.55, -.22); P.vx *= -.4; P.vy *= -.4; P.vr += (Math.random() - .5) * .10; S.d = .01; P.shake = 1; audio.clank(); say(why); };
  const capture = off => {
    P.ready = false; clear(); S.jet.fill(0); audio.thrust(0); const t = Math.round(P.time), cm = Math.round(off * 200), n = P.tries; gsap.to(S, { d: 0, x: 0, y: 0, r: 0, duration: 1.1, ease: 'power2.out', onComplete() { S.sway = 1; onDock(); card(`用时 ${t} 秒，接触偏差 ${cm} 厘米${n ? `，之前弹开 ${n} 次` : '，一次成功'}`); } });
  };
  P.update = dt => {
    if (!P.on) return; const h = k => P.held.has(k) ? 1 : 0, live = P.ready; P.shake = Math.max(0, P.shake - dt * 1.6);
    if (live) {
      P.time += dt; const sx = clamp(h('r') - h('l') + P.jx, -1, 1), sy = clamp(h('u') - h('d') + P.jy, -1, 1), sf = h('f') - h('b'), sq = h('ql') - h('qr'), c = Math.cos(S.r), s = Math.sin(S.r);
      const damp = (q, on, k) => on ? q : q * Math.exp(-k * dt); // 松手后姿控系统缓慢消掉横移与滚转；前进速度保留，需要自己刹车
      P.vx = clamp(damp(P.vx, sx || sy, .55) + (sx * c - sy * s) * .42 * dt, -.9, .9); P.vy = clamp(damp(P.vy, sx || sy, .55) + (sx * s + sy * c) * .42 * dt, -.9, .9); P.vr = clamp(damp(P.vr, sq, .9) + sq * .22 * dt, -.35, .35); P.vd = clamp(P.vd + sf * .34 * dt, -.8, 1.3);
      S.x += P.vx * dt; S.y += P.vy * dt; S.r += P.vr * dt; S.d -= P.vd * dt; for (const k of ['x', 'y']) if (Math.abs(S[k]) > 5) { S[k] = Math.sign(S[k]) * 5; P['v' + k] = 0; } if (S.d > 15) { S.d = 15; P.vd = Math.max(P.vd, 0); }
      S.jet[0] = Math.max(0, -sx) * .8; S.jet[1] = Math.max(0, sx) * .8; S.jet[2] = Math.max(0, -sy) * .8; S.jet[3] = Math.max(0, sy) * .8; S.jet[4] = S.jet[5] = sf < 0 ? .9 : 0; S.jet[6] = sf > 0 ? 1 : 0; audio.thrust(Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sf), Math.abs(sq) * .6));
      const off = Math.hypot(S.x, S.y), rr = Math.atan2(Math.sin(S.r), Math.cos(S.r)); if (S.d <= 0) { if (P.vd > LIM.v) bounce('太快了，被弹开。靠近时按后退减速'); else if (off > LIM.off) bounce('没对准，被弹开。先让十字回到中心'); else if (Math.abs(rr) > LIM.roll) bounce('机身歪了，被弹开。先摆正滚转'); else { S.r = rr; capture(off); } }
      P.beep -= dt; if (P.beep <= 0) { audio.beep(off < LIM.off && Math.abs(rr) < LIM.roll); P.beep = clamp(S.d * .14, .22, 1.6); }
    }
    // ---------- 仪表 ----------
    const off = Math.hypot(S.x, S.y), deg = Math.atan2(Math.sin(S.r), Math.cos(S.r)) * DEG, near = S.d < 4, set = (id, t, ok) => { const e = $(id); if (e.textContent !== t) e.textContent = t; e.dataset.ok = ok; };
    set('hd', (S.d * 2).toFixed(1) + ' 米', 1); set('hv', (P.vd * 2).toFixed(2) + ' 米/秒', P.vd <= LIM.v || !near ? 1 : 0); set('ho', (off * 2).toFixed(2) + ' 米', off <= LIM.off ? 1 : 0); set('hr', deg.toFixed(1).replace('-0.0', '0.0') + '°', Math.abs(deg) <= LIM.roll * DEG ? 1 : 0);
    v.copy(target).project(camera); const vis = v.z < 1 && S.state === 'manual' && live, x = clamp(v.x, -.88, .88) * innerWidth / 2, y = clamp(-v.y, -.80, .80) * innerHeight / 2; $('mk').style.opacity = vis ? 1 : 0; $('mk').style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${deg.toFixed(2)}deg)`; $('mk').dataset.ok = off <= LIM.off && Math.abs(deg) <= LIM.roll * DEG ? 1 : 0;
  };
  // ---------- 输入：键盘、摇杆、按住式按钮 ----------
  addEventListener('keydown', e => { if (!P.on || e.metaKey || e.ctrlKey || e.altKey) return; const k = KEYS[e.key] || KEYS[e.key.toLowerCase()]; if (e.key === 'Escape') { onExit(); e.preventDefault(); } else if (k) { P.held.add(k); e.preventDefault(); } });
  addEventListener('keyup', e => { const k = KEYS[e.key] || KEYS[e.key.toLowerCase()]; if (k) P.held.delete(k); }); addEventListener('blur', clear);
  const st = $('stick'), nub = st.firstElementChild, mv = e => { const b = st.getBoundingClientRect(), R = b.width * .36; let x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; const l = Math.hypot(x, y), k = l > R ? R / l : 1; x *= k; y *= k; nub.style.transform = `translate(${x}px,${y}px)`; P.jx = Math.abs(x) < R * .15 ? 0 : x / R; P.jy = Math.abs(y) < R * .15 ? 0 : -y / R; };
  st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); mv(e); }); st.addEventListener('pointermove', e => { if (st.hasPointerCapture(e.pointerId)) mv(e); }); for (const t of ['pointerup', 'pointercancel']) st.addEventListener(t, () => { P.jx = P.jy = 0; nub.style.transform = ''; });
  document.querySelectorAll('[data-hold]').forEach(b => { const k = b.dataset.hold; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); P.held.add(k); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(t, () => P.held.delete(k)); b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { P.held.add(k); e.preventDefault(); } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') P.held.delete(k); }); b.addEventListener('contextmenu', e => e.preventDefault()); });
  $('again').onclick = P.start; $('leave').onclick = $('quit').onclick = onExit;
  return P;
}
