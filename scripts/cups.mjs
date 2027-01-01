// كؤوس الدول العربية وسوبرها، وهي غير موجودة في مصدر المباريات الأول. من صفحات كووورة العامة: وقائع وقنوات فقط
const HOUR = 36e5, DAY = 24 * HOUR;
const CC = { EGY: 'eg', MAR: 'ma', ALG: 'dz', TUN: 'tn', KSA: 'sa', QAT: 'qa', UAE: 'ae', KUW: 'kw', BHR: 'bh', OMA: 'om', IRQ: 'iq', JOR: 'jo', SYR: 'sy', LBN: 'lb', LBY: 'ly', SDN: 'sd', MTN: 'mr', YEM: 'ye', PLE: 'ps', SOM: 'so', DJI: 'dj', COM: 'km' };
const CUP = /كأس|كاس|السوبر/;
// كأس مصر معروفة مسبقاً، والبقية تُضاف حين تظهر في صفحة مباريات اليوم
const SEED = { '4x4vwsyz29sfgvvy1qt0l7sxm': { name: 'كأس مصر', cc: 'eg' } };
const inESPN = name => /خادم الحرمين/.test(name);

const slugOf = name => name.trim().replace(/\s+/g, '-');
const toEvent = (x, cup) => {
  const post = x.status === 'RESULT', has = x.score?.teamA != null && x.status !== 'FIXTURE';
  const side = (t, s) => ({ id: t.id, name: t.name, logo: '', score: has ? String(s) : '' });
  const tv = (x.tvChannels || []).map(c => c.name).filter(Boolean);
  return { id: `ko-${x.id}`, day: x.startDate.slice(0, 10).replace(/-/g, ''), slug: `ko.${cup.cc}`, league: cup.name, date: `${x.startDate.slice(0, 19)}Z`,
    home: side(x.teamA, x.score?.teamA), away: side(x.teamB, x.score?.teamB), state: post ? 'post' : has ? 'in' : 'pre', status: '',
    clock: post ? 'انتهت' : has && x.period?.minute ? `${x.period.minute}'` : '', venue: x.venue?.name || '', national: false, players: [], goals: [],
    ko: `${x.link?.slug || ''}/${x.id}`, ...(tv.length && { tv }) };
};

// page(path) ترجع بيانات صفحة كووورة
export async function cups({ page, matches, old, meta, now, full, problems }) {
  const known = { ...SEED, ...meta.cups }, found = new Map();
  const add = (x, cup) => { if (x.id && x.teamA?.name && x.teamB?.name && x.startDate && Math.abs(Date.parse(x.startDate) - now) < 14 * DAY) found.set(`ko-${x.id}`, toEvent(x, cup)); };
  try {
    const today = [];
    for (const g of Object.values(await page('كرة-القدم/مباريات-اليوم'))) {
      const c = g.competition, cc = CC[c?.area?.code];
      if (!cc || !CUP.test(c.name) || inESPN(c.name)) continue;
      known[c.id] = { name: c.name, cc };
      today.push([g.matches || [], known[c.id]]);
    }
    if (full) for (const [id, cup] of Object.entries(known)) {
      try { for (const s of (await page(`كرة-القدم/مسابقة/${slugOf(cup.name)}/مباريات/${id}`)).gamesets || []) for (const x of s.matches || []) add(x, cup); }
      catch (e) { problems.push(`kooora ${cup.name}: ${e.message}`); }
    }
    for (const [l, cup] of today) for (const x of l) add(x, cup); // صفحة اليوم أحدث فتغلب
    meta.cups = known;
  } catch (e) { problems.push(`kooora cups: ${e.message}`); }
  // ما لم يُقرأ هذه المرة نحتفظ به من المرة السابقة
  for (const e of old) if (e.slug?.startsWith('ko.') && !found.has(e.id) && Math.abs(Date.parse(e.date) - now) < 14 * DAY) found.set(e.id, e);
  for (const e of found.values()) {
    const was = old.find(o => o.id === e.id);
    if (!e.tv && was?.tv) e.tv = was.tv;
    const i = matches.findIndex(m => m.id === e.id);
    if (i < 0) matches.push(e); else matches[i] = e;
  }
  return found.size;
}
