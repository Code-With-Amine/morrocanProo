// قواعد حقوق البث: يستعملها الموقع ومحرك الاكتشاف ولوحة الإدارة معاً، حتى يكون القرار واحداً في كل مكان
export const RIGHTS = {
  commercial: 'مرخص للتضمين التجاري',
  noncommercial: 'مرخص للتضمين غير التجاري فقط',
  external: 'يسمح بالمشاهدة الخارجية فقط',
  unverified: 'غير متحقق من حقوقه',
};
const DAY = 864e5, EMBEDS = ['commercial', 'noncommercial'];
export const videoId = u => (/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})(?![\w-])/.exec(String(u || '')) || /^([\w-]{11})$/.exec(String(u || '')) || [])[1] || '';
export const channelId = u => (/(UC[\w-]{22})(?![\w-])/.exec(String(u || '')) || [])[1] || '';
export const handle = u => (/@([\w.\-]{3,30})/.exec(String(u || '')) || [])[1] || '';
const https = u => /^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : '';
// تاريخ الانتهاء يشمل يومه كاملاً
const past = (d, now) => { if (!d) return false; const t = Date.parse(/^\d{4}-\d\d-\d\d$/.test(d) ? `${d}T23:59:59Z` : d); return Number.isNaN(t) || t < now; };
const codes = v => (Array.isArray(v) ? v : String(v || '').split(/[\s,،]+/)).map(c => c.trim().toLowerCase()).filter(c => /^[a-z]{2}$/.test(c));

// تعديلات الإدارة تسبق القيم الآلية، والخانة الفارغة تعني «دون تغيير»
export function override(list, rows, key = 'id') {
  const by = new Map(list.map(x => [x[key], x]));
  for (const r of rows || []) {
    if (!r?.[key]) continue;
    const set = Object.fromEntries(Object.entries(r).filter(([, v]) => v !== '' && v != null));
    by.set(r[key], { ...by.get(r[key]), ...set, hand: true });
  }
  return [...by.values()];
}

// إيقاف الإدارة لبث يشمل كل نسخ المباراة نفسها من المصدر نفسه، إلا نسخة قبلتها الإدارة بنفسها
export function stopMates(list) {
  const key = x => x.source && x.match ? `${x.source}|${x.match}` : '', off = new Set(list.filter(x => x.hand && x.status === 'off').map(key).filter(Boolean));
  return list.map(x => off.has(key(x)) && !x.hand ? { ...x, status: 'off' } : x);
}

// القرار: embed داخل الموقع، link زر إلى المصدر الرسمي، none لا يُعرض شيء
export function decide(stream, source, now = Date.now()) {
  const no = why => ({ mode: 'none', ads: false, why });
  if (!stream) return no('لا يوجد بث');
  if (stream.status === 'off' || source?.status === 'off') return no('أوقفته الإدارة');
  if (stream.status === 'pending') return no('بانتظار مراجعة الإدارة');
  if (stream.state === 'ended') return no('انتهى البث');
  const url = https(stream.url) || (stream.v ? `https://www.youtube.com/watch?v=${stream.v}` : https(source?.url));
  const link = why => url ? { mode: 'link', ads: false, url, why } : no(why);
  // ترخيص البث لا يتجاوز ترخيص مصدره إلا إذا حدّدته الإدارة بنفسها
  const rights = RIGHTS[stream.rights] ? stream.rights : RIGHTS[source?.rights] ? source.rights : 'unverified';
  if (!EMBEDS.includes(rights)) return link(RIGHTS[rights]);
  if (past(stream.until, now) || past(source?.until, now)) return link('انتهت مدة الترخيص');
  if (!/^[\w-]{11}$/.test(stream.v || '')) return link('المصدر لا يوفر مشغلاً قابلاً للتضمين');
  if (stream.embed === false || stream.embed === 'no') return link('صاحب البث لا يسمح بالتضمين');
  if (!stream.hand) {
    if (stream.embed !== true) return link('لم نتأكد من إذن التضمين');
    if (!(now - Date.parse(stream.checked) < DAY)) return link('التحقق من الحقوق قديم');
  }
  return { mode: 'embed', ads: rights === 'commercial', rights, url, why: RIGHTS[rights] };
}

// القيود الجغرافية كما يعلنها صاحب البث
export function regions(stream, source) {
  const allow = codes(stream?.allow?.length ? stream.allow : stream?.regions || source?.regions), block = codes(stream?.block);
  return { allow, block, blocked: cc => !!cc && ((allow.length > 0 && !allow.includes(cc)) || block.includes(cc)) };
}

// المباراة والقنوات المفتوحة: أول قناة رسمية مجانية لكل مصدر
export function freeTv(match, sources) {
  return sources.filter(s => s.kind === 'tv' && s.status !== 'off' && s.ok !== false && (match.tv || []).some(c => new RegExp(s.match, 'i').test(c)));
}
