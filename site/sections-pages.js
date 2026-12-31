// الصفحات المتفرعة: الكرة العالمية والعربية، التكتيك، الأكاديمية، الترفيه، الجماهير، الانتقالات
import { TACTICS, ACADEMY, LAWS, FACTS } from './library.js';
import { WARMUP, TOPICS, JOKES } from './library-more.js';
import { CLUBS } from './clubs.js';
import { videos, clip } from './video.js';
import { paged, commentsBox, talentForm, fanForm } from './community.js';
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
const tabs = (base, list, cur) => `<div class="tabs even">${list.map(([k, v]) => `<a href="${base}${k}" ${k === cur ? 'aria-current="true"' : ''}>${v}</a>`).join('')}</div>`;

// ---------- أخبار الكرة العالمية / العربية ----------
export function regionPage(kind, arg, x) {
  const list = kind === 'arab' ? ARABWORLD : WORLD, title = kind === 'arab' ? 'أخبار الكرة العربية' : 'أخبار الكرة العالمية';
  const [first = '', sec = '', sub = ''] = String(arg || '').split('~');
  if (!first) return head(title, 'اضغط على القارة.') + x.newsMap(kind) + tiles(list.map(([k, n, i, cs]) => [`#/${kind}/${k}`, i, n, `${cs.length} دول`]))
    + `<h2>آخر الأخبار</h2>${x.feed(kind === 'arab' ? x.S.arab : x.S.world)}`;
  const cont = list.find(c => c[0] === first);
  if (cont) return head(cont[1], 'اضغط على الدولة في الخريطة.') + x.newsMap(kind, cont) + `<div class="flaggrid">${cont[3].map(([k, n, f]) => `<a href="#/${kind}/c-${k}">${x.flag(f)}<span>${n}</span></a>`).join('')}</div>`;
  const key = first.slice(2), c = list.flatMap(c => c[3]).find(c => c[0] === key);
  if (!c) return regionPage(kind, '', x);
  const [, name, f] = c, mine = x.S.all.filter(n => n.league === key || `${n.title} ${n.text}`.includes(kind === 'arab' ? `منتخب ${name}` : name) || (kind === 'arab' && n.title.includes(name)));
  const isTeam = n => n.team || /منتخب/.test(n.title), base = `#/${kind}/c-${key}`;
  const title2 = `<div class="page"><h1>${x.flag(f)} ${name}</h1></div>`;
  if (!sec) return title2 + tiles([[`${base}~league`, '🏟️', 'أخبار الدوري', 'القسم الأول والثاني'], [`${base}~team`, '🛡️', 'أخبار المنتخب', 'الأول والأولمبي والسيدات والشباب']]);
  if (sec === 'league') {
    const d = sub === '2' ? '2' : '1', news = mine.filter(n => !isTeam(n) && SECOND.test(n.title) === (d === '2'));
    return title2 + tabs(`${base}~league~`, [['1', 'القسم الأول'], ['2', 'القسم الثاني']], d) + (news.length ? x.feed(news) : x.none('لا توجد أخبار منشورة في هذا القسم من الموقع حالياً.'));
  }
  const cat = TEAM_CATS.find(t => t[0] === sub) || TEAM_CATS[0], others = TEAM_CATS.slice(1).map(t => t[2]);
  const news = mine.filter(n => isTeam(n) && (cat[2] ? cat[2].test(n.title) : !others.some(r => r.test(n.title))));
  return title2 + tabs(`${base}~team~`, TEAM_CATS, cat[0]) + (news.length ? x.feed(news) : x.none('لا توجد أخبار منشورة في هذا القسم من الموقع حالياً.'));
}

// ---------- الانتقالات ----------
export function transfersPage(arg, x) {
  const [who = '', sec = 'done'] = String(arg || '').split('~');
  if (who !== 'arab' && who !== 'world') return head('انتقالات اللاعبين', 'اختر الفئة.')
    + [['arab', 'اللاعبون العرب'], ['world', 'اللاعبون العالميون']].map(([k, v]) => `<details class="drop"><summary>${v}</summary><a href="#/transfers/${k}">الصفقات المنجزة</a><a href="#/transfers/${k}~rumours">الشائعات واهتمام الأندية</a></details>`).join('');
  const rumours = sec === 'rumours', list = x.S.deals[rumours ? 'rumours' : 'done'].filter(t => t.who === who);
  const card = t => `<li class="deal ${rumours ? 'rumour' : ''}"><header>${t.nat ? x.flag(t.nat) : ''}<b>${x.esc(t.player)}</b><em>${rumours ? 'شائعة' : 'صفقة'}</em></header>
<div class="path"><span>${x.esc(t.from || '—')}</span><i>←</i><span>${x.esc(t.to)}</span></div>${t.fee ? `<p class="fee">${x.esc(t.fee)}</p>` : '<p class="fee none">المبلغ غير معلن</p>'}<p>${x.esc(t.status)}</p>
<footer><span>المصدر: ${x.esc(t.source)}</span><span>${x.DS.format(new Date(t.date))}</span></footer></li>`;
  const moves = who === 'arab' && !rumours ? x.S.transfers : [];
  return head(`انتقالات ${who === 'arab' ? 'اللاعبين العرب' : 'اللاعبين العالميين'}`)
    + tabs(`#/transfers/${who}~`, [['done', 'الصفقات'], ['rumours', 'الشائعات']], sec)
    + (list.length ? paged(list, 12, part => `<ul class="deals">${part.map(card).join('')}</ul>`) : x.none(rumours ? 'لا توجد شائعات منشورة حالياً.' : 'لا توجد صفقات مؤكدة منشورة بعد. يفتح سوق الشتاء في يناير.'))
    + (moves.length ? `<h2>تغييرات الأندية في قوائم ESPN</h2><ol class="rows">${moves.map(t => `<li>${x.flag(t.nat)}<span class="who"><b><bdi>${x.esc(t.ar || t.name)}</bdi></b><small><bdi>${x.esc(t.from)}</bdi> ← <bdi>${x.esc(t.to)}</bdi></small></span><span class="end"><small>${x.DS.format(new Date(t.date))}</small></span></li>`).join('')}</ol>` : '');
}

// ---------- جماهير وشغف ----------
export const VOTE_CATS = [['travel', 'التنقل'], ['tifo', 'التيفو'], ['song', 'الأغنية']];
export function fansPage(arg, x) {
  const [sec = '', sub = ''] = String(arg || '').split('~');
  if (!sec) return head('جماهير وشغف', 'من المدرجات العربية والعالمية.') + tiles([['#/fans/vote', '🗳️', 'أحسن جمهور في الأسبوع', 'تنقل، تيفو، أغنية'], ['#/fans/songs', '🎵', 'مكتبة أغاني الفرق', 'أغانٍ وألبومات'], ['#/fans/travel', '🚌', 'تنقلات الجماهير'], ['#/fans/tifo', '🎉', 'التيفو والاحتفالات']]) + fanForm();
  if (sec === 'songs') {
    const club = CLUBS.flatMap(c => c[1]).find(c => c[0] === sub);
    if (club) return head(x.esc(club[0])) + (videos(x.S.videos[`song-${club[0]}`], club[1], club[0]) || x.none('لم تُضف فيديوهات هذا الفريق بعد.'));
    return head('مكتبة أغاني الفرق', 'اختر الفريق وشاهد داخل الموقع.') + CLUBS.map(([land, l]) => `<h2>${land}</h2><div class="chips">${l.map(c => `<a href="#/fans/songs~${encodeURIComponent(c[0])}">${c[0]}</a>`).join('')}</div>`).join('');
  }
  if (sec === 'vote') return x.voteHtml(VOTE_CATS.find(c => c[0] === sub)?.[0] || 'travel', head, tabs);
  const posts = [...x.S.passion, ...x.S.fans, ...x.S.wfans], travel = sec === 'travel';
  const re = /تنقل|رحلة|سفر/, list = posts.filter(n => (n.kind ? n.kind === 'travel' : re.test(`${n.title} ${n.text}`)) === travel);
  return head(travel ? 'تنقلات الجماهير' : 'التيفو والاحتفالات') + (list.length ? paged(list, 12, part => `<div class="shelf">${part.map(x.feature).join('')}</div>`) : x.none('لم تُنشر مواد هنا بعد.')) + fanForm();
}

// ---------- التكتيك ----------
export function tacticsPage(arg, x) {
  if (!arg) return head('تكتيك', 'دروس تكتيكية وأخبار التدريب.') + tiles([...TACTICS.map(([k, t]) => [`#/tactics/${k}`, '📋', t]), ['#/tactics/coaches', '🧑‍🏫', 'أخبار المدربين'], ['#/tactics/academies', '🏫', 'مدارس التدريب والأكاديميات']]);
  const t = TACTICS.find(t => t[0] === arg);
  if (t) return head(t[1]) + `<article class="lesson"><ul>${t[2].map(p => `<li>${p}</li>`).join('')}</ul></article>${videos(x.S.videos[`tactic-${t[0]}`])}${commentsBox(`tactic:${t[0]}`)}`;
  const academy = arg === 'academies', re = academy ? /أكاديمي|مدرسة التدريب|دبلوم|رخصة التدريب|دورة تدريبية/ : /مدرب|المدير الفني|الناخب الوطني/;
  const news = [...new Map([...x.S.tactics, ...x.S.all.filter(n => re.test(`${n.title} ${n.text}`))].filter(n => !academy || re.test(`${n.title} ${n.text}`)).map(n => [n.id, n])).values()].sort((a, b) => b.date.localeCompare(a.date));
  return head(academy ? 'مدارس التدريب والأكاديميات' : 'أخبار المدربين') + (academy ? `<article class="lesson"><p>يمر المدرب عادة برخص متدرجة يمنحها الاتحاد القاري عبر الاتحاد الوطني: C ثم B ثم A ثم Pro. اسأل اتحاد بلدك عن مواعيد الدورات وشروطها.</p></article>` : '')
    + (news.length ? x.feed(news) : x.none('لا توجد أخبار منشورة حالياً.'));
}

// ---------- أكاديمية التعلم ----------
export function learnPage(arg, x) {
  if (!arg) return head('أكاديمية تعلم كرة القدم', 'تدرج من الصغار إلى اليافعين، مع التسخينات ومواضيع متنوعة.') + tiles([...ACADEMY.map(([k, t, age], i) => [`#/learn/${k}`, ['🧒', '👦', '🧑'][i], t, age]), ['#/learn/warmup', '🔥', 'التسخينات', 'قبل التمرين وبعده'], ...TOPICS.map(([k, i, t]) => [`#/learn/${k}`, i, t]), ['#/learn/laws', '📖', 'قانون اللعبة', '17 مادة']])
    + (x.S.learn.length ? `<h2>موضوعات وفيديوهات جديدة</h2><div class="shelf">${x.S.learn.map(x.feature).join('')}</div>` : '');
  const sections = (list, numbered) => `<div class="lessons">${list.map(([t, steps, q], i) => `<section><h2>${numbered ? `<em>${i + 1}</em>` : ''}${t}</h2><ul>${steps.map(s => `<li>${s}</li>`).join('')}</ul>${videos(x.S.videos[`learn-${t}`]?.slice(0, 1))}</section>`).join('')}</div>`;
  if (arg === 'laws') return head('قانون اللعبة', 'مواد القانون السبع عشرة كما يصدرها مجلس IFAB.') + `<ol class="laws">${LAWS.map(l => `<li>${l}</li>`).join('')}</ol>${x.lessons}`;
  if (arg === 'warmup') return head('التسخينات', 'حصة من نحو 20 دقيقة تقلل خطر الإصابة.') + sections(WARMUP);
  const topic = TOPICS.find(t => t[0] === arg);
  if (topic) return head(topic[2]) + `<div class="lessons">${topic[3].map(([t, p]) => `<section><h2>${t}</h2><p>${p}</p></section>`).join('')}</div>${commentsBox(`learn:${arg}`)}`;
  const level = ACADEMY.find(a => a[0] === arg); if (!level) return learnPage('', x);
  return head(level[1], level[2]) + sections(level[3], true);
}

// ---------- ترفيه ----------
const POS = { G: 'حارس مرمى', D: 'مدافع', M: 'وسط', F: 'مهاجم' };
const shuffle = l => l.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
// بنك الأسئلة: الثابتة مع أسئلة تولد من قوائم اللاعبين، فتتجدد مع تحديث البيانات
export function bank(S, ar = v => v) {
  const players = [...S.players.map(p => ({ nat: 'ma', ...p })), ...S.arabs].filter(p => p.team && p.name);
  const clubs = [...new Set(players.map(p => ar(p.team)))], leagues = [...new Set(players.map(p => p.league).filter(Boolean))], lands = [...new Set(players.map(p => NAT[p.nat || 'ma']?.land))];
  const q = (text, right, pool) => { const opts = shuffle([right, ...shuffle(pool.filter(v => v !== right)).slice(0, 2)]); return [text, opts, opts.indexOf(right)]; };
  return [...FACTS, ...players.flatMap(p => { const n = p.ar || p.name; return [
    () => q(`في أي نادٍ يلعب ${n}؟`, ar(p.team), clubs), () => q(`لأي منتخب ينتمي ${n} بجنسيته الرياضية؟`, NAT[p.nat || 'ma']?.land, lands),
    ...(POS[p.pos] ? [() => q(`ما مركز ${n}؟`, POS[p.pos], Object.values(POS))] : []), ...(p.league ? [() => q(`في أي دوري يلعب ${n}؟`, p.league, leagues)] : [])]; })];
}
export function funPage(arg, x) {
  if (!arg) return head('تسلية وترفيه') + tiles([['#/fun/shootout', '🥅', 'ليلة الترجيح', 'سدد وتصدَّ، ضد الكمبيوتر أو صديقك'], ['#/fun/quiz', '🏆', 'بطل المحترفين', 'عشرون سؤالاً'], ['#/fun/jokes', '😄', 'نكت رياضية'], ['#/fun/penalty', '🎯', 'ضربات الجزاء'], ['#/fun/keeper', '🧤', 'تصديات الحارس']]);
  if (arg === 'jokes') return head('نكت رياضية', 'اضغط على البطاقة لترى الخاتمة.') + paged(JOKES, 10, (part, from) => `<div class="jokes">${part.map(([q, a], k) => { const i = from + k; return `<details data-id="joke-${i}" ${x.S.open.has(`joke-${i}`) ? 'open' : ''}><summary><span>${['😂', '🤣', '😅', '😆'][i % 4]}</span>${q}</summary><p>${a}</p></details>`; }).join('')}</div>`);
  // اللعبة الكاملة في مجلد penalty، وتُحمّل عند فتح صفحتها فقط
  if (/^shootout/.test(arg)) return head('ليلة الترجيح', 'ركلات ترجيح حقيقية: أنت المسدد وأنت الحارس.') + '<div id="shootout"><p class="empty">جارٍ تجهيز الملعب…</p></div>';
  if (arg === 'penalty') return head('ضربات الجزاء', 'اضغط على الزاوية التي تريد التسديد نحوها.') + gameHtml('pk');
  if (arg === 'keeper') return head('تصديات الحارس', 'بعد التسديدة اضغط بسرعة على مكان الكرة.') + gameHtml('gk');
  const S = x.S;
  if (!S.round) { const all = bank(S, x.teamAr); S.bankSize = all.length; S.round = shuffle(all).slice(0, 20).map(v => typeof v === 'function' ? v() : v); S.quiz = {}; S.at = 0; }
  const done = Object.keys(S.quiz).length, score = Object.entries(S.quiz).filter(([i, a]) => S.round[i][2] === a).length, i = S.at;
  const top = head('بطل المحترفين', `عشرون سؤالاً من بين ${S.bankSize}.`) + `<div class="progress"><i style="width:${done * 5}%"></i></div>`;
  if (i >= S.round.length) return top + `<div class="quizcard end"><span>${score >= 16 ? '🏆' : score >= 10 ? '🥈' : '⚽'}</span><strong>${score} من 20</strong><p>${score >= 16 ? 'أنت بطل المحترفين!' : score >= 10 ? 'أداء جيد، وتستطيع أكثر.' : 'حاول مرة أخرى.'}</p><button class="btn" data-again>أسئلة جديدة</button></div>`;
  const [t, opts, right] = S.round[i], picked = S.quiz[i];
  return top + `<div class="quizcard"><small>السؤال ${i + 1} من 20 · النقاط ${score}</small><h2>${x.esc(t)}</h2><div>${opts.map((o, k) => `<button data-q="${i}" data-a="${k}" ${picked != null ? 'disabled' : ''} class="${picked == null ? '' : k === right ? 'right' : picked === k ? 'wrong' : ''}">${x.esc(o)}</button>`).join('')}</div>
${picked == null ? '' : `<button class="btn" data-next>${i === 19 ? 'النتيجة' : 'السؤال التالي'}</button>`}</div>`;
}
