import { COMPS, LGS } from './hub.js';
// صفحة المسابقات: الترتيب والنتائج تُجلب مباشرة من ESPN عند فتح الصفحة
const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer', TABLE = 'https://site.api.espn.com/apis/v2/sports/soccer';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const url = u => /^https?:\/\//i.test(u || '') ? esc(u) : '#';
const fmt = o => new Intl.DateTimeFormat('ar-MA-u-nu-latn', { timeZone: 'UTC', ...o });
const DAY = fmt({ day: 'numeric', month: 'long' }), TIME = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const OPTS = { 'uefa.champions': { prev: '202605' }, 'uefa.europa': { prev: '202605' }, 'caf.nations': { nations: true, note: 'كان الاتحاد الأفريقي قد منح اللقب للمغرب في مارس 2026، ثم ألغت محكمة التحكيم الرياضي (كاس) ذلك القرار وأكدت فوز السنغال 1-0.' }, 'fifa.world': { nations: true }, 'uefa.euro': { nations: true }, 'uefa.nations': { nations: true }, 'afc.asian.cup': { nations: true }, 'conmebol.america': { nations: true } };
export const CUPLIST = [...COMPS.flatMap(c => c[3]), ...Object.values(LGS).filter(l => l[2]).map(l => [...l[2], { domestic: true }])].map(([slug, name, o]) => [slug, name, o || OPTS[slug] || {}]);
const ROUNDS = { 'first-round': 'الدور الأول', 'second-round': 'الدور الثاني', 'third-round': 'الدور الثالث', 'fourth-round': 'الدور الرابع', 'fifth-round': 'الدور الخامس', 'knockout-round-playoffs': 'ملحق الأدوار الإقصائية', 'round-of-32': 'دور الـ32', 'round-of-16': 'ثمن النهائي', quarterfinals: 'ربع النهائي', semifinals: 'نصف النهائي', '3rd-place-match': 'المركز الثالث', final: 'النهائي' };
const GROUPPHASE = /^(group-stage|league-phase|league-stage)$/;
// المنتخبات بالعربية، والأندية العربية بالعربية، وباقي الأندية بحروفها الأصلية
const ISO = { Morocco: 'MA', Mali: 'ML', Zambia: 'ZM', Comoros: 'KM', 'South Africa': 'ZA', Angola: 'AO', Egypt: 'EG', Zimbabwe: 'ZW', Nigeria: 'NG', Tunisia: 'TN', Uganda: 'UG', Tanzania: 'TZ', Senegal: 'SN', Benin: 'BJ', 'Congo DR': 'CD', Botswana: 'BW', Algeria: 'DZ', 'Burkina Faso': 'BF', Sudan: 'SD', 'Equatorial Guinea': 'GQ', Cameroon: 'CM', Gabon: 'GA', 'Ivory Coast': 'CI', Mozambique: 'MZ',
  Mexico: 'MX', 'South Korea': 'KR', Czechia: 'CZ', Canada: 'CA', Switzerland: 'CH', Qatar: 'QA', 'Bosnia-Herzegovina': 'BA', Brazil: 'BR', Haiti: 'HT', 'United States': 'US', Paraguay: 'PY', Australia: 'AU', 'Türkiye': 'TR', Turkey: 'TR', Germany: 'DE', 'Curaçao': 'CW', Ecuador: 'EC', Netherlands: 'NL', Japan: 'JP', Sweden: 'SE', Belgium: 'BE', Iran: 'IR', 'New Zealand': 'NZ', Spain: 'ES', 'Cape Verde': 'CV', 'Saudi Arabia': 'SA', Uruguay: 'UY', France: 'FR', Iraq: 'IQ', Norway: 'NO', Argentina: 'AR', Austria: 'AT', Jordan: 'JO', Portugal: 'PT', Uzbekistan: 'UZ', Colombia: 'CO', Croatia: 'HR', Ghana: 'GH', Panama: 'PA',
  Italy: 'IT', Albania: 'AL', Denmark: 'DK', Slovenia: 'SI', Serbia: 'RS', Poland: 'PL', Ukraine: 'UA', Slovakia: 'SK', Romania: 'RO', Georgia: 'GE', Hungary: 'HU' };
const HOME = { England: 'إنجلترا', Scotland: 'اسكتلندا' };
const CLUBS = { 'Al Ahly': 'الأهلي', Zamalek: 'الزمالك', 'Pyramids FC': 'بيراميدز', 'Esperance Sportive de Tunis': 'الترجي التونسي', 'Club Africain': 'النادي الأفريقي', 'MC Alger': 'مولودية الجزائر', 'USM Alger': 'اتحاد الجزائر', 'CR Belouizdad': 'شباب بلوزداد', 'Club Sportif Sfaxien': 'النادي الصفاقسي', 'RSB Berkane': 'نهضة بركان', 'Maghreb As De Fès': 'المغرب الفاسي', 'Raja Casablanca': 'الرجاء الرياضي', 'AS FAR': 'الجيش الملكي', 'Al Hilal Omdurman': 'الهلال السوداني', 'Al Ahli Tripoli': 'الأهلي طرابلس',
  'Shabab Al Ahli': 'شباب الأهلي', 'Al Nassr': 'النصر', 'Al Hilal': 'الهلال', 'Al Ittihad': 'الاتحاد', 'Al Ain': 'العين', 'Al-Gharafa': 'الغرافة', 'Al Sadd': 'السد', 'Al Ahli': 'الأهلي السعودي', 'Al Wasl': 'الوصل', 'Al-Quwa Al-Jawiya': 'القوة الجوية', 'Al-Shamal': 'الشمال', 'Al Qadsiah': 'القادسية', 'Al Ettifaq': 'الاتفاق', 'Al Fateh': 'الفتح', 'Al Feiha': 'الفيحاء', 'Al Fayha': 'الفيحاء', 'Al Khaleej': 'الخليج', 'Al Kholood': 'الخلود', 'Al Okhdood': 'الأخدود', 'Al Riyadh': 'الرياض', 'Al Shabab': 'الشباب', 'Al Taawoun': 'التعاون', 'Damac': 'ضمك', 'NEOM SC': 'نيوم', 'Neom': 'نيوم', 'Al Hazem': 'الحزم', 'Al Najma': 'النجمة', 'Al Wehda': 'الوحدة', 'Al Raed': 'الرائد', 'Al Orobah': 'العروبة', 'Abha': 'أبها', 'Al Diriyah': 'الدرعية', 'Al Faisaly': 'الفيصلي' };
const region = new Intl.DisplayNames('ar', { type: 'region' });
export const TEAMS = {};
export const teamAr = n => CLUBS[n] || TEAMS[n] || n;
const name = (t, nations) => nations ? HOME[t.displayName] || (ISO[t.displayName] ? region.of(ISO[t.displayName]) : t.displayName) : teamAr(t.displayName);
const logo = t => { const u = t.logo || t.logos?.[0]?.href; return u ? `<img src="${url(u)}" alt="" loading="lazy">` : ''; };

const cache = {};
const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
export async function loadCup(slug) {
  const hit = cache[slug]; if (hit && Date.now() - hit.at < 5 * 6e4) return hit;
  const cup = CUPLIST.find(c => c[0] === slug), opts = cup?.[2] || {};
  const [table, now] = await Promise.all([get(`${TABLE}/${slug}/standings`).catch(() => ({})), get(`${SITE}/${slug}/scoreboard`)]);
  // الأشهر التي فيها دور المجموعات أو الأدوار الإقصائية (دون الأدوار التمهيدية)
  if (!cup) return (cache[slug] = { at: Date.now(), table, events: [], round: now.events || [], champion: null, opts });
  if (opts.domestic) { // كأس البلد: كل أدوار الموسم الحالي
    const t = new Date(), y = t.getUTCMonth() >= 6 ? t.getUTCFullYear() : t.getUTCFullYear() - 1;
    const pages = await Promise.all(['08', '09', '10', '11', '12', '01', '02', '03', '04', '05'].map(m => get(`${SITE}/${slug}/scoreboard?dates=${+m >= 8 ? y : y + 1}${m}&limit=300`).catch(() => ({}))));
    const events = [...new Map(pages.flatMap(p => p.events || []).map(e => [e.id, e])).values()].sort((a, b) => a.date.localeCompare(b.date));
    return (cache[slug] = { at: Date.now(), table: {}, events, champion: null, opts });
  }
  const months = new Set();
  for (const e of now.leagues?.[0]?.calendar?.[0]?.entries || []) {
    if (/prelim|qualif/i.test(e.label)) continue;
    for (const d = new Date(e.startDate), end = new Date(e.endDate); d <= end && months.size < 14; d.setUTCMonth(d.getUTCMonth() + 1, 1)) months.add(d.toISOString().slice(0, 7).replace('-', ''));
    months.add(e.endDate.slice(0, 7).replace('-', ''));
  }
  const pages = await Promise.all([...months].map(m => get(`${SITE}/${slug}/scoreboard?dates=${m}&limit=500`).catch(() => ({}))));
  const events = [...new Map(pages.flatMap(p => p.events || []).map(e => [e.id, e])).values()].filter(e => e.season?.slug in ROUNDS || GROUPPHASE.test(e.season?.slug)).sort((a, b) => a.date.localeCompare(b.date));
  let champion = null;
  if (opts.prev) {
    const p = await get(`${SITE}/${slug}/scoreboard?dates=${opts.prev}&limit=500`).catch(() => ({}));
    champion = (p.events || []).find(e => e.season?.slug === 'final')?.competitions[0].competitors.find(c => c.winner)?.team || null;
  }
  return (cache[slug] = { at: Date.now(), table, events, champion, opts });
}

function match(e, nations) {
  const c = e.competitions[0], [h, a] = ['home', 'away'].map(s => c.competitors.find(x => x.homeAway === s)), state = e.status.type.state;
  const side = x => `<span class="${x.winner ? 'won' : ''}">${logo(x.team)}<bdi>${esc(name(x.team, nations))}</bdi></span>`;
  const pens = h.shootoutScore != null ? `<small>ركلات الترجيح <bdi dir="ltr">${esc(a.shootoutScore)} - ${esc(h.shootoutScore)}</bdi></small>` : '';
  return `<li class="fx">${side(h)}<strong>${state === 'pre' ? `<small>${DAY.format(new Date(e.date))}</small>${TIME.format(new Date(e.date))}` : `<bdi dir="ltr">${esc(a.score)} - ${esc(h.score)}</bdi>${state === 'in' ? '<small class="now">مباشر</small>' : ''}${pens}`}</strong>${side(a)}</li>`;
}
const stat = (e, k) => esc(e.stats.find(s => s.name === k)?.displayValue ?? '0');
const COLS = [['gamesPlayed', 'لعب'], ['wins', 'فاز'], ['ties', 'تعادل'], ['losses', 'خسر'], ['pointsFor', 'له'], ['pointsAgainst', 'عليه'], ['pointDifferential', 'الفارق'], ['points', 'النقاط']];
const groupName = n => n.replace(/^.*Group ([A-L])$/, 'المجموعة $1').replace('East Region', 'منطقة الشرق').replace('West Region', 'منطقة الغرب').replace('League Phase', 'مرحلة الدوري');

export function cupHtml(slug, d, open) {
  const { nations, note } = d.opts, groups = d.table.children || [];
  const tables = groups.map(g => {
    const ids = new Set(g.standings.entries.map(e => e.team.id));
    const rows = [...g.standings.entries].sort((a, b) => +stat(a, 'rank') - +stat(b, 'rank'));
    const games = d.events.filter(e => GROUPPHASE.test(e.season.slug) && e.competitions[0].competitors.every(c => ids.has(c.team.id)));
    const key = `${slug}|${g.name}`;
    return `<section class="group ${rows.length > 8 ? 'wide' : ''}"><h3>${esc(groups.length > 1 || d.events.length ? groupName(g.name) : "جدول الترتيب")}</h3><div class="scroll"><table class="std"><thead><tr><th>#</th><th>الفريق</th>${COLS.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead>
<tbody>${rows.map((e, i) => `<tr class="${e.note ? 'q' : ''}" ${/^#[0-9a-f]{6}$/i.test(e.note?.color || '') ? `style="--q:${e.note.color}"` : ''}><td>${i + 1}</td><td><span class="tm">${logo(e.team)}<bdi>${esc(name(e.team, nations))}</bdi></span></td>${COLS.map(c => `<td>${stat(e, c[0])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
${games.length ? `<details data-id="${esc(key)}" ${open.has(key) ? 'open' : ''}><summary>المباريات والنتائج (${games.length})</summary><ul class="fxs">${games.map(e => match(e, nations)).join('')}</ul></details>` : ''}</section>`;
  }).join('');
  const rounds = Object.entries(ROUNDS).map(([k, v]) => { const l = d.events.filter(e => e.season.slug === k); return l.length ? `<section class="round"><h3>${v}</h3><ul class="fxs">${l.map(e => match(e, nations)).join('')}</ul></section>` : ''; }).reverse().join('');
  if (d.opts.domestic) {
    const by = {}; for (const e of d.events) (by[e.season?.slug || ''] ||= []).push(e);
    const list = Object.entries(by).reverse().map(([k, l]) => `<section class="round"><h3>${ROUNDS[k] || `<bdi>${esc(k.replace(/-/g, ' '))}</bdi>`}</h3><ul class="fxs">${l.map(e => match(e, false)).join('')}</ul></section>`).join('');
    return list ? `<div class="rounds">${list}</div>` : '<p class="empty">لم تبدأ مباريات هذه الكأس بعد.</p>';
  }
  const won = d.events.find(e => e.season.slug === 'final')?.competitions[0].competitors.find(c => c.winner)?.team;
  return `${won ? `<p class="champ">${logo(won)}<span>البطل: <b><bdi>${esc(name(won, nations))}</bdi></b></span></p>` : d.champion ? `<p class="champ">${logo(d.champion)}<span>حامل اللقب (2025-26): <b><bdi>${esc(name(d.champion, nations))}</bdi></b></span></p>` : ''}
${note ? `<p class="note">${note}</p>` : ''}${d.round?.length ? `<section class="round"><h3>مباريات الجولة</h3><ul class="fxs">${d.round.map(e => match(e, nations)).join('')}</ul></section>` : ''}
${rounds ? `<h2>الأدوار الإقصائية</h2><div class="rounds">${rounds}</div>` : ''}
${tables ? `<h2>${groups.length > 1 ? 'ترتيب المجموعات' : 'الترتيب'}</h2><div class="groups">${tables}</div>` : rounds ? '' : '<p class="empty">لا توجد بيانات لهذه المسابقة حالياً.</p>'}
${rounds || d.round ? '' : '<p class="note">الأدوار الإقصائية لم تبدأ بعد، وستظهر مبارياتها هنا بعد تحديدها.</p>'}`;
}

// ترتيب الفيفا للمنتخبات (رجال): مباشرة من واجهة الفيفا
const FIFA = 'https://api.fifa.com/api/v3';
const ARABS = new Set('MAR ALG TUN EGY LBY MTN SDN KSA QAT UAE IRQ JOR SYR LBN PLE YEM OMA KUW BHR SOM DJI COM'.split(' '));
let ranking;
export async function loadFifa() {
  if (ranking && Date.now() - ranking.at < 36e5) return ranking.list;
  const j = await get(`${FIFA}/fifarankings/rankings/live?gender=1&sportType=0&language=ar`);
  ranking = { at: Date.now(), list: j.Results || [] };
  return ranking.list;
}
export function fifaHtml(list, filter) {
  const keep = x => filter === 'arab' ? ARABS.has(x.IdCountry) : filter === 'all' || x.ConfederationName === filter.toUpperCase();
  const rows = list.filter(keep).sort((a, b) => a.Rank - b.Rank);
  if (!rows.length) return '<p class="empty">لا توجد بيانات.</p>';
  return `<section class="group wide"><div class="scroll"><table class="std rank"><thead><tr><th>#</th><th>المنتخب</th><th>التغير</th><th>النقاط</th></tr></thead><tbody>${rows.map(x => {
    const move = x.PrevRank - x.Rank, n = x.TeamName?.[0]?.Description || x.IdCountry;
    return `<tr class="${filter !== 'arab' && ARABS.has(x.IdCountry) ? 'arabrow' : ''}"><td>${esc(x.Rank)}</td><td><span class="tm"><img src="${FIFA}/picture/flags-sq-2/${esc(x.IdCountry)}" alt="" loading="lazy"><bdi>${esc(n)}</bdi></span></td><td class="${move > 0 ? 'up' : move < 0 ? 'down' : ''}">${move > 0 ? `▲ ${move}` : move < 0 ? `▼ ${-move}` : '='}</td><td>${Number(x.TotalPoints).toFixed(2)}</td></tr>`;
  }).join('')}</tbody></table></div></section>`;
}
