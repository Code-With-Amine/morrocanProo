// لوحة YallahPro Live: المراجعة، المصادر، الترخيص، الإيقاف الفوري، وسجل الحقوق
import { RIGHTS, decide, override, videoId, channelId, handle, regions, stopMates } from './live-rights.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const get = f => fetch(f, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
const pickRights = v => `<select name="rights">${Object.entries(RIGHTS).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const when = d => { const t = new Date(d); return Number.isNaN(+t) ? '' : new Intl.DateTimeFormat('ar-MA-u-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t); };
const SHOW = { embed: 'يُعرض داخل الموقع', link: 'رابط رسمي فقط', none: 'لا يظهر للزوار' };
const field = (label, name, v = '', attr = '') => `<label>${label}<input name="${name}" value="${esc(v)}" ${attr}></label>`;
let M = {};

function streamCard(x, src) {
  const s = src.find(s => s.id === x.source), d = decide(x, s), m = M[x.match], g = regions(x, s);
  const title = m ? `${m.home.ar || m.home.name} ضد ${m.away.ar || m.away.name}` : x.home ? `${x.home} ضد ${x.away}` : x.title || x.id;
  const url = x.url || (x.v ? `https://www.youtube.com/watch?v=${x.v}` : '');
  return `<details class="draft ylcard"><summary><b>${esc(title)}</b><small>${esc(s?.owner || s?.name || 'أضافته الإدارة')}، ${when(x.start)}. ${SHOW[d.mode]}: ${esc(d.why)}</small></summary>
${x.title ? `<p dir="auto">${esc(x.title)}</p>` : ''}<p><a class="link" href="${esc(url)}" target="_blank" rel="noopener">افتح البث في مصدره</a>${g.allow.length ? `، مسموح في: <bdi>${esc(g.allow.join(' '))}</bdi>` : ''}${g.block.length ? `، محجوب في: <bdi>${esc(g.block.join(' '))}</bdi>` : ''}</p>
<form class="ylform" data-kind="stream" data-id="${esc(x.id)}">${field('رابط البث', 'url', url, 'type="url" dir="ltr" pattern="https://.*"')}<label>حالة الترخيص${pickRights(x.rights || s?.rights)}</label>${field('ينتهي الترخيص', 'until', x.until, 'type="date"')}${field('البلدان المسموح بها (رموز مثل ma fr، فارغ = حسب المصدر)', 'regions', x.regions, 'dir="ltr" maxlength="200"')}${field('ملاحظة للسجل: من أعطى الإذن ومتى', 'note', '', 'maxlength="300"')}
<div class="row"><button class="go">حفظ${d.mode === 'none' ? ' وقبول' : ''}</button>${x.status === 'off' ? '' : `<button class="no-go" type="button" data-ylset="off" data-id="${esc(x.id)}">${x.status === 'pending' ? 'رفض' : 'إيقاف فوري لكل نسخ المباراة'}</button>`}</div></form></details>`;
}
const sourceCard = s => `<details class="draft ylcard"><summary><b>${esc(s.name)}</b><small>${esc(s.owner || '')}. ${s.status === 'off' ? 'موقوف' : RIGHTS[s.rights] || RIGHTS.unverified}${s.until ? `، حتى ${esc(s.until)}` : ''}${s.ok === false ? '. الرابط لا يعمل' : ''}</small></summary>
<form class="ylform" data-kind="source" data-id="${esc(s.id)}">${field('الرابط الرسمي', 'url', s.url, 'type="url" dir="ltr" pattern="https://.*"')}<label>حالة الترخيص${pickRights(s.rights)}</label>${field('ينتهي الترخيص', 'until', s.until, 'type="date"')}${field('البلدان', 'regions', s.regions, 'dir="ltr" maxlength="200"')}${field('ملاحظة للسجل', 'note', '', 'maxlength="300"')}
<div class="row"><button class="go">حفظ${s.status === 'off' ? ' وتفعيل' : ''}</button>${s.status === 'off' ? '' : `<button class="no-go" type="button" data-ylset="off" data-src="1" data-id="${esc(s.id)}">إيقاف المصدر وكل بثوثه</button>`}</div></form></details>`;

export async function livePanel(box, hand) {
  const [auto, base, matches] = await Promise.all(['data/live.json', 'live-sources.json', 'data/matches.json'].map(get));
  M = Object.fromEntries((matches?.events || []).map(m => [m.id, m]));
  const src = override(auto?.sources || base || [], hand?.sources), all = stopMates(override(auto?.streams || [], (hand?.streams || []).map(x => ({ ...x, v: x.v || videoId(x.url) }))));
  const wait = all.filter(x => x.status === 'pending'), on = all.filter(x => x.status !== 'pending' && x.status !== 'off'), off = all.filter(x => x.status === 'off'), none = t => `<p class="empty">${t}</p>`;
  const coming = (matches?.events || []).filter(m => m.state !== 'post');
  box.innerHTML = `<h2>YallahPro Live</h2>
${hand ? '' : '<p class="empty">أزرار هذا القسم تعمل بعد تحديث سكريبت Google Sheet إلى النسخة الجديدة ونشره.</p>'}
${auto?.auto ? `<p class="note">آخر بحث آلي: ${when(auto.updated)}.</p>` : '<p class="empty">البحث الآلي يعمل جزئياً. أضف مفتاح YOUTUBE_API_KEY في أسرار GitHub ليتحقق من إذن التضمين والبلدان وينشر وحده.</p>'}
<h3>بانتظار قرارك (${wait.length})</h3>${wait.map(x => streamCard(x, src)).join('') || none('لا يوجد بث ينتظر المراجعة.')}
<h3>بثوث منشورة (${on.length})</h3>${on.map(x => streamCard(x, src)).join('') || none('لا يوجد بث منشور الآن.')}
${off.length ? `<h3>بثوث موقوفة أو مرفوضة (${off.length})</h3>${off.map(x => streamCard(x, src)).join('')}` : ''}
<details class="draft ylcard"><summary><b>أضف بثاً بنفسك</b><small>لمباراة لديك إذن ببثها أو رابطها الرسمي</small></summary><form class="ylform" data-kind="stream" data-id="">
<label>المباراة<select name="match"><option value="">مباراة غير موجودة في القائمة</option>${coming.map(m => `<option value="${esc(m.id)}">${esc(m.home.ar || m.home.name)} ضد ${esc(m.away.ar || m.away.name)}، ${when(m.date)}</option>`).join('')}</select></label>
<p class="note">إذا لم تكن المباراة في القائمة فاملأ الخانات الأربع التالية.</p>${field('الفريق الأول', 'home', '', 'maxlength="60"')}${field('الفريق الثاني', 'away', '', 'maxlength="60"')}${field('البطولة', 'comp', '', 'maxlength="80"')}${field('الموعد بتوقيت غرينتش', 'start', '', 'type="datetime-local"')}
${field('رابط البث الرسمي', 'url', '', 'type="url" dir="ltr" required pattern="https://.*"')}<label>حالة الترخيص${pickRights('unverified')}</label>${field('ينتهي الترخيص', 'until', '', 'type="date"')}${field('البلدان المسموح بها', 'regions', '', 'dir="ltr" placeholder="ma fr"')}${field('ملاحظة للسجل: من أعطى الإذن ومتى', 'note', '', 'maxlength="300"')}<div class="row"><button class="go">نشر البث</button></div></form></details>
<h3>مصادر البث (${src.length})</h3>
${auto?.suggested?.length ? `<p class="note">قنوات وجدها البحث وتبث مباريات الآن. لا تظهر للزوار. أضف فقط ما تتأكد أنه قناة رسمية لصاحب البطولة.</p><ul class="ylsug">${auto.suggested.map(c => `<li><a class="link" href="https://www.youtube.com/channel/${esc(c.channel)}" target="_blank" rel="noopener"><bdi>${esc(c.name)}</bdi></a><small dir="auto">${esc(c.title)}</small><button class="btn ghost" type="button" data-ylfill="${esc(c.channel)}" data-name="${esc(c.name)}">املأ نموذج الإضافة</button></li>`).join('')}</ul>` : ''}
<details class="draft ylcard" id="yladd"><summary><b>أضف مصدراً رسمياً جديداً</b><small>قناة يوتيوب لاتحاد أو نادٍ أو بطولة</small></summary><form class="ylform" data-kind="source" data-id="">${field('اسم المصدر', 'name', '', 'required maxlength="80"')}${field('صاحب الحقوق', 'owner', '', 'required maxlength="120"')}${field('رابط القناة', 'url', '', 'type="url" dir="ltr" required pattern="https://.*" placeholder="https://www.youtube.com/@..."')}${field('اسم البطولة', 'comp', '', 'maxlength="80"')}<label>حالة الترخيص${pickRights('unverified')}</label>${field('ينتهي الترخيص', 'until', '', 'type="date"')}${field('البلدان', 'regions', '', 'dir="ltr"')}${field('ملاحظة للسجل', 'note', '', 'maxlength="300"')}<div class="row"><button class="go">إضافة المصدر</button></div></form></details>
${src.map(sourceCard).join('')}
<details class="draft ylcard"><summary><b>سجل التحقق من الحقوق</b><small>قراراتك ونتائج الفحص الآلي</small></summary><div class="tablewrap"><table class="visits"><thead><tr><th>التاريخ</th><th>البث أو المصدر</th><th>النتيجة</th></tr></thead><tbody>${[...(hand?.log || []).map(l => [l.date, l.name || l.id, `الإدارة: ${l.status === 'off' ? 'إيقاف' : RIGHTS[l.rights] || 'تعديل'}${l.until ? `، حتى ${l.until}` : ''}${l.note ? `. ${l.note}` : ''}`]), ...(auto?.log || []).map(l => [l.at, l.name || l.id, l.text])].sort((a, b) => String(b[0]).localeCompare(String(a[0]))).slice(0, 150).map(([d, n, t]) => `<tr><td>${when(d)}</td><td><bdi>${esc(n)}</bdi></td><td>${esc(t)}</td></tr>`).join('') || '<tr><td colspan="3">لا شيء بعد.</td></tr>'}</tbody></table></div></details>
<details class="draft ylcard"><summary><b>ماذا تعني حالات الترخيص؟</b></summary><ul class="ylhelp"><li><b>${RIGHTS.commercial}:</b> لديك إذن مكتوب. يظهر المشغل، وتُسمح الإعلانات حوله.</li><li><b>${RIGHTS.noncommercial}:</b> يظهر المشغل وتُمنع الإعلانات في صفحته. هذه حالة قنوات يوتيوب الرسمية التي تتيح التضمين.</li><li><b>${RIGHTS.external}:</b> زر إلى موقع المصدر فقط.</li><li><b>${RIGHTS.unverified}:</b> زر إلى المصدر فقط، إلى أن تتأكد.</li></ul></details>`;
}
export function liveSubmit(form, f) {
  if (!form.classList.contains('ylform')) return null;
  const kind = form.dataset.kind, item = { ...f, id: form.dataset.id, status: 'on' }, yt = /^https:\/\/((www|m)\.)?(youtube\.com|youtu\.be)\//.test(f.url || '');
  if (!item.id) {
    if (kind === 'source') {
      if (!yt || !(channelId(f.url) || handle(f.url))) return { error: 'اكتب رابط قناة يوتيوب، مثل https://www.youtube.com/@name' };
      Object.assign(item, { id: `s-${(channelId(f.url) || handle(f.url)).replace(/\W/g, '-').slice(0, 40)}`, kind: 'youtube', channel: channelId(f.url) });
    } else {
      if (!f.match && !(f.home && f.away && f.start)) return { error: 'اختر المباراة من القائمة، أو اكتب الفريقين والموعد.' };
      const m = M[f.match];
      Object.assign(item, { id: videoId(f.url) && yt ? `yt-${videoId(f.url)}` : `h-${Date.now().toString(36)}`, start: f.start ? `${f.start}:00Z` : m?.date || '' });
    }
  }
  if (kind === 'stream' && ['commercial', 'noncommercial'].includes(f.rights) && !(yt && videoId(f.url))) return { error: 'المشغل الداخلي يقبل روابط فيديو يوتيوب فقط. لغيرها اختر «المشاهدة الخارجية فقط».' };
  return { kind, item };
}
export function liveClick(b) {
  if (b.dataset.ylfill) { const d = document.querySelector('#yladd'), f = d.querySelector('form'); d.open = true; f.elements.name.value = b.dataset.name; f.elements.url.value = `https://www.youtube.com/channel/${b.dataset.ylfill}`; d.scrollIntoView(); f.elements.owner.focus(); return null; }
  return b.dataset.ylset ? { kind: b.dataset.src ? 'source' : 'stream', item: { id: b.dataset.id, status: b.dataset.ylset } } : null;
}
