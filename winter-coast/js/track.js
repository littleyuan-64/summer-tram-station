// 轨道曲线与岛屿轮廓：所有模块共用
import * as THREE from 'three';
import { clamp, smooth, noise2 } from './core.js';

export const SEA = -1.5; // 平均海面高度
// 直线穿过道口，离岸后向左弯向海平线，最后贴着水面笔直远去
const X1 = 14, RAD = 70, BEND = 1.02, ARC = RAD * BEND, END = 330;
export const trackY = s => .14 - 1.2 * smooth(13, 36, s);
export const track = { at(s, o = new THREE.Vector3()) {
  s = clamp(s, -60, END); const y = trackY(s); if (s <= X1) return o.set(s, y, 0);
  const a = Math.min(s - X1, ARC) / RAD; o.set(X1 + Math.sin(a) * RAD, y, -(1 - Math.cos(a)) * RAD); const r = s - X1 - ARC; if (r > 0) { o.x += Math.cos(BEND) * r; o.z -= Math.sin(BEND) * r; } return o;
}, dir(s, o = new THREE.Vector3()) { const a = clamp((s - X1) / RAD, 0, BEND); return o.set(Math.cos(a), 0, -Math.sin(a)); } };
const e0 = track.at(X1 + ARC); export const TAIL = [e0.x, e0.z, Math.cos(BEND), -Math.sin(BEND)];

export const LAND = { x0: -29, x1: 15.5, z0: -6.2, z1: 9 };
export const outline = (() => { const p = [], { x0, x1, z0, z1 } = LAND, c = (cx, cz, r, a, n = 14) => { for (let i = 0; i <= n; i++) { const t = (a + i / n) * Math.PI / 2; p.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } };
  c(x1 - 4, z1 - 4, 4, 0); c(x0 + 6, z1 - 6, 6, 1); c(x0 + 5, z0 + 5, 5, 2); c(x1 - 2, z0 + 2, 2, 3);
  const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .6)); for (let k = 0; k < n; k++) { let x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; const w = z < z0 + 1 && x > -13 ? 0 : 1, l = Math.hypot(x + 7, z - 1) || 1, d = (noise2(x * .45 + 3, z * .45) - .5) * 1.5 * w; q.push([x + (x + 7) / l * d, z + (z - 1) / l * d]); } } return q; })();
export function shoreD(x, z) { // 到岸线的有符号距离，岸上为正
  let m = 1e9, inn = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const [ax, az] = outline[j], [bx, bz] = outline[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / Math.max(dx * dx + dz * dz, 1e-9)); m = Math.min(m, (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2); if ((az > z) !== (bz > z) && x < dx * (z - az) / (dz || 1e-9) + ax) inn = !inn; } return Math.sqrt(m) * (inn ? 1 : -1);
}
// 隧道山：高度剖面
export const PORTAL = -13;
const prof = z => smooth(-6.7, -3.7, z) * smooth(9.4, 3.4, z);
export function hillY(x, z) { if (x > PORTAL) return 0; const X = smooth(-29.5, -21.5, x) * (1 + .26 * smooth(-13.5, -18.5, x)); return 6.7 * prof(z) * X * Math.pow(smooth(-.1, 2.2, shoreD(x, z)), .6) + (noise2(x * .5, z * .5) - .5) * .9 * smooth(-13.6, -16, x) * prof(z); }
