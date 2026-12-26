// 组装动画：舱段编号由顶点属性 aPart 给出，偏移量写进 uAsm，全部合批网格不拆分
import * as THREE from 'three';
import gsap from 'gsap';
import { U, clamp } from './core.js';
import { audio } from './audio.js';

// 编号 → [出发方向, 开始时刻, 说明]；0 号为最先入轨的服务舱
const PLAN = [null, [[0, 0, 1], 1.0, '核心舱对接'], [[0, 0, 1], 5.6, '节点舱与对接口就位'], [[-1, 0, 0], 13.4, '实验舱 KIBOU 对接'], [[1, 0, 0], 14.6, '第二实验舱对接'], [[-1, 0, 0], 7.6, '侧舱与穹顶观察窗对接'], [[0, 1, 0], 3.4, '中央桁架安装'], [[-1, 0, 0], 9.6, '两侧桁架延伸'], [[1, 0, 0], 10.4, ''], [[1, 0, 0], 8.2, ''], [[0, .25, -1], 12.0, '散热板安装']], D = 3.0, LONG = 26;
const out = u => 1 - Math.pow(1 - u, 3.2);
export function buildAssembly(st, say) {
  const A = { on: false, t: 0 }, off = U.uAsm.value, base = st.movers.map(m => m.obj.position.clone()); let tw, done = new Set();
  const set = t => {
    for (let i = 1; i < PLAN.length; i++) { const [d, t0, cap] = PLAN[i], u = clamp((t - t0) / D), k = (1 - out(u)) * LONG; off[i].set(d[0] * k, d[1] * k, d[2] * k, t < t0 ? 1 : 0); if (u >= 1 && !done.has(i)) { done.add(i); audio.latch(); if (cap) say(cap); } }
    st.movers.forEach((m, i) => { const o = off[m.part]; m.obj.position.set(base[i].x + o.x, base[i].y + o.y, base[i].z + o.z); m.obj.visible = o.w < .5; });
    st.wings.forEach((w, i) => { const u = clamp((t - 17.2 - (i >> 1) * .55) / 3.2), s = u * u * (3 - 2 * u); w.scale.y = .035 + .965 * s; }); if (t > 17.2 && !done.has('w')) { done.add('w'); say('太阳翼展开'); audio.servo(); }
    [...st.radars, st.arm].forEach((g, i) => { const u = clamp((t - 20.6 - i * .4) / 1.1), s = u < 1 ? out(u) : 1; g.scale.setScalar(Math.max(.001, s)); }); st.points.visible = t > 23.4;
  };
  A.end = () => { tw?.kill(); for (const o of off) o.set(0, 0, 0, 0); st.movers.forEach((m, i) => { m.obj.position.copy(base[i]); m.obj.visible = true; }); st.wings.forEach(w => { w.scale.y = 1; }); for (const g of [...st.radars, st.arm]) g.scale.setScalar(1); st.points.visible = true; A.on = false; };
  A.begin = () => { done = new Set(); A.on = true; A.t = 0; set(0); say('服务舱率先入轨'); }; A.play = fin => { tw = gsap.to(A, { t: 25, duration: 25, ease: 'none', onUpdate: () => set(A.t), onComplete: fin }); }; A.set = set; return A;
}
/** 组装时的分段编号：按零件中心所在位置归类 */
export function partOf(x, y, z) { if (y > 1.30 && z > -7.5 && z < 3.2) return x < -6.95 ? 7 : x > 6.95 ? 8 : z < -.95 ? 10 : 6; if (z > 7.2) return 2; if (z > 4.55) return x < -1.02 ? 3 : x > 1.02 ? 4 : 2; if (z > -2.25) return x < -1.02 ? 5 : x > 1.02 ? 9 : 1; return 0; }
