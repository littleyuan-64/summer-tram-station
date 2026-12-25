// 坡道中心线、地形高度、书屋位置：所有模块共用
import * as THREE from 'three';
import { clamp, smooth, noise2 } from './core.js';

export const TOWN = -19;                      // 山脚小镇的地面高度
const L1 = 11.5, R = 6, A = 1.396, L2 = R * A, X = -1, CX = 5; // 直坡 → 右弯 → 上段
const EX = CX - R * Math.cos(A), EZ = -R * Math.sin(A), DX = Math.sin(A), DZ = -Math.cos(A);
export const S0 = -.75, S1 = 29.2, HALF = 1.9;
export const H = s => .21 * Math.min(s, L1) + .12 * clamp(s - L1, 0, L2) + .2 * Math.max(0, s - L1 - L2);
/** 里程 s、横向偏移 d（右侧为正）→ 世界坐标 */
export function at(s, d = 0, y = 0) {
  if (s < L1) return new THREE.Vector3(X + d, H(s) + y, L1 - s);
  const t = (s - L1) / R; if (t < A) return new THREE.Vector3(CX - (R - d) * Math.cos(t), H(s) + y, -(R - d) * Math.sin(t));
  const l = s - L1 - L2; return new THREE.Vector3(EX + DX * l - DZ * d, H(s) + y, EZ + DZ * l + DX * d);
}
export const yaw = s => -clamp((s - L1) / R, 0, A);     // 朝上坡方向的偏航角
export function near(x, z) {
  if (z > 0) return { s: L1 - z, d: x - X }; const t = Math.atan2(-z, CX - x);
  if (t < A) return { s: L1 + R * t, d: R - Math.hypot(x - CX, z) }; const a = x - EX, b = z - EZ; return { s: L1 + L2 + a * DX + b * DZ, d: -a * DZ + b * DX };
}
// 书屋
export const SHOP = { x: -4.1, z: -9.1, y: 2.95, ry: .46, w: 3.2, d: 2.3 };
const cs = Math.cos(SHOP.ry), sn = Math.sin(SHOP.ry);
export const toShop = (x, z) => { const a = x - SHOP.x, b = z - SHOP.z; return [a * cs - b * sn, a * sn + b * cs]; };
export const fromShop = (x, y, z) => new THREE.Vector3(SHOP.x + x * cs + z * sn, SHOP.y + y, SHOP.z - x * sn + z * cs);
export const BENCH = { x: -6.5, z: 3.4, y: H(8) };
const terrace = z => 1.5 + (L1 - z) * .17;
export const wallTop = (x, z) => { const { s, d } = near(x, z), h = H(s); let t = terrace(z); t += (h - t) * smooth(14, 18.5, s) * smooth(7, 2.6, d); return t; };
/** 地面高度（路面以下略低，由路面网格盖住） */
export function ground(x, z) {
  const { s, d } = near(x, z), h = H(s); if (d > 2.56) return wallTop(x, z); if (Math.abs(d) < 2) return h - .16; if (d > 0) return h - .02;
  let y = s < L1 ? h - Math.max(0, -d - 3.7) * .07 : h - .02 + Math.max(0, -d - 3) * .03;
  const b = smooth(3.4, 1.9, Math.hypot(x - BENCH.x, z - BENCH.z)); y += (BENCH.y - y) * b;
  const [u, v] = toShop(x, z), q = Math.hypot(Math.max(0, Math.abs(u) - 3.9), Math.max(0, v - 4.7, -2.9 - v)); y += (SHOP.y - y) * smooth(1.5, .05, q); return y;
}
export const outline = (() => { const p = [], x0 = -11.6, x1 = 13.1, z0 = -14, z1 = 12.3, c = (a, b, r, t) => { for (let i = 0; i <= 14; i++) { const q = (t + i / 14) * Math.PI / 2; p.push([a + Math.cos(q) * r, b + Math.sin(q) * r]); } };
  c(x1 - 4, z1 - 4, 4, 0); c(x0 + 4, z1 - 4, 4, 1); c(x0 + 5, z0 + 5, 5, 2); c(x1 - 4, z0 + 4, 4, 3); const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .32)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, m = near(x, z), w = Math.abs(m.d) < 4 && (m.s < 2 || m.s > 26) ? .1 : 1, l = Math.hypot(x, z), e = (noise2(x * .5 + 3, z * .5) - .5) * 1.1 * w; q.push([x + x / l * e, z + z / l * e]); } } return q; })();
export const inside = (x, z, m = 0) => { const s = 1 + m / 12; let q = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const [ax, az] = outline[i], [bx, bz] = outline[j]; if ((az > z * s) !== (bz > z * s) && x * s < (bx - ax) * (z * s - az) / (bz - az || 1e-9) + ax) q = !q; } return q; };
