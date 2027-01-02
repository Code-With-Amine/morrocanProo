// رسم المشهد على canvas: منظور من خلف المسدد. لا يقرر شيئاً، يرسم ما تعطيه إياه game.js.
import { GOAL, BALL, RUN, DIVE, reach, sideOf } from './logic.js';
const DEPTH = 11, CAM = 14, NET = 1 + 1.7 / DEPTH, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export class Scene {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.bits = []; this.shake = 0; this.joy = 0; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; }
  resize(w, h) {
    const r = Math.min(2, devicePixelRatio || 1); this.w = w; this.h = h;
    this.cv.width = w * r; this.cv.height = h * r; this.cv.style.height = `${h}px`; this.g.setTransform(r, 0, 0, r, 0, 0);
    const gw = Math.min(w * 0.84, h * 1.02); this.k = gw * (CAM + DEPTH) / (GOAL.half * 2);
    this.camH = 3.2; this.hor = h * 0.8 - this.camH * this.k / CAM; this.r = r; this.paint();
  }
  // من المتر (x، y، والعمق z: صفر عند الكرة و1 عند المرمى) إلى نقطة على الشاشة
  at(x, y, z) { const s = this.k / (CAM + z * DEPTH); return [this.w / 2 + x * s, this.hor + this.camH * s - y * s, s]; }
  // عكسها على مستوى المرمى، للتصويب بالفأرة واللمس
  aimAt(px, py) { const s = this.k / (CAM + DEPTH); return [(px - this.w / 2) / s, (this.hor + this.camH * s - py) / s]; }
  layer(draw) { const c = document.createElement('canvas'); c.width = this.w * this.r; c.height = this.h * this.r; const g = c.getContext('2d'); g.scale(this.r, this.r); draw(g); return c; }
  // الخلفية ثابتة فتُرسم مرة واحدة
  paint() {
    const { w, h } = this, [, line] = this.at(0, 0, 1), far = this.at(0, 0, 1.5)[1], board = far - this.k / 34 * 0.95;
    this.stand = this.layer(g => {
      const sky = g.createLinearGradient(0, 0, 0, board); sky.addColorStop(0, '#12062E'); sky.addColorStop(1, '#3A1A86'); g.fillStyle = sky; g.fillRect(0, -20, w, board + 40);
      const size = Math.max(3, w / 190), cols = ['#5B21D6', '#7C4DE8', '#B794FF', '#E4D8FF', '#C1272D', '#0B8F4A', '#F2B84B', '#2A0F5C'];
      for (let y = board * 0.24, row = 0; y < board + 6; y += size * 2.1, row++) for (let x = (row % 2) * size; x < w; x += size * 2) { g.globalAlpha = 0.3 + 0.5 * (y / board) * Math.random(); g.fillStyle = cols[Math.random() * cols.length | 0]; g.beginPath(); g.arc(x, y + Math.random() * 2, size * 0.72, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
      for (const x of [w * 0.12, w * 0.88]) { const l = g.createRadialGradient(x, h * 0.03, 2, x, h * 0.03, w * 0.26); l.addColorStop(0, '#ffffffd0'); l.addColorStop(0.12, '#d9c8ff66'); l.addColorStop(1, '#d9c8ff00'); g.fillStyle = l; g.fillRect(0, 0, w, h * 0.6); }
    });
    this.field = this.layer(g => {
      g.fillStyle = '#2A0F5C'; g.fillRect(0, board, w, far - board); g.fillStyle = '#B794FF'; g.font = `700 ${Math.max(9, (far - board) * 0.55)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const step = g.measureText('yallahpro.com').width * 1.45; for (let x = w / 2 - step * Math.ceil(w / 2 / step); x < w + step; x += step) g.fillText('yallahpro.com', x, (far + board) / 2);
      const grass = g.createLinearGradient(0, far, 0, h); grass.addColorStop(0, '#1C6E38'); grass.addColorStop(1, '#2B9A4F'); g.fillStyle = grass; g.fillRect(0, far, w, h - far);
      g.fillStyle = '#ffffff0d'; for (let z = 1.5, i = 0; z > -0.7; z -= 0.17, i++) if (i % 2) { const a = this.at(0, 0, z)[1], b = this.at(0, 0, z - 0.17)[1]; g.fillRect(0, a, w, b - a); }
      g.strokeStyle = '#ffffffc0'; g.lineWidth = Math.max(1.5, w / 420);
      const path = pts => { g.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = this.at(x, 0, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); };
      path([[-30, 1], [30, 1]]); path([[-9.16, 1], [-9.16, 0.5], [9.16, 0.5], [9.16, 1]]); path([[-20.1, 1], [-20.1, -0.5], [20.1, -0.5], [20.1, 1]]);
      const [sx, sy, s] = this.at(0, 0, 0); g.fillStyle = '#ffffffd0'; g.beginPath(); g.ellipse(sx, sy, s * 0.14, s * 0.05, 0, 0, TAU); g.fill();
    });
    this.line = line;
  }
  limb(z, pts, width, color) {
    const g = this.g; g.strokeStyle = color; g.lineCap = g.lineJoin = 'round'; g.beginPath();
    pts.forEach(([x, y], i) => { const [a, b, s] = this.at(x, y, z); if (!i) { g.lineWidth = width * s; g.moveTo(a, b); } else g.lineTo(a, b); }); g.stroke();
  }
  dot(z, x, y, r, color) { const [a, b, s] = this.at(x, y, z), g = this.g; g.fillStyle = color; g.beginPath(); g.arc(a, b, r * s, 0, TAU); g.fill(); }
  shadow(x, z, r, a = 0.28) { const [px, py, s] = this.at(x, 0, z), g = this.g; g.fillStyle = `rgba(8,20,10,${a})`; g.beginPath(); g.ellipse(px, py, r * s, r * s * 0.26, 0, 0, TAU); g.fill(); }
  net(hit, since) {
    const g = this.g, live = hit && since < 1100, bend = (x, y) => live ? 0.11 * Math.exp(-((x - hit.x) ** 2 + (y - hit.y) ** 2) / 1.1) * Math.exp(-since / 330) * Math.cos(since / 46) + (since < 500 ? 0.05 * Math.exp(-((x - hit.x) ** 2 + (y - hit.y) ** 2) / 0.5) : 0) : 0;
    g.strokeStyle = '#ffffff5c'; g.lineWidth = Math.max(0.7, this.w / 1000); g.beginPath();
    const W = GOAL.half, H = GOAL.top * 0.92, nx = 20, ny = 8, p = (i, j) => { const x = -W + 2 * W * i / nx, y = H * j / ny; return this.at(x, y, NET + bend(x, y)); };
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const [x, y] = p(i, j); if (j) g.lineTo(x, y); else g.moveTo(x, y); }
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const [x, y] = p(i, j); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    for (let i = 0; i <= nx; i += 2) { const [a, b] = this.at(-W + 2 * W * i / nx, GOAL.top, 1), [c, d] = p(i, ny); g.moveTo(a, b); g.lineTo(c, d); }
    for (const e of [0, nx]) for (let j = 0; j <= ny; j += 2) { const [a, b] = this.at(e ? W : -W, GOAL.top * j / ny, 1), [c, d] = p(e, j); g.moveTo(a, b); g.lineTo(c, d); }
    g.stroke();
    this.limb(1, [[-W, 0], [-W, GOAL.top], [W, GOAL.top], [W, 0]], 0.13, '#8f86a8'); this.limb(1, [[-W, 0], [-W, GOAL.top], [W, GOAL.top], [W, 0]], 0.1, '#fff');
  }
  keeper(s) {
    const { dive, t, kit, now } = s, z = 0.99, skin = '#B9794F', dark = '#1F1238', glove = '#F5F0FF';
    const u = dive && t != null ? clamp((t - dive.t) / DIVE, 0, 1) : 0, dir = u > 0 ? dive.dir : 'center', bob = u ? 0 : Math.abs(Math.sin(now / 260)) * 0.05;
    if (dir === 'center' || dir === 'up') {
      const e = dir === 'up' ? 1 - (1 - u) ** 2 : 0, land = dir === 'up' ? clamp((t - dive.t - DIVE - 160) / 260, 0, 1) : 0, y = 0.42 * e * (1 - land) + bob, wide = 0.75 - 0.45 * e;
      this.shadow(0, z, 0.55); this.limb(z, [[-0.3, y], [-0.22, y + 0.45], [-0.1, y + 0.88]], 0.17, dark); this.limb(z, [[0.3, y], [0.22, y + 0.45], [0.1, y + 0.88]], 0.17, dark);
      this.limb(z, [[0, y + 0.95], [0, y + 1.38]], 0.42, kit); const hy = mix(1.15, 2.05, e) + y;
      for (const d of [-1, 1]) { this.limb(z, [[d * 0.22, y + 1.42], [d * wide * 0.75, mix(y + 1.15, y + 1.75, e)], [d * wide, hy]], 0.13, kit); this.dot(z, d * wide, hy, 0.12, glove); }
      this.dot(z, 0, y + 1.72, 0.15, skin); this.limb(z, [[-0.08, y + 1.82], [0.08, y + 1.82]], 0.1, '#1a1010'); return { x: 0, y: hy };
    }
    const [a, b] = reach(dir, u), d = dir.includes('left') ? -1 : 1, e = 1 - (1 - u) ** 2, fall = clamp((t - dive.t - DIVE - 60) / 300, 0, 1) ** 2, low = y => mix(y, Math.min(y, 0.3), fall);
    const hip = [mix(0, a[0], e), low(mix(0.92, a[1], e))], hand = [mix(d * 0.5, b[0], e), low(mix(1.2, b[1], e))], sh = [mix(hip[0], hand[0], 0.42), low(mix(1.42, mix(hip[1], hand[1], 0.45), e))];
    const foot = k => [hip[0] - d * mix(k * 0.25, 0.85 - k * 0.12, e), low(Math.max(0.05, mix(0.02, hip[1] - 0.12 + k * 0.32, e)))];
    this.shadow(mix(hip[0], hand[0], 0.4), z, mix(0.55, 1.15, e));
    for (const k of [0, 1]) this.limb(z, [hip, foot(k)], 0.17, dark);
    this.limb(z, [hip, sh], 0.4, kit); this.limb(z, [sh, hand], 0.14, kit); this.limb(z, [sh, [hand[0] - d * 0.12, hand[1] + 0.16]], 0.13, kit);
    this.dot(z, hand[0], hand[1], 0.13, glove); this.dot(z, hand[0] - d * 0.1, hand[1] + 0.17, 0.12, glove);
    this.dot(z, mix(sh[0], hand[0], 0.28) - d * 0.02, mix(sh[1], hand[1], 0.28) + 0.18, 0.15, skin); return { x: hand[0], y: hand[1] };
  }
  striker(s) {
    const { t, kit, cue, shot } = s, r = t == null ? 0 : clamp((t + RUN) / RUN, 0, 1), e = r * r * (3 - 2 * r), z = mix(-2.5, -0.35, e) / DEPTH, x = mix(-1.7, -0.36, e), after = t > 0 ? clamp(t / 240, 0, 1) : 0;
    const g = this.g, run = t == null ? 0 : Math.sin(r * 17) * (r < 0.97 ? 1 : 0), side = shot ? { left: -1, right: 1, center: 0 }[sideOf(shot.x)] : 0, lean = t != null && t > -cue ? clamp((t + cue) / 110, 0, 1) * side : 0;
    g.save(); g.globalAlpha = 1 - after * 0.62; this.shadow(x, z, 0.5);
    const hip = 0.95, up = run * 0.24, kick = after ? 0.75 * Math.sin(after * Math.PI * 0.8) : 0;
    this.limb(z, [[x - 0.12, hip], [x - 0.17, 0.5 + Math.max(0, up)], [x - 0.15, 0.06 + Math.max(0, up) * 1.4]], 0.18, '#B9794F');
    this.limb(z, [[x + 0.12, hip], [x + 0.2 + kick * 0.2, 0.5 + Math.max(0, -up) + kick * 0.3], [x + 0.2 + kick * 0.5, 0.06 + Math.max(0, -up) * 1.4 + kick * 0.55]], 0.18, '#B9794F');
    this.limb(z, [[x - 0.13, hip - 0.05], [x - 0.16, 0.66]], 0.25, s.shorts); this.limb(z, [[x + 0.13, hip - 0.05], [x + 0.17, 0.66 + kick * 0.2]], 0.25, s.shorts);
    const sx = x + lean * 0.17; this.limb(z, [[x, hip + 0.12], [sx, 1.38]], 0.46, kit);
    this.limb(z, [[sx - 0.25, 1.42], [sx - 0.44 - lean * 0.1, 1.1 + run * 0.12], [sx - 0.4, 0.88 + run * 0.2]], 0.13, kit); this.limb(z, [[sx + 0.25, 1.42], [sx + 0.44 - lean * 0.1, 1.1 - run * 0.12], [sx + 0.4, 0.88 - run * 0.2]], 0.13, kit);
    this.dot(z, sx + lean * 0.05, 1.73, 0.16, '#B9794F'); this.dot(z, sx + lean * 0.05, 1.78, 0.155, '#1a1010');
    const [nx, ny, ns] = this.at((x + sx) / 2, 1.24, z); g.fillStyle = s.second; g.font = `800 ${ns * 0.34}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('10', nx, ny); g.restore();
    // إشارة قدم الارتكاز: ومضة تكشف الجهة للحارس المنتبه
    if (t != null && t > -cue && t < 60) {
      const a = 1 - clamp((t + cue) / (cue + 60), 0, 1) * 0.7, [px, py, ps] = this.at(-0.3, 0.02, 0); g.strokeStyle = `rgba(255,244,190,${a})`; g.lineWidth = ps * 0.05;
      g.beginPath(); g.ellipse(px, py, ps * 0.34, ps * 0.12, 0, 0, TAU); g.stroke();
      if (side) { const o = px + side * ps * 0.62; g.beginPath(); g.moveTo(o, py - ps * 0.13); g.lineTo(o + side * ps * 0.18, py); g.lineTo(o, py + ps * 0.13); g.stroke(); }
    }
  }
  // موضع الكرة قبل الوصول وبعده حسب النتيجة
  ball(s, hands) {
    const { shot, t, out, wait } = s; if (!shot || t == null || t <= 0) return { x: 0, y: BALL, z: 0 };
    const u = Math.min(wait ? 0.9 + 0.09 * (1 - Math.exp(-(Math.max(0, t / shot.T - 0.9)) * 2)) : 1, t / shot.T), a = Math.max(0, t - shot.T) / 1000, d = Math.sign(shot.x) || 1;
    if (!out || a <= 0) return { x: shot.x * u + Math.sin(Math.PI * u) * shot.curve, y: BALL + (shot.y - BALL) * u + Math.sin(Math.PI * u) * mix(0.75, 0.2, shot.p), z: u };
    const fall = (y, v) => Math.max(BALL, y + v * a - 6 * a * a);
    if (out.kind === 'goal') return { x: shot.x * mix(1, 0.97, Math.min(1, a * 3)), y: fall(shot.y, 0), z: Math.min(NET + 0.02, 1 + a * 1.6) - Math.max(0, a - 0.15) * 0.05 };
    if (out.kind === 'save' && out.catch) return { x: hands.x, y: hands.y, z: 0.97 };
    if (out.kind === 'save') return { x: shot.x + d * a * 3.4, y: fall(shot.y, 2.2), z: 1 - a * 0.22 };
    if (out.kind === 'wide') return { x: shot.x * (1 + a * 0.6), y: Math.max(BALL, shot.y + (shot.y > 1 ? a * 1.6 : 0)), z: 1 + a * 1.3, gone: clamp(a * 1.8, 0, 1) };
    return { x: shot.x - (out.kind === 'post' ? d * a * 2.6 : 0), y: fall(shot.y, out.kind === 'bar' ? 1.4 : 0.6), z: 1 - a * 0.65 };
  }
  drawBall(b, spin) {
    const g = this.g, [x, y, s] = this.at(b.x, b.y, b.z), r = Math.max(4, s * BALL * 1.35); this.shadow(b.x, b.z, BALL * 1.6, 0.34 * (1 - clamp(b.y / 4, 0, 0.7)) * (1 - (b.gone || 0)));
    g.save(); g.globalAlpha = 1 - (b.gone || 0); g.translate(x, y); const c = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); c.addColorStop(0, '#fff'); c.addColorStop(0.75, '#E9E4F5'); c.addColorStop(1, '#A79CC4'); g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.clip(); g.rotate(spin); g.fillStyle = '#2A0F5C';
    for (let i = 0; i < 5; i++) { g.rotate(TAU / 5); g.beginPath(); g.arc(0, -r * 0.92, r * 0.3, 0, TAU); g.fill(); } g.beginPath(); g.arc(0, 0, r * 0.3, 0, TAU); g.fill(); g.restore();
  }
  confetti(colors) { if (this.calm) return; for (let i = 0; i < 90; i++) this.bits.push({ x: Math.random() * this.w, y: -Math.random() * this.h * 0.4, v: 90 + Math.random() * 170, r: Math.random() * 6, c: colors[i % colors.length], s: 3 + Math.random() * 4 }); }
  puff(x, y, color, n = 16) { const [px, py] = this.at(x, y, 1); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 130; this.bits.push({ x: px, y: py, vx: Math.cos(a) * v, v: Math.sin(a) * v, life: 0.5, r: a, c: color, s: 2 + Math.random() * 3 }); } }
  draw(s, dt) {
    const g = this.g, { w, h } = this; g.save();
    if (this.shake > 0.3 && !this.calm) { g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake); this.shake *= Math.exp(-dt / 110); }
    const hop = this.joy > 0.02 && !this.calm ? Math.abs(Math.sin(s.now / 95)) * 7 * this.joy : 0; this.joy *= Math.exp(-dt / 900);
    g.drawImage(this.stand, 0, -hop, w, h); g.drawImage(this.field, 0, 0, w, h);
    const since = s.out?.kind === 'goal' ? s.t - s.shot.T - 90 : -1, late = s.out && s.t > s.shot?.T;
    const early = this.ball(s, { x: 0, y: 1 }); if (late && s.out.kind === 'wide') this.drawBall(early, s.t / 60);
    this.net(since > 0 ? s.shot : null, since); const inside = late && s.out.kind === 'goal'; if (inside) this.drawBall(early, s.t / 90);
    const hands = this.keeper({ ...s, kit: s.keeperKit }), b = this.ball(s, hands);
    if (s.shot && s.t > 60 && s.t < s.shot.T) for (let i = 5; i; i--) { const q = this.ball({ ...s, t: s.t - i * 16, out: null }, hands), [x, y, k] = this.at(q.x, q.y, q.z); g.fillStyle = `rgba(255,255,255,${0.05 * (6 - i)})`; g.beginPath(); g.arc(x, y, k * BALL * 1.1, 0, TAU); g.fill(); }
    if (!late || !['goal', 'wide'].includes(s.out.kind)) this.drawBall(b, s.t > 0 ? s.t / 70 : 0);
    this.striker(s);
    if (s.aim) {
      const [x, y, k] = this.at(s.aim.x, s.aim.y, 1), r = k * 0.27; g.strokeStyle = s.hot ? '#FF5A6E' : '#fff'; g.lineWidth = 2.5; g.shadowColor = '#2A0F5C'; g.shadowBlur = 6; g.beginPath(); g.arc(x, y, r, 0, TAU); g.moveTo(x - r * 1.5, y); g.lineTo(x - r * 0.5, y); g.moveTo(x + r * 0.5, y); g.lineTo(x + r * 1.5, y); g.moveTo(x, y - r * 1.5); g.lineTo(x, y - r * 0.5); g.moveTo(x, y + r * 0.5); g.lineTo(x, y + r * 1.5); g.stroke(); g.shadowBlur = 0;
    }
    g.restore(); const d = dt / 1000;
    this.bits = this.bits.filter(p => { p.y += p.v * d; p.x += (p.vx ?? Math.sin(s.now / 300 + p.r) * 30) * d; if (p.life != null) { p.life -= d; p.v += 260 * d; } g.save(); g.translate(p.x, p.y); g.rotate(p.r + s.now / 260); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 1.5); g.restore(); return p.y < h + 10 && (p.life == null || p.life > 0); });
  }
}
