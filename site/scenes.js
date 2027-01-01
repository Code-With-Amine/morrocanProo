// صور حقيقية لموضوع الخبر حين لا توجد صورة حرة للاعب المعني: تحكيم، إصابة، تدريب، جماهير…
// كلها من ويكيميديا كومنز برخص حرة، اختيرت باليد ولا يظهر فيها لاعب معروف، وتُوسم دائماً بأنها «صورة تعبيرية».
import { SCENES } from './scenes-list.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KIND = [['ref', /حكم|حكام|التحكيم|طرد|بطاقة|إيقاف|عقوب|لجنة|شكوى|احتجاج/], ['injury', /إصاب|جراحة|يغيب|غياب|تعافي/], ['fans', /تذاكر|تذكرة|جماهير|مشجع|مدرجات|تيفو|ألتراس/], ['tv', /القنوات|الناقل|بث |تلفزيون/], ['press', /تصريح|يقول|قال|يكشف|يرد|رسالة|مؤتمر|يعلق|ينتقد|يفتح النار/],
  ['deal', /صفقة|يضم|يوقع|يتعاقد|عقد|انتقال|ميركاتو|إعارة|رحيل|يرحل|يغادر|مفاوضات|يمدد|ينفصل|ضم /], ['train', /تدريب|مران|معسكر|استعداد|تحضير|مدرب/], ['cup', /كأس|لقب|تتويج|بطل|نهائي|الكرة الذهبية/], ['youth', /ناشئ|شباب تحت|موهبة|أكاديمية|تحت 1|تحت 2|فئات/], ['keeper', /حارس|تصد|ركلة جزاء|ركلات/], ['goal', /هدف|أهداف|فوز|يفوز|هزيمة|يخسر|تعادل|ثنائية|هاتريك|رباعية|خماسية|ثلاثية|يسحق|يسقط/], ['tactic', /تشكيل|خطة|تكتيك|يستدعي|قائمة/], ['stadium', /ملعب|استاد|ملاعب/]];
const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7);
const BYCAT = { injury: 'injury', transfer: 'deal', quote: 'press', goal: 'goal' };
// كل خبر يحتفظ بصورته، ونختار دائماً الأقل استعمالاً حتى لا تتكرر الصورة نفسها في الصفحة
const given = new Map(), uses = new Map(), ANY = ['stadium', 'ball', 'boots', 'goal', 'train'].flatMap(k => SCENES[k] || []);
export function pickScene(n) {
  const id = String(n.id ?? n.title); if (given.has(id)) return given.get(id);
  const k = KIND.find(([, re]) => re.test(n.title || ''))?.[0] || BYCAT[n.cat], own = SCENES[k] || [], least = l => Math.min(...l.map(s => uses.get(s) || 0));
  const from = own.length && least(own) <= least(ANY) + 1 ? own : ANY, free = from.filter(s => (uses.get(s) || 0) === least(from)), s = free[hash(id) % free.length];
  uses.set(s, (uses.get(s) || 0) + 1); given.set(id, s); return s;
}
// الصور محفوظة داخل الموقع: [الملف المحلي، اسمه في كومنز، المصور، الرخصة]
export const sceneUrl = s => `img/scenes/${s[0]}.webp`;
// «keeper:1» ← ثاني صور حراسة المرمى
export const topic = (key, w = 500) => { const [k, i = 0] = key.split(':'), l = SCENES[k]?.length ? SCENES[k] : SCENES.stadium; return sceneUrl(l[+i % l.length], w); };
export const scene = (n, w = 500) => sceneUrl(pickScene(n), w);
export const sceneCredit = n => { const s = pickScene(n); return `صورة تعبيرية وليست من الحدث. ${s[2] ? `تصوير <bdi>${esc(s[2])}</bdi>، رخصة <bdi>${esc(s[3])}</bdi>. ` : ''}<a class="link" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(s[1].replace(/ /g, '_'))}" target="_blank" rel="noopener">ويكيميديا كومنز</a>`; };
