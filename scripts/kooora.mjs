// الدوريات العربية من صفحات كووورة العامة: الترتيب للمقارنة والتصحيح، والهدافون وصناع الأهداف، وتشكيلات وإحصائيات المباريات
// وقائع وأرقام فقط مع ذكر المصدر، وبعدد طلبات محدود. لا نأخذ صوراً ولا نصوصاً.
import { seasonOf } from './fixtures.mjs';
import { cups } from './cups.mjs';
export const COMP = { ma: 'الدوري-المغربي-الممتاز/1eruend45vd20g9hbrpiggs5u', eg: 'الدوري-المصري-الممتاز/8k1xcsyvxapl4jlsluh3eomre', dz: 'الرابطة-الجزائرية-الأولى/57nu0wygurzkp6fuy5hhrtaa2', tn: 'الرابطة-التونسية-المحترفة-الأولى/f4jc2cc5nq7flaoptpi5ua4k4',
  ly: 'الدوري-الليبي-الممتاز/83ib9ygyuj24tov28t0ihv2le', sd: 'السودان-1/2c01jrik7ggtta321pstz8tm4', sa: 'دوري-روشن-السعودي/ea0h6cf3bhl698hkxhpulh2zz', qa: 'دوري-نجوم-قطر/xaouuwuk8qyhv1libkeexwjh', ae: 'دوري-الخليج-العربي/f39uq10c8xhg5e6rwwcf6lhgc', kw: 'الدوري-الكويتي-الممتاز/3j81qr7yc4gdnakfwnxf95ovh',
  bh: 'الدوري-البحريني-الممتاز/82wo38rqeizxlfjjhfjy4rx7u', om: 'الدوري-العماني-عمانتل/1txej2dzohnydl21zc9pgx6hy', iq: 'دوري-نجوم-العراق/duuc1qczfnawwncru1ly6o66', jo: 'الدوري-الأردني/145hkd59i6foieuwr4mwi6wlq', sy: 'سوريا-1/6g4vcneo8yvvf0f9cy38o3hy2' };
const TOP = ['ma', 'eg', 'sa'], HOUR = 36e5, DAY = 24 * HOUR;
const pause = () => new Promise(r => setTimeout(r, 900));
async function page(path) {
  await pause();
  const r = await fetch(`https://www.kooora.com/${encodeURI(path)}`, { headers: { 'user-agent': 'MoroccanProsSite/1.0 (static football site)' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const m = (await r.text()).match(/__NEXT_DATA__[^>]*>([\s\S]*?)<\/script>/); if (!m) throw new Error('صفحة بلا بيانات');
  return JSON.parse(m[1]).props.pageProps.data || {};
}
const comp = (k, tab = '') => { const [n, id] = COMP[k].split('/'); return page(`كرة-القدم/مسابقة/${n}/${tab ? `${tab}/` : ''}${id}`); };

// موسم قديم عندهم (كسوريا والسودان) لا يُعرض على أنه الحالي
export function readTable(d, now) {
  const start = Date.parse(`${seasonOf(now).slice(0, 4)}-08-01`), tables = (d.standings?.tables || []).filter(t => t.rankings?.length && Date.parse(t.lastUpdatedAt) > start);
  if (!tables.length) return null;
  const rows = tables.flatMap((t, i) => t.rankings.map(r => ({ name: r.team.name, ar: r.team.name, p: r.played, w: r.win, d: r.draw, l: r.lose, gf: r.goalsFor, ga: r.goalsAgainst, gd: r.goalsDifference, pts: r.points, ...(tables.length > 1 && { g: 'أبجده'[i] }) })));
  if (!rows.every(r => r.name && r.p === r.w + r.d + r.l && r.gd === r.gf - r.ga)) return null;
  return { rows, asOf: tables.map(t => t.lastUpdatedAt).sort().pop() };
}
const people = l => (l || []).filter(x => x.player?.name && x.value > 0).map(x => ({ name: x.player.name, team: x.team?.name || '', goals: x.value }));
const sum = t => (t || []).reduce((s, r) => s + r.p, 0);

const fold = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const WEAK = new Set('نادي الرياضي رياضي النادي الاهلي الاتحاد اتحاد fc sc club al الشباب شباب'.split(' '));
const words = s => fold(s).split(' ').filter(w => w.length > 1).map(w => w.replace(/^ال(?=\p{L}{3})/u, ''));
const near = (a, b) => { const B = words(b); return words(a).reduce((s, w) => s + (B.some(x => x === w || (w.length > 4 && x.length > 4 && (x.startsWith(w.slice(0, 4)) || w.startsWith(x.slice(0, 4))))) ? (WEAK.has(w) || WEAK.has(`ال${w}`) ? .5 : 1) : 0), 0); };
// مباراة كووورة ← مباراتنا: نفس الموعد تقريباً، والفريقان معروفان
export function pairUp(k, x, events, nameOf) {
  const t = Date.parse(x.startDate), list = events.filter(e => e.slug === `tsdb.${k}` && Math.abs(Date.parse(e.date) - t) < 30 * HOUR)
    .map(e => { const s = (a, b) => near(nameOf(k, e.home.name), a) * near(nameOf(k, e.away.name), b); return { e, s: near(nameOf(k, e.home.name), x.teamA.name) + near(nameOf(k, e.away.name), x.teamB.name) + (Math.abs(Date.parse(e.date) - t) < 40 * 6e4 ? .6 : 0), both: s(x.teamA.name, x.teamB.name) > 0 }; })
    .sort((a, b) => b.s - a.s);
  const [a, b] = list; return a && (a.both ? a.s >= 1 : a.s >= 1.5) && a.s > (b?.s || 0) ? a.e : null;
}
const STATS = { POSSESSION: 'possessionPct', SHOT_TOTAL: 'totalShots', SHOT_ON_TARGET: 'shotsOnTarget', CORNER_TOTAL: 'wonCorners', CORNER_TAKEN: 'wonCorners', FOUL_TOTAL: 'foulsCommitted', FOUL_COMMITTED: 'foulsCommitted', YELLOW_CARD_TOTAL: 'yellowCards', RED_CARD_TOTAL: 'redCards', OFFSIDE_TOTAL: 'offsides', SAVE_TOTAL: 'saves', PASS_TOTAL: 'totalPasses', PASS_ACCURATE: 'accuratePasses', PASS_ACCURACY: 'passPct', TACKLE_TOTAL: 'totalTackles', INTERCEPTION_TOTAL: 'interceptions', CLEARANCE_TOTAL: 'totalClearance' };
export function readGame(d, now) {
  const m = d.match; if (!m) return null;
  const min = e => e.period?.minute != null ? `${e.period.minute}${e.period.extra ? `+${e.period.extra}` : ''}'` : '';
  const side = s => { const l = m.lineups?.[s]; if (!l?.lineup?.length) return null; const one = p => ({ n: p.person?.name || '', num: p.shirtNumber ?? '', pos: ({ GOALKEEPER: 'G', DEFENDER: 'D', MIDFIELDER: 'M', ATTACKER: 'F', FORWARD: 'F' })[p.position] || '', ...(p.isCaptain && { c: 1 }), ...((p.events || []).some(e => /Substitution/.test(e.__typename)) && { sub: min(p.events.find(e => /Substitution/.test(e.__typename))) }) });
    return { f: String(l.formation || '').split('').join('-'), coach: l.manager?.name || '', xi: l.lineup.map(one), subs: (l.substitutes || []).map(one) }; };
  const stats = {}; for (const g of Object.values(m.stats || {})) for (const s of Array.isArray(g) ? g : []) if (STATS[s.type] && s.teamA != null && s.teamB != null) stats[STATS[s.type]] ??= [s.teamA, s.teamB];
  const events = (m.keyEvents || []).filter(e => /Goal|Card/.test(e.__typename)).map(e => ({ s: e.side === 'TEAM_A' ? 'h' : 'a', k: /Card/.test(e.__typename) ? (/RED/.test(e.type) ? 'red' : 'yellow') : /OWN/.test(e.type || '') ? 'own' : 'goal', who: (e.scorer || e.player)?.name || '', min: min(e) })).filter(e => e.who);
  const home = side('teamA'), away = side('teamB');
  return { at: now.toISOString(), final: m.status === 'RESULT', confirmed: !!m.lineups?.confirmed, ...(home && away && { home, away }), ...(Object.keys(stats).length > 1 && { stats }), ...(events.length && { events }), src: 'كووورة' };
}

// كل ثلاث ساعات للترتيب، وكل تحديث للدوريات التي فيها مباراة قريبة أو جارية
export async function kooora({ arab, games, matches, old = [], meta, now, problems, nameOf }) {
  const full = !meta.koAt || +now - Date.parse(meta.koAt) > 3 * HOUR, hot = k => matches.some(m => m.slug === (k === 'sa' ? '' : `tsdb.${k}`) && Date.parse(m.date) - now < 1.3 * HOUR && now - Date.parse(m.date) < 4 * HOUR);
  const season = seasonOf(now).replace(/-\d\d(\d\d)$/, '–$1'), found = [], report = [];
  let fails = 0;
  const queue = Object.keys(COMP).filter(k => full || hot(k));
  const worker = async () => { for (let k; (k = queue.shift());) {
    if (fails > 4) return;
    try {
      if (full) {
        const t = readTable(await comp(k, 'جدول'), now), old = arab[k]?.season === season ? arab[k] : null;
        if (t && k !== 'sa') {
          const same = old?.table && sum(old.table) === sum(t.rows), gain = sum(t.rows) - sum(old?.table);
          if (!old?.table || gain > 0) { arab[k] = { ...arab[k], season, table: t.rows, source: 'كووورة', at: now.toISOString(), asOf: t.asOf }; report.push(`${k}+${gain || t.rows.length}`); }
          else if (same) Object.assign(arab[k], { asOf: t.asOf, checked: 'كووورة' });
        }
        if (TOP.includes(k)) {
          const top = (await comp(k, 'أفضل-اللاعبين')).topPlayers, s = people(top?.goals), a = people(top?.assists);
          if (s.length >= 3) arab[k] = { ...arab[k], scorers: s, assists: a, scorersSource: 'كووورة', scorersAt: t?.asOf || now.toISOString(), scorersSeason: season };
        }
      }
      if (k === 'sa' || !t0(arab[k], season)) continue; // السعودي من ESPN، والموسم القديم لا نأخذ مبارياته
      const d = await comp(k), g = await comp(k, 'مباريات');
      const l = [...(d.summaryMatches || []), ...(g.gamesets || []).flatMap(x => x.matches || [])].filter(x => x.id && x.teamA?.name && x.teamB?.name && Math.abs(Date.parse(x.startDate) - now) < 14 * DAY);
      for (const x of new Map(l.map(x => [x.id, x])).values()) found.push([k, x]);
    } catch (e) { fails++; problems.push(`kooora ${k}: ${e.message}`); }
  } };
  await Promise.all([worker(), worker(), worker()]);
  if (full && fails < 5) meta.koAt = now.toISOString();
  const nCups = await cups({ page, matches, old, meta, now, full, problems });
  // ربط المباريات بما عندنا، وإضافة الدوري الليبي الذي لا يوفره مصدر المباريات الأول
  for (const [k, x] of found) {
    const post = x.status === 'RESULT', has = x.score?.teamA != null && x.status !== 'FIXTURE', link = `${x.link?.slug || ''}/${x.id}`;
    let m = matches.find(m => m.id === `ko-${x.id}`) || pairUp(k, x, matches, nameOf);
    if (!m && k === 'ly' && Math.abs(Date.parse(x.startDate) - now) < 12 * DAY) {
      m = { id: `ko-${x.id}`, day: x.startDate.slice(0, 10).replace(/-/g, ''), slug: 'tsdb.ly', league: 'الدوري الليبي', date: `${x.startDate.slice(0, 19)}Z`, home: { id: x.teamA.id, name: x.teamA.name, logo: '', score: '' }, away: { id: x.teamB.id, name: x.teamB.name, logo: '', score: '' }, state: 'pre', status: '', clock: '', venue: x.venue?.name || '', national: false, players: [], goals: [] };
      matches.push(m);
    }
    if (!m) continue;
    m.ko = link;
    if (has && (post || m.state !== 'post')) { m.state = post ? 'post' : 'in'; m.clock = post ? 'انتهت' : x.period?.minute ? `${x.period.minute}'` : ''; m.home.score = String(x.score.teamA); m.away.score = String(x.score.teamB); }
  }
  // التفاصيل: قبل المباراة بساعة وأثناءها ومرة بعد نهايتها
  let n = 0; const line = matches.filter(m => m.ko).sort((a, b) => b.date.localeCompare(a.date));
  const reader = async () => { for (let m; (m = line.shift());) {
    const t = Date.parse(m.date), old = games[m.id];
    if (n >= 24 || fails > 4 || t - now > 1.3 * HOUR || now - t > 5 * DAY || old?.final || (old?.none && now - Date.parse(old.at) < 12 * HOUR)) continue;
    n++;
    try { const g = readGame(await page(`كرة-القدم/مباراة/${m.ko}`), now); if (g) games[m.id] = g.home || g.stats || g.events ? g : { at: now.toISOString(), none: 1, final: g.final }; } catch (e) { fails++; problems.push(`kooora match: ${e.message}`); }
  } };
  await Promise.all([reader(), reader(), reader()]);
  for (const [id, g] of Object.entries(games)) if (now - Date.parse(g.at) > 15 * DAY) delete games[id];
  matches.sort((a, b) => a.date.localeCompare(b.date));
  console.log(`كووورة: ${found.length} مباراة، ${nCups} في الكؤوس، ${n} تفاصيل، جداول محدّثة: ${report.join('، ') || 'لا شيء'}`);
}
const t0 = (a, season) => a?.season === season;
