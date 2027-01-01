// لوحة بيانات المال: قيمة تقديرية أو سعر انتقال أو نهاية عقد، وكل سجل بمصدره وتاريخه
import { KIND, TRUST } from './hub-core.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export async function hubPanel(el, send) {
  const data = await fetch('data/hub.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!data) { el.innerHTML = '<h2>مركز البيانات</h2><p class="note">بيانات الأندية لم تُجهز بعد.</p>'; return; }
  const clubs = new Map(data.clubs.map(c => [c.id, c.n])), label = p => `${p.n} (${clubs.get(p.c)}) #${p.id}`, byId = new Map(data.players.map(p => [p.id, p]));
  let rows = [];
  const options = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const draw = msg => {
    el.innerHTML = `<h2>مركز البيانات: القيم والصفقات والعقود</h2>${msg ? `<p class="note">${esc(msg)}</p>` : ''}
<form class="draft" data-hubadd><label>اللاعب<input name="player" list="hubadm" required placeholder="اكتب الاسم واختر"></label><datalist id="hubadm"></datalist>
<label>النوع<select name="kind">${options(KIND)}</select></label><label>المبلغ باليورو (للقيمة والسعر)<input name="amount" inputmode="numeric"></label><label>نهاية العقد (للعقد)<input name="until" type="date"></label>
<label>من نادي (لسعر الانتقال)<select name="from"><option value="">-</option>${options(Object.fromEntries(clubs))}</select></label><label>إلى نادي<select name="to"><option value="">-</option>${options(Object.fromEntries(clubs))}</select></label>
<label>تاريخ المعلومة<input name="date" type="date" required></label><label>رابط المصدر (https)<input name="source" type="url" required dir="ltr"></label><label>درجة الموثوقية<select name="trust">${options(TRUST, 'press')}</select></label><div class="row"><button class="go">حفظ</button></div></form>
<details><summary>السجلات (${rows.length})</summary>${[...rows].reverse().map(r => `<div class="draft"><b><bdi>${esc(byId.get(r.player)?.n || r.name)}</bdi></b><small>${esc(KIND[r.kind])}: ${esc(r.kind === 'contract' ? r.until : `${Number(r.amount).toLocaleString('en')} €`)}، ${esc(r.date)}</small><div class="row"><button type="button" class="no-go" data-del="${esc(r.id)}">حذف</button></div></div>`).join('') || '<p class="empty">لا شيء بعد.</p>'}</details>`;
  };
  const go = async (body, done) => {
    try { const r = await send({ action: 'a.hub', ...body }); if (!r.hub) throw new Error('الخادم لم يُحدَّث بعد'); rows = r.hub; draw(done); }
    catch (e) { el.querySelector('.hubmsg')?.remove(); el.insertAdjacentHTML('afterbegin', `<p class="empty hubmsg">${esc(e.message)}</p>`); }
  };
  el.addEventListener('input', e => {
    if (e.target.name !== 'player') return;
    const q = e.target.value.toLowerCase(); if (q.length >= 3) el.querySelector('#hubadm').innerHTML = data.players.filter(p => p.n.toLowerCase().includes(q)).slice(0, 12).map(p => `<option value="${esc(label(p))}">`).join('');
  });
  el.addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)), id = /#(\d+)$/.exec(f.player)?.[1];
    if (!byId.has(id)) { el.insertAdjacentHTML('afterbegin', '<p class="empty hubmsg">اختر اللاعب من القائمة.</p>'); return; }
    go({ op: 'save', item: { ...f, player: id, name: byId.get(id).n, amount: +f.amount || 0 } }, 'حُفظ.');
  });
  el.addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (b && confirm('حذف هذا السجل؟')) go({ op: 'delete', id: b.dataset.del }, 'حُذف.'); });
  const r = await send({ action: 'a.hub' }).catch(() => null);
  if (r?.hub) { rows = r.hub; draw(); } else el.innerHTML = '<h2>مركز البيانات</h2><p class="note">تظهر بعد لصق ملف السكريبت الجديد ونشر إصدار جديد.</p>';
}
