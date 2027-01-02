// لوحة إدارة SAT GUIDE: القنوات والترددات ومصادرها. تعديلات الإدارة تسبق بيانات sat.json
import { satSlug, feedState, STATE_AR } from './sat-core.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CH = [['name', 'اسم القناة', 'required'], ['names', 'أسماء أخرى (بفاصلة)'], ['country', 'الدولة'], ['owner', 'الجهة المالكة'], ['content', 'المحتوى'], ['leagues', 'البطولات (بفاصلة)'], ['enc', 'البث', [['', '-'], ['fta', 'مفتوحة'], ['encrypted', 'مشفرة'], ['mixed', 'مختلط']]], ['cas', 'نظام التشفير'], ['quality', 'الجودة', [['', '-'], ['SD', 'SD'], ['HD', 'HD'], ['Full HD', 'Full HD'], ['4K', '4K']]], ['lang', 'اللغة'], ['web', 'الموقع الرسمي (https)'], ['logo', 'رابط الشعار (https)'], ['hidden', 'إخفاء القناة', [['', 'لا'], ['1', 'نعم']]]];
const FEED = [['channel', 'القناة', 'required list="satch"'], ['sat', 'القمر'], ['freq', 'التردد MHz', 'required inputmode="numeric"'], ['pol', 'الاستقطاب', [['H', 'H'], ['V', 'V'], ['L', 'L'], ['R', 'R']]], ['sr', 'معدل الترميز', 'required inputmode="numeric"'], ['fec', 'FEC'], ['system', 'النظام', [['', '-'], ['DVB-S2', 'DVB-S2'], ['DVB-S', 'DVB-S'], ['DVB-S2X', 'DVB-S2X']]], ['mod', 'التضمين', [['', '-'], ['8PSK', '8PSK'], ['QPSK', 'QPSK'], ['16APSK', '16APSK'], ['32APSK', '32APSK']]], ['enc', 'البث', [['', '-'], ['fta', 'مفتوح'], ['encrypted', 'مشفر']]], ['cas', 'نظام التشفير'], ['quality', 'الجودة', [['', '-'], ['SD', 'SD'], ['HD', 'HD'], ['Full HD', 'Full HD'], ['4K', '4K']]], ['beam', 'الحزمة والتغطية'], ['dish', 'حجم الطبق'], ['note', 'ملاحظات'], ['checked', 'تاريخ التحقق', 'type="date"'], ['sources', 'روابط المصادر (رابط في كل سطر)', 'area'], ['status', 'الحالة', [['pending', 'بانتظار التحقق'], ['confirmed', 'مؤكد (يلزم مصدران وتاريخ)'], ['archived', 'متوقف (أرشيف)']]]];
const input = (def, v, sats) => {
  const [k, label, x = ''] = def, value = Array.isArray(v) ? v.join(k === 'sources' ? '\n' : '، ') : v ?? '';
  const options = k === 'sat' ? sats.map(s => [s.id, `${s.name} ${s.pos}`]) : Array.isArray(x) ? x : null;
  if (options) return `<label>${label}<select name="${k}">${options.map(([o, t]) => `<option value="${esc(o)}" ${String(value) === o ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  return `<label>${label}${x === 'area' ? `<textarea name="${k}" dir="ltr">${esc(value)}</textarea>` : `<input name="${k}" ${x} value="${esc(value)}">`}</label>`;
};
export async function satPanel(el, send) {
  const base = await fetch('sat.json', { cache: 'no-cache' }).then(r => r.json());
  const auto = await fetch('data/sat-feeds.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  base.channels.push(...(auto.channels || []).filter(c => !base.channels.some(x => x.id === c.id)));
  base.feeds.push(...auto.feeds || []);
  let edits, editing = { channel: {}, feed: {} };
  const draw = msg => {
    const chans = new Map(base.channels.map(c => [c.id, c])); for (const c of edits.channels) chans.set(c.id, { ...chans.get(c.id), ...c });
    const feeds = new Map(base.feeds.map(f => [f.id, f])); for (const f of edits.feeds) feeds.set(f.id, f);
    const form = (kind, defs, data, title) => `<details ${data.id ? 'open' : ''}><summary>${title}</summary><form class="draft" data-sk="${kind}" data-id="${esc(data.id || '')}">${defs.map(d => input(d, data[d[0]], base.satellites)).join('')}<div class="row"><button class="go">حفظ</button></div></form></details>`;
    const rows = [...feeds.values()].sort((a, b) => String(a.checked).localeCompare(String(b.checked))).map(f => `<div class="draft"><b><bdi>${esc(chans.get(f.channel)?.name || f.channel)}</bdi></b><small dir="ltr">${esc(f.sat)} ${esc(f.freq)} ${esc(f.pol)} ${esc(f.sr)}</small><small>${STATE_AR[feedState(f)]}${f.checked ? `، ${esc(f.checked)}` : ''}</small><div class="row"><button type="button" class="go" data-edit="feed" data-id="${esc(f.id)}">تعديل ومراجعة المصادر</button>${edits.feeds.some(x => x.id === f.id) ? `<button type="button" class="no-go" data-del="feed" data-id="${esc(f.id)}">حذف</button>` : ''}</div></div>`).join('');
    el.innerHTML = `<h2>دليل القنوات: القنوات والترددات</h2>${msg ? `<p class="note">${esc(msg)}</p>` : ''}<datalist id="satch">${[...chans.values()].map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</datalist>
<p class="note">الترتيب من الأقدم تحققاً. لا يظهر التردد «مؤكداً» للزوار إلا بمصدرين من موقعين مختلفين.</p>
${form('feed', FEED, editing.feed, editing.feed.id ? 'تعديل تردد' : 'إضافة تردد')}${form('channel', CH, editing.channel, editing.channel.id ? `تعديل قناة ${esc(editing.channel.name || '')}` : 'إضافة قناة')}
<details><summary>الترددات (${feeds.size})</summary>${rows || '<p class="empty">لا شيء بعد.</p>'}</details>
<details><summary>القنوات (${chans.size})</summary>${[...chans.values()].map(c => `<button type="button" class="pill" data-edit="channel" data-id="${esc(c.id)}">${esc(c.name)}</button>`).join(' ')}</details>`;
    el.dataset.n = feeds.size; el._chans = chans; el._feeds = feeds;
  };
  const go = async (body, done) => {
    try { const r = await send({ action: 'a.sat', ...body }); if (!r.sat) throw new Error('الخادم لم يُحدَّث بعد'); edits = r.sat; editing = { channel: {}, feed: {} }; draw(done); }
    catch (e) { el.querySelector('.satmsg')?.remove(); el.insertAdjacentHTML('afterbegin', `<p class="empty satmsg">${esc(e.message)}</p>`); }
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.edit) { editing = { channel: {}, feed: {} }; editing[b.dataset.edit] = (b.dataset.edit === 'feed' ? el._feeds : el._chans).get(b.dataset.id); draw(); el.querySelector('details[open]').scrollIntoView(); }
    if (b.dataset.del && confirm('حذف هذا التردد؟')) go({ op: 'delete', kind: b.dataset.del, id: b.dataset.id }, 'حُذف.');
  });
  el.addEventListener('submit', e => {
    e.preventDefault();
    const kind = e.target.dataset.sk, f = Object.fromEntries(new FormData(e.target));
    const item = { ...f, id: e.target.dataset.id };
    for (const k of kind === 'channel' ? ['names', 'leagues'] : []) item[k] = f[k].split(/[,،]/).map(x => x.trim()).filter(Boolean);
    if (kind === 'channel') item.id ||= satSlug(f.name);
    else { item.sources = f.sources.split(/\s+/).filter(Boolean); item.channel = satSlug(f.channel); item.id ||= satSlug(`${item.channel} ${f.sat} ${f.freq} ${f.pol}`); }
    go({ op: 'save', kind, item }, 'حُفظ.');
  });
  const r = await send({ action: 'a.sat' }).catch(() => null);
  if (r?.sat) { edits = r.sat; draw(); } else el.innerHTML = '<h2>دليل القنوات</h2><p class="note">تظهر بعد لصق ملف السكريبت الجديد ونشر إصدار جديد.</p>';
}
