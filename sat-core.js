// SAT GUIDE: قواعد مشتركة بين الصفحات ولوحة الإدارة
export const satSlug = n => String(n || '').toLowerCase().replace(/\+/g, ' plus ').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\u0621-\u064a]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const host = u => { try { return new URL(u).hostname.replace(/^(www|en)\./, ''); } catch { return ''; } };
export const FRESH_DAYS = 90;
// لا يُعرض التردد «مؤكداً» إلا بمصدرين مختلفين وتاريخ تحقق حديث
export function feedState(f, now = Date.now()) {
  if (f.status === 'archived') return 'archived';
  const hosts = new Set((f.sources || []).map(host).filter(Boolean)), at = Date.parse(f.checked || '');
  if (f.status !== 'confirmed' || hosts.size < 2 || !at) return 'pending';
  return now - at > FRESH_DAYS * 864e5 ? 'old' : 'confirmed';
}
export const STATE_AR = { confirmed: 'مؤكد من مصدرين', pending: 'مصدر غير مكتمل: بانتظار التحقق', old: 'يحتاج إعادة تحقق', archived: 'متوقف (أرشيف)' };
// بلد القناة كما يظهر في آخر اسمها عند مصدر المباريات
const SUFFIX = [['MENA', 'الشرق الأوسط وشمال أفريقيا'], ['KSA', 'السعودية'], ['España|Espana|Catalunya|Canaria', 'إسبانيا'], ['France|FRANCE', 'فرنسا'], ['Italia', 'إيطاليا'], ['Deutsch|Deutschland|DE', 'ألمانيا'], ['Österreich|Austria', 'النمسا'], ['Schweiz', 'سويسرا'], ['UK|GB|Great Britain|Scotland|Alba', 'بريطانيا'], ['Ireland', 'أيرلندا'], ['Portugal', 'البرتغال'], ['Nederland', 'هولندا'], ['Belgium', 'بلجيكا'], ['Norge', 'النرويج'], ['Sverige', 'السويد'], ['Danmark|Dansk', 'الدنمارك'], ['Suomi', 'فنلندا'], ['Ísland', 'آيسلندا'], ['Türkiye', 'تركيا'], ['Polska', 'بولندا'], ['Romania|RO', 'رومانيا'], ['Hellas', 'اليونان'], ['USA', 'الولايات المتحدة'], ['Canada', 'كندا'], ['Australia', 'أستراليا'], ['NZ', 'نيوزيلندا'], ['Japan', 'اليابان'], ['Brazil', 'البرازيل'], ['Israel', 'إسرائيل'], ['Hrvatska', 'كرواتيا'], ['Srbija', 'صربيا'], ['BiH', 'البوسنة'], ['Slovenija', 'سلوفينيا'], ['Slovakia', 'سلوفاكيا'], ['Czech|Cesko|Czechia', 'التشيك'], ['Hungary', 'المجر'], ['Bulgaria', 'بلغاريا'], ['Albania', 'ألبانيا'], ['Azerbaijan', 'أذربيجان'], ['Georgia', 'جورجيا'], ['Armenia', 'أرمينيا'], ['Ukraine', 'أوكرانيا'], ['Mongolia', 'منغوليا'], ['Malta', 'مالطا'], ['Malaysia', 'ماليزيا'], ['Africa', 'أفريقيا']]
  .map(([r, ar]) => [new RegExp(`(^|\\s)(${r})(\\s|$)`), ar]);
export const countryOf = n => SUFFIX.find(([r]) => r.test(n))?.[1] || '';
export const isStream = n => /\b(connect|player|online|website|iplayer|ott|streaming|go|app)\b|youtube|onefootball|\+$|paramount|peacock|viaplay$|voyo/i.test(n);
// قنوات الدليل + كل ناقل يظهر في جدول المباريات، مع تعديلات الإدارة
export function directory(base, edits, matches) {
  const byId = new Map(), alias = new Map();
  const put = c => { byId.set(c.id, c); for (const n of [c.name, ...(c.names || [])]) alias.set(satSlug(n), c.id); };
  for (const c of base.channels) put({ ...c, curated: true, feeds: [] });
  // قنوات ظهرت في صفحات الترددات ولم تكن في القائمة
  for (const c of base.extra || []) { const old = byId.get(c.id); if (old) old.group ||= c.group; else put({ ...c, curated: true, feeds: [] }); }
  for (const e of edits.channels || []) {
    const old = byId.get(e.id), next = { ...(old || { id: e.id, feeds: [] }), curated: true };
    for (const [k, v] of Object.entries(e)) if (v !== '' && v != null && !(Array.isArray(v) && !v.length)) next[k] = v;
    if (next.name) put(next);
  }
  for (const m of matches) for (const raw of m.tv || []) {
    if (/postponed/i.test(raw)) continue;
    let id = alias.get(satSlug(raw));
    if (!id) { put({ id: satSlug(raw), name: raw, country: countryOf(raw), type: isStream(raw) ? 'stream' : '', feeds: [] }); id = satSlug(raw); }
    const c = byId.get(id); (c.matches ||= []).push(m);
  }
  const feeds = new Map((base.feeds || []).map(f => [f.id, f]));
  for (const f of edits.feeds || []) feeds.set(f.id, f);
  for (const f of feeds.values()) byId.get(alias.get(satSlug(f.channel)) || f.channel)?.feeds.push({ ...f, state: feedState(f) });
  // بث القناة مفتوح أو مشفر بحسب تردداتها
  for (const c of byId.values()) { const e = new Set(c.feeds.filter(f => f.state !== 'archived').map(f => f.enc).filter(Boolean)); if (e.size) c.enc = e.size > 1 ? 'mixed' : [...e][0]; }
  for (const c of byId.values()) c.leagues = [...new Set([...(c.leagues || []), ...(c.matches || []).map(m => m.league)])];
  return { list: [...byId.values()].filter(c => !c.hidden), find: x => byId.get(x) || byId.get(alias.get(x)) };
}
