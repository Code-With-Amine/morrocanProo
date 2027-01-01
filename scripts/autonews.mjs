// كاتب الأخبار الآلي: يصوغ أخباراً من نتائج المباريات وحدها (دون مفتاح ولا خدمة خارجية، ودون نقل من الصحف)
import { LEAGUE_NEWS } from '../site/sections.js';
import { LGS } from '../site/hub.js';
import { NAT } from '../site/nats.js';

const DATE = new Intl.DateTimeFormat('ar-MA-u-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'long' });
const dayText = d => DATE.format(new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T12:00Z`));
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const src = [{ name: 'ESPN' }];
const points = n => n === 1 ? 'نقطة واحدة' : n === 2 ? 'نقطتين' : n <= 10 ? `${n} نقاط` : `${n} نقطة`;
const goalsWord = n => n === 2 ? 'ثنائية' : n === 3 ? 'ثلاثية' : n > 3 ? `${n} أهداف` : '';
const join = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join('، ')} و${l[l.length - 1]}`;
// «فاز فلان على فلان بنتيجة 2-0» بصيغ تتغير حسب الفارق
function sentence(h, a) {
  const [w, l] = +h.score >= +a.score ? [h, a] : [a, h], gap = w.score - l.score, s = `${w.score}-${l.score}`;
  if (!gap) return +w.score ? `تعادل ${h.name} و${a.name} بنتيجة ${s}` : `انتهت مباراة ${h.name} و${a.name} دون أهداف`;
  if (gap >= 3) return `اكتسح ${w.name} منافسه ${l.name} بنتيجة ${s}`;
  return `${w === a ? 'عاد' : 'فاز'} ${w.name} ${w === a ? `بالفوز من ملعب ${l.name}` : `على ${l.name}`} بنتيجة ${s}`;
}
const title = (h, a) => {
  const [w, l] = +h.score >= +a.score ? [h, a] : [a, h];
  return +w.score === +l.score ? `${h.name} و${a.name} يتعادلان ${w.score}-${l.score}` : `${w.name} يتغلب على ${l.name} ${w.score}-${l.score}`;
};

// أهداف المحترفين المغاربة ثم حصيلة يومية لنتائج فرقهم
function moroccan(matches) {
  const out = [], days = {};
  // المؤجلة والملغاة تأتي بنتيجة 0-0، وليست نتيجة
  for (const m of matches.filter(m => m.state === 'post' && !/POSTPONED|CANCEL|ABANDON/.test(m.status || ''))) {
    (days[m.day] ||= []).push(m);
    const by = {};
    for (const g of m.goals) (by[g.name] ||= []).push(g);
    for (const [name, l] of Object.entries(by)) {
      const team = m.home.id === l[0].team ? m.home : m.away, other = team === m.home ? m.away : m.home, who = l[0].ar || name;
      const diff = team.score - other.score, nat = m.players.find(p => p.id === l[0].id)?.nat || 'ma';
      out.push({ id: `a-g-${m.id}-${l[0].id}`, section: nat === 'ma' ? 'ma' : 'pros', nat, cat: 'match', player: name, playerAr: who, date: m.date, logo: team.logo,
        title: `${who} ${goalsWord(l.length) ? `يوقع على ${goalsWord(l.length)}` : 'يسجل'} ${diff > 0 ? `في فوز ${team.name}` : diff < 0 ? `رغم خسارة ${team.name}` : `في تعادل ${team.name}`} أمام ${other.name}`,
        text: `سجل المحترف ${NAT[nat].one} ${who} ${l.length === 1 ? 'هدفاً' : l.length === 2 ? 'هدفين' : `${l.length} أهداف`} في ${l.length === 1 ? 'الدقيقة' : l.length === 2 ? 'الدقيقتين' : 'الدقائق'} ${join(l.map(g => g.min.replace("'", '')))} مع ${team.name} أمام ${other.name}، يوم ${dayText(m.day)} ضمن ${m.league}.\n\n${sentence(m.home, m.away)}.` });
    }
  }
  for (const [day, all] of Object.entries(days)) {
    const l = all.map(m => ({ ...m, players: m.players.filter(p => !p.nat || p.nat === 'ma'), goals: m.goals }));
    const lines = l.filter(m => !m.national && m.players.length).map(m => {
      const squads = [m.home, m.away].map(t => { const p = m.players.filter(p => p.team === t.id).map(p => p.ar || p.name); return p.length ? `ضمن قائمة ${t.name}: ${join(p)}` : ''; }).filter(Boolean);
      return `${m.league}: ${sentence(m.home, m.away)} (${squads.join('؛ ')}).`;
    });
    if (lines.length) out.push({ id: `a-day-${day}`, section: 'ma', cat: 'match', date: l[l.length - 1].date, logo: '', cands: l.flatMap(m => m.players.map(p => p.name)),
      title: `حصيلة ${dayText(day)}: نتائج فرق المحترفين المغاربة (${lines.length} ${lines.length > 2 && lines.length < 11 ? 'مباريات' : 'مباراة'})`, text: lines.join('\n\n') });
  }
  return out;
}

async function leagues({ get, api, now }) {
  const out = [], days = Array.from({ length: 12 }, (_, i) => ymd(new Date(+now - i * 864e5)));
  for (const [key, label, slug] of LEAGUE_NEWS.filter(l => l[2])) {
    let table = null, rounds = 0;
    const standings = () => get(`${api.replace('/site/v2/', '/v2/')}/${slug}/standings`).then(s => (s.children?.[0]?.standings.entries || []).map(e => ({ name: e.team.displayName, logo: e.team.logos?.[0]?.href || '', rank: +e.stats.find(x => x.name === 'rank')?.value, pts: +e.stats.find(x => x.name === 'points')?.value, p: +e.stats.find(x => x.name === 'gamesPlayed')?.value, gf: +e.stats.find(x => x.name === 'pointsFor')?.value })).sort((a, b) => a.rank - b.rank)).catch(() => []);
    table = await standings();
    if (table.length > 3 && table[0].p) {
      const [a, b, c] = table, best = [...table].sort((x, y) => y.gf - x.gf)[0];
      out.push({ id: `a-tbl-${key}`, section: 'league', league: key, cat: 'general', date: now.toISOString(), logo: a.logo, title: `${a.name} في صدارة ${label} برصيد ${points(a.pts)}`,
        text: `يتصدر ${a.name} ترتيب ${label} برصيد ${points(a.pts)} من ${a.p} مباراة، متقدماً على ${b.name} صاحب المركز الثاني بـ${points(b.pts)}، ثم ${c.name} ثالثاً بـ${points(c.pts)}.\n\nويملك ${best.name} أقوى خط هجوم حتى الآن برصيد ${best.gf} هدفاً.` });
    }
    for (const day of days) {
      if (rounds >= 2) break;
      const j = await get(`${api}/${slug}/scoreboard?dates=${day}`);
      const games = (j.events || []).map(e => {
        const c = e.competitions[0], side = s => c.competitors.find(x => x.homeAway === s);
        const t = x => ({ id: String(x.team.id), name: x.team.displayName, logo: x.team.logo || '', score: +x.score });
        return { date: e.date, done: e.status.type.completed, h: t(side('home')), a: t(side('away')),
          goals: (c.details || []).filter(d => d.scoringPlay && d.athletesInvolved?.[0]).map(d => ({ name: d.athletesInvolved[0].displayName, team: String(d.team?.id), own: !!d.ownGoal, min: (d.clock?.displayValue || '').replace("'", '') })) };
      }).filter(g => g.done);
      if (!games.length) continue;
      rounds++;
      if (table === null) table = await get(`${api.replace('/site/v2/', '/v2/')}/${slug}/standings`).then(s => (s.children?.[0]?.standings.entries || []).map(e => ({ name: e.team.displayName, rank: +e.stats.find(x => x.name === 'rank')?.value, pts: +e.stats.find(x => x.name === 'points')?.value })).sort((a, b) => a.rank - b.rank)).catch(() => []);
      const scorers = {};
      for (const g of games) for (const x of g.goals) if (!x.own) (scorers[x.name] ||= { n: 0, team: [g.h, g.a].find(t => t.id === x.team) }).n++;
      const [star, info] = Object.entries(scorers).sort((a, b) => b[1].n - a[1].n)[0] || [];
      const big = [...games].sort((a, b) => Math.abs(b.h.score - b.a.score) - Math.abs(a.h.score - a.a.score) || b.h.score + b.a.score - a.h.score - a.a.score)[0];
      const paras = games.map(g => `${sentence(g.h, g.a)}${g.goals.length ? `. الأهداف: ${g.goals.map(x => `${x.name}${x.own ? ' (بالخطأ في مرماه)' : ''} ${x.min}`).join('، ')}` : ''}.`);
      if (table.length > 1) paras.push(`ترتيب الصدارة حالياً: ${table[0].name} في المركز الأول بـ${points(table[0].pts)}، يليه ${table[1].name} بـ${points(table[1].pts)}.`);
      out.push({ id: `a-${key}-${day}`, section: 'league', league: key, cat: 'match', date: games.map(g => g.date).sort().pop(), logo: (+big.h.score >= +big.a.score ? big.h : big.a).logo,
        star: info?.n > 1 ? star : null, cands: Object.keys(scorers), title: info?.n > 1 ? `${star} يتألق ب${goalsWord(info.n)}، و${title(big.h, big.a)}` : `${label}: ${title(big.h, big.a)}`, text: paras.join('\n\n') });
    }
  }
  return out;
}

// صدارة الدوريات العربية من جداول الترتيب
function arabTables(arab, now) {
  return Object.entries(arab).filter(([, d]) => d.table?.length > 2 && d.table[0].p).map(([key, d]) => {
    const [a, b, c] = d.table, n = t => t.ar || t.name, s = d.scorers?.[0];
    return { id: `a-tbl-${key}`, section: 'league', league: key, cat: 'general', date: d.at || now.toISOString(), logo: d.badge || '',
      title: `${n(a)} يتصدر ${LGS[key][0]} برصيد ${points(a.pts)}`,
      text: [`يتصدر ${n(a)} ترتيب ${LGS[key][0]} برصيد ${points(a.pts)} من ${a.p} مباراة (${a.w} انتصارات، ${a.d} تعادلات، ${a.l} هزائم).`,
        `ويأتي ${n(b)} ثانياً بـ${points(b.pts)}، ثم ${n(c)} ثالثاً بـ${points(c.pts)}.`, s ? `ويتصدر ${s.name} (${s.team}) لائحة الهدافين برصيد ${s.goals} أهداف.` : ''].filter(Boolean).join('\n\n') };
  });
}

const NATIONAL = { eng: ['ENG', 'إنجلترا'], esp: ['ESP', 'إسبانيا'], ita: ['ITA', 'إيطاليا'], ger: ['GER', 'ألمانيا'], fra: ['FRA', 'فرنسا'], ned: ['NED', 'هولندا'], bel: ['BEL', 'بلجيكا'], por: ['POR', 'البرتغال'], tur: ['TUR', 'تركيا'],
  ma: ['MAR', 'المغرب'], eg: ['EGY', 'مصر'], sa: ['KSA', 'السعودية'], qa: ['QAT', 'قطر'], ae: ['UAE', 'الإمارات'], tn: ['TUN', 'تونس'], dz: ['ALG', 'الجزائر'], iq: ['IRQ', 'العراق'], jo: ['JOR', 'الأردن'], ly: ['LBY', 'ليبيا'], sd: ['SDN', 'السودان'], ye: ['YEM', 'اليمن'], sy: ['SYR', 'سوريا'], lb: ['LBN', 'لبنان'], ps: ['PLE', 'فلسطين'], kw: ['KUW', 'الكويت'], bh: ['BHR', 'البحرين'], om: ['OMA', 'عمان'], mr: ['MTN', 'موريتانيا'] };
async function nationalNews(get, now, old, problems) {
  try {
    const list = (await get('https://api.fifa.com/api/v3/fifarankings/rankings/live?gender=1&sportType=0')).Results || [];
    return Object.entries(NATIONAL).flatMap(([key, [code, land]]) => {
      const x = list.find(r => r.IdCountry === code); if (!x) return [];
      const move = x.PrevRank - x.Rank, pts = Math.round(x.DecimalTotalPoints ?? x.TotalPoints);
      const title = `منتخب ${land} في المركز ${x.Rank} عالمياً في ترتيب الفيفا`;
      const prev = old.find(n => n.id === `a-nat-${key}`);
      return [{ id: `a-nat-${key}`, section: 'league', league: key, team: true, cat: 'general', auto: true, date: prev?.title === title ? prev.date : now.toISOString(), title,
        text: `يحتل منتخب ${land} المركز ${x.Rank} في الترتيب العالمي للرجال برصيد ${pts} نقطة${move > 0 ? `، متقدماً ${move} مراكز` : move < 0 ? `، متراجعاً ${-move} مراكز` : '، دون تغيير في المركز'}.`, sources: [{ name: 'فيفا' }] }];
    });
  } catch (e) { problems.push(`fifa: ${e.message}`); return old.filter(n => n.team && n.auto); }
}
export async function autoNews({ get, api, now, matches, arab, old, problems }) {
  const fresh = [...moroccan(matches), ...arabTables(arab, now)];
  try { fresh.push(...await leagues({ get, api, now })); } catch (e) { problems.push(`autonews: ${e.message}`); }
  const all = new Map(old.filter(a => a.auto && +now - new Date(a.date) < 21 * 864e5).map(a => [a.id, a]));
  for (const n of fresh) {
    const prev = all.get(n.id), table = n.id.startsWith('a-tbl-'); // لا يتجدد تاريخ خبر الصدارة إلا إذا تغير
    all.set(n.id, { ...prev, ...n, date: table && prev?.title === n.title ? prev.date : n.date, auto: true, sources: n.id.startsWith('a-tbl-') && !n.logo.includes('espncdn') ? [{ name: 'ويكيبيديا' }] : src });
  }
  return [...[...all.values()], ...await nationalNews(get, now, old, problems)];
}
