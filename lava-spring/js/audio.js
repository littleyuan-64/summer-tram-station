// WebAudio 合成：熔岩低鸣与噼啪、水泡、寒风、喷发
let ac, out, nb, rumG, rumF, watG, windG, popAt = 0, bubAt = 0, gustAt = 0, on = true;
const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, filt = (t, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; };
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = gain(on ? .8 : 0); out.connect(ac.createDynamicsCompressor()).connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); rumF = filt('lowpass', 110); rumG = gain(0); s.connect(rumF).connect(rumG).connect(out); watG = gain(0); s.connect(filt('bandpass', 1500, .5)).connect(watG).connect(out); windG = gain(.02); s.connect(filt('bandpass', 480, .8)).connect(windG).connect(out);
  },
  mute(v) { on = !v; if (ac) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .08); },
  tone(f, a, d, v, type = 'sine', at = 0, f2) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = gain(0); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); },
  burst(f, d, v, q = 1) { if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), g = gain(v); s.buffer = nb; g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(filt('bandpass', f, q)).connect(g).connect(out); s.start(t, Math.random() * 2, d + .05); },
  /** heat 熔岩活跃度；nl、nw 镜头离熔岩与温泉的远近 0–1 */
  update(t, heat, nl, nw) { if (!ac || !on) return; const n = ac.currentTime; rumG.gain.setTargetAtTime(heat * (.16 + nl * .34), n, .3); watG.gain.setTargetAtTime(.004 + nw * .020, n, .3); if (t > gustAt) { windG.gain.setTargetAtTime(.012 + Math.random() * .035, n, 1.5); gustAt = t + 2.5 + Math.random() * 4; } if (t > popAt) { this.burst(700 + Math.random() * 1800, .05 + Math.random() * .06, .05 * heat * (.3 + nl), 1.6); popAt = t + .12 + Math.random() * 1.1 / Math.max(heat, .2); } if (t > bubAt) { const f = 260 + Math.random() * 320; this.tone(f, .01, .13, .012 + .03 * nw, 'sine', 0, f * 1.8); bubAt = t + .5 + Math.random() * 2.2; } },
  erupt(a) { this.burst(90, 1.7, .9 * a, .5); this.burst(420, .8, .22 * a, .6); this.tone(58, .03, 1.3, .22 * a, 'sine', 0, 34); }, click() { this.tone(420, .003, .07, .05, 'square', 0, 300); }, plop() { this.tone(330, .008, .22, .07, 'sine', 0, 760); this.tone(520, .008, .18, .04, 'sine', .09, 980); }, lamp() { this.tone(880, .004, .5, .04); this.tone(1318, .004, .7, .03, 'sine', .08); },
};
