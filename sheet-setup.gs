// الصق هذا في Google Sheet: Extensions ← Apps Script، ثم شغّل setup مرة واحدة.
// ينشئ أوراق الإدخال (News و Values) وينسخ بيانات الموقع إلى أوراق للقراءة، ويحدّثها كل ساعة.
const SITE = 'https://code-with-amine.github.io/morrocanProo/data/';

function setup() {
  tab_('News', ['section', 'title', 'text', 'photo', 'video', 'league', 'source', 'date', 'published']);
  tab_('Values', ['player', 'value']);
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').timeBased().everyHours(1).create();
  sync();
}

function tab_(name, head) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(name) || book.insertSheet(name);
  if (!sheet.getLastRow()) sheet.appendRow(head);
  sheet.setFrozenRows(1);
  return sheet;
}

const get_ = f => JSON.parse(UrlFetchApp.fetch(SITE + f + '.json').getContentText());

// أوراق المرآة تُمسح وتُكتب من جديد في كل مرة: لا تعدّل فيها
function mirror_(name, head, rows) {
  const sheet = tab_(name, head);
  sheet.clearContents();
  const all = [head].concat(rows).map(r => r.map(v => v === null || v === undefined ? '' : /^[=+\-@]/.test(String(v)) ? "'" + v : v));
  sheet.getRange(1, 1, all.length, head.length).setValues(all);
}

function sync() {
  mirror_('Players', ['name', 'arabic', 'team', 'league', 'age', 'goals', 'assists'],
    get_('players').players.map(p => [p.name, p.ar, p.team, p.league, p.age, p.goals, p.assists]));
  mirror_('Matches', ['date', 'league', 'home', 'away', 'home score', 'away score', 'channels'],
    get_('matches').events.map(m => [m.date, m.league, m.home.name, m.away.name, m.home.score, m.away.score, (m.tv || []).join(', ')]));
  mirror_('Market', ['name', 'country', 'team', 'value', 'previous', 'date'],
    get_('market').players.map(p => [p.name, p.cc, p.team, p.value, p.prev, p.date]));
  mirror_('Published', ['date', 'section', 'title'],
    get_('articles').list.map(a => [a.date, a.section, a.title]));
}

// تصويت أحسن جمهور: انشر السكريبت كـ Web app (Execute as: Me ، Access: Anyone) وضع رابطه في site/vote.json
function doGet(e) {
  const sheet = tab_('Votes', ['week', 'club']);
  const week = e.parameter.week || '', club = e.parameter.club || '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(week) && club && club.length < 40 && !/^[=+\-@]/.test(club)) {
    const lock = LockService.getScriptLock(); lock.waitLock(5000);
    sheet.appendRow(["'" + week, club]); lock.releaseLock();
  }
  const out = {};
  sheet.getDataRange().getDisplayValues().slice(1).forEach(([w, c]) => { out[w] = out[w] || {}; out[w][c] = (out[w][c] || 0) + 1; });
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
