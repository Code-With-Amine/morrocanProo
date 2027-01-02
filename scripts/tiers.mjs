// درجة التحقق من الخبر وشروط نشره دون مراجعة. تُحسب هنا من المصادر نفسها، لا من رأي النموذج
export const TIERS = { official: 'رسمي ومؤكد', multi: 'مؤكد من مصادر متعددة', single: 'تقرير من مصدر واحد', unconfirmed: 'أنباء غير مؤكدة', rumour: 'إشاعة أو تكهن' };
const HEDGE = /شائعة|إشاعة|تكهن|مهتم|اهتمام|يقترب|تقترب|مرشح|محتمل|أنباء|rumou?r|linked with|interest(ed)? in|eyeing|could|may |pist|intéress|pourrait|podría|interesa|piace|interesse|Gerücht/i;
// أخبار يضر الخطأ فيها بأشخاص: لا تُنشر دون مراجعة
export const SENSITIVE = /وفاة|توفي|تهديد|بالقتل|death threat|يتوفى|مقتل|اعتقال|توقيف|محكمة|قضية|اتهام|اغتصاب|تحرش|اعتداء|منشطات|عنصري|رشوة|تلاعب|فساد|انتحار|إصابة خطيرة|die[ds]?\b|death|arrest|court|charged|assault|rape|doping|racis|bribe|fixing|fraud/i;
export function tier({ sources, official = [], status, conflicts = [], titles = '' }) {
  const names = new Set(sources.map(s => String(s).trim().toLowerCase()));
  if (official.some(o => [...names].some(n => n === o.toLowerCase()))) return 'official';
  if (status === 'rumour') return 'rumour';
  if (status === 'unconfirmed' || conflicts.length || HEDGE.test(titles)) return 'unconfirmed';
  return names.size > 1 ? 'multi' : 'single';
}
export const autoOk = ({ tier, warnings, text }) => !warnings.length && (tier === 'official' || tier === 'multi' || !SENSITIVE.test(text));
