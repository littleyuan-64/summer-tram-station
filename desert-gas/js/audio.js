// WebAudio 合成：荒漠夜风、蟋蟀、霓虹电流声、车灯开关、加油机铃、电话铃
let ac, out, nb, windG, windF, crG, buzG, creakAt = 6, gustAt = 0, on = true;
const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, filt = (t, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; };
const osc = (type, f, v, to) => { const o = ac.createOscillator(), g = gain(v); o.type = type; o.frequency.value = f; o.connect(g).connect(to); o.start(); return o; };
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = gain(on ? .8 : 0); const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); windF = filt('bandpass', 320, .8); windG = gain(.08); s.connect(windF).connect(windG).connect(out);
    crG = gain(0); crG.connect(out); for (const [f, r, v] of [[4150, 17, .5], [4620, 13.5, .32]]) { const am = gain(0), bu = gain(.5); osc('sine', f, v, am); osc('square', r, .5, am.gain); am.connect(bu).connect(crG); osc('sine', r / 24, .5, bu.gain); } // 蟋蟀：高频音按振翅节奏开合，再分成一段段
    buzG = gain(0); const bf = filt('bandpass', 900, .5); bf.connect(buzG).connect(out); osc('sawtooth', 120, .4, bf); osc('square', 240, .12, bf);
  },
  mute(v) { on = !v; if (ac) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .08); },
  tone(f, a, d, v, type = 'sine', at = 0, f2) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); },
  burst(f, d, v, q = 1) { if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), g = gain(v); s.buffer = nb; g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(filt('bandpass', f, q)).connect(g).connect(out); s.start(t, Math.random() * 3, d + .05); },
  /** night 蟋蟀音量；neon 招牌亮度；near 镜头与招牌的远近 0–1 */
  update(t, night, neon, near) { if (!ac || !on) return; const n = ac.currentTime; crG.gain.setTargetAtTime(.010 * night, n, .8); buzG.gain.setTargetAtTime(neon * (.002 + near * .011), n, .05); if (t > gustAt) { const k = Math.random(); windG.gain.setTargetAtTime(.04 + k * .10, n, 1.6); windF.frequency.setTargetAtTime(240 + k * 320, n, 1.8); gustAt = t + 2.5 + Math.random() * 4; } if (t > creakAt) { this.tone(520 + Math.random() * 160, .12, .42, .007, 'triangle', 0, 430); creakAt = t + 5 + Math.random() * 7; } },
  zap() { this.burst(3200, .07, .035, 1.4); }, click() { this.tone(420, .003, .07, .05, 'square', 0, 300); },
  lamp(v) { this.tone(v ? 210 : 170, .003, .06, .10, 'square', 0, 120); this.burst(1500, .05, .07); }, ding() { this.tone(1568, .004, 1.1, .06); this.tone(1568, .004, 1.3, .05, 'sine', .32); },
  ring() { for (let i = 0; i < 22; i++) { this.tone(i % 2 ? 1180 : 940, .004, .07, .035, 'triangle', i * .045); this.tone(i % 2 ? 1180 : 940, .004, .07, .035, 'triangle', 1.6 + i * .045); } }, streak() { this.burst(5200, .7, .010, .6); },
};
