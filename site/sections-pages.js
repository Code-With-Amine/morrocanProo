// الصفحات المتفرعة: الكرة العالمية والعربية، التكتيك، الأكاديمية، الترفيه، الجماهير، الانتقالات
import { TACTICS, ACADEMY, LAWS, JOKES, FACTS, yt, gnews } from './library.js';
import { gameHtml } from './games.js';
import { NATS, NAT } from './nats.js';

// [رمز، الاسم، علم]
const C = (k, n, f = k) => [k, n, f];
export const WORLD = [
  ['europe', 'أوروبا', '🇪🇺', [C('eng', 'إنجلترا', 'gb-eng'), C('esp', 'إسبانيا', 'es'), C('ita', 'إيطاليا', 'it'), C('ger', 'ألمانيا', 'de'), C('fra', 'فرنسا', 'fr'), C('ned', 'هولندا', 'nl'), C('bel', 'بلجيكا', 'be'), C('por', 'البرتغال', 'pt'), C('tur', 'تركيا', 'tr')]],
  ['south', 'أمريكا الجنوبية', '🌎', [C('br', 'البرازيل'), C('ar', 'الأرجنتين'), C('uy', 'الأوروغواي'), C('co', 'كولومبيا')]],
  ['north', 'أمريكا الشمالية', '🌎', [C('us', 'الولايات المتحدة'), C('mx', 'المكسيك'), C('ca', 'كندا')]],
  ['africa', 'أفريقيا', '🌍', [C('sn', 'السنغال'), C('ng', 'نيجيريا'), C('ci', 'كوت ديفوار'), C('gh', 'غانا'), C('cm', 'الكاميرون'), C('za', 'جنوب أفريقيا')]],
  ['asia', 'آسيا', '🌏', [C('jp', 'اليابان'), C('kr', 'كوريا الجنوبية'), C('ir', 'إيران'), C('au', 'أستراليا')]],
];
const ASIA_AR = ['sa', 'qa', 'ae', 'iq', 'jo', 'sy', 'lb', 'ps', 'ye', 'om', 'kw', 'bh'];
export const ARABWORLD = [
  ['africa', 'الدول العربية في أفريقيا', '🌍', NATS.filter(n => !ASIA_AR.includes(n[0])).map(n => C(n[0], n[1]))],
  ['asia', 'الدول العربية في آسيا', '🌏', NATS.filter(n => ASIA_AR.includes(n[0])).map(n => C(n[0], n[1]))],
];
const TEAM_CATS = [['senior', 'المنتخب الأول', null], ['olympic', 'الأولمبي', /أولمبي/], ['women', 'السيدات', /نسوي|نسائي|سيدات|للسيدات/], ['youth', 'الشباب والناشئين', /تحت \d|للشباب|ناشئ|أشبال|الفتيان/]];
const SECOND = /الدرجة الثانية|القسم الثاني|الرابطة الثانية|دوري يلو|تشامبيونشيب/;

const head = (t, p = '') => `<div class="page"><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div>`;
export const tiles = list => `<div class="hub">${list.map(([href, icon, title, sub = '']) => `<a href="${href}"><span>${icon}</span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</a>`).join('')}</div>`;
const ext = (href, t) => `<a class="btn ghost" target="_blank" rel="noopener" href="${href}">${t}</a>`;
const tabs = (base, list, cur) => `<div class="tabs even">${list.map(([k, v]) => `<a href="${base}${k}" ${k === cur ? 'aria-current="true"' : ''}>${v}</a>`).join('')}</div>`;

// ---------- أخبار الكرة العالمية / العربية ----------
export function regionPage(kind, arg, x) {
  const list = kind === 'arab' ? ARABWORLD : WORLD, title = kind === 'arab' ? 'أخبار الكرة العربية' : 'أخبار الكرة العالمية';
  const [first = '', sec = '', sub = ''] = String(arg || '').split('~');
  if (!first) return head(title, 'اختر القارة.') + tiles(list.map(([k, n, i, cs]) => [`#/${kind}/${k}`, i, n, `${cs.length} دول`]))
    + `<h2>آخر الأخبار</h2>${x.feed(kind === 'arab' ? x.S.arab : x.S.world)}`;
  const cont = list.find(c => c[0] === first);
  if (cont) return head(cont[1]) + `<div class="flaggrid">${cont[3].map(([k, n, f]) => `<a href="#/${kind}/c-${k}">${x.flag(f)}<span>${n}</span></a>`).join('')}</div>`;
  const key = first.slice(2), c = list.flatMap(c => c[3]).find(c => c[0] === key);
  if (!c) return regionPage(kind, '', x);
  const [, name, f] = c, mine = x.S.all.filter(n => n.league === key || `${n.title} ${n.text}`.includes(kind === 'arab' ? `منتخب ${name}` : name) || (kind === 'arab' && n.title.includes(name)));
  const isTeam = n => n.team || /منتخب/.test(n.title), base = `#/${kind}/c-${key}`;
  const title2 = `<div class="page"><h1>${x.flag(f)} ${name}</h1></div>`;
  if (!sec) return title2 + tiles([[`${base}~league`, '🏟️', 'أخبار الدوري', 'القسم الأول والثاني'], [`${base}~team`, '🛡️', 'أخبار المنتخب', 'الأول والأولمبي والسيدات والشباب']]);
  if (sec === 'league') {
    const d = sub === '2' ? '2' : '1', news = mine.filter(n => !isTeam(n) && SECOND.test(n.title) === (d === '2'));
    return title2 + tabs(`${base}~league~`, [['1', 'القسم الأول'], ['2', 'القسم الثاني']], d) + (news.length ? x.feed(news) : x.none('لا توجد أخبار منشورة في هذا القسم من الموقع حالياً.'))
      + `<p class="row">${ext(gnews(`${name} ${d === '2' ? 'دوري الدرجة الثانية' : 'الدوري'} كرة القدم`), 'اقرأ المزيد في أخبار Google')}</p>`;
  }
  const cat = TEAM_CATS.find(t => t[0] === sub) || TEAM_CATS[0], others = TEAM_CATS.slice(1).map(t => t[2]);
  const news = mine.filter(n => isTeam(n) && (cat[2] ? cat[2].test(n.title) : !others.some(r => r.test(n.title))));
  return title2 + tabs(`${base}~team~`, TEAM_CATS, cat[0]) + (news.length ? x.feed(news) : x.none('لا توجد أخبار منشورة في هذا القسم من الموقع حالياً.'))
    + `<p class="row">${ext(gnews(`منتخب ${name} ${cat[0] === 'senior' ? '' : cat[1]} كرة القدم`), 'اقرأ المزيد في أخبار Google')}</p>`;
}

// ---------- الانتقالات ----------
export function transfersPage(arg, x) {
  const [who = '', sec = 'done'] = String(arg || '').split('~');
  if (who !== 'arab' && who !== 'world') return head('انتقالات اللاعبين', 'اختر الفئة.')
    + [['arab', 'اللاعبون العرب'], ['world', 'اللاعبون العالميون']].map(([k, v]) => `<details class="drop"><summary>${v}</summary><a href="#/transfers/${k}">الصفقات المنجزة</a><a href="#/transfers/${k}~rumours">الشائعات واهتمام الأندية</a></details>`).join('');
  const rumours = sec === 'rumours', list = x.S.deals[rumours ? 'rumours' : 'done'].filter(t => t.who === who);
  const card = t => `<li class="deal ${rumours ? 'rumour' : ''}"><header>${t.nat ? x.flag(t.nat) : ''}<b>${x.esc(t.player)}</b><em>${rumours ? 'شائعة' : 'صفقة'}</em></header>
<div class="path"><span>${x.esc(t.from || '—')}</span><i>←</i><span>${x.esc(t.to)}</span></div>${t.fee ? `<p class="fee">${x.esc(t.fee)}</p>` : '<p class="fee none">المبلغ غير معلن</p>'}<p>${x.esc(t.status)}</p>
<footer><a class="link" target="_blank" rel="noopener" href="${x.url(t.url)}">المصدر: ${x.esc(t.source)}</a><span>${x.DS.format(new Date(t.date))}</span></footer></li>`;
  const moves = who === 'arab' && !rumours ? x.S.transfers : [];
  return head(`انتقالات ${who === 'arab' ? 'اللاعبين العرب' : 'اللاعبين العالميين'}`)
    + tabs(`#/transfers/${who}~`, [['done', 'الصفقات'], ['rumours', 'الشائعات']], sec)
    + (list.length ? `<ul class="deals">${list.map(card).join('')}</ul>` : x.none(rumours ? 'لا توجد شائعات منشورة حالياً.' : 'لا توجد صفقات مؤكدة منشورة بعد. يفتح سوق الشتاء في يناير.'))
    + (moves.length ? `<h2>تغييرات الأندية في قوائم ESPN</h2><ol class="rows">${moves.map(t => `<li>${x.flag(t.nat)}<span class="who"><b><bdi>${x.esc(t.ar || t.name)}</bdi></b><small><bdi>${x.esc(t.from)}</bdi> ← <bdi>${x.esc(t.to)}</bdi></small></span><span class="end"><small>${x.DS.format(new Date(t.date))}</small></span></li>`).join('')}</ol>` : '');
}

// ---------- جماهير وشغف ----------
export const CLUBS = [['المغرب', ['الرجاء الرياضي', 'الوداد الرياضي', 'الجيش الملكي', 'المغرب الفاسي']], ['مصر', ['الأهلي', 'الزمالك', 'الإسماعيلي']], ['تونس', ['الترجي التونسي', 'النادي الإفريقي', 'النجم الساحلي']], ['الجزائر', ['مولودية الجزائر', 'اتحاد العاصمة', 'شباب بلوزداد', 'وفاق سطيف']],
  ['ليبيا', ['الأهلي طرابلس', 'الاتحاد الليبي']], ['السعودية', ['الهلال', 'النصر', 'الاتحاد', 'الأهلي السعودي']], ['العراق', ['الزوراء', 'القوة الجوية']], ['إنجلترا', ['Liverpool', 'Manchester United', 'Arsenal', 'Manchester City', 'Chelsea', 'Newcastle']],
  ['إسبانيا', ['Real Madrid', 'Barcelona', 'Atletico Madrid', 'Real Betis', 'Athletic Club']], ['إيطاليا', ['AC Milan', 'Inter', 'Juventus', 'Napoli', 'Roma']], ['ألمانيا', ['Bayern München', 'Borussia Dortmund']], ['فرنسا', ['Olympique de Marseille', 'Paris Saint-Germain']],
  ['أوروبا وأمريكا اللاتينية', ['Celtic', 'Galatasaray', 'Fenerbahçe', 'Benfica', 'Boca Juniors', 'River Plate', 'Flamengo']]];
export const VOTE_CATS = [['travel', 'التنقل'], ['tifo', 'التيفو'], ['song', 'الأغنية']];
export function fansPage(arg, x) {
  const [sec = '', sub = ''] = String(arg || '').split('~');
  if (!sec) return head('جماهير وشغف', 'من المدرجات العربية والعالمية.') + tiles([['#/fans/vote', '🗳️', 'أحسن جمهور في الأسبوع', 'تنقل، تيفو، أغنية'], ['#/fans/songs', '🎵', 'مكتبة أغاني الفرق', 'أغانٍ وألبومات'], ['#/fans/travel', '🚌', 'تنقلات الجماهير'], ['#/fans/tifo', '🎉', 'التيفو والاحتفالات']]);
  if (sec === 'songs') {
    const club = CLUBS.flatMap(c => c[1]).find(c => c === sub);
    if (club) return head(club, 'تُفتح النتائج في يوتيوب.') + tiles([[yt(`${club} ultras chants أغاني الجماهير`), '🎤', 'أغاني المدرجات'], [yt(`${club} ultras album كامل ألبوم`), '💿', 'الألبومات'], [yt(`${club} fans stadium video`), '🎬', 'فيديوهات']]).replace(/<a /g, '<a target="_blank" rel="noopener" ');
    return head('مكتبة أغاني الفرق', 'اختر الفريق. لا ننشر ملفات MP3 لأن الأغاني محمية بحقوق أصحابها.') + CLUBS.map(([land, l]) => `<h2>${land}</h2><div class="chips">${l.map(c => `<a href="#/fans/songs~${encodeURIComponent(c)}"><bdi>${c}</bdi></a>`).join('')}</div>`).join('');
  }
  if (sec === 'vote') return x.voteHtml(VOTE_CATS.find(c => c[0] === sub)?.[0] || 'travel', head, tabs);
  const posts = [...x.S.passion, ...x.S.fans, ...x.S.wfans], travel = sec === 'travel';
  const re = /تنقل|رحلة|سفر/, list = posts.filter(n => re.test(`${n.title} ${n.text}`) === travel);
  return head(travel ? 'تنقلات الجماهير' : 'التيفو والاحتفالات') + (list.length ? `<div class="shelf">${list.map(x.feature).join('')}</div>` : x.none('لم تُنشر مواد هنا بعد.'))
    + `<p class="row">${ext(yt(travel ? 'تنقل جماهير عربية ultras away days' : 'تيفو جماهير عربية ultras tifo'), 'شاهد المزيد على يوتيوب')}</p>`;
}

// ---------- التكتيك ----------
export function tacticsPage(arg, x) {
  if (!arg) return head('تكتيك', 'دروس تكتيكية وأخبار التدريب.') + tiles([...TACTICS.map(([k, t]) => [`#/tactics/${k}`, '📋', t]), ['#/tactics/coaches', '🧑‍🏫', 'أخبار المدربين'], ['#/tactics/academies', '🏫', 'مدارس التدريب والأكاديميات']]);
  const t = TACTICS.find(t => t[0] === arg);
  if (t) return head(t[1]) + `<article class="lesson"><ul>${t[2].map(p => `<li>${p}</li>`).join('')}</ul>${ext(yt(t[3]), 'فيديوهات تحليل على يوتيوب')}</article>`;
  const academy = arg === 'academies', re = academy ? /أكاديمي|مدرسة التدريب|دبلوم|رخصة التدريب|دورة تدريبية/ : /مدرب|المدير الفني|الناخب الوطني/;
  const news = [...new Map([...x.S.tactics, ...x.S.all.filter(n => re.test(`${n.title} ${n.text}`))].filter(n => !academy || re.test(`${n.title} ${n.text}`)).map(n => [n.id, n])).values()].sort((a, b) => b.date.localeCompare(a.date));
  return head(academy ? 'مدارس التدريب والأكاديميات' : 'أخبار المدربين') + (academy ? `<article class="lesson"><p>يمر المدرب عادة برخص متدرجة يمنحها الاتحاد القاري عبر الاتحاد الوطني: C ثم B ثم A ثم Pro. اسأل اتحاد بلدك عن مواعيد الدورات وشروطها.</p></article>` : '')
    + (news.length ? x.feed(news) : x.none('لا توجد أخبار منشورة حالياً.')) + `<p class="row">${ext(gnews(academy ? 'أكاديمية تدريب كرة القدم دورة مدربين' : 'مدرب كرة القدم'), 'اقرأ المزيد في أخبار Google')}</p>`;
}

// ---------- أكاديمية التعلم ----------
export function learnPage(arg, x) {
  if (!arg) return head('أكاديمية تعلم كرة القدم', 'تدرج من الصغار إلى اليافعين.') + tiles([...ACADEMY.map(([k, t, age], i) => [`#/learn/${k}`, ['🧒', '👦', '🧑'][i], t, age]), ['#/learn/laws', '📖', 'قانون اللعبة', '17 مادة']])
    + (x.S.learn.length ? `<h2>موضوعات وفيديوهات جديدة</h2><div class="shelf">${x.S.learn.map(x.feature).join('')}</div>` : '');
  if (arg === 'laws') return head('قانون اللعبة', 'مواد القانون السبع عشرة كما يصدرها مجلس IFAB.') + `<ol class="laws">${LAWS.map(l => `<li>${l}</li>`).join('')}</ol>${x.lessons}<p class="row">${ext('https://www.theifab.com/laws/latest/', 'النص الرسمي الكامل')}</p>`;
  const level = ACADEMY.find(a => a[0] === arg); if (!level) return learnPage('', x);
  return head(level[1], level[2]) + `<div class="lessons">${level[3].map(([t, steps, q], i) => `<section><h2>${i + 1}. ${t}</h2><ul>${steps.map(s => `<li>${s}</li>`).join('')}</ul>${ext(yt(q), 'فيديو تعليمي')}</section>`).join('')}</div>`;
}

// ---------- ترفيه ----------
const POS = { G: 'حارس مرمى', D: 'مدافع', M: 'وسط', F: 'مهاجم' };
const shuffle = l => l.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
// بنك الأسئلة: الثابتة مع أسئلة تولد من قوائم اللاعبين، فتتجدد مع تحديث البيانات
export function bank(S) {
  const players = [...S.players.map(p => ({ nat: 'ma', ...p })), ...S.arabs].filter(p => p.team && p.name);
  const clubs = [...new Set(players.map(p => p.team))], leagues = [...new Set(players.map(p => p.league).filter(Boolean))], lands = [...new Set(players.map(p => NAT[p.nat || 'ma']?.land))];
  const q = (text, right, pool) => { const opts = shuffle([right, ...shuffle(pool.filter(v => v !== right)).slice(0, 2)]); return [text, opts, opts.indexOf(right)]; };
  return [...FACTS, ...players.flatMap(p => { const n = p.ar || p.name; return [
    () => q(`في أي نادٍ يلعب ${n}؟`, p.team, clubs), () => q(`لأي منتخب ينتمي ${n} بجنسيته الرياضية؟`, NAT[p.nat || 'ma']?.land, lands),
    ...(POS[p.pos] ? [() => q(`ما مركز ${n}؟`, POS[p.pos], Object.values(POS))] : []), ...(p.league ? [() => q(`في أي دوري يلعب ${n}؟`, p.league, leagues)] : [])]; })];
}
export function funPage(arg, x) {
  if (!arg) return head('تسلية وترفيه') + tiles([['#/fun/quiz', '🏆', 'بطل المحترفين', 'عشرون سؤالاً'], ['#/fun/jokes', '😄', 'نكت رياضية'], ['#/fun/penalty', '🎯', 'ضربات الجزاء'], ['#/fun/keeper', '🧤', 'تصديات الحارس']]);
  if (arg === 'jokes') return head('نكت رياضية') + `<div class="lessons">${JOKES.map(j => `<section><p>${j}</p></section>`).join('')}</div>`;
  if (arg === 'penalty') return head('ضربات الجزاء', 'اضغط على الزاوية التي تريد التسديد نحوها.') + gameHtml('pk');
  if (arg === 'keeper') return head('تصديات الحارس', 'بعد التسديدة اضغط بسرعة على مكان الكرة.') + gameHtml('gk');
  const S = x.S;
  if (!S.round) { const all = bank(S); S.bankSize = all.length; S.round = shuffle(all).slice(0, 20).map(v => typeof v === 'function' ? v() : v); S.quiz = {}; }
  const done = Object.keys(S.quiz).length, score = Object.entries(S.quiz).filter(([i, a]) => S.round[i][2] === a).length;
  return head('بطل المحترفين', `عشرون سؤالاً من بين ${S.bankSize}. النتيجة: ${score} من ${done}.`) + `<div class="quiz">${S.round.map(([t, opts, right], i) => `<section><h3>${i + 1}. ${x.esc(t)}</h3><div>${opts.map((o, k) => `<button data-q="${i}" data-a="${k}" ${S.quiz[i] != null ? 'disabled' : ''} class="${S.quiz[i] == null ? '' : k === right ? 'right' : S.quiz[i] === k ? 'wrong' : ''}">${x.esc(o)}</button>`).join('')}</div></section>`).join('')}</div>
${done === S.round.length ? `<div class="winners one"><div><span>نتيجتك النهائية</span><strong>${score} من 20</strong>${score >= 16 ? '<small>أنت بطل المحترفين</small>' : ''}</div></div>` : ''}<p class="row"><button class="btn" data-again>أسئلة جديدة</button></p>`;
}
