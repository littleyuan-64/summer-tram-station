// 全部由 WebAudio 合成：海浪、蝉鸣、雨声、风铃、鸣笛、轨道声
let ac, master, sea, rainG, cicG, higG, clackAt = 0, chimeAt = 0, on = true;
const noise = () => { const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };
const filt = (t, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q; return x; };
const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
const lfo = (f, d, p) => { const o = ac.createOscillator(), g = gain(d); o.frequency.value = f; o.connect(g).connect(p); o.start(); };
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); master = gain(on ? .8 : 0); master.connect(ac.destination);
    sea = gain(.07); noise().connect(filt('lowpass', 620)).connect(sea).connect(master); lfo(.11, .045, sea.gain);
    rainG = gain(0); const n = noise(); n.connect(filt('highpass', 1800)).connect(filt('lowpass', 7600)).connect(rainG).connect(master);
    cicG = gain(0); const am = gain(.5); noise().connect(filt('bandpass', 4700, 14)).connect(am).connect(cicG).connect(master); lfo(38, .4, am.gain); lfo(.17, .2, am.gain);
    higG = gain(0); const o = ac.createOscillator(), h = gain(0); o.frequency.value = 3350; o.connect(h).connect(higG).connect(master); lfo(11, .5, h.gain); lfo(.13, 130, o.frequency); o.start();
  },
  mute(v) { on = !v; if (ac) master.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .08); },
  mix(day, dusk, rain) { if (!ac) return; const t = ac.currentTime; cicG.gain.setTargetAtTime(day * .1, t, .6); higG.gain.setTargetAtTime(dusk * .006, t, .6); rainG.gain.setTargetAtTime(rain * .07, t, .6); },
  tone(f, a, d, v, type = 'sine', at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = gain(0); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + .05); },
  horn() { if (!ac) return; const lp = filt('lowpass', 1500), g = gain(0), t = ac.currentTime; g.gain.setValueAtTime(0, t); for (const [a, b] of [[0, .32], [.5, 1.35]]) { g.gain.setValueAtTime(0, t + a); g.gain.linearRampToValueAtTime(.11, t + a + .05); g.gain.setValueAtTime(.11, t + b); g.gain.linearRampToValueAtTime(0, t + b + .18); } lp.connect(g).connect(master); for (const f of [311, 370, 466]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + 1.7); } },
  bell() { if (!ac) return; [784, 659, 784, 1046].forEach((f, i) => this.tone(f, .01, .9, .05, 'sine', i * .22)); },
  update(speed, near, wind) { if (!ac || !on) return; const t = ac.currentTime; if (t > clackAt && speed > 1.5 && near > .02) { this.tone(95, .003, .09, .16 * near, 'triangle'); this.tone(82, .003, .1, .16 * near, 'triangle', .11); clackAt = t + Math.max(.28, 7 / speed); } if (t > chimeAt && wind > .05) { const f = [2093, 2349, 2637, 3136][Math.random() * 4 | 0]; this.tone(f, .003, 1.7, .012 + .012 * Math.random(), 'sine'); this.tone(f * 2.76, .002, .6, .004); chimeAt = t + (1.2 + Math.random() * 4.5) / Math.max(.3, wind); } },
};
