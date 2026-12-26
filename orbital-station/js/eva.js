// 太空行走：两段式机械臂反向运动学，把航天员送到太阳翼旁的检修箱；含头盔视角机位
import * as THREE from 'three';
import gsap from 'gsap';
import { lampPoints } from './fx.js';
import { U, smooth } from './core.js';
import { audio } from './audio.js';

const V = (...a) => new THREE.Vector3(...a), L1 = 3.6, L2 = 3.62, clamp1 = v => Math.min(1, Math.max(-1, v));
export const BOX = V(8.46, 3.98, .28);
export function buildEva(st, say, paint) {
  const E = { on: false, k: 0, state: 'idle', fix: 0, lx: 0, ly: 0 }, T = V(7.72, 3.12, .28), base = V(2.3, 5e-1 + 2.05 + .25 + .3, .9), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), f = V();
  // 目标姿态：肩部朝向、两段连杆夹角（肘部向上）
  const d = T.clone().sub(base), r = Math.hypot(d.x, d.z), D = Math.hypot(r, d.y), bend = Math.acos(clamp1((D * D - L1 * L1 - L2 * L2) / (2 * L1 * L2))), lean = Math.atan2(r, d.y) - Math.atan2(L2 * Math.sin(bend), L1 + L2 * Math.cos(bend)), G = { y: Math.atan2(-d.z, d.x), a: -lean, b: -bend };
  const head = lampPoints([{ p: [-.16, .70, .10], c: '#eaf4ff', s: .34, b: 0, ph: 0 }, { p: [.16, .70, .10], c: '#eaf4ff', s: .34, b: 0, ph: 0 }]), red = lampPoints([{ p: [BOX.x - .115, BOX.y + .10, BOX.z - .06], c: '#ff2a1c', s: .22, b: 1, ph: 0 }]), green = lampPoints([{ p: [BOX.x - .115, BOX.y + .10, BOX.z - .06], c: '#25ff6a', s: .22, b: 0, ph: 0 }]), spark = lampPoints([{ p: [BOX.x - .12, BOX.y - .05, BOX.z - .06], c: '#9fd0ff', s: .45, b: 0, ph: 0 }]); st.eva.add(head); st.G.add(red, green, spark); green.visible = spark.visible = false;
  let tw; const go = (k, done) => { tw?.kill(); audio.servo(); tw = gsap.to(E, { k, duration: Math.max(.5, Math.abs(k - E.k) * 7), ease: 'sine.inOut', onComplete: done }); };
  E.start = () => { if (E.on) return; E.on = true; E.state = 'go'; E.fix = 0; green.visible = false; red.visible = true; say('机械臂正把航天员送往太阳翼'); paint(); go(1, () => { E.state = 'work'; say('到位，开始检修'); audio.radio(); paint(); }); };
  E.stop = () => { if (!E.on) return; E.on = false; E.state = 'back'; spark.visible = false; say('收工，返回待命位置'); paint(); go(0, () => { E.state = 'idle'; paint(); }); };
  E.reset = () => { tw?.kill(); E.on = false; E.k = 0; E.state = 'idle'; spark.visible = false; paint(); };
  E.update = (t, dt, lamp, c) => {
    const k = E.k, m = (a, b) => a + (b - a) * k; st.arm.rotation.y = m(.55 + Math.sin(t * .09) * .16, G.y); st.a1.rotation.z = m(-.50 + Math.sin(t * .11) * .05, G.a) + Math.sin(k * Math.PI) * .22; st.a2.rotation.z = m(-1.02 + Math.sin(t * .08 + 1) * .08, G.b);
    st.a2.updateWorldMatrix(true, false); st.a2.getWorldQuaternion(q0); q1.setFromEuler(e.set(.10, Math.PI / 2 + .04 * Math.sin(t * .5), .02 * Math.sin(t * .7), 'YXZ')); q2.copy(q0).invert().multiply(q1); st.wr.quaternion.identity().slerp(q2, smooth(0, 1, k)); st.eva.rotation.set(Math.sin(t * .5) * .08 * (1 - k) + k * .03 * Math.sin(t * 1.7), (.5 + Math.sin(t * .23) * .25) * (1 - k), Math.sin(t * .37) * .06 * (1 - k));
    if (E.state === 'work' && E.fix < 1) { E.fix += dt / 11; const b = Math.sin(t * 2.1) > -.2 && Math.sin(t * 47) + Math.sin(t * 71) > .1; spark.visible = b; if (E.fix >= 1) { spark.visible = false; red.visible = false; green.visible = true; say('检修完成，太阳翼恢复满功率'); audio.beep(true); setTimeout(() => audio.beep(true), 160); } } else spark.visible = false;
    st.wr.updateWorldMatrix(true, true); p.set(0, .62, .42).applyMatrix4(st.eva.matrixWorld); U.uLp.value[6].set(p.x, p.y, p.z, 2.6); const a = (E.view ? 1 : .8) * Math.max(lamp, .45) * smooth(0, .15, k) * 1.5 + (spark.visible ? 1.2 : 0); U.uLc.value[6].set(.86 * a, .94 * a, a); head.visible = k > .05;
  };
  /** 头盔机位：camera 朝向航天员面前，可小幅转头 */
  E.pose = (pos, quat) => { st.eva.updateWorldMatrix(true, false); pos.set(0, .625, .20).applyMatrix4(st.eva.matrixWorld); st.eva.getWorldQuaternion(quat); quat.multiply(q1.setFromEuler(e.set(-.46 + E.ly, Math.PI + E.lx, 0, 'YXZ'))); };
  return E;
}
