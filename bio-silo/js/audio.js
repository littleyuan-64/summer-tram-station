// WebAudio 合成：通风低鸣、植物灯电流声、电梯马达、到站铃、滴水与警戒提示音
let ac, out, nb, motG, motO, fanG, humG, dripAt = 0, on = true;
const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, filt = (t, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; };
const osc = (type, f, v, to) => { const o = ac.createOscillator(), g = gain(v); o.type = type; o.frequency.value = f; o.connect(g).connect(to); o.start(); return o; };
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = gain(on ? .8 : 0); const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); fanG = gain(.12); s.connect(filt('lowpass', 260)).connect(fanG).connect(out); const f2 = gain(.012); s.connect(filt('bandpass', 1400, .6)).connect(f2).connect(out);
    humG = gain(.02); humG.connect(out); osc('sine', 100, .8, humG); osc('sine', 200, .3, humG); osc('triangle', 400, .05, humG);
    motG = gain(0); const mf = filt('lowpass', 620); mf.connect(motG).connect(out); motO = [osc('sawtooth', 62, .30, mf), osc('triangle', 124, .32, mf)]; const mn = gain(.35); s.connect(filt('bandpass', 420, 1.2)).connect(mn).connect(motG);
  },
  mute(v) { on = !v; if (ac) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .08); },
  tone(f, a, d, v, type = 'sine', at = 0, f2) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); },
  update(t, v, grow) { if (!ac || !on) return; const n = ac.currentTime, k = Math.min(1, Math.abs(v) / 2.5); motG.gain.setTargetAtTime(k ? .025 + k * .05 : 0, n, .15); motO[0].frequency.setTargetAtTime(48 + k * 46, n, .15); motO[1].frequency.setTargetAtTime(96 + k * 92, n, .15); humG.gain.setTargetAtTime(.006 + grow * .016, n, .4); if (t > dripAt) { const f = 700 + Math.random() * 600; this.tone(f, .004, .16, .022, 'sine', 0, f * 1.9); this.tone(f * .98, .004, .2, .007, 'sine', .16, f * 1.8); dripAt = t + 1.4 + Math.random() * 3.6; } },
  ding() { this.tone(988, .005, .9, .07); this.tone(784, .005, 1.2, .07, 'sine', .26); }, click() { this.tone(420, .003, .07, .05, 'square', 0, 300); }, door() { this.tone(180, .05, .7, .03, 'triangle', 0, 120); }, alarm() { this.tone(440, .12, 1.1, .035, 'triangle', 0, 392); },
};
