// «ليلة الترجيح»: القوائم، أدوار اللاعبين، المؤقتات، والتحكم. القواعد في logic.js والرسم في render.js والاتصال في net.js.
import * as L from './logic.js';
import { Scene } from './render.js';
import { TEAMS, team, away } from './teams.js';
import * as sound from './audio.js';
import { room, cleanCode } from './net.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const flag = cc => `<img src="https://flagcdn.com/w80/${cc}.png" alt="" width="32" height="22">`;
const load = () => { try { return JSON.parse(localStorage.getItem('pk-prefs')) || {}; } catch { return {}; } };
const prefs = { cc: 'ma', level: 'medium', name: '', ...load() };
const save = () => { try { localStorage.setItem('pk-prefs', JSON.stringify(prefs)); } catch { /* التخزين مغلق */ } };
const SHOT_TIME = 10000, STALL = 17000, SHOW = 1700, CHARGE = 1000;
const SAY = { goal: 'هدف!', save: 'تصدٍّ!', post: 'في القائم!', bar: 'في العارضة!', wide: 'خارج المرمى!' };
const KEYS = { ArrowLeft: ['left', 1], ArrowRight: ['right', 1], ArrowUp: ['up', 1], ArrowDown: ['down', 1], KeyA: ['left', 0], KeyD: ['right', 0], KeyW: ['up', 0], KeyS: ['down', 0], Space: ['fire', 0], Enter: ['fire', 1] };
const HOME = '#/fun/shootout';

let root, scene, ui = {}, G = null, net = null, frame = 0, last = 0, held = new Set(), playing = false;

// ---------- الإطار ----------
function build() {
  root = document.createElement('div'); root.className = 'pk';
  root.innerHTML = `<div class="pk-hud" hidden><div class="pk-side" data-s="0"></div><div class="pk-mid"><strong dir="ltr"></strong><small></small></div><div class="pk-side" data-s="1"></div></div>
<div class="pk-stage" hidden><canvas tabindex="0" aria-label="ملعب ركلات الترجيح"></canvas><div class="pk-timer" hidden><i></i></div><p class="pk-shout" aria-hidden="true"></p><div class="pk-power" hidden dir="ltr"><i class="ok"></i><i class="bad"></i><b></b></div><div class="pk-end" hidden></div></div>
<p class="pk-msg" role="status" hidden></p><div class="pk-pad" dir="ltr" hidden></div><div class="pk-panel"></div>
<div class="pk-bar"><button type="button" data-do="mute"></button><button type="button" data-do="quit" hidden>خروج من المباراة</button></div>`;
  const q = s => root.querySelector(s);
  ui = { hud: q('.pk-hud'), mid: q('.pk-mid strong'), sub: q('.pk-mid small'), sides: root.querySelectorAll('.pk-side'), stage: q('.pk-stage'), cv: q('canvas'), timer: q('.pk-timer'), bar: q('.pk-timer i'), shout: q('.pk-shout'), power: q('.pk-power'), needle: q('.pk-power b'), end: q('.pk-end'), msg: q('.pk-msg'), pad: q('.pk-pad'), panel: q('.pk-panel'), mute: q('[data-do=mute]'), quit: q('[data-do=quit]') };
  scene = new Scene(ui.cv); muteLabel();
  // أحداث اللعبة لا تصل إلى معالجات الموقع التي تعيد رسم الصفحة
  for (const e of ['click', 'input', 'change', 'submit']) root.addEventListener(e, x => x.stopPropagation());
  root.addEventListener('click', onClick);
  root.addEventListener('submit', e => { e.preventDefault(); if (e.target.matches('.pk-join')) join(cleanCode(e.target.code.value)); });
  root.addEventListener('change', e => { if (e.target.name === 'cc') { prefs.cc = e.target.value; save(); ui.panel.querySelector('.pk-flag').innerHTML = flag(prefs.cc); hello(); } });
  root.addEventListener('input', e => { if (e.target.name === 'nick') { prefs.name = e.target.value.trim().slice(0, 16); save(); } });
  ui.cv.addEventListener('pointerdown', touchDown); ui.cv.addEventListener('pointermove', touchMove);
  for (const e of ['pointerup', 'pointercancel']) ui.cv.addEventListener(e, touchUp);
  ui.pad.addEventListener('pointerdown', padDown); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) ui.pad.addEventListener(e, padUp);
  ui.pad.addEventListener('contextmenu', e => e.preventDefault());
  new ResizeObserver(size).observe(root);
}
function size() {
  if (ui.stage.hidden || !root.clientWidth) return;
  const w = root.clientWidth, h = Math.round(Math.max(270, w < 620 ? Math.min(w * 1.12, innerHeight - 380) : Math.min(w * 0.6, innerHeight - 250)));
  if (w !== scene.w || h !== scene.h) scene.resize(w, h);
}
const muteLabel = () => { ui.mute.textContent = sound.isMuted() ? '🔇 الصوت مغلق' : '🔊 الصوت يعمل'; ui.mute.setAttribute('aria-pressed', sound.isMuted()); };
const onRoute = () => location.hash.startsWith(HOME);
export function mount(host, code) {
  if (!root) {
    build();
    addEventListener('keydown', keyDown); addEventListener('keyup', keyUp); addEventListener('blur', () => { held.clear(); if (G) G.charge = null; });
    addEventListener('hashchange', () => { if (!onRoute()) leave(); });
    document.addEventListener('visibilitychange', visibility); addEventListener('pagehide', () => net?.close());
    // المتصفح يوقف الرسم في التبويب المخفي، فنُبقي المباراة عبر الإنترنت مستمرة
    setInterval(() => { if (document.hidden && net && G) tick(performance.now()); }, 500);
  }
  if (host.firstChild === root) return;
  host.replaceChildren(root); size();
  if (!playing && !net) { if (cleanCode(code).length === 4) join(cleanCode(code)); else menu(); }
}
function leave() { net?.close(); net = null; stop(); sound.sleep(); root.remove(); }
function stop() { playing = false; G = null; held.clear(); cancelAnimationFrame(frame); frame = 0; }
function screen(html) {
  stop(); sound.ambience(0); for (const x of [ui.hud, ui.stage, ui.msg, ui.pad, ui.quit]) x.hidden = true;
  ui.panel.hidden = false; ui.panel.innerHTML = html;
  if (root.isConnected && root.getBoundingClientRect().top < 100) root.scrollIntoView({ block: 'start', behavior: 'instant' });
}

// ---------- القوائم ----------
const teamPick = () => `<label class="pk-team"><span class="pk-flag">${flag(prefs.cc)}</span><span>منتخبك</span><select name="cc">${TEAMS.map(t => `<option value="${t.cc}" ${t.cc === prefs.cc ? 'selected' : ''}>${t.name}</option>`).join('')}</select></label>`;
const card = (act, title, text, attr = '') => `<button type="button" class="pk-card" data-do="${act}" ${attr}><b>${title}</b><span>${text}</span></button>`;
function menu(note = '') {
  net?.close(); net = null; if (location.hash !== HOME && onRoute()) history.replaceState(null, '', HOME);
  screen(`${note ? `<p class="pk-note" role="alert">${note}</p>` : ''}${teamPick()}
<h2>ضد الكمبيوتر</h2><div class="pk-levels" role="group" aria-label="الصعوبة">${Object.entries(L.LEVELS).map(([k, v]) => `<button type="button" data-do="level" data-v="${k}" aria-pressed="${k === prefs.level}">${v.name}</button>`).join('')}</div>
<div class="pk-cards">${card('solo', 'ركلات ترجيح كاملة', 'خمس تسديدات وخمسة تصديات، ثم الموت المفاجئ', 'data-v="full"')}${card('solo', 'مسدد فقط', 'سجّل 3 من 5 لتفوز', 'data-v="shoot"')}${card('solo', 'حارس فقط', 'امنع 3 من 5 لتفوز', 'data-v="keep"')}${card('cup', 'كأس سريعة', 'ثلاث مباريات تزداد صعوبة')}</div>
<h2>ضد لاعب حقيقي</h2><div class="pk-cards">${card('arena', 'ساحة الإنترنت', 'غرفة خاصة برمز من أربعة أحرف')}${card('local', 'لاعبان على لوحة مفاتيح واحدة', 'اللاعب 1: WASD والمسافة. اللاعب 2: الأسهم وEnter')}</div>
<details class="pk-help"><summary>طريقة اللعب</summary><ul><li><b>المسدد:</b> صوّب بالأسهم، ثم اضغط المسافة مطولاً وأفلتها في المنطقة الخضراء. القوة الزائدة ترفع الكرة فوق العارضة.</li><li><b>الحارس:</b> راقب ميل المسدد والومضة عند قدمه، ثم ارتمِ بالأسهم. اجمع سهم الجهة مع سهم الأعلى للكرات العالية.</li><li><b>على الهاتف:</b> المس المرمى مطولاً للتصويب والشحن ثم أفلت، وللحارس استعمل أزرار الارتماء.</li><li>تكرار الجهة نفسها يكشفك، والارتماء المبكر قد يستغله المسدد.</li></ul></details>`);
}
function arena(note = '') {
  net?.close(); net = null;
  screen(`<h2>ساحة الإنترنت</h2>${note ? `<p class="pk-note" role="alert">${note}</p>` : ''}${teamPick()}<label class="pk-nick">اسمك في المباراة<input type="text" name="nick" maxlength="16" value="${esc(prefs.name)}" placeholder="ضيف"></label>
<div class="pk-duo"><section><h3>أنشئ غرفة</h3><p>تحصل على رمز ورابط ترسله لصديقك.</p><button type="button" class="btn" data-do="create">إنشاء غرفة</button></section>
<section><h3>انضم إلى غرفة</h3><form class="pk-join"><label>رمز الغرفة<input type="text" name="code" dir="ltr" maxlength="4" minlength="4" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD"></label><button class="btn">انضمام</button></form></section></div>
<p class="pk-fine">الاتصال مباشر بين الجهازين، لذلك قد يرى جهاز خصمك عنوان الإنترنت الخاص بك. العب مع من تعرفه.</p><button type="button" class="pk-back" data-do="menu">رجوع إلى القائمة</button>`);
}
const wait = text => screen(`<div class="pk-wait"><i></i><p role="status">${text}</p><button type="button" class="pk-back" data-do="arena">إلغاء</button></div>`);
function lobby() {
  const f = net.foe, who = (n, cc, me) => `<div class="pk-who">${flag(cc)}<b><bdi>${esc(n || 'ضيف')}</bdi></b><small>${me ? 'أنت' : 'خصمك'}، ${team(cc).name}</small></div>`;
  screen(`<h2>الغرفة <bdi dir="ltr">${net.code}</bdi></h2><div class="pk-versus">${who(prefs.name, prefs.cc, 1)}<strong>ضد</strong>${who(f.name, f.cc)}</div>${net.host
    ? `<p>اختر شكل المباراة:</p><div class="pk-cards">${card('begin', 'مباراة كاملة', 'تتبادلان التسديد والحراسة، خمس ركلات لكل لاعب', 'data-v="full"')}${card('begin', 'أنت المسدد', 'جولة واحدة: سجّل 3 من 5', 'data-v="shoot"')}${card('begin', 'أنت الحارس', 'جولة واحدة: امنع 3 من 5', 'data-v="keep"')}</div>` : '<p role="status">ينتظر الجميع أن يختار صاحب الغرفة شكل المباراة…</p>'}<button type="button" class="pk-back" data-do="arena">مغادرة الغرفة</button>`);
}

// ---------- الإنترنت ----------
const FAIL = { nocode: 'لا توجد غرفة بهذا الرمز. تأكد منه أو اطلب رمزاً جديداً.', full: 'هذه الغرفة ممتلئة.', timeout: 'تعذر الاتصال بجهاز خصمك. جرّبا شبكة أخرى، أو العبا على الجهاز نفسه.', network: 'خدمة الاتصال غير متاحة الآن. تحقق من الإنترنت ثم أعد المحاولة.' };
const hello = () => net?.api.send({ k: 'hello', name: prefs.name, cc: prefs.cc });
async function connect(code) {
  const me = net = { host: !code, code: code || '', foe: null, epoch: 0, box: {}, votes: {}, api: { send() {}, close() {} }, close() { this.api.close(); } };
  wait(code ? `جارٍ الدخول إلى الغرفة <bdi dir="ltr">${esc(code)}</bdi>…` : 'جارٍ إنشاء الغرفة…');
  const mine = f => (...a) => { if (net === me) f(...a); };
  const api = await room(code, {
    ready: mine(c => {
      me.code = c; const link = `${location.origin}${location.pathname}${HOME}~${c}`;
      screen(`<h2>أرسل الرمز لخصمك</h2><p class="pk-code" dir="ltr">${c}</p><div class="pk-row"><button type="button" class="btn" data-do="invite" data-v="${esc(link)}">نسخ رابط الدعوة</button><a class="btn pk-wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`تحداني في ركلات الترجيح: ${link}`)}">إرسال عبر واتساب</a></div><p role="status">في انتظار الخصم… أبقِ هذه الصفحة مفتوحة.</p><button type="button" class="pk-back" data-do="arena">إلغاء الغرفة</button>`);
    }),
    open: mine(() => { hello(); if (G) { notice(''); if (me.host) sync(); } }),
    message: mine(receive), lost: mine(() => { if (G) notice('انقطع الاتصال. نحاول إعادته…'); }), left: mine(() => gone()), fail: mine(r => arena(FAIL[r] || FAIL.network)),
  });
  if (net === me) me.api = api; else api.close();
}
const join = code => code.length === 4 && connect(code);
// غادر الخصم: إن كانت المباراة جارية تفوز بالانسحاب
function gone() {
  const over = !G || G.over; net = null;
  if (over) return arena('غادر خصمك الغرفة.');
  finish(G.me, 'انسحب خصمك أو انقطع اتصاله.');
}
function sync() { net.epoch++; net.box = {}; net.api.send({ k: 'sync', e: net.epoch, format: G.m.format, first: G.m.first, kicks: G.m.kicks }); if (!G.over) kick(); }
function receive(m) {
  if (m.k === 'hello') {
    net.foe = { name: String(m.name || '').slice(0, 16), cc: team(m.cc).cc }; if (!G) lobby(); else if (!G.over) hud(); return;
  }
  if (!net.foe) return;
  if (m.k === 'start' && !net.host && ['full', 'duel'].includes(m.format)) { net.epoch = m.e | 0; net.box = {}; net.votes = {}; online(m.format, m.first ? 1 : 0); }
  else if (m.k === 'sync' && !net.host && G) {
    if (!Array.isArray(m.kicks) || m.kicks.length !== 2 || !m.kicks.every(k => Array.isArray(k) && k.length < 60)) return;
    net.epoch = m.e | 0; net.box = {}; G.m = { format: m.format === 'duel' ? 'duel' : 'full', first: m.first ? 1 : 0, kicks: m.kicks.map(k => k.map(v => v ? 1 : 0)) }; if (!G.over) kick();
  } else if (m.k === 'shot' || m.k === 'dive') {
    // قد تصل الرسالة قبل أن ينتهي عندنا عرض الركلة السابقة، فنحفظها برقم ركلتها
    const v = m.k === 'shot' ? L.cleanShot(m.v) : L.cleanDive(m.v); if (v && m.e === net.epoch && Number.isInteger(m.n) && m.n < 120) (net.box[m.n] ||= {})[m.k] ??= v;
  } else if (m.k === 'again') { net.votes.foe = { swap: !!m.swap }; vote(); }
}
function begin(format, first) { net.epoch++; net.box = {}; net.votes = {}; net.api.send({ k: 'start', e: net.epoch, format, first }); online(format, first); }
function online(format, first) {
  const me = net.host ? 0 : 1, mine = { ...team(prefs.cc), nick: prefs.name || 'ضيف' }, foe = { ...team(net.foe.cc), nick: net.foe.name || 'ضيف' }, side = me ? [foe, mine] : [mine, foe];
  start({ kind: 'online', format, first, me, ctl: me ? ['remote', 'me'] : ['me', 'remote'], teams: side });
}
// الإعادة تحتاج موافقة الطرفين، والمضيف يبدأها
function vote() {
  const { me, foe } = net.votes; if (foe && !me && G?.over) ui.end.querySelector('.pk-ask').textContent = foe.swap ? 'خصمك يطلب إعادة مع تبديل الأدوار.' : 'خصمك يطلب إعادة المباراة.';
  if (me && foe && net.host) begin(G.m.format, me.swap || foe.swap ? 1 - G.m.first : G.m.first);
}

// ---------- بدء المباراة ----------
function solo(v) {
  const foe = pick([prefs.cc]); start({ kind: 'ai', v, format: v === 'full' ? 'full' : 'duel', first: v === 'keep' ? 1 : 0, me: 0, ctl: ['me', 'ai'], level: prefs.level, teams: [team(prefs.cc), foe] });
}
const pick = not => { const l = TEAMS.filter(t => !not.includes(t.cc)); return l[Math.random() * l.length | 0]; };
function cup() {
  const foes = []; while (foes.length < 3) foes.push(pick([prefs.cc, ...foes.map(f => f.cc)]));
  cupMatch({ round: 0, foes });
}
const ROUNDS = ['ربع النهائي', 'نصف النهائي', 'النهائي'];
const cupMatch = c => start({ kind: 'ai', v: 'cup', cup: c, format: 'full', first: 0, me: 0, ctl: ['me', 'ai'], level: ['easy', 'medium', 'hard'][c.round], teams: [team(prefs.cc), c.foes[c.round]] });
function start(o) {
  stop(); sound.wake(); sound.ambience(0.1);
  const foe = 1 - o.me, kits = []; kits[o.me] = o.teams[o.me]; kits[foe] = away(o.teams[o.me], o.teams[foe]);
  G = { ...o, kits, m: L.newMatch(o.format, o.first), shots: [[], []], dives: [[], []], over: false }; playing = true;
  ui.panel.hidden = ui.end.hidden = true; ui.end.hidden = true; for (const x of [ui.hud, ui.stage, ui.msg, ui.quit]) x.hidden = false;
  size(); sound.play('whistle'); kick(); root.scrollIntoView({ block: 'start', behavior: 'instant' }); ui.cv.focus({ preventScroll: true });
  last = performance.now(); frame = requestAnimationFrame(loop);
}

// ---------- الركلة الواحدة ----------
const count = () => G.m.kicks[0].length + G.m.kicks[1].length;
function kick() {
  const now = performance.now(), s = L.turn(G.m), who = G.ctl[s], keeper = G.ctl[1 - s];
  Object.assign(G, { s, n: count(), phase: 'aim', shot: null, dive: null, plan: null, press: null, out: null, t0: 0, since: now, aim: { x: 0, y: 1 }, charge: null, pointer: null, human: who === 'me' || who === 'p1' || who === 'p2', deadline: 0, tock: 0 });
  // في اللعب عبر الإنترنت نعرض المؤقت للطرفين
  if (G.human || who === 'remote') G.deadline = now + SHOT_TIME;
  if (who === 'ai') G.aiAt = now + 900 + Math.random() * 900;
  const local = G.kind === 'local';
  notice(local ? `${G.teams[s].nick} يسدد${s ? ' (الأسهم وEnter)' : ' (WASD والمسافة)'}، و${G.teams[1 - s].nick} يحرس` : who === 'me' ? 'دورك: صوّب ثم اضغط مطولاً وأفلت' : keeper === 'me' ? 'أنت الحارس: راقب قدم المسدد ثم ارتمِ' : '');
  pads(who === 'me' ? 'shoot' : keeper === 'me' ? 'keep' : ''); hud();
}
function fire(shot, now, mine = true) {
  G.shot = shot; G.phase = 'run'; G.t0 = now + L.RUN; G.charge = null; G.deadline = 0; held.clear(); G.runAt = now;
  if (net && mine) net.api.send({ k: 'shot', e: net.epoch, n: G.n, v: shot });
  if (G.ctl[1 - G.s] === 'ai') G.plan = L.aiKeeper(G.level, G.shots[G.s], shot);
}
// إفلات زر التسديد: موضع المؤشر المتأرجح في هذه اللحظة هو الهدف
function release(now) {
  const c = G.charge; if (!c || G.phase !== 'aim') return; const power = Math.min(1, (now - c.at) / CHARGE);
  if (G.kind === 'local') return fire(L.makeShot(...hidden(), power), now);
  const p = spot(now); fire(L.makeShot(p.x, p.y, power), now);
}
const spot = now => { const w = L.sway(now, G.charge ? now - G.charge.at : 0); return { x: G.aim.x + w.x, y: Math.max(0.15, G.aim.y + w.y) }; };
// لاعبان على شاشة واحدة: التصويب بالأزرار المضغوطة لحظة الإفلات، بلا مؤشر يفضح المسدد
const hidden = () => { const h = k => held.has(k + G.s); return [h('left') ? -3.1 : h('right') ? 3.1 : 0, h('up') ? 1.9 : 0.4]; };
function dive(dir, t) {
  if (G.phase !== 'run' || G.dive || t > G.shot.T || t < -L.RUN) return;
  G.dive = { dir, t };
  if (G.ctl[G.s] === 'ai') G.shot = L.adapt(G.level, G.shot, G.dive);
  if (net && G.ctl[1 - G.s] === 'me') net.api.send({ k: 'dive', e: net.epoch, n: G.n, v: G.dive });
}

// ---------- الحلقة ----------
function loop(now) {
  if (!playing) return; frame = requestAnimationFrame(loop);
  const dt = Math.min(50, now - last); last = now; steer(dt / 1000); tick(now); if (G) draw(now, dt);
}
function steer(dt) {
  if (G.over || G.phase !== 'aim' || G.ctl[G.s] !== 'me' || G.pointer) return;
  const h = k => held.has(k + 0) || held.has(k + 1), v = G.charge ? 0.45 : 1; // التصويب أبطأ أثناء الشحن
  G.aim.x = Math.max(-4, Math.min(4, G.aim.x + ((h('right') ? 1 : 0) - (h('left') ? 1 : 0)) * 4.6 * v * dt)); G.aim.y = Math.max(0.15, Math.min(2.75, G.aim.y + ((h('up') ? 1 : 0) - (h('down') ? 1 : 0)) * 2.8 * v * dt));
}
function tick(now) {
  if (!G || G.over) return; const box = net?.box[G.n], striker = G.ctl[G.s], keeper = G.ctl[1 - G.s];
  if (G.phase === 'aim') {
    if (striker === 'ai' && now >= G.aiAt) fire(L.aiStriker(G.level, G.dives[1 - G.s]), now, false);
    else if (striker === 'remote') { if (box?.shot) fire(box.shot, now, false); else if (now - G.since > STALL && !waiting()) return stalled(); }
    else if (G.charge && now - G.charge.at > CHARGE + 250) release(now);
    else if (G.human && now >= G.deadline) { const p = G.kind === 'local' ? hidden() : [G.aim.x, G.aim.y]; fire(L.makeShot(...p, 0.3), now); } // انتهى الوقت: تسديدة ضعيفة
    const left = Math.ceil((G.deadline - now) / 1000); if (G.deadline && left <= 3 && left > 0 && left !== G.tock) { G.tock = left; sound.play('tick'); }
    return;
  }
  const t = now - G.t0;
  if (G.phase === 'run') {
    if (G.press && now - G.press.at > 65) { const p = G.press; G.press = null; dive(p.dir(), p.t); }
    if (!G.kicked && t >= 0) { G.kicked = 1; sound.play('kick'); }
    if (G.plan && t >= G.plan.t) { G.dive = G.plan; G.plan = null; }
    if (keeper === 'remote' && box?.dive && !G.dive) G.dive = box.dive;
    if (t < G.shot.T) return;
    if (keeper === 'me' && net && !G.dive) { G.dive = { dir: 'center', t: 2000 }; net.api.send({ k: 'dive', e: net.epoch, n: G.n, v: G.dive }); }
    if (keeper === 'remote' && !G.dive) { if (now - G.runAt > STALL && !waiting()) stalled(); return; } // ننتظر قرار الحارس البعيد
    G.late = Math.max(0, t - G.shot.T); arrive(now);
  } else if (now - G.shownAt > SHOW) { G.kicked = 0; const w = L.winner(G.m); if (w === null) kick(); else finish(w); }
}
const waiting = () => ui.msg.dataset.lost === '1';
const stalled = () => { net.api.close(); gone(); };
// الكرة وصلت: النتيجة والمؤثرات
function arrive(now) {
  const { shot, s } = G, out = G.out = L.resolve(shot, G.dive), k = s === G.me, ok = out.kind === 'goal'; G.phase = 'show'; G.shownAt = now; G.t0 += G.late;
  G.m.kicks[s].push(ok ? 1 : 0); G.shots[s].push(L.sideOf(shot.x)); G.dives[1 - s].push((G.dive?.dir || 'center').replace('up', '') || 'center');
  const happy = G.kind === 'local' ? ok : ok === k;
  if (ok) { sound.play('net'); scene.puff(shot.x, shot.y, '#ffffff', 10); }
  if (out.kind === 'save') { sound.play('glove'); scene.puff(shot.x, shot.y, '#F5F0FF', 18); scene.shake = 5; }
  if (['post', 'bar'].includes(out.kind)) { sound.play('post'); scene.shake = 15; navigator.vibrate?.(60); }
  setTimeout(() => sound.play(happy ? 'cheer' : 'groan'), 90); if (happy) { scene.joy = 1; if (ok) scene.confetti([G.kits[s].shirt, G.kits[s].second, '#B794FF']); }
  shout(out.kind === 'save' && out.catch ? 'أمسكها!' : SAY[out.kind], happy); hud();
}
function shout(text, good) { ui.shout.textContent = text; ui.shout.className = 'pk-shout'; void ui.shout.offsetWidth; ui.shout.classList.add('on', good ? 'good' : 'sad'); notice(text); }
function notice(text) { ui.msg.textContent = text; ui.msg.dataset.lost = /انقطع/.test(text) ? '1' : ''; }
function draw(now, dt) {
  const mine = G.phase === 'aim' && G.ctl[G.s] === 'me', kit = G.kits[G.s], t = G.phase === 'aim' ? null : now - G.t0;
  const held_ = G.charge ? Math.min(1, (now - G.charge.at) / CHARGE) : 0;
  scene.draw({ now, t, shot: G.shot, dive: G.dive, out: G.out, wait: G.phase === 'run', kit: kit.shirt, shorts: kit.shorts, second: kit.second === kit.shirt ? '#fff' : kit.second, keeperKit: G.s === 0 ? '#F5B301' : '#19C2A8', cue: G.level && G.ctl[G.s] === 'ai' ? L.LEVELS[G.level].cue : L.HUMAN_CUE, aim: mine ? spot(now) : null, hot: held_ > L.SWEET[1] }, dt);
  ui.power.hidden = !(G.phase === 'aim' && G.human); if (!ui.power.hidden) ui.needle.style.left = `${held_ * 100}%`;
  const show = G.phase === 'aim' && G.deadline; ui.timer.hidden = !show; if (show) { const r = Math.max(0, (G.deadline - now) / SHOT_TIME); ui.bar.style.transform = `scaleX(${r})`; ui.timer.classList.toggle('low', r < 0.35); }
}
function hud() {
  const { m, teams, me } = G, duel = m.format === 'duel', g = m.kicks.map(L.goals), score = duel ? (() => { const k = m.kicks[m.first], x = g[m.first], r = [0, 0]; r[m.first] = x; r[1 - m.first] = k.length - x; return r; })() : g;
  ui.sides.forEach((el, i) => {
    const src = duel ? m.kicks[m.first].map(v => i === m.first ? v : 1 - v) : m.kicks[i], from = src.length > 5 ? src.length - 5 : 0, dots = [...src.slice(from), ...Array(Math.max(0, 5 - src.length)).fill(null)];
    const label = teams[i].nick ? `${teams[i].nick}${i === me && net ? ' (أنت)' : ''}` : i === me ? `${teams[i].name} (أنت)` : teams[i].name, role = i === L.turn(m) ? 'يسدد' : 'يحرس';
    el.className = `pk-side ${!G.over && i === G.s ? 'on' : ''}`; el.innerHTML = `<div>${flag(teams[i].cc)}<b><bdi>${esc(label)}</bdi></b><small>${G.over ? '' : role}</small></div><ol aria-label="${goalsText(src)}">${dots.map(v => `<li class="${v == null ? '' : v ? 'yes' : 'no'}"></li>`).join('')}</ol>`;
  });
  // الاتجاه من اليسار: نتيجة الطرف الثاني أولاً لأن الواجهة من اليمين
  ui.mid.textContent = `${score[1]} - ${score[0]}`; ui.sub.textContent = G.cup ? ROUNDS[G.cup.round] : L.sudden(m) ? 'الموت المفاجئ' : duel ? 'أول من يصل إلى 3' : 'أفضل من 5';
}
const goalsText = l => `${L.goals(l)} ناجحة من ${l.length}`;

// ---------- النهاية ----------
function finish(w, why = '') {
  G.over = true; G.phase = 'over'; G.deadline = 0; pads(''); hud(); notice(''); ui.quit.hidden = true;
  const { m, me, kind, cup: c, teams } = G, won = w === me, foe = 1 - me, duel = m.format === 'duel', mine = m.kicks[me], theirs = m.kicks[foe], champ = c && won && c.round === 2;
  if (kind === 'local') sound.play('cheer'); else sound.play(won ? 'cheer' : 'groan'); if (won || kind === 'local') { scene.joy = 1; scene.confetti(['#B794FF', '#F2B84B', '#fff', G.kits[w].shirt]); }
  const title = kind === 'local' ? `فاز ${teams[w].nick}!` : champ ? 'الكأس لك!' : won ? 'فزت!' : 'خسرت هذه المرة', line = duel ? `${L.goals(m.kicks[m.first])} أهداف و${m.kicks[m.first].length - L.goals(m.kicks[m.first])} ضائعة أو متصدى لها` : `سجلت ${L.goals(mine)} من ${mine.length}، ولم يسجل خصمك ${theirs.length - L.goals(theirs)} من ${theirs.length}`;
  const b = (act, text, main) => `<button type="button" class="${main ? 'btn' : 'pk-ghost'}" data-do="${act}">${text}</button>`;
  const online = kind === 'online', again = !online || net;
  ui.end.innerHTML = `<div><h2>${title}</h2>${why ? `<p>${why}</p>` : ''}<p class="pk-final" dir="ltr">${ui.mid.textContent}</p><p>${kind === 'local' && !duel ? `${teams[0].nick}: ${L.goals(mine)} من ${mine.length}، ${teams[1].nick}: ${L.goals(theirs)} من ${theirs.length}` : line}</p>${c && won && !champ ? `<p>التالي في ${ROUNDS[c.round + 1]}: ${c.foes[c.round + 1].name}</p>` : ''}<p class="pk-ask" role="status"></p>
<div class="pk-row">${c ? (won && !champ ? b('next', 'المباراة التالية', 1) : b('cup', 'كأس جديدة', 1)) : again ? b('again', 'إعادة المباراة', 1) + b('swap', duel ? 'تبديل الدور' : 'تبديل من يبدأ') : ''}${online ? b('arena', 'ساحة الإنترنت', !again) : b('menu', 'القائمة')}</div></div>`;
  ui.end.hidden = false; ui.end.querySelector('button').focus({ preventScroll: true });
}
function again(swap) {
  if (net) { net.votes.me = { swap }; net.api.send({ k: 'again', swap }); ui.end.querySelector('.pk-ask').textContent = 'أرسلنا طلب الإعادة. في انتظار خصمك…'; ui.end.querySelectorAll('[data-do=again],[data-do=swap]').forEach(b => { b.disabled = true; }); return vote(); }
  const { kind, v, format, first, me, ctl, level, teams } = G; start({ kind, v, format, me, ctl, level, teams, first: swap ? 1 - first : first });
}

// ---------- التحكم ----------
const typing = e => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || (e.target.tagName === 'BUTTON' && e.code !== 'ArrowUp' && e.code !== 'ArrowDown' && G?.over);
function keyDown(e) {
  const k = KEYS[e.code]; if (!playing || !G || G.over || !k || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.tagName === 'BUTTON' && k[0] === 'fire') return;
  e.preventDefault(); if (e.repeat) return; const [name, p] = k, now = performance.now(), local = G.kind === 'local'; held.add(name + p);
  if (G.phase === 'aim') { if (name === 'fire' && !G.charge && (local ? p === G.s : G.ctl[G.s] === 'me')) { sound.wake(); G.charge = { at: now, key: p }; } return; }
  // الارتماء: ننتظر 65 ميلي ثانية لالتقاط سهمين معاً، ويُحسب الزمن من أول ضغطة
  const keeper = 1 - G.s; if (name === 'fire' || G.phase !== 'run' || G.dive || G.press || (local ? p !== keeper : G.ctl[keeper] !== 'me')) return;
  const h = x => local ? held.has(x + p) : held.has(x + 0) || held.has(x + 1); let up = name === 'up', side = ['left', 'right'].includes(name) ? name : '';
  G.press = { at: now, t: now - G.t0, dir: () => { up ||= h('up'); side ||= h('left') ? 'left' : h('right') ? 'right' : ''; return name === 'down' && !side ? 'center' : `${up ? 'up' : ''}${side}` || 'center'; }, see: x => { if (x === 'up') up = true; else if (x !== 'down') side ||= x; } };
}
function keyUp(e) {
  const k = KEYS[e.code]; if (!k || !G) return;
  if (k[0] === 'fire' && G.charge && !G.pointer && G.charge.key === k[1]) { e.preventDefault(); release(performance.now()); }
  // مهلة قصيرة: أفلت السهم قبل المسافة مباشرة ما زال يُحسب في اللعب المحلي
  held.delete(k[0] + k[1]);
}
const point = e => { const r = ui.cv.getBoundingClientRect(); return scene.aimAt(e.clientX - r.left, e.clientY - r.top); };
const setAim = e => { const [x, y] = point(e); G.aim = { x: Math.max(-4, Math.min(4, x)), y: Math.max(0.15, Math.min(2.75, y)) }; };
function touchDown(e) {
  if (!G || G.over || G.kind === 'local') return; sound.wake(); const now = performance.now();
  if (G.phase === 'aim' && G.ctl[G.s] === 'me' && !G.charge) { e.preventDefault(); ui.cv.focus({ preventScroll: true }); ui.cv.setPointerCapture(e.pointerId); G.pointer = e.pointerId; setAim(e); G.charge = { at: now }; }
  else if (G.phase === 'run' && G.ctl[1 - G.s] === 'me') { e.preventDefault(); const [x, y] = point(e); dive(L.dirFor(Math.abs(x) < 0.9 ? 'center' : x < 0 ? 'left' : 'right', y > 1.25), now - G.t0); }
}
const touchMove = e => { if (G?.pointer === e.pointerId && G.phase === 'aim') setAim(e); };
function touchUp(e) {
  if (!G || G.pointer !== e.pointerId) return; G.pointer = null; const now = performance.now();
  // لمسة خاطفة: تصويب فقط
  if (e.type === 'pointercancel' || (G.charge && now - G.charge.at < 150)) G.charge = null; else release(now);
}
function pads(kind) {
  ui.pad.hidden = !kind; ui.pad.className = `pk-pad ${kind}`; if (ui.pad.dataset.k === kind) return; ui.pad.dataset.k = kind;
  const b = (v, t, l) => `<button type="button" data-pad="${v}" aria-label="${l}">${t}</button>`;
  ui.pad.innerHTML = kind === 'keep' ? b('upleft', '↖', 'أعلى اليسار') + b('up', '↑', 'أعلى الوسط') + b('upright', '↗', 'أعلى اليمين') + b('left', '←', 'يسار') + b('center', '●', 'ثابت') + b('right', '→', 'يمين') : kind === 'shoot' ? b('left', '←', 'يسار') + b('up', '↑', 'أعلى') + b('fire', 'اضغط مطولاً وسدد', 'تسديد') + b('down', '↓', 'أسفل') + b('right', '→', 'يمين') : '';
}
function padDown(e) {
  const v = e.target.closest('[data-pad]')?.dataset.pad; if (!v || !G || G.over) return; e.preventDefault(); const now = performance.now(); sound.wake();
  if (ui.pad.classList.contains('keep')) return dive(v, now - G.t0);
  if (v !== 'fire') held.add(v + 1); else if (G.phase === 'aim' && !G.charge) G.charge = { at: now, pad: 1 };
}
function padUp(e) {
  if (!G) return; for (const v of ['left', 'right', 'up', 'down']) if (e.type !== 'pointerleave' || !G.charge) held.delete(v + 1);
  if (G.charge?.pad) release(performance.now());
}
let hiddenAt = 0;
function visibility() {
  const now = performance.now(); if (document.hidden) { hiddenAt = now; held.clear(); if (G) sound.ambience(0); return; }
  if (!G || G.over) return; sound.ambience(0.1); last = now;
  // ضد الكمبيوتر أو محلياً: تتوقف المباراة مؤقتاً أثناء غيابك
  if (!net && hiddenAt) { const d = now - hiddenAt; for (const k of ['t0', 'since', 'deadline', 'aiAt', 'shownAt', 'runAt']) if (G[k]) G[k] += d; G.charge = null; }
}
const ACT = {
  menu: () => menu(), arena: () => arena(), solo: b => solo(b.dataset.v), cup, next: () => cupMatch({ ...G.cup, round: G.cup.round + 1 }), again: () => again(false), swap: () => again(true),
  local: () => start({ kind: 'local', format: 'full', first: 0, me: 0, ctl: ['p1', 'p2'], teams: [{ ...team(prefs.cc), nick: 'اللاعب 1' }, { ...pick([prefs.cc]), nick: 'اللاعب 2' }] }),
  create: () => connect(''), begin: b => begin(b.dataset.v === 'full' ? 'full' : 'duel', b.dataset.v === 'full' ? Math.random() * 2 | 0 : b.dataset.v === 'shoot' ? 0 : 1),
  level: b => { prefs.level = b.dataset.v; save(); b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); },
  mute: () => { sound.setMuted(!sound.isMuted()); muteLabel(); if (playing) { sound.wake(); ui.cv.focus({ preventScroll: true }); } },
  quit: () => net ? arena() : menu(),
  invite: async b => { try { await navigator.clipboard.writeText(b.dataset.v); b.textContent = 'نُسخ الرابط'; } catch { prompt('انسخ الرابط:', b.dataset.v); } },
};
function onClick(e) { const b = e.target.closest('[data-do]'); if (b && !b.disabled) ACT[b.dataset.do](b); }
