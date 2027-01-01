// خادم الموقع داخل Google Sheet: لوحة الإدارة، المنشورات، التصويت، التعليقات، مساهمات الزوار، وأرشيف الأخبار.
// 1) Extensions ← Apps Script والصق هذا الملف كاملاً  2) شغّل setup مرة واحدة
// 3) Deploy ← New deployment ← Web app  (Execute as: Me ، Who has access: Anyone)  وانسخ الرابط المنتهي بـ /exec
const ADMIN_EMAIL = 'admin@arabpros.local';
const SALT = '__SALT__';
const PASSWORD_HASH = '__HASH__';

const SITE = 'https://yallahpro.com/';
const COMMENTS = ['date', 'article', 'name', 'text', 'visitor', 'id'];
const USERS = ['name', 'visitor', 'date'];
const SUGGEST = ['id', 'date', 'kind', 'status', 'name', 'cc', 'player', 'age', 'club', 'pos', 'category', 'title', 'text', 'video', 'visitor'];
const ARCHIVE = ['id', 'date', 'section', 'title', 'text', 'source'];
const FIXES = ['id', 'title', 'text', 'hidden', 'date'];
const SCORERS = ['league', 'name', 'team', 'goals', 'date'];
const NEWS = ['section', 'title', 'text', 'photo', 'video', 'league', 'source', 'date', 'published', 'id', 'nat', 'cat', 'age', 'club'];

// YallahPro Live: مصادر البث وتراخيصها، والمباريات، وسجل التحقق من الحقوق
const LIVE_SOURCES = ['id', 'kind', 'name', 'owner', 'url', 'channel', 'match', 'comp', 'rights', 'regions', 'until', 'status', 'date'];
const LIVE_STREAMS = ['id', 'match', 'source', 'url', 'title', 'home', 'away', 'comp', 'start', 'rights', 'regions', 'until', 'status', 'date'];
// الملاحظات تُكتب في السجل فقط، ولا تُرسل إلى الزوار
const LIVE_LOG = ['date', 'kind', 'id', 'name', 'rights', 'status', 'until', 'note'];

function setup() {
  tab_('LiveSources', LIVE_SOURCES);
  tab_('LiveStreams', LIVE_STREAMS);
  tab_('LiveLog', LIVE_LOG);
  const news = tab_('News', NEWS);
  news.getRange(1, 1, 1, NEWS.length).setValues([NEWS]);
  news.getRange(1, 1, news.getMaxRows(), NEWS.length).setNumberFormat('@');
  tab_('Values', ['player', 'value']);
  tab_('Votes', ['week', 'club']);
  tab_('Messages', ['date', 'name', 'reply', 'message']);
  tab_('Visits', ['day', 'visit', 'visitor', 'seconds']);
  tab_('Comments', COMMENTS);
  tab_('Users', USERS);
  tab_('Suggestions', SUGGEST);
  tab_('Archive', ARCHIVE);
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'archive').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('archive').timeBased().everyHours(1).create();
  MailApp.getRemainingDailyQuota(); // يطلب إذن البريد عند أول تشغيل
  folder_(); // يطلب إذن Drive لحفظ صور المقالات
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'refreshSite').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('refreshSite').timeBased().everyMinutes(15).create();
  archive();
}

// يطلب من GitHub تحديث الموقع كل 15 دقيقة. المفتاح يوضع في Project Settings ← Script properties باسم GH_TOKEN
function refreshSite() {
  const token = PropertiesService.getScriptProperties().getProperty('GH_TOKEN');
  if (!token) return;
  const r = UrlFetchApp.fetch('https://api.github.com/repos/Code-With-Amine/morrocanProo/actions/workflows/update.yml/dispatches', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token.trim(), Accept: 'application/vnd.github+json' },
    payload: JSON.stringify({ ref: 'main', inputs: { full: 'false' } }),
  });
  if (r.getResponseCode() !== 204) console.log('GitHub ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
}

// صور المقالات المرفوعة من الهاتف تُحفظ في مجلد بـ Google Drive
function folder_() {
  const found = DriveApp.getFoldersByName('arabpros-photos');
  return found.hasNext() ? found.next() : DriveApp.createFolder('arabpros-photos');
}
function savePhoto_(data) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)$/.exec(String(data));
  if (!m || m[2].length > 4000000) throw new Error('صورة غير صالحة');
  const file = folder_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], 'photo-' + Date.now() + '.' + m[1]));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1600';
}

// ينسخ أخبار الموقع الجديدة إلى ورقة Archive كل ساعة
function archive() {
  const list = JSON.parse(UrlFetchApp.fetch(SITE + 'data/articles.json').getContentText()).list;
  const sheet = tab_('Archive', ARCHIVE), seen = new Set(sheet.getDataRange().getDisplayValues().map(r => r[0]));
  const fresh = list.filter(n => !seen.has(String(n.id))).reverse().map(n => [n.id, n.date, n.section, n.title, n.text, (n.sources && n.sources[0] && n.sources[0].name) || ''].map(safe_));
  if (fresh.length) sheet.getRange(sheet.getLastRow() + 1, 1, fresh.length, ARCHIVE.length).setNumberFormat('@').setValues(fresh);
}

// حد للإرسال: مرة كل فترة لكل زائر، وسقف للجميع في الساعة
function allow_(kind, visitor, wait) {
  const cache = CacheService.getScriptCache(), one = kind + visitor, all = kind + 'all', n = Number(cache.get(all) || 0);
  if (cache.get(one) || n >= 200) return false;
  cache.put(one, '1', wait); cache.put(all, String(n + 1), 3600);
  return true;
}
const clean_ = (v, max) => String(v === undefined || v === null ? '' : v).trim().slice(0, max);
const video_ = v => (/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/)([\w-]{11})/.exec(String(v || '')) || [])[1] || '';

function user_(name, visitor) {
  const sheet = tab_('Users', USERS), rows = sheet.getDataRange().getDisplayValues();
  if (!rows.some(r => r[1] === 'u' + visitor && r[0] === name)) sheet.appendRow([safe_(name), 'u' + visitor, new Date().toISOString()]);
}

function visitor_(q) {
  const name = clean_(q.name, 60), visitor = String(q.visitor || '');
  if (q.web || !/^[0-9a-f]{16}$/.test(visitor) || name.split(/\s+/).length < 2) return json_({ ok: false, error: 'اكتب اسمك الكامل' });
  const lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    if (q.action === 'comment') {
      const article = clean_(q.article, 120), text = clean_(q.text, 600);
      if (!article || !text) return json_({ ok: false, error: 'اكتب تعليقك' });
      if (!allow_('c', visitor, 20)) return json_({ ok: false, error: 'انتظر قليلاً ثم حاول' });
      const c = { date: new Date().toISOString(), article: article, name: name, text: text, visitor: 'u' + visitor, id: Utilities.getUuid() };
      tab_('Comments', COMMENTS).appendRow(COMMENTS.map(k => safe_(c[k])));
      user_(name, visitor);
      return json_({ ok: true, comment: { name: name, text: text, date: c.date } });
    }
    const talent = q.kind === 'talent', age = Number(q.age);
    const row = { id: Utilities.getUuid(), date: new Date().toISOString(), kind: talent ? 'talent' : 'fan', status: 'pending', name: name, visitor: 'u' + visitor, video: video_(q.video),
      cc: clean_(q.cc, 2), player: clean_(q.player, 60), age: talent ? age : '', club: clean_(q.club, 60), pos: clean_(q.pos, 1), category: clean_(q.category, 10), title: clean_(q.title, 120), text: clean_(q.text, 1500) };
    if (talent ? !(row.player && age >= 6 && age <= 16 && q.consent === 'yes') : !(row.title && row.text)) return json_({ ok: false, error: 'أكمل الحقول المطلوبة' });
    if (!allow_('s', visitor, 60)) return json_({ ok: false, error: 'انتظر دقيقة ثم حاول' });
    tab_('Suggestions', SUGGEST).appendRow(SUGGEST.map(k => safe_(row[k])));
    user_(name, visitor);
    notify_(talent ? 'لاعب موهوب جديد' : 'مشاركة جماهير جديدة');
    return json_({ ok: true });
  } finally { lock.releaseLock(); }
}

// بريد لصاحب السكريبت، بحد 20 رسالة في اليوم
function notify_(subject) {
  try {
    const props = PropertiesService.getScriptProperties(), key = 'mail-' + day_(0), n = Number(props.getProperty(key) || 0);
    if (n >= 20) return;
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), subject + ' بانتظار مراجعتك', 'افتح لوحة الإدارة: ' + SITE + 'admin.html');
    props.setProperty(key, String(n + 1));
  } catch (err) { console.log(err); }
}

// المعتمد يُحفظ في خصائص السكريبت، فلا يظهر في الموقع إلا ما وافقت عليه من لوحة الإدارة
function approved_() {
  const all = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(all).filter(k => k.indexOf('ok:') === 0).map(k => JSON.parse(all[k]));
}
function review_(id, ok) {
  const sheet = tab_('Suggestions', SUGGEST), rows = sheet.getDataRange().getDisplayValues(), i = rows.findIndex(r => r[0] === id);
  const props = PropertiesService.getScriptProperties();
  if (!ok) props.deleteProperty('ok:' + id);
  if (i < 1) return;
  if (ok) {
    const item = SUGGEST.reduce((o, k, n) => (k === 'visitor' || k === 'status' ? o : (o[k] = rows[i][n], o)), {});
    props.setProperty('ok:' + id, JSON.stringify(item));
  }
  sheet.getRange(i + 1, SUGGEST.indexOf('status') + 1).setValue(ok ? 'approved' : 'rejected');
}
// آخر الزيارات: اليوم، الاسم إن وُجد، ومدة البقاء بالثواني
function visits_() {
  const names = {};
  rows_('Users', USERS).forEach(r => { names[r.visitor] = r.name; });
  return rows_('Visits', VISITS).slice(-300).reverse().map(r => ({ day: r.day, name: names[r.visitor] || '', seconds: +r.seconds || 0, visitor: r.visitor.replace(/^u/, '').slice(0, 6) }));
}
const live_ = () => ({ sources: rows_('LiveSources', LIVE_SOURCES).filter(r => r.id), streams: rows_('LiveStreams', LIVE_STREAMS).filter(r => r.id).slice(-300) });
// إضافة أو تعديل: خانة غير مرسلة تبقى كما هي، وكل تغيير يُكتب في السجل
function saveLive_(kind, item) {
  const source = kind === 'source', name = source ? 'LiveSources' : 'LiveStreams', head = source ? LIVE_SOURCES : LIVE_STREAMS;
  const id = clean_(item && item.id, 60);
  if (!/^[\w-]{2,60}$/.test(id)) throw new Error('رقم غير صالح');
  if (item.url && !/^https:\/\//.test(item.url)) throw new Error('الرابط يجب أن يبدأ بـ https');
  if (item.rights && ['commercial', 'noncommercial', 'external', 'unverified'].indexOf(item.rights) < 0) throw new Error('حالة الترخيص غير صالحة');
  if (item.status && ['on', 'off', 'pending'].indexOf(item.status) < 0) throw new Error('الحالة غير صالحة');
  if (item.until && !/^\d{4}-\d{2}-\d{2}$/.test(item.until)) throw new Error('تاريخ الانتهاء غير صالح');
  const sheet = tab_(name, head), rows = sheet.getDataRange().getDisplayValues(), i = rows.findIndex((r, n) => n > 0 && r[0] === id);
  const old = i > 0 ? head.reduce((o, k, n) => (o[k] = rows[i][n], o), {}) : {};
  const row = Object.assign({}, old);
  head.forEach(k => { if (item[k] !== undefined) row[k] = clean_(item[k], 500); });
  row.id = id; row.date = new Date().toISOString();
  const at = i > 0 ? i + 1 : sheet.getLastRow() + 1;
  sheet.getRange(at, 1, 1, head.length).setNumberFormat('@').setValues([head.map(k => safe_(row[k]))]);
  tab_('LiveLog', LIVE_LOG).appendRow([row.date, source ? 'مصدر' : 'بث', id, row.name || row.title || (row.home ? row.home + ' - ' + row.away : ''), row.rights, row.status, row.until, clean_(item.note, 300)].map(safe_));
}
const admin_ = () => ({
  ok: true, live: Object.assign(live_(), { log: rows_('LiveLog', LIVE_LOG).slice(-100).reverse() }), news: rows_('News', NEWS).filter(r => r.title).slice(-60).reverse(), messages: rows_('Messages', ['date', 'name', 'reply', 'message']).slice(-30).reverse(), stats: stats_(),
  visits: visits_(), fixes: rows_('Fixes', FIXES).filter(r => r.id), pending: rows_('Suggestions', SUGGEST).filter(r => r.status === 'pending').slice(-50).reverse(), approved: approved_(), comments: rows_('Comments', COMMENTS).slice(-50).reverse(),
});

function tab_(name, head) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(name) || book.insertSheet(name);
  if (!sheet.getLastRow()) sheet.appendRow(head);
  sheet.setFrozenRows(1);
  return sheet;
}

// نص يبدأ برمز معادلة يُكتب كنص عادي
const safe_ = v => { const s = String(v === undefined || v === null ? '' : v).slice(0, 20000); return /^[=+\-@]/.test(s) ? "'" + s : s; };
const json_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

function rows_(name, head) {
  const [keys, ...rows] = tab_(name, head).getDataRange().getDisplayValues();
  return rows.map(r => keys.reduce((o, k, i) => (o[k] = r[i], o), {}));
}

function votes_() {
  const out = {};
  rows_('Votes', ['week', 'club']).forEach(r => { const w = r.week.replace(/^'/, ''); out[w] = out[w] || {}; out[w][r.club] = (out[w][r.club] || 0) + 1; });
  return out;
}

function doGet(e) {
  const p = e.parameter;
  if (p.q === 'news') {
    const ok = approved_();
    return json_({ live: live_(), news: rows_('News', NEWS).filter(r => r.title && r.published === 'yes').slice(-1000), fixes: rows_('Fixes', FIXES).filter(r => r.id), scorers: rows_('Scorers', SCORERS).filter(r => r.name), values: rows_('Values', ['player', 'value']), talents: ok.filter(x => x.kind === 'talent'), fans: ok.filter(x => x.kind === 'fan') });
  }
  if (p.q === 'comments') return json_({ comments: rows_('Comments', COMMENTS).filter(r => r.article === p.article).slice(-200).map(r => ({ name: r.name, text: r.text, date: r.date })) });
  const week = p.week || '', club = p.club || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(week) && club && club.length < 40 && !/^[=+\-@]/.test(club)) {
    const lock = LockService.getScriptLock(); lock.waitLock(5000);
    tab_('Votes', ['week', 'club']).appendRow(["'" + week, club]); lock.releaseLock();
  }
  return json_(votes_());
}

const VISITS = ['day', 'visit', 'visitor', 'seconds'];
const day_ = back => Utilities.formatDate(new Date(Date.now() - back * 864e5), 'Africa/Casablanca', 'yyyy-MM-dd');

// زيارة واحدة = صف واحد تتحدث مدته
function hit_(q) {
  const id = /^[0-9a-f]{16}$/;
  if (!id.test(q.visit) || !id.test(q.visitor)) return json_({ ok: false });
  const seconds = Math.min(Math.max(Math.round(Number(q.seconds)) || 0, 0), 14400);
  const lock = LockService.getScriptLock(); lock.waitLock(5000);
  const sheet = tab_('Visits', VISITS), rows = sheet.getDataRange().getDisplayValues();
  let i = rows.length - 1;
  while (i > 0 && rows[i][1] !== 'v' + q.visit) i--;
  if (i > 0) sheet.getRange(i + 1, 4).setValue(seconds);
  else { sheet.appendRow(["'" + day_(0), 'v' + q.visit, 'u' + q.visitor, seconds]); if (rows.length > 40000) sheet.deleteRow(2); }
  lock.releaseLock();
  return json_({ ok: true });
}

function stats_() {
  const rows = rows_('Visits', VISITS);
  const sum = from => {
    const list = rows.filter(r => r.day >= from), timed = list.filter(r => +r.seconds > 0), total = timed.reduce((a, r) => a + +r.seconds, 0);
    return { visitors: new Set(list.map(r => r.visitor)).size, visits: list.length, average: timed.length ? Math.round(total / timed.length) : 0, total };
  };
  return { today: sum(day_(0)), week: sum(day_(6)), month: sum(day_(29)), all: sum('') };
}

function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}

function doPost(e) {
  let q;
  try { q = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'طلب غير صالح' }); }
  if (q.action === 'hit') return hit_(q);
  if (q.action === 'comment' || q.action === 'suggest') return visitor_(q);
  if (q.action === 'contact') {
    if (!q.name || !q.message) return json_({ ok: false });
    const lock = LockService.getScriptLock(); lock.waitLock(5000);
    tab_('Messages', ['date', 'name', 'reply', 'message']).appendRow([new Date().toISOString(), safe_(q.name), safe_(q.reply), safe_(q.message)]);
    lock.releaseLock();
    return json_({ ok: true });
  }
  if (String(q.email).trim().toLowerCase() !== ADMIN_EMAIL || hash_(SALT + q.password) !== PASSWORD_HASH) {
    Utilities.sleep(1500);
    return json_({ ok: false, error: 'البريد أو كلمة المرور غير صحيحة' });
  }
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const news = tab_('News', NEWS);
    if (q.action === 'add') {
      const p = q.post || {};
      if (!p.title) return json_({ ok: false, error: 'العنوان مطلوب' });
      if (p.file) { p.photo = savePhoto_(p.file); delete p.file; }
      const row = Object.assign({}, p, { id: Utilities.getUuid(), date: new Date().toISOString(), published: 'yes' });
      news.appendRow(NEWS.map(k => safe_(row[k])));
    } else if (q.action === 'scorer') {
      // هدافو البطولات: 0 هدف يحذف اللاعب من التعديلات
      const name = String(q.name || '').trim(), league = String(q.league || ''), goals = Number(q.goals);
      if (!name || !league || !(goals >= 0)) return json_({ ok: false, error: 'الدوري واسم اللاعب وعدد الأهداف مطلوبة' });
      const sheet = tab_('Scorers', SCORERS), rows = sheet.getDataRange().getDisplayValues();
      for (let i = rows.length - 1; i > 0; i--) if (rows[i][0] === league && rows[i][1] === safe_(name)) sheet.deleteRow(i + 1);
      if (goals > 0) sheet.appendRow([league, name, q.team, goals, new Date().toISOString()].map(safe_));
    } else if (q.action === 'fix' || q.action === 'unfix') {
      // تصحيح أو إخفاء أي خبر في الموقع، حتى الأخبار الآلية
      const id = String(q.id || '').trim();
      if (!id) return json_({ ok: false, error: 'رقم الخبر مطلوب' });
      const sheet = tab_('Fixes', FIXES), ids = sheet.getDataRange().getDisplayValues().map(r => r[0]);
      for (let i = ids.length - 1; i > 0; i--) if (ids[i] === id) sheet.deleteRow(i + 1);
      if (q.action === 'fix') sheet.appendRow([id, q.title, q.text, q.hidden ? 'yes' : '', new Date().toISOString()].map(safe_));
    } else if (q.action === 'del') {
      const ids = news.getDataRange().getDisplayValues().map(r => r[NEWS.indexOf('id')]);
      const i = ids.indexOf(String(q.id));
      if (i > 0) news.deleteRow(i + 1);
    } else if (q.action === 'approve' || q.action === 'reject') {
      review_(String(q.id), q.action === 'approve');
    } else if (q.action === 'delComment') {
      const sheet = tab_('Comments', COMMENTS), ids = sheet.getDataRange().getDisplayValues().map(r => r[COMMENTS.indexOf('id')]);
      const i = ids.indexOf(String(q.id));
      if (i > 0) sheet.deleteRow(i + 1);
    } else if (q.action === 'live') {
      try { saveLive_(q.kind, q.item); } catch (err) { return json_({ ok: false, error: err.message }); }
    } else if (q.action === 'value') {
      const sheet = tab_('Values', ['player', 'value']), names = sheet.getDataRange().getDisplayValues().map(r => r[0]);
      const i = names.indexOf(String(q.player)), v = Number(q.value);
      if (!q.player || !(v > 0)) return json_({ ok: false, error: 'اسم اللاعب والقيمة مطلوبان' });
      if (i > 0) sheet.getRange(i + 1, 2).setValue(v); else sheet.appendRow([safe_(q.player), v]);
    }
    SpreadsheetApp.flush();
    return json_(admin_());
  } finally { lock.releaseLock(); }
}
