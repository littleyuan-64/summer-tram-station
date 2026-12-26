// WebAudio 合成：舱内低频嗡鸣、缓慢和声、无线电提示、姿控喷气与对接锁合（真空无声，听到的都是舱内）
let ac, out, nb, hiss, on = true;
const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, filt = (t, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; };
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = gain(on ? .8 : 0); const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.connect(filt('lowpass', 150)).connect(gain(.16)).connect(out); s.start(); const f = filt('lowpass', 620), p = gain(.05); f.connect(p).connect(out);
    const h = ac.createBufferSource(); h.buffer = nb; h.loop = true; hiss = gain(0); h.connect(filt('bandpass', 760, .6)).connect(hiss).connect(out); h.start(1);
    for (const [q, v, l] of [[55, .5, .031], [82.4, .35, .043], [110.3, .25, .027], [164.8, .16, .053], [246.9, .09, .037]]) { const o = ac.createOscillator(), g = gain(v), k = ac.createOscillator(), kg = gain(v * .6); o.type = q > 100 ? 'sine' : 'triangle'; o.frequency.value = q; k.frequency.value = l; k.connect(kg).connect(g.gain); o.connect(g).connect(f); o.start(); k.start(); }
  },
  mute(v) { on = !v; if (ac) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .08); },
  tone(f, a, d, v, type = 'sine', at = 0, f2) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); },
  burst(f, d, v, at = 0, type = 'lowpass') { if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), g = gain(0); s.buffer = nb; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(filt(type, f)).connect(g).connect(out); s.start(t, Math.random() * 1.5); s.stop(t + d + .1); },
  thrust(v) { if (ac) hiss.gain.setTargetAtTime(v * .07, ac.currentTime, .05); }, beep(ok) { this.tone(ok ? 1320 : 880, .004, .09, .022); }, clank() { this.tone(70, .003, .7, .34, 'triangle', 0, 38); this.tone(410, .002, .4, .07, 'square', 0, 180); this.burst(1300, .35, .22); },
  radio() { this.burst(2400, .1, .06, 0, 'bandpass'); this.tone(2525, .005, .22, .03, 'sine', .08); }, puff() { this.burst(900, .28, .05, 0, 'bandpass'); }, latch() { this.tone(92, .003, .5, .30, 'triangle', 0, 42); this.burst(420, .3, .16); for (let i = 0; i < 3; i++) this.tone(320, .003, .07, .05, 'square', .5 + i * .16, 210); }, servo() { this.tone(140, .1, 1.2, .035, 'sawtooth', 0, 190); },
};
