// إثراء الأخبار من بيانات الموقع نفسها: من هو اللاعب وأرقامه، أين يقف النادي، آخر نتيجة والمباراة القادمة.
// كل جملة مبنية على رقم محفوظ عندنا، وما لا رقم له لا يُكتب. لا ذكاء اصطناعي هنا ولا تخمين.
import { norm } from './images.mjs';
const LEAGUE = { ma: ['tsdb.ma', 'البطولة المغربية'], eg: ['tsdb.eg', 'الدوري المصري'], dz: ['tsdb.dz', 'الدوري الجزائري'], tn: ['tsdb.tn', 'الدوري التونسي'], qa: ['tsdb.qa', 'دوري نجوم قطر'], ae: ['tsdb.ae', 'دوري أدنوك للمحترفين'], iq: ['tsdb.iq', 'دوري نجوم العراق'], ly: ['tsdb.ly', 'الدوري الليبي'], jo: ['tsdb.jo', 'الدوري الأردني'], kw: ['tsdb.kw', 'الدوري الكويتي'], bh: ['tsdb.bh', 'الدوري البحريني'], om: ['tsdb.om', 'الدوري العماني'] };
const ESPN = [['eng.1', 'الدوري الإنجليزي'], ['esp.1', 'الدوري الإسباني'], ['ita.1', 'الدوري الإيطالي'], ['ger.1', 'الدوري الألماني'], ['fra.1', 'الدوري الفرنسي'], ['por.1', 'الدوري البرتغالي'], ['ned.1', 'الدوري الهولندي'], ['tur.1', 'الدوري التركي'], ['ksa.1', 'دوري روشن السعودي']];
const LAND = { ma: 'المغرب', dz: 'الجزائر', tn: 'تونس', eg: 'مصر', sa: 'السعودية', qa: 'قطر', ae: 'الإمارات', iq: 'العراق', jo: 'الأردن', sy: 'سوريا', lb: 'لبنان', ps: 'فلسطين', ly: 'ليبيا', sd: 'السودان', ye: 'اليمن', om: 'عمان', kw: 'الكويت', bh: 'البحرين', mr: 'موريتانيا', so: 'الصومال', km: 'جزر القمر', dj: 'جيبوتي' };
const POS = { G: 'حراسة المرمى', D: 'الدفاع', M: 'خط الوسط', F: 'الهجوم' };
const ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
const place = i => ORD[i] ? `المركز ${ORD[i]}` : `المركز ${i}`;
// العدد والمعدود بالعربية: [مفرد، مثنى، جمع، منصوب]
const W = { game: ['مباراة واحدة', 'مباراتين', 'مباريات', 'مباراة'], goal: ['هدفاً واحداً', 'هدفين', 'أهداف', 'هدفاً'], assist: ['تمريرة حاسمة واحدة', 'تمريرتين حاسمتين', 'تمريرات حاسمة', 'تمريرة حاسمة'], point: ['نقطة واحدة', 'نقطتين', 'نقاط', 'نقطة'] };
export const count = (n, k) => n === 1 ? W[k][0] : n === 2 ? W[k][1] : n % 100 >= 3 && n % 100 <= 10 ? `${n} ${W[k][2]}` : `${n} ${W[k][3]}`;
const day = d => new Intl.DateTimeFormat('ar-MA-u-nu-latn', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(d));
const hour = d => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' }).format(new Date(d));

// ---------- العناوين ----------
// خبر بلا فيديو لا يُقدَّم على أنه فيديو. نحذف الإعلان عنه فقط، لا كلمة «الفيديو» حين تكون من الخبر (تقنية الفيديو مثلاً)
export const unvideo = t => { const s = String(t).replace(/^\s*(?:شاهد\s*(?:ب?الفيديو)?|بالفيديو(?: والصور)?|(?:ال)?فيديو(?: أثار الجدل| وصور)?)\s*(?:\.{2,}|…|:|-|\|)\s*/u, '').replace(/\s*[([](?:شاهد |ب?ال)?فيديو(?: وصور)?[)\]]\s*$/u, '').trim(); return s.length > 12 ? s : t; };
// صفحات «ما القنوات الناقلة… وكيف تشاهدها» إعلان لمشغل الموقع الأصلي، لا خبر
export const empty = n => n.feed && /^(ما القنوات الناقلة|كيف تشاهد|أين يمكنني مشاهدة|موعد مباراة .*والقنوات الناقلة)/.test(n.title);
const RUMOUR = /^هل |مرشح|تراقب|يستعد ل|بانتظار الإعلان|شائع|يقترب|تقترب|مهتم|اهتمام|يرغب|ترغب|أنباء|تقارير|مصادر|مفاوضات|يتفاوض|يراقب|يستهدف|محتمل|قد (ينتقل|يرحل|يغادر|ينضم)|على رادار|يخطط|يدرس|عرض(اً|ا)? (ضخم|مغر|جديد)/, OFFICIAL = /رسمي|(?:^|\s)بيان(?:\s|اً|ًا|$)|يقدم لاعبه الجديد|وق[ّ]?ع عقد|يوقع عقد|(رابطة|اتحاد|نادي|فيفا|كاف|يويفا).{0,25}(يعلن|تعلن|أعلن)|(يعلن|تعلن|أعلن) (ال)?(رابطة|اتحاد|نادي|فيفا|كاف|يويفا)/, EXPECT = /توقع|متوقع|سيناريوهات|التشكيل(ة)? المحتمل/;
export const status = n => { const s = `${n.title}`; return EXPECT.test(s) ? 'expect' : (n.cat === 'transfer' || /انتقال|ينتقل|صفقة/.test(s)) && (!OFFICIAL.test(s) || /بانتظار/.test(s)) && RUMOUR.test(`${s} ${n.text}`) ? 'rumour' : OFFICIAL.test(s) && !/حكم|نفي|بانتظار|في انتظار|قبل الإعلان|موقف|غير رسمي/.test(s) ? 'official' : ''; };

// ---------- الخبر نفسه من مصدرين: نبقي واحداً ونذكر المصدرين ----------
const STOP = new Set('في من على إلى الى عن مع بعد قبل أن ان هذا هذه بين ضد خلال لا ما كل'.split(' ').map(norm));
const bag = t => new Set(norm(t).split(' ').filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/^(وال|بال|فال|ال|لل|و|ب|ل|ف)(?=\p{L}{3})/u, '')));
export function dedupe(list) {
  const kept = []; let gone = 0;
  for (const n of list) {
    if (!n.feed) { kept.push(n); continue; }
    n.bag = bag(n.title);
    const twin = kept.find(k => k.bag && Math.abs(new Date(k.date) - new Date(n.date)) < 36e5 * 30 && (k.cc || '') === (n.cc || '') && (() => { let s = 0; for (const w of n.bag) if (k.bag.has(w)) s++; return s >= 4 && s / Math.min(n.bag.size, k.bag.size) >= .7; })());
    if (!twin) { kept.push(n); continue; }
    gone++;
    for (const x of n.sources || []) if (!twin.sources.some(y => y.name === x.name)) twin.sources.push(x);
    if (!twin.also && (n.text || '').length > 60 && n.sources[0].name !== twin.sources[0].name) twin.also = { src: n.sources[0].name, text: n.text };
  }
  for (const n of kept) delete n.bag;
  return [kept, gone];
}

// ---------- الخلفية ----------
export async function standings(problems) {
  const out = {};
  await Promise.all(ESPN.map(async ([slug, name]) => {
    try {
      const r = await fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${slug}/standings`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const e = ((await r.json()).children || []).flatMap(c => c.standings?.entries || []); if (!e.length) return;
      const v = (x, k) => x.stats.find(s => s.name === k)?.value ?? 0;
      out[slug] = { name, rows: e.map(x => ({ name: x.team.displayName, p: v(x, 'gamesPlayed'), w: v(x, 'wins'), d: v(x, 'ties'), l: v(x, 'losses'), gf: v(x, 'pointsFor'), ga: v(x, 'pointsAgainst'), pts: v(x, 'points') })).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf) };
    } catch (e) { problems.push(`standings ${slug}: ${e.message}`); }
  }));
  return out;
}
export function enricher({ players, arab, tables, matches, teamsAr, clubs, rights = {}, now }) {
  const all = {}; // slug ← {name, rows:[{ar, …}]}
  for (const [slug, t] of Object.entries(tables)) all[slug] = { name: t.name, rows: t.rows.map(r => ({ ...r, ar: teamsAr[r.name] || '' })).filter(r => r.ar) };
  for (const [cc, [slug, name]] of Object.entries(LEAGUE)) if (arab[cc]?.table && /–/.test(arab[cc].season || '') && +now - new Date(arab[cc].at) < 15 * 864e5) all[slug] = { name, groups: arab[cc].table.some(r => r.g), rows: arab[cc].table.map(r => ({ ...r, ar: r.ar || clubs[cc]?.[r.name] || r.name })) };
  const byName = new Map(); for (const p of players) if (p.ar && /\s/.test(p.ar)) byName.set(norm(p.ar), p);
  const has = (text, name) => new RegExp(`(^| )[وفبلك]?(ا?ل)?${norm(name).replace(/^ال/, '(ال|ل)?')}( |$)`).test(text);
  const teamOf = (m, t) => m.slug?.startsWith('tsdb.') ? clubs[m.slug.slice(5)]?.[t.name] || t.name : teamsAr[t.name] || t.ar || t.name;
  const same = (a, b) => norm(a) === norm(b);
  const club = (c, slug) => {
    const { name, rows, groups } = all[slug], list = groups ? rows.filter(r => r.g === c.g) : rows, i = list.indexOf(c) + 1, top = list[0], gap = top.pts - c.pts;
    const out = c.p > 2 ? [`${i === 1 ? `يتصدر ${c.ar} ${groups ? 'مجموعته في ' : ''}${name}` : `يحتل ${c.ar} ${place(i)} في ${groups ? 'مجموعته ضمن ' : ''}${name}`} برصيد ${count(c.pts, 'point')} بعد ${count(c.p, 'game')} (فوز ${c.w}، تعادل ${c.d}، خسارة ${c.l}). سجل الفريق ${count(c.gf, 'goal')} واستقبل ${count(c.ga, 'goal')}${i > 1 && gap > 0 ? `، ويبتعد عن المتصدر ${top.ar} بفارق ${count(gap, 'point')}` : i === 1 && list[1] ? `، ويتقدم على ${list[1].ar} بفارق ${count(c.pts - list[1].pts, 'point')}` : ''}.`.replace('بفارق 0 نقطة', 'بفارق الأهداف')] : [];
    const ours = matches.filter(m => m.slug === slug && [m.home, m.away].some(t => same(teamOf(m, t), c.ar)));
    const last = ours.filter(m => m.state === 'post' && m.home.score !== '' && !/POSTPONED|CANCEL|ABANDON/.test(m.status || '')).sort((a, b) => b.date.localeCompare(a.date))[0], next = ours.filter(m => m.state === 'pre' && Date.parse(m.date) > +now).sort((a, b) => a.date.localeCompare(b.date))[0];
    const s = [];
    if (last) { const h = same(teamOf(last, last.home), c.ar), x = +last[h ? 'home' : 'away'].score, y = +last[h ? 'away' : 'home'].score, o = teamOf(last, last[h ? 'away' : 'home']); s.push(`آخر مباراة خاضها ${c.ar} في المسابقة كانت ${day(last.date)}، ${x > y ? `وفاز فيها على ${o}` : x < y ? `وخسرها أمام ${o}` : `وتعادل فيها مع ${o}`} بنتيجة ${Math.max(x, y)}-${Math.min(x, y)}`); }
    if (next) { const h = same(teamOf(next, next.home), c.ar), tv = next.tv?.length ? '' : rights[slug] && !rights[slug].some ? `، والناقل المعلن للبطولة: ${rights[slug].ch.join('، ')}` : ''; s.push(`${last ? 'أما مباراته القادمة فهي' : `المباراة القادمة لفريق ${c.ar} هي`} ${h ? 'على ملعبه أمام' : 'خارج ملعبه أمام'} ${teamOf(next, next[h ? 'away' : 'home'])} ${day(next.date)} على الساعة ${hour(next.date)} بتوقيت غرينتش${tv}`); }
    if (s.length) out.push(`${s.join('. ')}.`);
    return out;
  };
  return n => {
    const title = norm(n.title), text = norm(`${n.title} ${n.text}`), out = [], used = new Set();
    // اللاعب: اسمه الكامل مذكور في العنوان أو النص
    const words = text.split(' '), found = [];
    for (let i = 0; i < words.length && found.length < 2; i++) for (let k = 4; k >= 2; k--) { const s = words.slice(i, i + k).join(' '), p = byName.get(s) || byName.get(s.replace(/^[وفبلك]/, '')); if (p && !found.includes(p)) { found.push(p); break; } }
    if (n.report && n.player) { const p = players.find(p => p.name === n.player); if (p?.ar && !found.includes(p)) found.unshift(p); }
    if (!found.length && n.pic?.who) { const p = byName.get(norm(n.pic.who)); if (p) found.push(p); }
    for (const p of found) {
      const club_ = p.teamAr && /[\u0600-\u06ff]/.test(p.teamAr) ? p.teamAr : teamsAr[p.team] || p.team, bits = [`${p.ar} لاعب من ${LAND[p.nat || 'ma']}${p.age ? ` يبلغ ${p.age} ${p.age % 100 > 10 ? 'عاماً' : 'أعوام'}` : ''}${POS[p.pos] ? `، يشغل مركزاً في ${POS[p.pos]}` : ''}، ويلعب مع ${club_}${p.league && !/^أندية في/.test(p.league) ? ` في ${p.league}` : ''}.`];
      if (p.apps > 0) bits.push(`شارك هذا الموسم في ${count(p.apps, 'game')} بالدوري${p.goals > 0 ? `، وسجل ${count(p.goals, 'goal')}` : ''}${p.assists > 0 ? `${p.goals > 0 ? ' وقدم' : '، وقدم'} ${count(p.assists, 'assist')}` : ''}.`);
      if (p.caps > 0) bits.push(`وخاض مع منتخب بلاده ${count(p.caps, 'game')}${p.ngoals > 0 ? ` سجل خلالها ${count(p.ngoals, 'goal')}` : ''}.`);
      out.push(bits.join(' '));
    }
    // الأندية: نبحث في دوري بلد الخبر أولاً، حتى لا يختلط «الأهلي» المصري بالسعودي
    const home = n.cc === 'sa' ? 'ksa.1' : LEAGUE[n.cc]?.[0] || { eng: 'eng.1', esp: 'esp.1', ita: 'ita.1', ger: 'ger.1', fra: 'fra.1' }[n.league] || '', slugs = home ? [home] : n.section === 'world' || n.section === 'pros' ? ESPN.map(x => x[0]).filter(s => s !== 'ksa.1') : [];
    for (const slug of slugs) for (const c of all[slug]?.rows || []) if (used.size < 2 && !used.has(c) && has(title, c.ar)) { used.add(c); out.push(...club(c, slug)); }
    // تقارير الموقع نصها من صياغتنا: إن لم يُذكر ناد في العنوان أخذنا الأندية الأوروبية المذكورة في المتن (أسماؤها لا تلتبس)
    if (n.report && !used.size) for (const slug of ESPN.map(x => x[0]).filter(s => s !== 'ksa.1')) for (const c of all[slug]?.rows || []) if (used.size < 2 && !used.has(c) && c.ar.length > 3 && has(text, c.ar)) { used.add(c); out.push(...club(c, slug)); }
    const p = found[0]; if (!used.size && p?.slug && all[p.slug]) { const c = all[p.slug].rows.find(r => r.name === p.team); if (c) out.push(...club(c, p.slug)); }
    return out.slice(0, 6);
  };
}
