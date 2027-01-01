// إحصائيات المباريات المنتهية، من المصدر الذي ينشرها: ESPN للدوريات العالمية وكووورة للعربية. لا رقم بلا مصدر.
const KEYS = ['possessionPct', 'totalShots', 'shotsOnTarget', 'blockedShots', 'wonCorners', 'totalPasses', 'accuratePasses', 'passPct', 'totalCrosses', 'totalLongBalls', 'totalTackles', 'interceptions', 'totalClearance', 'saves', 'foulsCommitted', 'offsides', 'yellowCards', 'redCards'];
const arab = m => /^(tsdb|ko-)/.test(m.id);
export function espnStats(j) {
  const box = w => j.boxscore?.teams?.find(t => t.homeAway === w)?.statistics || [];
  const val = (w, k) => { const v = box(w).find(s => s.name === k)?.displayValue; return k === 'passPct' && v != null && +v <= 1 ? String(Math.round(v * 100)) : v; };
  const s = {}; for (const k of KEYS) { const h = val('home', k), a = val('away', k); if (h != null && a != null) s[k] = [h, a]; }
  return Object.keys(s).length > 2 ? s : null;
}
export async function matchStats({ old, matches, games, now, problems }) {
  const out = {};
  const done = matches.filter(m => m.state === 'post');
  for (const m of done) {
    if (arab(m)) { const g = games[m.id]; if (g?.stats) out[m.id] = { s: g.stats, src: g.src }; }
    else if (old[m.id]) out[m.id] = old[m.id];
  }
  // ESPN: مرة لكل مباراة. من لم تُنشر أرقامه نعيد سؤاله بعد ست ساعات، وعلى الأكثر ثلاثين طلباً في التحديث
  const due = done.filter(m => !arab(m) && !out[m.id]?.s && (!out[m.id] || (now - Date.parse(out[m.id].at) > 6 * 36e5 && now - Date.parse(m.date) < 3 * 864e5))).slice(0, 30);
  let fails = 0;
  const reader = async () => { for (let m; (m = due.shift());) {
    if (fails > 3) return;
    try {
      const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${m.slug || 'all'}/summary?event=${m.id}`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const s = espnStats(await r.json()); out[m.id] = { ...(s && { s }), src: 'ESPN', at: now.toISOString() };
    } catch (e) { fails++; problems.push(`إحصائيات ${m.id}: ${e.message}`); }
  } };
  await Promise.all([reader(), reader(), reader()]);
  return out;
}
