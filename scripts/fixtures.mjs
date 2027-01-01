// ماتشات ونتائج الدوريات العربية من TheSportsDB جولة بجولة، ومنها يُحسب الترتيب
const B = 'https://www.thesportsdb.com/api/v1/json/123/';
export const AR_LEAGUES = {
  ma: [4520, 'البطولة المغربية'], eg: [4829, 'الدوري المصري'], dz: [4753, 'الدوري الجزائري'], tn: [4828, 'الدوري التونسي'], qa: [4663, 'دوري نجوم قطر'],
  ae: [4678, 'دوري المحترفين الإماراتي'], iq: [5056, 'دوري نجوم العراق'], jo: [5055, 'الدوري الأردني'], lb: [5243, 'الدوري اللبناني'], kw: [4823, 'الدوري الكويتي'],
  bh: [4826, 'الدوري البحريني'], ly: [5245, 'الدوري الليبي'], om: [5250, 'الدوري العماني'], sy: [5256, 'الدوري السوري'], sd: [5255, 'الدوري السوداني'], mr: [5247, 'الدوري الموريتاني'],
};
const HOUR = 36e5, DAY = 24 * HOUR;
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const seasonOf = now => { const y = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1; return `${y}-${y + 1}`; };
const done = e => /^(FT|AET|PEN|AP|Match Finished)$/i.test(e.st) || (e.hs !== null && e.st === '' && Date.parse(e.ts) < Date.now() - 3 * HOUR);
const off = e => /^(PST|CANC|ABD|SUSP|Postponed|Cancelled)/i.test(e.st);
const compact = e => ({
  id: e.idEvent, ts: `${e.strTimestamp || `${e.dateEvent}T${e.strTime || '00:00:00'}`}`.slice(0, 19) + 'Z', st: e.strStatus || '',
  h: e.strHomeTeam, a: e.strAwayTeam, hid: e.idHomeTeam, aid: e.idAwayTeam, hl: e.strHomeTeamBadge || '', al: e.strAwayTeamBadge || '',
  hs: e.intHomeScore === null || e.intHomeScore === '' ? null : +e.intHomeScore, as: e.intAwayScore === null || e.intAwayScore === '' ? null : +e.intAwayScore, v: e.strVenue || '',
});

// كم من الوقت يُنتظر قبل إعادة قراءة جولة
function stale(round, now) {
  const age = +now - Date.parse(round.at), open = round.events.filter(e => !done(e) && !off(e));
  if (!round.events.length) return age > 7 * DAY;
  if (open.some(e => Math.abs(Date.parse(e.ts) - now) < 6 * HOUR)) return age > 15 * 6e4;
  if (open.some(e => Date.parse(e.ts) - now < 4 * DAY && Date.parse(e.ts) - now > -15 * DAY)) return age > 6 * HOUR;
  return open.length ? age > 3 * DAY : age > 30 * DAY;
}

export async function updateRounds(cache, { now, budget, problems }) {
  const season = seasonOf(now);
  const jobs = [];
  for (const [key, [id]] of Object.entries(AR_LEAGUES)) {
    if (cache[key]?.season !== season) cache[key] = { season, rounds: {} };
    const rounds = cache[key].rounds;
    let n = 1;
    for (; rounds[n]?.events.length; n++) if (stale(rounds[n], now)) jobs.push({ key, id, n, order: 1 });
    if (n <= 46 && (!rounds[n] || stale(rounds[n], now))) jobs.push({ key, id, n, order: 2, more: true });
  }
  jobs.sort((a, b) => a.order - b.order || a.n - b.n);
  while (jobs.length && budget-- > 0) {
    const j = jobs.shift();
    await sleep(2300); // الحد المجاني 30 طلباً في الدقيقة
    try {
      const r = await fetch(`${B}eventsround.php?id=${j.id}&r=${j.n}&s=${season}`, { signal: AbortSignal.timeout(20000) });
      if (r.status === 429) { problems.push('thesportsdb: بلغنا الحد، نكمل في التحديث القادم'); break; }
      const events = ((await r.json()).events || []).map(compact);
      cache[j.key].rounds[j.n] = { at: now.toISOString(), events };
      if (j.more && events.length && j.n < 46) jobs.push({ ...j, n: j.n + 1 });
    } catch (e) { problems.push(`thesportsdb ${j.key} ${j.n}: ${e.message}`); }
  }
  return cache;
}

const all = c => Object.values(c?.rounds || {}).flatMap(r => r.events);
export function arabMatches(cache, now) {
  return Object.entries(AR_LEAGUES).flatMap(([key, [, league]]) => all(cache[key])
    .filter(e => Date.parse(e.ts) > now - 3 * DAY && Date.parse(e.ts) < +now + 14 * DAY && (done(e) || off(e) || Date.parse(e.ts) > now - 6 * HOUR))
    .map(e => {
      const post = done(e), live = !post && !off(e) && !/^(NS|)$/i.test(e.st);
      const side = (id, name, logo, score) => ({ id: `tsdb${id}`, name, logo, score: score === null ? '' : String(score) });
      return { id: `tsdb${e.id}`, day: e.ts.slice(0, 10).replace(/-/g, ''), slug: `tsdb.${key}`, league, date: e.ts, home: side(e.hid, e.h, e.hl, e.hs), away: side(e.aid, e.a, e.al, e.as),
        state: post ? 'post' : live ? 'in' : 'pre', status: off(e) ? 'STATUS_POSTPONED' : '', clock: post ? 'انتهت' : live ? e.st : '', venue: e.v, national: false, players: [], goals: [] };
    }));
}

export function table(events) {
  const t = {};
  const row = name => (t[name] ||= { name, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 });
  for (const e of events) {
    const h = row(e.h), a = row(e.a);
    if (!done(e) || e.hs === null || e.as === null) continue;
    for (const [me, f, g] of [[h, e.hs, e.as], [a, e.as, e.hs]]) {
      me.p++; me.gf += f; me.ga += g; me.gd += f - g;
      if (f > g) { me.w++; me.pts += 3; } else if (f === g) { me.d++; me.pts++; } else me.l++;
    }
  }
  return Object.values(t).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.name.localeCompare(b.name));
}

// يحل محل الجدول الموجود فقط إن كانت فيه مباريات ملعوبة أكثر
const played = t => t.reduce((s, r) => s + r.p, 0);
export function mergeTables(arab, cache, { now, ar }) {
  for (const key of Object.keys(AR_LEAGUES)) {
    const t = table(all(cache[key]));
    if (t.length < 6 || !played(t)) continue;
    const old = arab[key]?.season?.startsWith(cache[key].season.slice(0, 4)) ? arab[key].table || [] : [];
    if (played(t) <= played(old)) continue;
    for (const r of t) r.ar = ar(key, r.name);
    const [a, b] = cache[key].season.split('-');
    arab[key] = { ...arab[key], season: `${a}–${b.slice(2)}`, table: t, source: 'محسوب من نتائج TheSportsDB', at: now.toISOString() };
  }
  return arab;
}
