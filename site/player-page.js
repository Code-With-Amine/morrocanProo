// ملف اللاعب: كل ما في بيانات الموقع عنه، ولا سطر بلا معلومة
import { NAT } from './nats.js';
const nkey = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase().trim();
export const playerHref = p => `#/player/${encodeURIComponent(p.id)}`;
const money = v => v >= 1e6 ? `${+(v / 1e6).toFixed(1)} مليون €` : `${Math.round(v / 1e3)} ألف €`;
const SRC = { espn: 'ESPN', wikidata: 'ويكي بيانات', wikipedia: 'قائمة المنتخب في ويكيبيديا', dataset: 'مجموعة بيانات Transfermarkt المفتوحة' };
const FULL = { G: 'حارس مرمى', D: 'مدافع', M: 'لاعب وسط', F: 'مهاجم' };
export function playerPage(id, c) {
  const { S, esc, url, none, flag } = c, p = c.byId(id);
  if (!p) return none('هذا الملف غير متوفر. <a class="link" href="#/guide">دليل المحترفين</a>');
  const nat = c.natOf(p), name = p.ar || p.name, land = NAT[nat]?.land || '', value = (S.market?.players || []).find(m => (m.cc || 'ma') === nat && nkey(m.name) === nkey(p.name));
  const matches = S.tvAll.filter(m => m.players?.some(x => x.id === p.id)), next = matches.filter(m => m.state !== 'post' && !/POSTPONED|CANCEL/.test(m.status || '')).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3), past = matches.filter(m => m.state === 'post' && !/POSTPONED|CANCEL/.test(m.status || '')).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const last = nkey(name), news = S.all.filter(n => n.pic?.who === name || (/\s/.test(name) && nkey(`${n.title} ${n.text}`).includes(last))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4), moves = (S.transfers || []).filter(t => t.id === p.id);
  const facts = [['الجنسية', `${flag(nat)} ${esc(land)}`], ['النادي', `<bdi>${esc(c.clubName(p))}</bdi>`], ['يلعب في', `${flag(p.cc)} ${esc(c.land(p.cc))}`], ['الدوري', /^أندية في/.test(p.league || '') ? '' : esc(p.league || '')], ['المركز', FULL[p.pos] || ''], ['العمر', p.age ? `${p.age} سنة` : ''], ['الطول', p.cm ? `${p.cm} سم` : ''], ['الرقم', esc(p.num || '')], ['القيمة السوقية', value ? money(value.value) : '']].filter(f => f[1]);
  const nums = [['مباريات الدوري', p.apps], ['أهداف الدوري', p.goals], ['تمريرات حاسمة', p.assists], ['مباريات دولية', p.caps], ['أهداف دولية', p.ngoals]].filter(x => x[1] != null);
  const mates = [...S.players, ...S.arabs].filter(x => x.id !== p.id && (x.teamId === p.teamId)).slice(0, 6);
  const sec = (t, h) => h ? `<section class="block"><div class="head"><h2>${t}</h2></div>${h}</section>` : '';
  return `<article class="profile"><header><div class="pface">${p.photo ? `<img src="${esc(c.file(p.photo, 480))}" alt="${esc(name)}">` : `<span aria-hidden="true">${esc(name.trim()[0])}</span>`}</div><div><h1><bdi>${esc(name)}</bdi></h1>${p.ar && p.ar !== p.name ? `<p class="latin" dir="ltr">${esc(p.name)}</p>` : ''}<p class="pclub">${p.logo ? `<img src="${url(p.logo)}" alt="">` : ''}<bdi>${esc(c.clubName(p))}</bdi>${p.injured ? ' <span class="tag">مصاب</span>' : ''}</p></div></header>
${nums.length ? `<dl class="pnums">${nums.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
<dl class="pfacts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
${moves.length ? `<p>آخر انتقال: من <bdi>${esc(moves[0].from)}</bdi> إلى <bdi>${esc(moves[0].to)}</bdi>، ${c.DS.format(new Date(moves[0].date))}.</p>` : ''}
<p class="note">المصدر: ${SRC[p.src] || esc(p.src || '')}${p.at ? `، تحديث <bdi>${esc(p.at)}</bdi>` : S.prosAt ? `، تحديث <bdi>${esc(String(S.prosAt).slice(0, 10))}</bdi>` : ''}.${p.apps == null ? ' إحصائيات هذا الدوري غير متوفرة في مصادرنا، فلا نعرض أرقاماً تقديرية.' : ''}${p.photo ? ` الصورة: <a class="link" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.photo.replace(/ /g, '_'))}" target="_blank" rel="noopener">ويكيميديا كومنز</a>.` : ''}</p></article>
${c.photos?.(p.id) || ''}${sec('مبارياته القادمة', next.length ? `<ol class="mlist">${next.map(m => c.matchRow(m)).join('')}</ol>` : '')}${sec('آخر مباريات فريقه', past.length ? `<ol class="mlist">${past.map(m => c.matchRow(m)).join('')}</ol>` : '')}
${sec('أخباره', news.length ? `<div class="grid">${news.map(n => c.ncard(n)).join('')}</div>` : '')}
${sec('عرب معه في الفريق', mates.length ? `<div class="chips">${mates.map(x => `<a href="${playerHref(x)}"><bdi>${esc(x.ar || x.name)}</bdi></a>`).join('')}</div>` : '')}${c.commentsBox(`player:${p.id}`)}`;
}
