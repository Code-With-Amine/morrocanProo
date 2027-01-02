// كل فيديو يحتاجه الموقع: [مفتاح، عبارة البحث]
import { CLUBS } from './clubs.js';
import { TACTICS, ACADEMY } from './library.js';
// المهاريون: [رمز البلد، الاسم بالعربية، بالإنجليزية، قناة يوتيوب الرسمية إن وجدت]
export const SKILLS = [
  ['ma', 'سفيان بوفال', 'Sofiane Boufal'], ['ma', 'عادل تاعرابت', 'Adel Taarabt'], ['ma', 'جواد الزايري', 'Jaouad Zairi'],
  ['ly', 'طارق التايب', 'طارق التايب'], ['ly', 'حمدي الهوني', 'Hamdou Elhouni'],
  ['tn', 'أسامة الدراجي', 'Oussama Darragi'], ['dz', 'رياض محرز', 'Riyad Mahrez'],
  ['eg', 'محمد زيدان', 'Mohamed Zidan'], ['eg', 'محمد أبو تريكة', 'Mohamed Aboutrika', 'UCkpx2Pg8WW4L5cak9EiYanw'],
  ['ae', 'إسماعيل مطر', 'Ismail Matar'], ['ae', 'عمر عبدالرحمن', 'Omar Abdulrahman'], ['ae', 'فيصل خليل', 'فيصل خليل الأهلي الإماراتي'], ['ae', 'علي مبخوت', 'Ali Mabkhout'],
  ['sa', 'سالم الدوسري', 'Salem Al-Dawsari'], ['qa', 'أكرم عفيف', 'Akram Afif'], ['iq', 'نشأت أكرم', 'Nashat Akram'], ['jo', 'موسى التعمري', 'Mousa Al-Tamari'],
  ['sy', 'عمر خريبين', 'Omar Khribin'], ['lb', 'حسن معتوق', 'Hassan Maatouk'], ['ps', 'وسام أبو علي', 'Wessam Abou Ali'], ['ye', 'علي النونو', 'علي النونو اليمن'],
  ['om', 'علي الحبسي', 'Ali Al-Habsi'], ['kw', 'بدر المطوع', 'Bader Al-Mutawa'], ['bh', 'علاء حبيل', 'A\'ala Hubail'], ['sd', 'هيثم مصطفى', 'هيثم مصطفى الهلال السوداني'],
  ['mr', 'أبو بكر كامارا', 'Aboubakar Kamara Mauritania'], ['km', 'الفاردو بن محمد', 'El Fardou Ben Nabouhane'], ['so', 'أبرز المهارات الصومالية', 'Somali football best skills'], ['dj', 'أبرز المهارات الجيبوتية', 'Djibouti football best goals'],
];
export const skillKey = i => `skill-${SKILLS[i][2]}`;
export const SEARCHES = [
  ...SKILLS.map((p, i) => [skillKey(i), `${p[2]} skills goals مهارات`]),
  ...ACADEMY.flatMap(a => a[3].map(l => [`learn-${l[0]}`, l[2]])),
  ...TACTICS.map(t => [`tactic-${t[0]}`, t[3]]),
  ...CLUBS.flatMap(c => c[1]).map(c => [`song-${c[0]}`, `${c[0]} ultras chants أغاني الجماهير`]),
];
