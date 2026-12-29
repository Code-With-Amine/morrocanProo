// أخبار كرة القدم من خلاصات RSS العربية: العنوان ومقتطف قصير مع ذكر المصدر
import { createHash } from 'node:crypto';
const FEEDS = [['هسبورت', 'https://www.hesport.com/feed'], ['هسبريس رياضة', 'https://www.hespress.com/sport/feed'],
  ['سكاي نيوز عربية', 'https://www.skynewsarabia.com/rss/sport.xml'], ['فرانس 24', 'https://www.france24.com/ar/رياضة/rss']];
const unent = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const strip = s => unent(unent(s)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const OTHER = /كرة السلة|كرة اليد|الكرة الطائرة|التنس|السباحة|ألعاب القوى|الماراثون|الدراج|رالي|الملاكمة|الجيدو|الجودو|الكاراتيه|التايكواندو|الغولف|الفروسية|فورمولا|سباق|المصارعة|الشطرنج|رفع الأثقال|كرة المضرب|NBA|UFC/;
const FOOT = /كرة القدم|مباراة|الدوري|دوري|البطولة|كأس|المنتخب|هدف|مدرب|اللاعب|المهاجم|المدافع|الحارس|الميركاتو|انتقال|صفقة|الأهلي|الزمالك|الهلال|النصر|الرجاء|الوداد|ريال|برشلونة|ليفربول|مانشستر|ميلان|يوفنتوس|باريس|بايرن|الفيفا|الكاف|مونديال/;
const MA = /المغرب|المغربي|أسود الأطلس|لبؤات الأطلس|الوداد|الرجاء|نهضة بركان|الجيش الملكي|البطولة الاحترافية|حكيمي|أمرابط|النصيري|مزراوي|بونو|دياز|الصيباري|بوعدي|الزلزولي/;
const ARAB = /مصر|المصري|الزمالك|الأهلي|بيراميدز|السعودي|السعودية|روشن|الهلال|النصر|الاتحاد|الإمارات|الإماراتي|قطر|القطري|الجزائر|الجزائري|تونس|التونسي|الترجي|العراق|العراقي|الأردن|الأردني|الكويت|البحرين|عمان|ليبيا|الليبي|السودان|سوريا|السوري|لبنان|اللبناني|فلسطين|اليمن|محرز|صلاح/;
const category = t => /انتقال|يتعاقد|التعاقد|صفقة|إعارة|الميركاتو|يضم|ينضم|وقع عقد/.test(t) ? 'transfer' : /إصابة|يغيب|الإصابة/.test(t) ? 'injury' : /هدف|يسجل|سجل|ثنائية|هاتريك/.test(t) ? 'goal' : /يؤكد|قال|تصريح|يكشف|يقول|يعرب/.test(t) ? 'quote' : 'general';
const excerpt = s => s.length > 180 ? `${s.slice(0, 180).replace(/\s+\S*$/, '')}…` : s;

export function parseFeed(xml, source, now) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].flatMap(([x]) => {
    const tag = t => x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] || '';
    const title = strip(tag('title')), text = excerpt(strip(tag('description')).replace(/(The post|ظهرت المقالة|ظهر أولا).*$/, '').trim()), date = new Date(strip(tag('pubDate')));
    const all = `${title} ${text}`;
    if (!title || !(+date) || now - date > 72 * 36e5 || OTHER.test(all) || !FOOT.test(all)) return [];
    const section = MA.test(all) ? 'ma' : ARAB.test(all) ? 'arab' : 'world';
    return [{ id: `f-${createHash('sha1').update(strip(tag('link')) || title).digest('hex').slice(0, 12)}`, title, text, section, nat: section === 'ma' ? 'ma' : null, cat: category(title),
      date: (date > now ? now : date).toISOString(), sources: [{ name: source }], auto: true, feed: true }];
  });
}

export async function feedNews({ now, problems }) {
  const out = new Map();
  for (const [source, url] of FEEDS) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'MoroccanProsSite/1.0 (static football site)' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      for (const n of parseFeed(await r.text(), source, now)) if (![...out.values()].some(x => x.title === n.title)) out.set(n.id, n);
    } catch (e) { problems.push(`rss ${source}: ${e.message}`); }
  }
  return [...out.values()];
}
