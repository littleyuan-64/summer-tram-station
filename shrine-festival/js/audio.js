// WebAudio 合成：虫鸣、溪水、风铃、祭典太鼓、烟花、摇铃
let ac, out, crickets, stream, dawn, on = true, nextT = 0, beat = 0, chimeAt = 0, nbuf, drums = 1;
const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, filt = (t, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; };
const src = loop => { const s = ac.createBufferSource(); s.buffer = nbuf; s.loop = loop; return s; };
const lfo = (f, d, p) => { const o = ac.createOscillator(), g = gain(d); o.frequency.value = f; o.connect(g).connect(p); o.start(); };
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = gain(on ? .8 : 0); out.connect(ac.destination);
    nbuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    stream = gain(.028); const s = src(true); s.connect(filt('bandpass', 900, .5)).connect(stream).connect(out); s.start(); lfo(.3, .009, stream.gain);
    crickets = gain(0); crickets.connect(out); for (const [f, r, w] of [[4300, 27, .31], [3700, 19, .23]]) { const o = ac.createOscillator(), a = gain(.5), g = gain(.5); o.frequency.value = f; o.connect(a).connect(g).connect(crickets); lfo(r, .5, a.gain); lfo(w, .5, g.gain); o.start(); }
    nextT = ac.currentTime + .5;
  },
  mute(v) { on = !v; if (ac) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .08); },
  mix(mode) { if (!ac) return; crickets.gain.setTargetAtTime(mode === 'dawn' ? .004 : .011, ac.currentTime, .5); drums = mode === 'dawn' ? 0 : 1; },
  tone(f, a, d, v, type = 'sine', at = 0, f2) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); },
  burst(f, d, v, at = 0) { if (!ac) return; const t = ac.currentTime + at, s = src(false), g = gain(0); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(filt('lowpass', f)).connect(g).connect(out); s.start(t, Math.random() * 1.5, d + .1); },
  boom(k = 1) { const at = .28; this.tone(85, .004, .7, .22 * k, 'sine', at, 36); this.burst(420, 1.1, .16 * k, at); this.burst(5200, .9, .018 * k, at + .45); },
  whistle() { this.tone(700, .2, 1.3, .008, 'sine', 0, 1500); },
  glass() { [2093, 2637, 3136, 3520].forEach((f, i) => { this.tone(f, .003, 1.8, .022, 'sine', i * .13); this.tone(f * 2.76, .002, .5, .006, 'sine', i * .13); }); },
  bell() { for (let i = 0; i < 5; i++) { const at = i * .17; this.tone(1180 + i % 2 * 60, .002, .5, .05, 'triangle', at); this.tone(2790, .002, .3, .02, 'sine', at); } },
  soft() { this.tone(523, .01, 1.2, .05); this.tone(784, .01, 1.4, .035, 'sine', .09); }, clap() { this.burst(3000, .08, .12); this.burst(3000, .08, .12, .3); },
  water() { for (let i = 0; i < 4; i++) this.tone(900 + Math.random() * 600, .004, .16, .04, 'sine', i * .11, 1700); },
  update(wind) { if (!ac || !on) return; const t = ac.currentTime; if (t > nextT) { const p = [1, 0, .5, .5, 1, 0, .6, 0, 1, .4, .4, .5, 1, 0, 0, 0][beat++ % 16]; if (p && drums && beat % 64 < 34) this.tone(96, .004, .34, .035 * p, 'sine', 0, 58); nextT = Math.max(t, nextT + .27); } if (t > chimeAt && wind > .05) { this.tone([2093, 2349, 2637, 3136][Math.random() * 4 | 0], .003, 1.7, .01 + .008 * Math.random()); chimeAt = t + (1 + Math.random() * 4) / Math.max(.3, wind); } },
};
