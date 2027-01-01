// لوحة الإدارة: أعضاء المجتمع ومنشوراتهم والبلاغات والتوقعات والدوريات والنتائج
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATE = { pre: 'لم تبدأ', in: 'جارية', post: 'انتهت', void: 'مؤجلة أو ملغاة' };
const btn = (label, data, cls = 'no-go') => `<button type="button" class="${cls}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${label}</button>`;
const block = (title, count, html, open) => `<details ${open ? 'open' : ''} data-b="${title}"><summary>${title} (${count})</summary>${html || '<p class="empty">لا شيء.</p>'}</details>`;
function draw(el, d) {
  const opened = [...el.querySelectorAll('details[open]')].map(x => x.dataset.b), is = t => opened.includes(t);
  const waiting = d.posts.filter(p => p.status === 'pending'), rest = d.posts.filter(p => p.status !== 'pending');
  const post = p => `<div class="draft"><b>${esc(p.title)}</b><small>${esc(p.nick)}، ${p.status === 'on' ? 'منشور' : p.status === 'pending' ? 'بانتظار المراجعة' : 'مخفي'}</small><p>${esc(p.text)}</p>${/^[\w-]{11}$/.test(p.video) ? `<p><a class="link" href="https://www.youtube.com/watch?v=${p.video}" target="_blank" rel="noopener">الفيديو</a></p>` : ''}<div class="row">${p.status !== 'on' ? btn('نشر', { a: 'a.post', id: p.id, op: 'on' }, 'go') : btn('إخفاء', { a: 'a.post', id: p.id, op: 'hidden' })}${btn('حذف', { a: 'a.post', id: p.id, op: 'delete', ask: 'حذف المنشور؟' })}</div></div>`;
  const names = Object.fromEntries(d.matches.map(m => [m.match, `${m.home} - ${m.away}`]));
  el.innerHTML = `<h2>المجتمع والتوقعات</h2><p class="row">${btn('تحديث المباريات والنتائج الآن', { a: 'a.sync' }, 'go')}</p>
${block('منشورات بانتظار المراجعة', waiting.length, waiting.map(post).join(''), true)}
${block('البلاغات', d.reports.length, d.reports.map(r => `<div class="draft"><b>${esc(r.text).slice(0, 160)}</b><small>${esc(r.key.split(':')[0] === 'post' ? 'منشور' : 'تعليق')}، أبلغ عنه ${esc(r.nick)}</small><p>${esc(r.reason)}</p><div class="row">${btn('إزالة المحتوى', { a: 'a.report', id: r.id, op: 'remove' })}${btn('إبقاؤه', { a: 'a.report', id: r.id, op: 'keep' }, 'go')}</div></div>`).join(''), true)}
${block('كل المنشورات', rest.length, rest.map(post).join(''), is('كل المنشورات'))}
${block('الأعضاء', d.members.length, d.members.map(m => `<div class="draft"><b>${esc(m.nick)}</b><small dir="ltr">${esc(m.email)}</small><small>منذ ${esc(m.created)}${m.status === 'banned' ? '، موقوف' : ''}${m.role === 'trusted' ? '، موثوق (ينشر مباشرة)' : ''}</small><div class="row">${m.status === 'banned' ? btn('رفع الإيقاف', { a: 'a.member', id: m.id, op: 'unban' }, 'go') : btn('إيقاف', { a: 'a.member', id: m.id, op: 'ban', ask: 'إيقاف هذا العضو؟' })}${m.role === 'trusted' ? btn('إلغاء الثقة', { a: 'a.member', id: m.id, op: 'untrust' }) : btn('عضو موثوق', { a: 'a.member', id: m.id, op: 'trust' }, 'go')}${m.avatar ? btn('حذف صورته', { a: 'a.member', id: m.id, op: 'noavatar' }) : ''}${btn('حذف الحساب', { a: 'a.member', id: m.id, op: 'delete', ask: 'حذف الحساب وكل ما يخصه نهائياً؟' })}</div></div>`).join(''), is('الأعضاء'))}
${block('الدوريات', d.leagues.length, `${d.leagues.map(l => `<div class="draft"><b>${esc(l.name)}</b><small dir="ltr">${esc(l.slug)}</small><div class="row">${l.on === 'yes' ? btn('إيقاف المسابقة', { a: 'a.league', slug: l.slug, on: '' }) : btn('تفعيل', { a: 'a.league', slug: l.slug, on: '1' }, 'go')}</div></div>`).join('')}<form class="draft" data-league><label>رمز دوري في ESPN<input name="slug" required dir="ltr" placeholder="ksa.1"></label><label>الاسم<input name="name" required></label><div class="row"><button class="go">إضافة دوري</button></div></form>`, is('الدوريات'))}
${block('المباريات والنتائج', d.matches.length, d.matches.map(m => `<form class="draft" data-match="${esc(m.match)}"><b><bdi>${esc(m.home)}</bdi> - <bdi>${esc(m.away)}</bdi></b><small>${esc(m.league)}، ${esc(m.kickoff.slice(0, 16).replace('T', ' '))} UTC، ${STATE[m.state] || ''}${m.manual ? '، نتيجة مصححة يدوياً' : ''}، ${m.n} توقع</small><div class="row"><label>الأرض<input name="hs" type="number" min="0" max="30" value="${esc(m.hs)}"></label><label>الضيف<input name="as" type="number" min="0" max="30" value="${esc(m.as)}"></label></div><div class="row"><button class="go">تصحيح النتيجة</button>${btn('إلغاء المباراة', { a: 'a.result', match: m.match, op: 'void', ask: 'إلغاء احتساب هذه المباراة؟' })}${m.manual ? btn('العودة للمصدر', { a: 'a.result', match: m.match, op: 'auto' }) : ''}</div></form>`).join(''), is('المباريات والنتائج'))}
${block('آخر التوقعات', d.predictions.length, `<div class="tablewrap"><table class="visits"><thead><tr><th>العضو</th><th>المباراة</th><th>التوقع (أرض-ضيف)</th><th>النقاط</th><th>آخر تعديل UTC</th></tr></thead><tbody>${d.predictions.map(p => `<tr><td>${esc(p.nick)}</td><td><bdi>${esc(names[p.match] || p.match)}</bdi></td><td><bdi dir="ltr">${esc(p.h)}-${esc(p.a)}</bdi></td><td>${esc(p.points) || '-'}</td><td dir="ltr">${esc(p.updated.slice(0, 16).replace('T', ' '))}</td></tr>`).join('')}</tbody></table></div>`, is('آخر التوقعات'))}`;
}
export async function communityPanel(el, send) {
  const go = async body => {
    try { draw(el, await send(body)); }
    catch (e) { el.querySelector('.cmsg')?.remove(); el.insertAdjacentHTML('afterbegin', `<p class="empty cmsg">${esc(e.message)}</p>`); }
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b || (b.dataset.ask && !confirm(b.dataset.ask))) return;
    const { a, ask, ...rest } = b.dataset; b.disabled = true; go({ action: a, ...rest });
  });
  el.addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation(); const f = Object.fromEntries(new FormData(e.target));
    if (e.target.dataset.match) go({ action: 'a.result', match: e.target.dataset.match, ...f }); else if ('league' in e.target.dataset) go({ action: 'a.league', ...f, on: '1' });
  });
  // خادم لم يُحدَّث بعد يعيد لوحته العادية، فلا نعرض القسم
  const r = await send({ action: 'a.community' }).catch(() => null);
  if (r?.leagues) draw(el, r); else el.innerHTML = '<h2>المجتمع والتوقعات</h2><p class="note">تظهر بعد لصق ملف السكريبت الجديد وتشغيل setup ونشر إصدار جديد.</p>';
}
