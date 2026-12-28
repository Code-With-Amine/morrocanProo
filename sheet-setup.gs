// خادم الموقع داخل Google Sheet: دخول لوحة الإدارة، حفظ المنشورات، وتصويت الجمهور.
// 1) Extensions ← Apps Script والصق هذا الملف كاملاً  2) شغّل setup مرة واحدة
// 3) Deploy ← New deployment ← Web app  (Execute as: Me ، Who has access: Anyone)  وانسخ الرابط المنتهي بـ /exec
const ADMIN_EMAIL = 'admin@arabpros.local';
const SALT = '__SALT__';
const PASSWORD_HASH = '__HASH__';

const NEWS = ['section', 'title', 'text', 'photo', 'video', 'league', 'source', 'date', 'published', 'id', 'nat', 'cat', 'age', 'club'];

function setup() {
  const news = tab_('News', NEWS);
  news.getRange(1, 1, 1, NEWS.length).setValues([NEWS]);
  news.getRange(1, 1, news.getMaxRows(), NEWS.length).setNumberFormat('@');
  tab_('Values', ['player', 'value']);
  tab_('Votes', ['week', 'club']);
  tab_('Messages', ['date', 'name', 'reply', 'message']);
  tab_('Visits', ['day', 'visit', 'visitor', 'seconds']);
}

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
  if (p.q === 'news') return json_({ news: rows_('News', NEWS).filter(r => r.title && r.published === 'yes').slice(-200), values: rows_('Values', ['player', 'value']) });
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
      const row = Object.assign({}, p, { id: Utilities.getUuid(), date: new Date().toISOString(), published: 'yes' });
      news.appendRow(NEWS.map(k => safe_(row[k])));
    } else if (q.action === 'del') {
      const ids = news.getDataRange().getDisplayValues().map(r => r[NEWS.indexOf('id')]);
      const i = ids.indexOf(String(q.id));
      if (i > 0) news.deleteRow(i + 1);
    } else if (q.action === 'value') {
      const sheet = tab_('Values', ['player', 'value']), names = sheet.getDataRange().getDisplayValues().map(r => r[0]);
      const i = names.indexOf(String(q.player)), v = Number(q.value);
      if (!q.player || !(v > 0)) return json_({ ok: false, error: 'اسم اللاعب والقيمة مطلوبان' });
      if (i > 0) sheet.getRange(i + 1, 2).setValue(v); else sheet.appendRow([safe_(q.player), v]);
    }
    SpreadsheetApp.flush();
    return json_({ ok: true, news: rows_('News', NEWS).filter(r => r.title).slice(-60).reverse(), messages: rows_('Messages', ['date', 'name', 'reply', 'message']).slice(-30).reverse(), stats: stats_() });
  } finally { lock.releaseLock(); }
}
