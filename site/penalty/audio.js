// كل الأصوات مولدة بالمتصفح (Web Audio): لا ملفات للتحميل ولا حقوق
let ctx, out, crowd, noise, nap, muted = false;
try { muted = localStorage.getItem('pk-mute') === '1'; } catch { /* التخزين مغلق */ }
export const isMuted = () => muted;
export function setMuted(v) {
  muted = v; try { localStorage.setItem('pk-mute', v ? '1' : ''); } catch { /* التخزين مغلق */ }
  if (out) out.gain.setTargetAtTime(v ? 0 : 0.9, ctx.currentTime, 0.05);
}
// لا يسمح المتصفح بالصوت إلا بعد لمسة من اللاعب
export function wake() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  if (!ctx) {
    ctx = new AC(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.9; out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = source(true), f = filter('bandpass', 480, 0.6); crowd = ctx.createGain(); crowd.gain.value = 0;
    s.connect(f).connect(crowd).connect(out); s.start();
  }
  clearTimeout(nap); if (ctx.state === 'suspended') ctx.resume();
}
const source = loop => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = !!loop; return s; };
const filter = (type, f, q = 1) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
export const ambience = level => { if (ctx) crowd.gain.setTargetAtTime(level, ctx.currentTime, 0.4); };
export const sleep = () => { if (ctx) { ambience(0); nap = setTimeout(() => ctx.suspend(), 500); } };
function burst(type, from, to, dur, vol, attack = 0.005) {
  const s = source(), f = filter(type, from), g = ctx.createGain(), t = ctx.currentTime;
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function tone(type, from, to, dur, vol, at = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
}
const FX = {
  kick() { tone('sine', 170, 48, 0.16, 0.9); burst('lowpass', 1800, 300, 0.08, 0.5); },
  net() { burst('highpass', 2600, 1200, 0.28, 0.22, 0.02); },
  glove() { burst('lowpass', 900, 200, 0.13, 0.9); tone('triangle', 130, 70, 0.1, 0.5); },
  post() { for (const [f, v] of [[820, 0.32], [1240, 0.2], [2110, 0.1]]) tone('sine', f, f * 0.985, 0.7, v); },
  whistle() { tone('square', 2350, 2300, 0.14, 0.05); tone('square', 2420, 2360, 0.32, 0.05, 0.18); },
  tick() { tone('square', 900, 850, 0.04, 0.05); },
  cheer() { burst('bandpass', 700, 1250, 2.2, 0.75, 0.18); burst('bandpass', 1500, 2100, 1.7, 0.3, 0.25); },
  groan() { burst('bandpass', 520, 210, 1.5, 0.75, 0.12); },
};
export const play = name => { if (ctx && !muted) FX[name](); };
