// WebAudio 合成：水下低鸣、舒缓和声、气泡、声呐与开关音
let ac, out, nb, flowG, bubAt = 0, on = true;
const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, filt = (t, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; };
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = gain(on ? .8 : 0); const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; flowG = gain(.2); s.connect(filt('lowpass', 210)).connect(flowG).connect(out); s.start(); const f = filt('lowpass', 540), p = gain(.05); f.connect(p).connect(out);
    for (const [q, v, l] of [[73.4, .45, .037], [110, .32, .029], [146.8, .24, .047], [220, .14, .041], [277.2, .08, .033]]) { const o = ac.createOscillator(), g = gain(v), k = ac.createOscillator(), kg = gain(v * .6); o.type = 'sine'; o.frequency.value = q; k.frequency.value = l; k.connect(kg).connect(g.gain); o.connect(g).connect(f); o.start(); k.start(); }
  },
  mute(v) { on = !v; if (ac) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .08); },
  tone(f, a, d, v, type = 'sine', at = 0, f2) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); },
  update(t, flow) { if (!ac || !on) return; flowG.gain.setTargetAtTime(.10 + flow * .28, ac.currentTime, .3); if (t > bubAt) { for (let i = 0, n = 2 + Math.random() * 4; i < n; i++) { const f = 420 + Math.random() * 700; this.tone(f, .006, .10, .012, 'sine', i * .07 + Math.random() * .05, f * 1.7); } bubAt = t + (1.2 + Math.random() * 3) / (.4 + flow * 1.5); } },
  ping() { this.tone(1180, .008, 1.7, .10, 'sine', 0, 1120); this.tone(1180, .01, 1.5, .035, 'sine', .75, 1120); }, click(up) { this.tone(up ? 360 : 240, .004, .10, .08, 'square', 0, up ? 520 : 160); this.tone(90, .01, .3, .08, 'triangle', .03, 60); }, shimmer() { for (let i = 0; i < 5; i++) this.tone([523, 659, 784, 988, 1175][i], .02, .9, .03, 'sine', i * .09); },
};
