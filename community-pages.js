// مجتمع YallahPro ومسابقة التوقعات: الحسابات والمنشورات والتوقعات والترتيب. الخادم سكريبت Google Sheet (api.json)
import { STRINGS, RULES } from './community-strings.js';
import { NATS, NAT } from './nats.js';
import { commentsBox } from './community.js';
const LANG = 'ar', T = STRINGS[LANG];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* التخزين مغلق */ } };
let H = { redraw() {}, teamAr: n => n }, api = null, ready = null;
export const wireCommunity = h => { H = h; };
const me = () => { try { return get('yp-token') ? JSON.parse(get('yp-me')) : null; } catch { return null; } };
const signIn = r => { set('yp-token', r.token); set('yp-me', JSON.stringify(r.me)); cache.clear(); };
const signOut = () => { set('yp-token'); set('yp-me'); cache.clear(); };

// ---------- الاتصال ----------
const cache = new Map();
async function connect() {
  api ??= (await fetch('api.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({}))).url || '';
  return api;
}
const read = async params => (await fetch(`${await connect()}?${new URLSearchParams(params)}`)).json();
async function call(action, body = {}) {
  const r = await fetch(await connect(), { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: `c.${action}`, token: get('yp-token'), ...body }) }).then(r => r.json());
  if (r.auth === false) { signOut(); H.redraw(); }
  if (!r.ok) throw new Error(r.error || T.offline);
  return r;
}
// تعليم البيانات بأنها قديمة: تبقى معروضة حتى تصل الجديدة
const stale = (...keys) => keys.forEach(k => { const c = cache.get(k); if (c) c.at = 0; });
// البيانات تُحمّل مرة كل دقيقة، ثم يعاد رسم الصفحة
function data(key, load) {
  const c = cache.get(key);
  if (!c || (!c.wait && Date.now() - c.at > 6e4)) {
    const n = { at: Date.now(), wait: true, v: c?.v, err: c?.err }; cache.set(key, n);
    load().then(v => { Object.assign(n, { wait: false, v, err: false, at: Date.now() }); }, () => { Object.assign(n, { wait: false, err: true, at: Date.now() }); }).then(() => { if (cache.get(key) === n) H.redraw(); });
  }
  return cache.get(key);
}
// هل الخادم يدعم المجتمع؟ النسخة القديمة من السكريبت لا تجيب
function open() {
  if (ready === null) { ready = undefined; read({ q: 'c.ping' }).then(r => { ready = r.community === 1; }, () => { ready = null; }).then(() => H.redraw()); }
  return ready;
}
const gate = draw => { const o = open(); return o ? draw() : `<p class="empty">${o === false ? T.soon : T.loading}</p>`; };
const waiting = c => `<p class="empty">${c.err ? T.offline : T.loading}</p>`;
const head = (h, p = '') => `<div class="page"><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>`;
const tabs = (base, list, cur) => `<div class="tabs even">${list.map(([k, v]) => `<a class="tab" href="${base}${k}" ${k === cur ? 'aria-current="true"' : ''}>${v}</a>`).join('')}</div>`;
const ava = m => /^data:image\/jpeg;base64,/.test(m.avatar || '') ? `<img class="face" src="${esc(m.avatar)}" alt="" width="40" height="40">` : `<span class="face" aria-hidden="true">${esc(String(m.nick || '?').trim()[0])}</span>`;
const who = m => `<a class="who" href="#/member/${encodeURIComponent(m.id)}">${ava(m)}<bdi>${esc(m.nick)}</bdi></a>`;
const mine = () => data('me', () => me() ? call('me') : Promise.resolve({ mine: [], likes: [] }));
const bar = () => { const m = me(); return `<p class="cbar">${m ? `${who(m)}<a class="btn ghost" href="#/account">${T.account}</a>` : `<a class="btn" href="#/account">${T.login} / ${T.register}</a>`}</p>`; };
const field = (name, label, attrs = '') => `<label>${label}<input name="${name}" ${attrs}></label>`;
const form = (kind, inner, button, extra = '') => `<form class="draft cform" data-cf="${kind}" ${extra}>${inner}<div class="row"><button class="go">${button}</button></div><p role="status" class="note"></p></form>`;
const date = s => new Intl.DateTimeFormat('ar-MA', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', numberingSystem: 'latn' }).format(new Date(s));

// ---------- الحساب ----------
let step = { name: 'login', email: '' };
export function accountPage() {
  return head(T.account) + gate(() => {
    const m = me();
    if (m) return `${form('profile', `<p class="cbar">${who(m)}<a class="link" href="#/member/${encodeURIComponent(m.id)}">${T.myPublic}</a></p>
${field('nick', T.nick, `required minlength="3" maxlength="24" value="${esc(m.nick)}"`)}
<label>${T.country}<select name="country"><option value="">${T.none}</option>${NATS.map(([c, l]) => `<option value="${c}" ${c === m.country ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
<label>${T.bio}<textarea name="bio" maxlength="200">${esc(m.bio)}</textarea></label><label>${T.photo}<input type="file" name="file" accept="image/*"></label>
${m.avatar ? `<label class="check"><input type="checkbox" name="noavatar" value="1"> ${T.removePhoto}</label>` : ''}`, T.save)}
<p class="cbar"><button class="btn" data-c="logout">${T.logout}</button><button class="btn ghost" data-c="remove">${T.deleteAccount}</button></p>`;
    const mail = field('email', T.email, `type="email" required dir="ltr" autocomplete="username" value="${esc(step.email)}"`);
    const pass = (label, auto) => field('password', label, `type="password" required minlength="8" dir="ltr" autocomplete="${auto}"`);
    const code = field('code', T.code, 'required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" dir="ltr" autocomplete="one-time-code"');
    const nav = `<div class="tabs even">${[['login', T.login], ['register', T.register], ['forgot', T.forgot]].map(([k, v]) => `<button data-c="step" data-v="${k}" aria-pressed="${step.name === k || (k === 'register' && step.name === 'verify') || (k === 'forgot' && step.name === 'reset')}">${v}</button>`).join('')}</div>`;
    const forms = {
      login: () => form('login', mail + pass(T.password, 'current-password'), T.login),
      register: () => form('register', mail + field('nick', T.nick, 'required minlength="3" maxlength="24" autocomplete="nickname"') + pass(T.password, 'new-password') + `<label class="check"><input type="checkbox" name="agree" value="yes" required> <span>${T.agree}</span></label>`, T.sendCode),
      verify: () => `<p class="note">${T.codeSent}</p>` + form('verify', code, T.confirm),
      forgot: () => form('forgot', mail, T.sendCode),
      reset: () => `<p class="note">${T.codeSent}</p>` + form('reset', code + pass(T.newPassword, 'new-password'), T.confirm),
    };
    return nav + forms[step.name]();
  });
}

// ---------- المجتمع ----------
const media = p => /^[\w-]{11}$/.test(p.video) ? `<button class="vfacade" data-c="play" data-v="${p.video}" aria-label="${T.play}"><img src="https://i.ytimg.com/vi/${p.video}/hqdefault.jpg" alt="" loading="lazy"><i aria-hidden="true">▶</i></button>` : '';
const likeBtn = (key, count, on) => `<button class="pill" data-c="like" data-k="${esc(key)}" aria-pressed="${!!on}">👍 ${T.like} <b>${count}</b></button>`;
const postCard = (p, likes, full) => `<article class="cpost"><p class="cbar">${who(p.author)}<small>${date(p.date)}</small></p><h2>${full ? esc(p.title) : `<a href="#/community/p-${p.id}">${esc(p.title)}</a>`}</h2>${p.tag ? `<span class="chip"><bdi>${esc(p.tag)}</bdi></span>` : ''}${p.text ? `<p>${esc(p.text).replace(/\n/g, '<br>')}</p>` : ''}${media(p)}
<p class="cbar">${likeBtn(`post:${p.id}`, p.likes, likes.includes(`post:${p.id}`))}<a class="pill" href="#/community/p-${p.id}">💬 ${T.comments} <b>${p.comments}</b></a>${me()?.id === p.author.id ? `<button class="pill" data-c="delPost" data-id="${esc(p.id)}">${T.deletePost}</button>` : `<button class="pill" data-c="report" data-k="post:${esc(p.id)}">⚑ ${T.report}</button>`}</p></article>`;
export function communityPage(arg) {
  return head(T.community, arg ? '' : T.communityLead) + gate(() => {
    const likes = mine().v?.likes || [];
    if (/^p-/.test(arg || '')) {
      const id = arg.slice(2), c = data(`post:${id}`, () => read({ q: 'c.post', id }));
      return c.v ? c.v.post ? postCard(c.v.post, likes, true) + commentsBox(`post:${id}`) : `<p class="empty">${T.gone}</p>` : waiting(c);
    }
    const c = data('feed', () => read({ q: 'c.feed' }));
    const compose = me() ? `<details class="suggest" data-id="newpost"><summary>${T.newPost}</summary>${form('post', field('title', T.title, 'required maxlength="120"') + `<label>${T.text}<textarea name="text" maxlength="1500"></textarea></label>` + field('video', T.video, 'type="url" dir="ltr" maxlength="200"') + field('tag', T.tag, 'maxlength="40"') + `<label class="check"><input type="checkbox" name="rights" value="yes" required> ${T.rights}</label>`, T.publish)}</details>` : `<p class="note">${T.loginFirst}</p>`;
    return bar() + compose + (c.v ? c.v.posts.map(p => postCard(p, likes)).join('') || `<p class="empty">${T.noPosts}</p>` : waiting(c));
  });
}
// إعجاب بخبر من أخبار الموقع: يُملأ مكانه بعد الرسم دون إعادة رسم الخبر
export function storyLike(id) {
  const key = `story:${id}`; if (!/^story:[\w-]{1,80}$/.test(key)) return '';
  setTimeout(async () => {
    try {
      if (ready === null || ready === undefined) ready = (await read({ q: 'c.ping' })).community === 1;
      if (!ready) return;
      const [{ count }, mineNow] = await Promise.all([read({ q: 'c.likes', key }), me() ? call('me') : { likes: [] }]);
      const box = document.querySelector(`[data-like="${key}"]`); if (box) box.innerHTML = likeBtn(key, count, mineNow.likes.includes(key));
    } catch { /* بلا اتصال: لا زر */ }
  });
  return `<p class="cbar" data-like="${key}"></p>`;
}

// ---------- التوقعات ----------
const team = (name, logo) => `<span class="side">${/^https:\/\//.test(logo || '') ? `<img src="${esc(logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<bdi>${esc(H.teamAr(name))}</bdi></span>`;
const goals = (n, v, label) => `<input type="number" name="${n}" min="0" max="20" required inputmode="numeric" value="${esc(v ?? '')}" aria-label="${T.pickHome} ${esc(label)}">`;
function card(m, p, now) {
  const open_ = m.state === 'pre' && Date.parse(m.kickoff) > now, score = m.hs !== '' ? `<strong><bdi dir="ltr">${esc(m.as)} - ${esc(m.hs)}</bdi></strong>` : '<strong>-</strong>';
  const status = m.state === 'void' ? T.postponed : m.state === 'in' ? T.live : open_ ? '' : T.closed;
  const pick = p ? `${T.yourPick}: <bdi dir="ltr">${esc(p.a)} - ${esc(p.h)}</bdi>${p.points !== '' ? ` <b class="pts p${p.points}">${T.points}: ${p.points}</b>` : ''}` : '';
  const inner = `<p class="note">${date(m.kickoff)}${status ? ` · <b>${status}</b>` : ''}</p>`;
  if (open_ && me()) return `<li class="pcard">${inner}<form data-cf="predict" data-m="${esc(m.match)}"><div class="pline">${team(m.home, m.hlogo)}<span class="pin">${goals('h', p?.h, H.teamAr(m.home))}<i>-</i>${goals('a', p?.a, H.teamAr(m.away))}</span>${team(m.away, m.alogo)}</div><div class="row"><button class="go">${p ? T.editPick : T.savePick}</button>${p ? `<button type="button" class="no-go" data-c="cancel" data-m="${esc(m.match)}">${T.cancelPick}</button>` : ''}</div><p role="status" class="note"></p></form></li>`;
  return `<li class="pcard">${inner}<div class="pline">${team(m.home, m.hlogo)}<span class="pin">${open_ ? '<strong>VS</strong>' : score}</span>${team(m.away, m.alogo)}</div>${pick ? `<p class="mypick">${pick}</p>` : ''}</li>`;
}
const historyRow = x => `<li class="pcard"><p class="note">${date(x.kickoff)}</p><div class="pline">${team(x.home || '')}<span class="pin"><strong><bdi dir="ltr">${x.hs ? `${esc(x.as)} - ${esc(x.hs)}` : '-'}</bdi></strong></span>${team(x.away || '')}</div><p class="mypick">${T.yourPick}: <bdi dir="ltr">${esc(x.a)} - ${esc(x.h)}</bdi> ${x.points !== '' ? `<b class="pts p${x.points}">${T.points}: ${x.points}</b>` : `<b>${x.status === 'void' ? T.postponed : T.waiting}</b>`}</p></li>`;
const rules = () => RULES[LANG].map(([h, p]) => `<section class="rule"><h2>${h}</h2><div>${p}</div></section>`).join('');
export function predictionsPage(arg) {
  const [part = '', league = ''] = (arg || '').split('~'), sec = part === 'm' ? '' : part;
  const nav = tabs('#/predictions', [['', T.tabMatches], ['/mine', T.tabMine], ['/table', T.tabTable], ['/rules', T.tabRules]], sec ? `/${sec}` : '');
  const top = head(T.predictions, T.predictionsLead) + nav;
  if (sec === 'rules') return top + rules();
  return top + gate(() => {
    const f = data('fixtures', () => read({ q: 'c.fixtures' }));
    if (!f.v) return waiting(f);
    const leagues = f.v.leagues, cur = leagues.find(l => l.slug === league)?.slug || (sec === 'table' ? '' : leagues[0]?.slug || '');
    const picks = list => tabs(`#/predictions${sec ? `/${sec}` : '/m'}~`, list, cur).replace(/tabs even/, 'tabs shelf');
    if (sec === 'table') {
      const t = data(`table:${cur}`, () => read({ q: 'c.leaders', league: cur }));
      return picks([['', T.all], ...leagues.map(l => [l.slug, l.name])]) + (!t.v ? waiting(t) : !t.v.table.length ? `<p class="empty">${T.noTable}</p>` : `<div class="scroll"><table class="std board"><thead><tr><th>${T.rank}</th><th>${T.member}</th><th>${T.points}</th><th>${T.exact}</th><th>${T.right}</th><th>${T.played}</th></tr></thead><tbody>${t.v.table.map(r => `<tr class="${r.id === me()?.id ? 'me' : ''}"><td>${r.rank}</td><td>${who(r)}</td><td><b>${r.points}</b></td><td>${r.exact}</td><td>${r.right}</td><td>${r.played}</td></tr>`).join('')}</tbody></table></div>`);
    }
    const list = mine().v?.mine;
    if (sec === 'mine') {
      if (!me()) return bar();
      if (!list) return waiting(mine());
      const total = list.reduce((s, x) => s + +(x.points || 0), 0);
      return bar() + `<p><b>${T.points}: ${total}</b></p>` + (list.length ? `<ul class="pgrid">${list.map(historyRow).join('')}</ul>` : `<p class="empty">${T.noMine}</p>`);
    }
    const now = Math.max(Date.now(), f.v.now), by = new Map((list || []).map(p => [p.match, p]));
    const shown = f.v.matches.filter(m => m.league === cur), next = shown.filter(m => m.state !== 'post'), done = shown.filter(m => m.state === 'post').reverse();
    return bar() + picks(leagues.map(l => [l.slug, l.name])) + (next.length ? `<ul class="pgrid">${next.map(m => card(m, by.get(m.match), now)).join('')}</ul>` : `<p class="empty">${T.noMatches}</p>`) + (done.length ? `<ul class="pgrid">${done.map(m => card(m, by.get(m.match), now)).join('')}</ul>` : '');
  });
}
export function memberPage(id) {
  return gate(() => {
    const c = data(`member:${id}`, () => read({ q: 'c.member', id: id || '' }));
    if (!c.v) return waiting(c); const m = c.v.member, s = c.v.stats; if (!m) return `<p class="empty">${T.gone}</p>`;
    return `<div class="page"><h1 class="cbar">${ava(m)}<bdi>${esc(m.nick)}</bdi></h1><p>${m.country && NAT[m.country] ? `${NAT[m.country].land}. ` : ''}${T.since} <bdi>${esc(m.since)}</bdi></p>${m.bio ? `<p>${esc(m.bio)}</p>` : ''}</div>
${s ? `<dl class="pnums">${[[T.rank, s.rank], [T.points, s.points], [T.exact, s.exact], [T.right, s.right], [T.played, s.played]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
${c.v.history.length ? `<h2>${T.history}</h2><ul class="pgrid">${c.v.history.map(historyRow).join('')}</ul>` : ''}${c.v.posts.map(p => postCard(p, mine().v?.likes || [])).join('')}`;
  });
}

// ---------- الأحداث ----------
// المفتاح المشتق من كلمة المرور: البريد يوحّد بالطريقة التي يوحده بها الخادم
const canon = v => { const [u = '', d = ''] = String(v).trim().toLowerCase().split('@'), n = u.split('+')[0]; return d === 'gmail.com' || d === 'googlemail.com' ? `${n.replace(/\./g, '')}@gmail.com` : `${n}@${d}`; };
async function derive(email, password) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(`yallahpro:${canon(email)}`), iterations: 150000 }, k, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
// صورة مربعة صغيرة تُعد في الهاتف
async function avatar(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), side = Math.min(img.width, img.height), c = document.createElement('canvas');
  c.width = c.height = 96; c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 96, 96);
  return c.toDataURL('image/jpeg', .72);
}
const DO = {
  async login(f) { signIn(await call('login', { email: f.email, key: await derive(f.email, f.password) })); },
  async register(f) { await call('register', { email: f.email, nick: f.nick, agree: f.agree, key: await derive(f.email, f.password) }); step = { name: 'verify', email: f.email }; },
  async verify(f) { signIn(await call('verify', { email: step.email, code: f.code })); step = { name: 'login', email: '' }; },
  async forgot(f) { await call('forgot', { email: f.email }); step = { name: 'reset', email: f.email }; },
  async reset(f) { signIn(await call('reset', { email: step.email, code: f.code, key: await derive(step.email, f.password) })); step = { name: 'login', email: '' }; },
  async profile(f) {
    const body = { nick: f.nick, country: f.country, bio: f.bio, noavatar: f.noavatar };
    if (f.file?.size) body.avatar = await avatar(f.file);
    const r = await call('profile', body); set('yp-me', JSON.stringify(r.me)); cache.clear(); H.redraw();
  },
  async post(f) { const r = await call('post', f); stale('feed'); return r.pending ? T.pending : T.published; },
  async predict(f, el) { const r = await call('predict', { match: el.dataset.m, h: f.h, a: f.a }); keepMine(r.mine); },
};
const keepMine = list => { const c = cache.get('me'); if (c?.v) Object.assign(c.v, { mine: list }); };
addEventListener('submit', async e => {
  const el = e.target, kind = el.dataset?.cf; if (!kind) return;
  e.preventDefault();
  const f = Object.fromEntries(new FormData(el)), out = el.querySelector('[role=status]'), button = el.querySelector('button.go');
  if (f.password && f.password.length < 8) { out.textContent = T.shortPass; return; }
  button.disabled = true; out.textContent = T.sending;
  try { const msg = await DO[kind](f, el); if (msg) { out.textContent = msg; if (kind === 'post') el.reset(); button.disabled = false; } else if (kind !== 'profile') H.redraw(); }
  catch (err) { out.textContent = err instanceof TypeError || err instanceof SyntaxError ? T.offline : err.message; button.disabled = false; }
});
addEventListener('click', async e => {
  const b = e.target.closest?.('[data-c]'); if (!b) return;
  const act = b.dataset.c;
  try {
    if (act === 'step') { step = { name: b.dataset.v, email: step.email }; H.redraw(); }
    else if (act === 'logout') { signOut(); H.redraw(); }
    else if (act === 'play') b.outerHTML = `<iframe class="vframe" src="https://www.youtube-nocookie.com/embed/${b.dataset.v}?autoplay=1" title="${T.play}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    else if (!me()) location.hash = '#/account';
    else if (act === 'remove') { if (confirm(T.deleteAsk)) { await call('remove'); signOut(); H.redraw(); } }
    else if (act === 'cancel') { const r = await call('predict', { match: b.dataset.m, cancel: 1 }); keepMine(r.mine); H.redraw(); }
    else if (act === 'like') {
      const key = b.dataset.k, r = await call('like', { key });
      // الزر قد يكون أعيد رسمه أثناء الانتظار
      for (const x of document.querySelectorAll(`[data-c=like][data-k="${CSS.escape(key)}"]`)) { x.setAttribute('aria-pressed', r.liked); x.querySelector('b').textContent = r.count; }
      const likes = cache.get('me')?.v?.likes; if (likes) cache.get('me').v.likes = r.liked ? [...likes, key] : likes.filter(k => k !== key);
      const p = [cache.get('feed')?.v?.posts, [cache.get(key)?.v?.post]].flat().filter(x => x && `post:${x.id}` === key); p.forEach(x => { x.likes = r.count; });
    }
    else if (act === 'report') { const reason = prompt(T.reportAsk); if (reason) { await call('report', { key: b.dataset.k, reason }); b.textContent = T.reported; b.disabled = true; } }
    else if (act === 'delPost' && confirm(`${T.deletePost}؟`)) { await call('delPost', { id: b.dataset.id }); cache.delete('feed'); location.hash = '#/community'; H.redraw(); }
  } catch (err) { alert(err.message || T.offline); }
});
