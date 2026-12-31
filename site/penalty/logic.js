// قواعد اللعبة والذكاء الاصطناعي: دوال خالصة بلا رسم ولا شبكة، فتعطي النتيجة نفسها على جهازي اللاعبين.
// الوحدات بالمتر، وأصل الإحداثيات منتصف خط المرمى. الأزمنة بالميلي ثانية نسبةً إلى لحظة ضرب الكرة.
export const GOAL = { half: 3.66, top: 2.44 }, BALL = 0.11;
export const RUN = 950;          // مدة ركض المسدد قبل ضرب الكرة
export const DIVE = 400;         // مدة الارتماء الكاملة
export const SWEET = [0.6, 0.85]; // المنطقة الخضراء في شريط القوة
export const DIRS = ['center', 'up', 'left', 'right', 'upleft', 'upright'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;

// ---------- التسديدة ----------
// كلما طال الشحن زاد تأرجح المؤشر: المهارة في اختيار لحظة الإفلات، لا في الحظ
export function sway(t, held) {
  const a = 0.1 + 0.2 * clamp(held / 1000, 0, 1);
  return { x: Math.sin(t / 210) * a, y: Math.cos(t / 270) * a * 0.55 };
}
// من موضع المؤشر والقوة إلى مسار الكرة. القوة الزائدة ترفع الكرة وتبعدها عن المرمى.
export function makeShot(x, y, power) {
  const p = clamp(power, 0.15, 1), over = Math.max(0, p - SWEET[1]) / (1 - SWEET[1]);
  return { x: x + Math.sign(x) * over * 0.55, y: Math.max(BALL, y + over * 1.35), p, T: Math.round(mix(900, 470, Math.min(p, 0.9) / 0.9)), curve: -Math.sign(x) * Math.min(0.7, Math.abs(x) * 0.22) };
}

// ---------- الحارس ----------
// جسم الحارس قطعة مستقيمة من الورك إلى القفازين تتحرك مع الارتماء، وكل كرة تمر قرب القطعة تُصد
const POSE = { center: [[0, 0.25], [0, 1.95]], up: [[0, 0.75], [0, 2.5]], left: [[-1.2, 0.35], [-3.0, 0.4]], right: [[1.2, 0.35], [3.0, 0.4]], upleft: [[-1.05, 1.05], [-2.85, 1.95]], upright: [[1.05, 1.05], [2.85, 1.95]] };
export function reach(dir, u) {
  const e = 1 - (1 - clamp(u, 0, 1)) ** 2, [h, g] = POSE[dir] || POSE.center;
  return [[mix(0, h[0], e), mix(0.25, h[1], e)], [mix(0, g[0], e), mix(1.95, g[1], e)], e];
}
function near(px, py, [a, b]) {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return { d: Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t), t };
}
// النتيجة: goal | save | post | bar | wide
export function resolve(shot, dive) {
  const { x, y, T } = shot, ax = Math.abs(x);
  if (ax > GOAL.half + BALL || y > GOAL.top + BALL) return { kind: 'wide' };
  if (ax > GOAL.half - BALL) return { kind: 'post' };
  if (y > GOAL.top - BALL * 0.7) return { kind: 'bar' };
  const u = dive && dive.t < T ? (T - dive.t) / DIVE : 0, dir = dive?.dir || 'center', hit = near(x, y, reach(dir, dir === 'center' ? 1 : u));
  return hit.d < 0.42 + BALL ? { kind: 'save', catch: hit.d < 0.2 && hit.t > 0.6 } : { kind: 'goal', close: hit.d < 0.8 };
}
export const sideOf = x => x < -1 ? 'left' : x > 1 ? 'right' : 'center';
export const dirFor = (side, high) => side === 'center' ? (high ? 'up' : 'center') : `${high ? 'up' : ''}${side}`;

// ---------- مستويات الصعوبة ----------
// react: زمن رد فعل الحارس بعد ضرب الكرة، misread: احتمال خطئه في الارتفاع، read: نسبة التكرار التي تجعله يتوقعك
// cue: كم قبل الضربة تظهر إشارة الجهة للحارس البشري، adapt: هل يغيّر المسدد جهته إن ارتميت مبكراً
export const LEVELS = {
  easy: { name: 'سهل', react: 375, misread: 0.45, read: 2, cue: 380, adapt: 0, aim: [1.1, 2.3], power: [0.4, 0.55], avoid: 0 },
  medium: { name: 'متوسط', react: 295, misread: 0.2, read: 0.75, cue: 280, adapt: 0.5, aim: [1.8, 2.9], power: [0.55, 0.72], avoid: 0.5 },
  hard: { name: 'صعب', react: 250, misread: 0.06, read: 0.55, cue: 180, adapt: 0.9, aim: [2.5, 3.4], power: [0.7, 0.86], avoid: 0.8 },
};
export const HUMAN_CUE = 260;
// الجهة الأكثر تكراراً في آخر أربع محاولات، والأحدث أثقل وزناً
export function habit(list) {
  const last = list.slice(-4), w = {}; let sum = 0;
  last.forEach((s, i) => { w[s] = (w[s] || 0) + i + 1; sum += i + 1; });
  const [side, v] = Object.entries(w).sort((a, b) => b[1] - a[1])[0] || ['', 0];
  return { side, share: last.length > 1 ? v / sum : 0 };
}
// history: جهات تسديدات اللاعب السابقة
export function aiKeeper(level, history, shot, rnd = Math.random) {
  const L = LEVELS[level], h = habit(history), high = shot.y > 1.2;
  if (h.share >= L.read) return { dir: dirFor(h.side, rnd() < 0.35), t: -170, guess: true };
  return { dir: dirFor(sideOf(shot.x), rnd() < L.misread ? !high : high), t: L.react + (rnd() - 0.5) * 60 };
}
// history: جهات ارتماءات اللاعب السابقة
export function aiStriker(level, history, rnd = Math.random) {
  const L = LEVELS[level], h = habit(history); let side = rnd() < 0.12 ? 'center' : rnd() < 0.5 ? 'left' : 'right';
  if (h.share > 0.5 && side === h.side && rnd() < L.avoid) side = side === 'left' ? 'right' : 'left';
  const x = side === 'center' ? (rnd() - 0.5) * 0.8 : (side === 'left' ? -1 : 1) * mix(...L.aim, rnd());
  return makeShot(x, side === 'center' ? 1.5 + rnd() * 0.7 : rnd() < 0.55 ? 0.2 + rnd() * 0.5 : 1.5 + rnd() * 0.6, mix(...L.power, rnd()));
}
// ارتميت قبل أن تظهر الإشارة؟ المسدد الذكي يرسلها إلى الجهة الأخرى
export function adapt(level, shot, dive, rnd = Math.random) {
  const L = LEVELS[level]; if (dive.t > -L.cue || rnd() > L.adapt || !dive.dir.includes(sideOf(shot.x))) return shot;
  return { ...shot, x: -shot.x, curve: -shot.curve };
}

// ---------- مجريات المباراة ----------
// format: 'full' خمس ركلات لكل طرف ثم الموت المفاجئ، 'duel' مسدد ضد حارس والفائز أول من يصل إلى 3
export const newMatch = (format, first = 0) => ({ format, first, kicks: [[], []] });
export const goals = l => l.filter(Boolean).length;
export function turn(m) {
  if (m.format === 'duel') return m.first;
  const [a, b] = [m.kicks[m.first].length, m.kicks[1 - m.first].length];
  return a <= b ? m.first : 1 - m.first;
}
// الفائز (0 أو 1)، أو null إن لم تُحسم. تُحسم فور استحالة لحاق المتأخر.
export function winner(m) {
  if (m.format === 'duel') { const k = m.kicks[m.first], g = goals(k); return g >= 3 ? m.first : k.length - g >= 3 ? 1 - m.first : null; }
  const n = m.kicks.map(k => k.length), g = m.kicks.map(goals);
  if (n[0] <= 5 && n[1] <= 5) {
    for (const i of [0, 1]) if (g[i] > g[1 - i] + 5 - n[1 - i]) return i;
    return null;
  }
  return n[0] === n[1] && g[0] !== g[1] ? (g[0] > g[1] ? 0 : 1) : null;
}
export const sudden = m => m.format === 'full' && winner(m) === null && Math.min(...m.kicks.map(k => k.length)) >= 5;

// رسائل الخصم لا نثق بها: كل رقم يُفحص ويُحصر
const num = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : null;
export function cleanShot(s) {
  const x = num(s?.x, -6, 6), y = num(s?.y, BALL, 5), p = num(s?.p, 0.15, 1), T = num(s?.T, 460, 900), curve = num(s?.curve, -1, 1);
  return [x, y, p, T, curve].includes(null) ? null : { x, y, p, T, curve };
}
export const cleanDive = d => DIRS.includes(d?.dir) && Number.isFinite(d?.t) ? { dir: d.dir, t: clamp(d.t, -RUN, 2000) } : null;
