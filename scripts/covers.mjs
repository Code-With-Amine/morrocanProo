// لكل خبر صورة لها علاقة به، من ويكيميديا كومنز: اللاعب أو المدرب، وإلا ملعب النادي، وإلا ملعب من البلد
import { COUNTRY } from './feeds.mjs';
export const WHO = { 'محمد صلاح': 'Mohamed Salah', 'رياض محرز': 'Riyad Mahrez', 'أشرف حكيمي': 'Achraf Hakimi', 'حكيمي': 'Achraf Hakimi', 'محرز': 'Riyad Mahrez', 'ياسين بونو': 'Yassine Bounou', 'إبراهيم دياز': 'Brahim Díaz',
  'سفيان أمرابط': 'Sofyan Amrabat', 'يوسف النصيري': 'Youssef En-Nesyri', 'نصير مزراوي': 'Noussair Mazraoui', 'عمر مرموش': 'Omar Marmoush', 'مرموش': 'Omar Marmoush', 'سالم الدوسري': 'Salem Al-Dawsari', 'أكرم عفيف': 'Akram Afif',
  'بن ناصر': 'Ismaël Bennacer', 'زيزو': 'Ahmed Sayed', 'إمام عاشور': 'Emam Ashour', 'هاري كين': 'Harry Kane', 'برونو فيرنانديز': 'Bruno Fernandes', 'ميسي': 'Lionel Messi', 'رونالدو': 'Cristiano Ronaldo', 'مبابي': 'Kylian Mbappé', 'هالاند': 'Erling Haaland', 'يامال': 'Lamine Yamal',
  'نيمار': 'Neymar', 'بنزيما': 'Karim Benzema', 'فينيسيوس': 'Vinícius Júnior', 'بيلينجهام': 'Jude Bellingham', 'ليفاندوفسكي': 'Robert Lewandowski', 'فيرتز': 'Florian Wirtz', 'ديمبلي': 'Ousmane Dembélé',
  'غوارديولا': 'Pep Guardiola', 'مورينيو': 'José Mourinho', 'أنشيلوتي': 'Carlo Ancelotti', 'كلوب': 'Jürgen Klopp', 'أرتيتا': 'Mikel Arteta', 'سلوت': 'Arne Slot', 'فليك': 'Hansi Flick', 'الركراكي': 'Walid Regragui', 'موسيتي': '' };
// [الكلمة في الخبر، اسم الفريق في بيانات الملاعب، البلد]
const CLUBS = [['الرجاء', 'الرجاء', 'ma'], ['الوداد', 'الوداد', 'ma'], ['الجيش الملكي', 'الجيش الملكي', 'ma'], ['نهضة بركان', 'بركان', 'ma'], ['الأهلي', 'الأهلي', 'eg'], ['الزمالك', 'الزمالك', 'eg'], ['الهلال', 'الهلال', 'sa'], ['النصر', 'النصر', 'sa'], ['الاتحاد', 'الاتحاد', 'sa'],
  ['الترجي', 'الترجي', 'tn'], ['الإفريقي', 'الإفريقي', 'tn'], ['مولودية الجزائر', 'مولودية الجزائر', 'dz'], ['القبائل', 'القبائل', 'dz'], ['السد', 'السد', 'qa'], ['الزوراء', 'الزوراء', 'iq'],
  ['ريال مدريد', 'برنابيو', 'es'], ['برشلونة', 'كامب نو', 'es'], ['أتلتيكو', 'أتلتيكو', 'es'], ['ليفربول', 'أنفيلد', 'gb'], ['مانشستر يونايتد', 'مانشستر يونايتد', 'gb'], ['مانشستر سيتي', 'مانشستر سيتي', 'gb'], ['أرسنال', 'أرسنال', 'gb'], ['آرسنال', 'أرسنال', 'gb'],
  ['تشيلسي', 'تشيلسي', 'gb'], ['توتنهام', 'توتنهام', 'gb'], ['أستون فيلا', 'أستون فيلا', 'gb'], ['نيوكاسل', 'نيوكاسل', 'gb'], ['يوفنتوس', 'يوفنتوس', 'it'], ['إنتر', 'إنتر', 'it'], ['ميلان', 'ميانزا', 'it'], ['نابولي', 'نابولي', 'it'], ['روما', 'روما', 'it'],
  ['بايرن', 'بايرن', 'de'], ['دورتموند', 'دورتموند', 'de'], ['باريس سان', 'باريس سان', 'fr'], ['مارسيليا', 'مارسيليا', 'fr']];
const PLACES = [[/الإنجليزي|إنجلترا|البريميرليج|البريميرليغ/, 'gb'], [/الإسباني|إسبانيا|الليجا/, 'es'], [/الإيطالي|إيطاليا/, 'it'], [/الألماني|ألمانيا|البوندسليج/, 'de'], [/الفرنسي|فرنسا/, 'fr'], [/البرتغالي|البرتغال/, 'pt'], [/التركي|تركيا/, 'tr'], [/الهولندي|هولندا/, 'nl'], [/البرازيل/, 'br'], [/الأرجنتين/, 'ar'],
  [/الأردن/, 'jo'], [/الكويت/, 'kw'], [/البحرين/, 'bh'], [/عمان/, 'om'], [/السودان/, 'sd'], [/سوريا|السوري/, 'sy'], [/لبنان/, 'lb'], [/فلسطين/, 'ps']];
const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7);
// اسم كامل كلمة: «صلاح» لا تطابق «صلاحية»
const has = (text, word) => new RegExp(`(?<!\\p{L})[وبلف]?${word}(?!\\p{L})`, 'u').test(text);

export function coverList(stadiums) {
  const top = cc => stadiums.filter(s => s.cc === cc).slice(0, 8);
  return [...new Set(['ma', 'eg', 'dz', 'tn', 'sa', 'qa', 'gb', 'es', 'it', 'de', 'fr', 'br'].flatMap(cc => top(cc).map(s => s.img)))];
}
export function cover(n, photos, stadiums) {
  const title = n.title || '', all = `${title} ${n.text || ''}`, seed = hash(n.id);
  for (const s of [title, all]) {
    const who = Object.keys(WHO).find(a => photos[WHO[a]] && has(s, a));
    if (who) return photos[WHO[who]];
    // «الأهلي طرابلس» ليس الأهلي المصري: النادي العربي يجب أن يوافق بلد الخبر
    const club = CLUBS.find(c => has(s, c[0]) && (!n.cc || !(c[2] in COUNTRY) || c[2] === n.cc));
    if (club) { const st = stadiums.find(x => x.cc === club[2] && (x.name.includes(club[1]) || x.team?.includes(club[1]))); if (st) return st.img; }
  }
  const cc = n.cc || Object.keys(COUNTRY).find(k => COUNTRY[k].test(all)) || PLACES.find(([re]) => re.test(all))?.[1];
  const pool = cc ? stadiums.filter(s => s.cc === cc).slice(0, 10) : [];
  if (pool.length) return pool[seed % pool.length].img;
  const list = coverList(stadiums);
  return list[seed % list.length];
}
