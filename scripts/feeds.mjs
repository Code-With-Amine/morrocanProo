// أخبار كرة القدم من خلاصات RSS لمواقع عربية: العنوان والملخص الذي ينشره المصدر في خلاصته كاملاً، مع رابطه.
// لا نأخذ content:encoded لأنه نص المقال كله، وهو ملك ناشره
import { createHash } from 'node:crypto';
// [المصدر، الرابط، بلد المصدر، عام (ليس رياضياً فقط)، فرق التوقيت لمواعيد بلا منطقة]
export const FEEDS = [
  ['هسبورت', 'https://www.hesport.com/feed', 'ma'], ['هسبريس رياضة', 'https://www.hespress.com/sport/feed', 'ma'],
  ['الشروق الرياضي', 'https://www.echoroukonline.com/sport/feed', 'dz'],
  ['موزاييك', 'https://www.mosaiquefm.net/ar/rss', 'tn', true], ['باب نات', 'https://www.babnet.net/feed.php', 'tn', true],
  ['مصراوي', 'https://www.masrawy.com/rss/feed/577/', 'eg', false, '+02:00'],
  ['الرياضية', 'https://arriyadiyah.com/rss', 'sa', false, '+03:00'],
  ['الشرق', 'https://al-sharq.com/rss/latestNews', 'qa', true],
  ['ليبيا الأحرار', 'https://libyaalahrar.tv/category/sport/feed/', 'ly'],
  ['كووورة', 'https://feeds.footballco.com/kooora/feed/6p5bsxot7te8yick', ''],
  ['سكاي نيوز عربية', 'https://www.skynewsarabia.com/rss/sport.xml', ''], ['فرانس 24', 'https://www.france24.com/ar/رياضة/rss', ''],
];
const unent = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&hellip;/g, '…').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/&amp;/g, '&');
const strip = s => unent(unent(s)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const OTHER = /كرة السلة|كرة اليد|الكرة الطائرة|التنس|السباحة|ألعاب القوى|الماراثون|الدراج|رالي|الملاكمة|الجيدو|الجودو|الكاراتيه|التايكواندو|الغولف|الفروسية|فورمولا|المصارعة|الشطرنج|رفع الأثقال|كرة المضرب|الجمباز|بادل|مضرب|موسيتي|ديوكوفيتش|الخيل|الجواد|الهجن|NBA|UFC/;
const FOOT = /كرة القدم|مباراة|الدوري|دوري|البطولة|كأس|المنتخب|(?<!است)هدف|مدرب|اللاعب|المهاجم|المدافع|الحارس|الميركاتو|صفقة|الأهلي|الزمالك|الهلال|النصر|الرجاء|الوداد|ريال|برشلونة|ليفربول|مانشستر|ميلان|يوفنتوس|باريس|بايرن|الفيفا|الكاف|مونديال/;
// في المواقع العامة نطلب دليلاً صريحاً على أن الخبر كروي
const SURE = /كرة القدم|المنتخب الوطني|منتخب .{2,15} لكرة|الدوري|الرابطة المحترفة|البطولة الاحترافية|الترجي|النجم الساحلي|النادي الإفريقي|النادي الصفاقسي|مونديال|كأس (العالم|أمم|السوبر|الملك|الأمير)|دوري أبطال/;
export const COUNTRY = {
  ma: /المغرب(?! العربي)|المغربي|أسود الأطلس|لبؤات الأطلس|الوداد الرياضي|الرجاء|نهضة بركان|الجيش الملكي|حسنية أكادير|المغرب (الفاسي|التطواني)|حكيمي|أمرابط|النصيري|مزراوي|بونو|الصيباري|الزلزولي|بوعدي/,
  dz: /الجزائر|الجزائري|محاربي الصحراء|الخضر|شبيبة القبائل|مولودية|وفاق سطيف|شباب بلوزداد|محرز|بن ناصر|عوار|غويري|مازة/,
  tn: /تونس|التونسي|نسور قرطاج|الترجي|النجم الساحلي|النادي الإفريقي|الصفاقسي/,
  eg: /مصر(?!ف)|المصري|الفراعنة|الزمالك|الأهلي(?! (السعودي|القطري|طرابلس))|بيراميدز|الإسماعيلي|صلاح|مرموش/,
  sa: /السعودي|السعودية|روشن|الهلال|النصر|الاتحاد السعودي|القادسية|الأخضر|الدوسري/,
  qa: /قطر(?!ة)|القطري|العنابي|السد|الدحيل|الريان|الغرافة|أكرم عفيف/,
  ae: /الإمارات|الإماراتي|دوري أدنوك|شباب الأهلي|الشارقة|الوصل|الوحدة الإماراتي|العين الإماراتي/,
  iq: /العراق|العراقي|أسود الرافدين|الزوراء|القوة الجوية|دوري نجوم العراق/,
  ly: /ليبيا|الليبي|طرابلس|بنغازي/,
};
const ARAB = /الأردن|الأردني|الكويت|الكويتي|البحرين|العماني|سلطنة عمان|السودان|السوداني|سوريا|السوري|لبنان|اللبناني|فلسطين|اليمن|اليمني|موريتانيا/;
const category = t => /انتقال|يتعاقد|التعاقد|صفقة|إعارة|الميركاتو|يضم|ينضم|وقع عقد/.test(t) ? 'transfer' : /إصابة|يغيب|الإصابة/.test(t) ? 'injury' : /(?<!است)هدف|يسجل|سجل|ثنائية|هاتريك/.test(t) ? 'goal' : /يؤكد|قال|تصريح|يكشف|يقول|يعرب/.test(t) ? 'quote' : 'general';
// الملخص لا يُقطع. إذا وضع المصدر نصاً طويلاً جداً مكانه وقفنا عند آخر جملة تامة
const MAX = 1500;
const whole = s => { if (s.length <= MAX) return s; const cut = s.slice(0, MAX), end = Math.max(...['.', '!', '؟', '\n'].map(c => cut.lastIndexOf(c))); return end > 400 ? cut.slice(0, end + 1).trim() : `${cut.replace(/\s+\S*$/, '')}…`; };
// يحافظ على فقرات الملخص
const paras = s => unent(unent(s)).replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/ ?\n[\s]*/g, '\n').trim();
// ذيل ووردبريس («ظهرت المقالة أولاً على…» بلغاته) وعلامة القطع
export const tidy = t => String(t || '').replace(/\s*(L[’'ʼ]article\s[\s\S]*?est apparu|The post\s[\s\S]*?appeared first|ظهرت المقالة|ظهر أولا)[\s\S]*$/, '').replace(/\s*\[(…|\.\.\.)\]/g, '…').trim();
// البلد الذي يتحدث عنه الخبر: أول ما يطابق العنوان، ثم النص، ثم بلد المصدر
const countryOf = (title, text, home) => [title, text].map(s => Object.keys(COUNTRY).find(cc => COUNTRY[cc].test(s))).find(Boolean) || home;

export function parseFeed(xml, [source, , home, general, offset], now) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].flatMap(([x]) => {
    const tag = t => x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] || '';
    const title = strip(tag('title')), text = whole(tidy(paras(tag('description'))));
    const when = strip(tag('pubDate') || tag('publication_time')), date = new Date(offset && !/GMT|[+-]\d{2}:?\d{2}$/.test(when) ? `${when} GMT${offset.replace(':', '')}` : when);
    const all = `${title} ${text}`, category_ = strip(tag('category'));
    if (!title || !(+date) || now - date > 72 * 36e5 || OTHER.test(all) || !(general ? SURE.test(all) || (/رياض/.test(category_) && FOOT.test(all)) : FOOT.test(all))) return [];
    const cc = countryOf(title, text, ARAB.test(title) ? '' : home);
    const section = cc === 'ma' ? 'ma' : cc || ARAB.test(all) ? 'arab' : 'world';
    return [{ id: `f-${createHash('sha1').update(strip(tag('link')) || title).digest('hex').slice(0, 12)}`, title, text, section, cc: cc || null, nat: cc === 'ma' ? 'ma' : null, cat: category(title),
      date: (date > now ? now : date).toISOString(), sources: [{ name: source, ...(/^https?:\/\//.test(strip(tag('link'))) && { url: strip(tag('link')) }) }], auto: true, feed: true }];
  }).slice(0, 14);
}

export async function feedNews({ now, problems }) {
  const out = new Map(), titles = new Set();
  const key = t => t.replace(/[^\p{L}\p{N}]+/gu, '');
  await Promise.all(FEEDS.map(async feed => {
    const [source, url] = feed;
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'MoroccanProsSite/1.0 (static football site)' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      for (const n of parseFeed(await r.text(), feed, now)) if (!titles.has(key(n.title))) { titles.add(key(n.title)); out.set(n.id, n); }
    } catch (e) { problems.push(`rss ${source}: ${e.message}`); }
  }));
  return [...out.values()];
}
