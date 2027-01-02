import { SECTIONS, LEAGUE_NEWS, ARABL } from './sections.js';
import { NATS } from './nats.js';
import { hubPanel } from './admin-hub.js';
import { satPanel } from './admin-sat.js';
import { communityPanel } from './admin-community.js';
import { livePanel, liveSubmit, liveClick } from './admin-live.js';
// لوحة الإدارة: البريد وكلمة المرور يتحقق منهما سكريبت Google Sheet (الرابط في api.json)
const app = document.querySelector('#app'), msg = document.querySelector('#msg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CAT = { general: 'أخبار عامة', transfer: 'انتقالات', goal: 'أهداف', injury: 'إصابات', quote: 'تصريحات' };
const options = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');
const API = (await fetch('api.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({}))).url || '';
let who = JSON.parse(sessionStorage.getItem('admin') || 'null');

// text/plain يتجنب طلب OPTIONS الذي لا يدعمه Apps Script
async function send(body) {
  const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...who, ...body }), signal: AbortSignal.timeout(30000) }).then(r => r.json());
  if (!r.ok) throw new Error(r.error);
  return r;
}
const say = t => { msg.textContent = t; msg.className = t ? 'empty' : ''; };

function gate() {
  app.innerHTML = `<form class="gate"><label>البريد الإلكتروني<input type="email" name="email" required autocomplete="username" dir="ltr"></label>
<label>كلمة المرور<input type="password" name="password" required autocomplete="current-password" dir="ltr"></label><button class="go" ${API ? '' : 'disabled'}>دخول</button></form>
${API ? '' : '<p class="note">الدخول غير مفعّل بعد: يجب نشر سكريبت Google Sheet ووضع رابطه في api.json.</p>'}`;
}
const span = s => s >= 3600 ? `${Math.floor(s / 3600)} س ${Math.floor(s % 3600 / 60)} د` : s >= 60 ? `${Math.floor(s / 60)} د ${s % 60} ث` : `${s} ث`;
const mins = s => s >= 60 ? `${Math.floor(s / 60)} د ${s % 60} ث` : `${s} ث`;
const visitTable = v => v?.length ? `<h2>الزيارات الأخيرة</h2><div class="tablewrap"><table class="visits"><thead><tr><th>اليوم</th><th>الزائر</th><th>مدة البقاء</th></tr></thead><tbody>${v.map(x => `<tr><td>${esc(x.day)}</td><td>${x.name ? esc(x.name) : `<small>زائر بلا اسم (${esc(x.visitor)})</small>`}</td><td>${mins(x.seconds)}</td></tr>`).join('')}</tbody></table></div>` : '';
const dashboard = s => s ? `<h2>الزوار</h2><div class="stats">${[['today', 'اليوم'], ['week', 'آخر 7 أيام'], ['month', 'آخر 30 يوماً'], ['all', 'منذ البداية']].map(([k, t]) => `<section><h3>${t}</h3><strong>${s[k].visitors}</strong><small>زائر</small><dl><div><dt>الزيارات</dt><dd>${s[k].visits}</dd></div><div><dt>متوسط المدة</dt><dd>${span(s[k].average)}</dd></div><div><dt>مجموع الوقت</dt><dd>${span(s[k].total)}</dd></div></dl></section>`).join('')}</div>` : '';
const KIND = { talent: 'لاعب موهوب', fan: 'مشاركة جماهير' };
const item = (x, buttons) => `<div class="draft"><b>${esc(x.player || x.title)}</b><small>${KIND[x.kind]} من ${esc(x.name)}${x.kind === 'talent' ? `، ${esc(x.age)} سنة، ${esc(x.club)}، ${esc(x.cc)}` : ''}</small><p>${esc(x.text)}</p>${/^[\w-]{11}$/.test(x.video) ? `<iframe class="vid" src="https://www.youtube-nocookie.com/embed/${x.video}" title="فيديو المشاركة" allowfullscreen></iframe>` : ''}<div class="row">${buttons}</div></div>`;
const review = (pending = [], approved = [], comments = []) => `<h2>بانتظار المراجعة (${pending.length})</h2>${pending.map(x => item(x, `<button class="go" type="button" data-ok="${esc(x.id)}">قبول ونشر</button><button class="no-go" type="button" data-no="${esc(x.id)}">رفض</button>`)).join('') || '<p class="empty">لا توجد مساهمات جديدة.</p>'}
<h2>مساهمات منشورة (${approved.length})</h2>${approved.map(x => item(x, `<button class="no-go" type="button" data-no="${esc(x.id)}">إزالة من الموقع</button>`)).join('') || '<p class="empty">لا شيء بعد.</p>'}
<h2>آخر التعليقات (${comments.length})</h2>${comments.map(c => `<div class="draft"><b>${esc(c.name)}</b><small>${esc(c.article)}</small><p>${esc(c.text)}</p><div class="row"><button class="no-go" type="button" data-delc="${esc(c.id)}">حذف التعليق</button></div></div>`).join('') || '<p class="empty">لا توجد تعليقات.</p>'}`;
// الرابط القادم من الموقع: #add=القسم أو #fix=رقم الخبر
let wanted = location.hash;
async function fromSite(data) {
  const [, kind, value] = /^#(add|fix)=(.+)$/.exec(wanted) || []; if (!kind) return; wanted = '';
  const v = decodeURIComponent(value);
  if (kind === 'add') { const s = app.querySelector('#new select[name=section]'); if ([...s.options].some(o => o.value === v)) s.value = v; app.querySelector('#new').scrollIntoView(); return; }
  const auto = await fetch('data/articles.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({ list: [] }));
  const old = (data.fixes || []).find(f => f.id === v), n = [...data.news, ...auto.list].find(n => String(n.id) === v) || {};
  app.querySelector('#new').insertAdjacentHTML('beforebegin', `<form class="draft post fix" data-id="${esc(v)}"><h2>تصحيح خبر</h2>
<label>العنوان<input type="text" name="title" maxlength="200" value="${esc(old?.title || n.title || '')}"></label><label>النص<textarea name="text" rows="8">${esc(old?.text || n.text || '')}</textarea></label>
<label class="check"><input type="checkbox" name="hidden" value="1" ${old?.hidden === 'yes' ? 'checked' : ''}> أخفِ هذا الخبر من الموقع</label><div class="row"><button class="go">حفظ التصحيح</button></div></form>`);
  app.querySelector('form.fix').scrollIntoView();
}
function panel({ news, messages = [], stats, visits, pending, approved, comments, live }) {
  app.innerHTML = `<p><button class="btn" data-out>خروج</button> <a class="btn" href="editor.html?key=new">✍️ مقال جديد بالمحرر</a> <a class="btn ghost" href="#content">آخر التعديلات</a> <a class="btn ghost" href="#live">YallahPro Live</a> <a class="btn ghost" href="#community">المجتمع والتوقعات</a> <a class="btn ghost" href="#satadmin">دليل القنوات</a> <a class="btn ghost" href="#hubadmin">القيم والصفقات</a></p>
<section id="content"></section><div id="newsroom"></div>
<form class="draft post" id="new"><h2>منشور سريع (قصير)</h2>
<label>القسم<select name="section">${options(Object.fromEntries(Object.entries(SECTIONS).filter(([k]) => !['moment', 'reports'].includes(k))), 'ma')}</select></label>
<label>العنوان<input type="text" name="title" required maxlength="200"></label><label>النص<textarea name="text" required></textarea></label>
<label>النوع<select name="cat">${options(CAT, 'general')}</select></label>
<label>الجنسية (لأخبار المحترفين والمواهب)<select name="nat"><option value="">بدون</option>${options(Object.fromEntries(NATS.map(n => [n[0], n[1]])))}</select></label>
<label>الدوري (لأخبار الدوريات)<select name="league"><option value="">بدون</option>${options(Object.fromEntries(LEAGUE_NEWS.map(l => [l[0], l[1]])))}</select></label>
<label>صورة من الهاتف (اختياري)<input type="file" name="file" accept="image/*"></label>
<label>أو رابط صورة https<input type="url" name="photo" dir="ltr" pattern="https://.*"></label>
<label>رابط فيديو يوتيوب (اختياري)<input type="url" name="video" dir="ltr"></label>
<label>المصدر (اختياري)<input type="text" name="source" maxlength="80"></label>
<p class="note">للمواهب: اختر قسم «موهبة»، واكتب اسم اللاعب في العنوان.</p>
<label>العمر (للمواهب)<input type="number" name="age" min="8" max="16"></label><label>النادي (للمواهب)<input type="text" name="club" maxlength="60"></label>
<div class="row"><button class="go">نشر</button></div></form>
${dashboard(stats)}
${visitTable(visits)}
${review(pending, approved, comments)}
<form class="draft scorer"><h2>تحديث هدافي دوري</h2><label>الدوري<select name="league">${options(Object.fromEntries(ARABL.map(l => [l[0], l[1]])), 'ma')}</select></label>
<label>اسم اللاعب كما يظهر في اللائحة<input type="text" name="name" required maxlength="60"></label><label>الفريق<input type="text" name="team" maxlength="60"></label>
<label>عدد الأهداف (0 للحذف)<input type="number" name="goals" required min="0" max="99"></label><div class="row"><button class="go">حفظ</button></div></form>
<form class="draft value"><h2>تحديث قيمة لاعب في البورصة</h2><p class="note">الرقم المحفوظ هنا يظهر موسوماً «رقم يدوي» بلا مصدر. الأفضل تسجيله بمصدره من <a class="link" href="#hubadmin">القيم والصفقات</a>.</p><label>اسم اللاعب بالإنجليزية كما في Transfermarkt<input type="text" name="player" required dir="ltr"></label>
<label>القيمة باليورو<input type="number" name="value" required min="1000" step="1000" dir="ltr"></label><div class="row"><button class="go">حفظ</button></div></form>
<h2>رسائل الزوار (${messages.length})</h2>${messages.map(m => `<div class="draft"><b>${esc(m.name)}</b><small>${esc(m.reply)}</small><p>${esc(m.message)}</p></div>`).join('') || '<p class="empty">لا توجد رسائل.</p>'}
<h2>منشوراتي (${news.length})</h2>${news.map(n => `<form class="draft"><b>${esc(n.title)}</b><small>${esc(SECTIONS[n.section] || n.section)}</small><div class="row"><button class="no-go" type="button" data-del="${esc(n.id)}">حذف</button></div></form>`).join('') || '<p class="empty">لم تنشر شيئاً بعد.</p>'}
<section id="live" class="yladmin"></section><section id="community"></section><section id="satadmin"></section><section id="hubadmin"></section>`;
  livePanel(app.querySelector('#live'), live);
  contentPanel(app.querySelector('#content'));
  newsroomPanel(app.querySelector('#newsroom'));
  communityPanel(app.querySelector('#community'), send);
  satPanel(app.querySelector('#satadmin'), send);
  hubPanel(app.querySelector('#hubadmin'), send);
}
// غرفة الأخبار: تقارير الذكاء الاصطناعي ومسوداتها محفوظة في Issues المستودع (عمومية للقراءة)، والاعتماد على GitHub
const REPO = 'Code-With-Amine/morrocanProo';
const TIER = { official: 'رسمي ومؤكد', multi: 'مصادر متعددة', single: 'مصدر واحد', unconfirmed: 'غير مؤكد', rumour: 'إشاعة أو تكهن' };
async function newsroomPanel(box) {
  box.innerHTML = '<h2>غرفة الأخبار</h2><p class="note">جارٍ التحميل…</p>';
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/issues?state=all&per_page=60&sort=created&direction=desc`);
    if (!r.ok) throw new Error(r.status === 403 ? 'GitHub يحد عدد الطلبات، حاول بعد ساعة.' : `تعذر الاتصال بـ GitHub (${r.status}).`);
    const own = ['github-actions[bot]', REPO.split('/')[0]];
    const list = (await r.json()).filter(i => !i.pull_request && own.includes(i.user?.login)).map(i => {
      let meta = {}; try { meta = JSON.parse(/<!--meta ([\s\S]*?)-->/.exec(i.body || '')?.[1] || '{}'); } catch { /* بيانات تالفة */ }
      const names = i.labels.map(l => l.name);
      return { n: i.number, title: i.title, url: i.html_url, meta, text: String(i.body || '').split('<!--meta')[0].trim(), live: names.includes('منشور'), draft: i.state === 'open' && names.includes('مسودة') };
    });
    const link = (u, t) => /^https?:\/\//.test(u || '') ? `<a class="link" href="${esc(u)}" target="_blank" rel="noopener nofollow">${t}</a>` : t;
    const card = x => `<div class="draft"><b>${esc(x.title)}</b><small>${TIER[x.meta.tier] || 'دون تصنيف'}، ${new Set((x.meta.sources || []).map(s => s.name)).size} مصدر</small>
${x.meta.warnings?.length ? `<p class="note">تنبيهات: ${x.meta.warnings.map(esc).join('، ')}</p>` : ''}${x.meta.conflicts?.length ? `<p class="note">تضارب: ${x.meta.conflicts.map(esc).join('، ')}</p>` : ''}
<details><summary>النص والمصادر</summary>${x.text.split(/\n{2,}/).map(p => `<p>${esc(p.replace(/^## /, ''))}</p>`).join('')}<ul>${(x.meta.sources || []).map(s => `<li>${link(s.url, esc(`${s.name}: ${s.title || ''}`))}</li>`).join('')}</ul></details>
<div class="row">${x.live ? `<a class="btn ghost" href="editor.html?key=a:${x.n}">تعديل</a>` : ''}<a class="btn ${x.live ? 'ghost' : ''}" href="${esc(x.url)}" target="_blank" rel="noopener">${x.live ? 'إيقاف النشر على GitHub' : 'اعتماد أو رفض على GitHub'}</a></div></div>`;
    const drafts = list.filter(x => x.draft), live = list.filter(x => x.live).slice(0, 15);
    box.innerHTML = `<h2>غرفة الأخبار: بانتظار مراجعتك (${drafts.length})</h2><p class="note">للنشر: افتح المسودة على GitHub وأضف الوسم «منشور». للرفض: أغلقها. التحكم في النشر التلقائي والمصادر: ${link(`https://github.com/${REPO}/edit/main/config/newsroom.json`, 'ملف الإعدادات')} (autoPublish و disabledSources و extraFeeds).</p>${drafts.map(card).join('') || '<p class="empty">لا مسودات.</p>'}<h2>آخر ما نُشر</h2>${live.map(card).join('') || '<p class="empty">لا شيء بعد.</p>'}`;
  } catch (e) { box.innerHTML = `<h2>غرفة الأخبار</h2><p class="empty">${esc(e.message)}</p>`; }
}

// آخر ما عُدّل بالمحرر: منشور أو مسودة
async function contentPanel(box) {
  box.innerHTML = '<h2>المحرر: آخر التعديلات</h2><p class="empty">جارٍ التحميل…</p>';
  try {
    const r = await send({ action: 'a.content', op: 'list' });
    if (!r.cms) { box.innerHTML = '<h2>المحرر: آخر التعديلات</h2><p class="empty">المحرر يحتاج آخر نسخة من سكريبت Google Sheet: الصقها ثم Deploy ← Manage deployments ← القلم ← New version.</p>'; return; }
    box.innerHTML = `<h2>المحرر: آخر التعديلات</h2>${r.list.map(x => `<div class="draft"><b>${esc(x.title || x.key)}</b><small>${x.state === 'pub' ? 'منشور' : x.state === 'off' ? 'غير منشور' : 'مسودة'}${x.draft && x.state ? '، وله مسودة' : ''}، <bdi>${new Date(x.date).toLocaleString('ar-MA-u-nu-latn')}</bdi></small><div class="row"><a class="btn" href="editor.html?key=${encodeURIComponent(x.key)}">تعديل</a></div></div>`).join('') || '<p class="empty">لم تعدّل شيئاً بالمحرر بعد.</p>'}`;
  } catch (e) { box.innerHTML = `<h2>المحرر: آخر التعديلات</h2><p class="empty">${esc(e.message)}</p>`; }
}
async function run(button, body, done, at) {
  if (button) button.disabled = true;
  try { const r = await send(body); sessionStorage.setItem('admin', JSON.stringify(who)); localStorage.setItem('adminMode', '1'); panel(r); say(done); if (at) { app.querySelector(at)?.scrollIntoView(); app.querySelector(at)?.insertAdjacentHTML('afterbegin', `<p class="empty" role="status">${esc(done)}</p>`); } else scrollTo(0, 0); await fromSite(r); }
  catch (e) {
    say(e instanceof TypeError || e instanceof SyntaxError ? 'تعذر الاتصال بالخادم. تأكد من رابط Web app.' : e.message);
    if (button) button.disabled = false; else { who = null; gate(); }
  }
}
// تُصغّر الصورة في الهاتف قبل الإرسال
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .82);
}
app.addEventListener('submit', async e => {
  if (e.target.closest('#community, #satadmin, #hubadmin')) return;
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target)), b = e.target.querySelector('button');
  const item = liveSubmit(e.target, f); if (item) return item.error ? say(item.error) : run(b, { action: 'live', ...item }, 'حُفظ. يسري في الموقع خلال دقيقتين على الأكثر.', '#live');
  if (e.target.classList.contains('gate')) { who = f; run(b, { action: 'list' }, ''); }
  else if (e.target.classList.contains('fix')) run(b, { action: 'fix', id: e.target.dataset.id, ...f }, 'حُفظ التصحيح. يظهر في الموقع عند تحديث الصفحة.');
  else if (e.target.classList.contains('scorer')) run(b, { action: 'scorer', ...f }, 'حُفظ. يظهر في صفحة الهدافين عند تحديث الموقع.');
  else if (e.target.classList.contains('value')) run(b, { action: 'value', ...f }, 'حُفظت القيمة.');
  else {
    const file = f.file; delete f.file;
    if (file?.size) {
      b.disabled = true; say('جارٍ رفع الصورة…');
      try { f.file = await shrink(file); } catch { say('تعذرت قراءة هذه الصورة. جرّب صورة أخرى.'); b.disabled = false; return; }
    }
    run(b, { action: 'add', post: f }, 'نُشر. يظهر في الموقع عند تحديث الصفحة.');
  }
});
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.closest('#community, #satadmin, #hubadmin')) return;
  const lv = liveClick(b); if (lv) return run(b, { action: 'live', ...lv }, lv.item.status === 'off' ? 'أُوقف البث. يختفي من الموقع خلال دقيقتين على الأكثر.' : 'حُفظ.', '#live');
  if ('out' in b.dataset) { sessionStorage.removeItem('admin'); localStorage.removeItem('adminMode'); who = null; say(''); gate(); }
  if (b.dataset.ok) run(b, { action: 'approve', id: b.dataset.ok }, 'نُشرت.');
  if (b.dataset.no) run(b, { action: 'reject', id: b.dataset.no }, 'رُفضت.');
  if (b.dataset.delc && confirm('حذف هذا التعليق؟')) run(b, { action: 'delComment', id: b.dataset.delc }, 'حُذف التعليق.');
  if (b.dataset.del && confirm('حذف هذا المنشور؟')) run(b, { action: 'del', id: b.dataset.del }, 'حُذف.');
});
if (who && API) { app.innerHTML = '<p class="empty">جارٍ فتح لوحة الإدارة…</p>'; run(null, { action: 'list' }, ''); } else gate();
localStorage.removeItem('gh-token');
