// سياسة الصور: صورة الشخص موضوع الخبر أولاً، ثم ملعب إن كان الخبر عن الملعب أو التذاكر، وإلا لا صورة
// (يرسم الموقع عندها تصميماً أصلياً بألوان النادي، انظر site/art.js). المصدر ويكيميديا كومنز برخص حرة فقط.
import { readFile } from 'node:fs/promises';
import { stadiumOf, localClub } from './covers.mjs';
import { kindOf } from './library.mjs';
export const VERSION = 4; // زيادته تعيد اختيار صور كل الأخبار الآلية

// توحيد الكتابة: إنزاغي وإنزاجي، حمد الله وحمدالله
export const norm = s => String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[غگ]/g, 'ج').replace(/ڤ/g, 'ف').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/فيرنانديز/g, 'فرنانديز')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/(^| )([وفبلك]?عبد) (?=ال)/g, '$1$2').replace(/(\p{L}{3,}) الله(?= |$)/gu, '$1الله').replace(/\s+/g, ' ').trim();
export const latin = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/[ıİ]/g, 'i').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const bare = w => [w, ...(/^لل/.test(w) ? [`ال${w.slice(2)}`] : []), ...(/^[وفبلك]/.test(w) && w.length > 4 ? [w.slice(1)] : [])];
const PART = new Set(['بن', 'دي', 'فان', 'دا', 'دوس', 'ابو', 'اولاد', 'ايت', 'لو', 'تير', 'ماك', 'سان', 'ولد']);
// أسماء تشتهر بغير آخر كلمة في الاسم الكامل، أو يتقاسمها أكثر من مشهور: [الاسم في الخبر، الاسم بالإنجليزية، شرط في النص]
const ALIAS = [['فينيسيوس', 'Vinícius Júnior'], ['فيني', 'Vinícius Júnior'], ['مبابيه', 'Kylian Mbappé'], ['كريستيانو', 'Cristiano Ronaldo'], ['رونالدو', 'Cristiano Ronaldo'], ['الدون', 'Cristiano Ronaldo'], ['ليو ميسي', 'Lionel Messi'], ['بونو', 'Yassine Bounou'], ['انزاجي', 'Simone Inzaghi', 'الهلال'],
  ['زيزو', 'Ahmed Sayed', 'الاهلي|الزمالك|مصر'], ['تريزيجيه', 'Trézéguet', 'الاهلي|مصر'], ['بيب', 'Pep Guardiola', 'سيتي|مدرب'], ['رافينيا', 'Raphinha'], ['صلاح', 'Mohamed Salah'], ['الركراكي', 'Walid Regragui'], ['كين', 'Harry Kane', 'بايرن|انجلترا|الانجليزي|الالماني'], ['فيليش', 'João Félix', 'النصر'], ['فيليكس', 'João Félix', 'النصر'], ['بيلينجهام', 'Jude Bellingham'], ['بيلنجهام', 'Jude Bellingham'], ['حمدالله', 'Abderrazak Hamdallah'], ['السكتيوي', 'Tarik Sektioui'], ['وهبي', 'Mohamed Ouahbi', 'المنتخب|المغرب'], ['حسام حسن', 'Hossam Hassan'], ['الزاكي', 'Ezzaki Badou'], ['اندريك', 'Endrick', 'مدريد|الريال|البرازيل|جراحه'], ['بن شرقي', 'Achraf Bencharki'], ['بوكيتينو', 'Mauricio Pochettino'], ['بوتشيتينو', 'Mauricio Pochettino'], ['تشيزني', 'Wojciech Szczęsny'], ['شنايدر', 'Wesley Sneijder'], ['سلوت', 'Arne Slot'], ['ارتيتا', 'Mikel Arteta'], ['فيرتز', 'Florian Wirtz']]
  .map(([a, en, ctx]) => [norm(a), en, ctx && new RegExp(ctx)]);
// كلمات عادية أو أسماء أماكن وأندية هي أيضاً ألقاب لاعبين
const COMMON = new Set(norm('مدريد باريس ميلان روما نابولي برشلونة الاهلي الهلال النصر الاتحاد الشباب الفتح الرياض الاول الثاني الثالث الجديد جديد سعيد حارس مدرب قائد رئيس نجم مهاجم لاعب فريق منتخب هدف كاس دوري بطل ملك امير حكم حكام الحكم حرب سلام جمال كمال نور سامي هاني علي محمد احمد محمود حسن حسين مصطفي ابراهيم يوسف خالد عمر عمرو كريم عادل طارق وليد رامي ماجد فهد سلطان السلطان الملك الامير مارس مايو يونيو يوليو سيلفا سانتوس سوزا بيريرا اوليفيرا رودريجز رودريجيز جارسيا لوبيز مارتينيز هيرنانديز فرنانديز جونزاليس جوميز جوميس راموس كوستا بيريز سانشيز توريس جونيور المغربي المصري التونسي الجزائري العراقي السعودي القطري الليبي السوداني الاردني البرازيلي الاسباني الفرنسي موسي عيسي داود سليمان حمد حمدي شريف الشريف صالح فوزي وحيد ستون الان هنا لويس كارلوس توماس ماكس ديربي شمس بدر ناصر الناصر منصور رضا اشرف فرج نصر فخر خير الكبير الصغير كبير صغير الاسد العربي الشرقي الغربي الحسن الحسين كامل رحيم وداد بلال مجدي حمزه زكريا سالم راشد فيصل حامد فادي شاكر جابر امين ايمن انور باسم جورج جيمس سميث براون ويليامز جونسون جونز والكر رايت يونج كينج كلارك هول نجويم قاسم هاشم ريان عثمان اسماعيل يونس جعفر اسلام سيف زيد سعد سعود تركي نايف مشعل وايت مور ويلسون تايلور ديفيز ايفانز دونجا بيليه شيبا الدين الله').split(' '));
// ذكر الشخص للمقارنة أو كطرف آخر لا يجعله موضوع الخبر
const ASIDE = /(بحجم|مثل|شبيه|لست|ليس|مقارنه|يشبه|خليفه|بديل|وريث|ضد|يتجاوز|رقم|ارقام) (\p{L}+ )?$/u;
const BAD = /\b(signature|autograph|jersey|shirt|statue|sculpture|mural|wax|logo|graffiti|grave|museum|ticket|boots?|trophy|poster|stamp|drawing|painting|cosplay|fans?|supporters?|banner|plaque|star|trump|president|white house|house|car|interview mic)\b/;
const EN = { ma: 'morocco', dz: 'algeria', tn: 'tunisia', eg: 'egypt', sa: 'saudi', qa: 'qatar', ae: 'emirates', iq: 'iraq', ly: 'libya' };
const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7);

// ---------- من موضوع الخبر؟ ----------
export function directory(rows, squad = [], ids = {}) {
  const list = rows.map(([q, ar, en, f, fame, clubs]) => ({ q, ar: ar.replace(/\s*\(.*?\)/g, ''), en, f, fame, clubs: clubs.split('|').filter(Boolean), land: clubs.match(/منتخب ([^|]+?)(?: لكرة| الوطني| تحت|\||$)/)?.[1] || '' })), by = new Map();
  for (const p of list) if (!by.has(latin(p.en))) by.set(latin(p.en), p);
  // لاعبو الموقع: أنديتهم عندنا أحدث من ويكي بيانات
  for (const s of squad) {
    if (!s.ar) continue; let p = by.get(latin(s.name));
    if (!p) { if (!s.photo && !ids[s.name]) continue; p = { q: ids[s.name] || '', ar: s.ar, en: s.name, f: s.photo, fame: 8, clubs: [] }; list.push(p); by.set(latin(s.name), p); }
    p.also = s.ar; if (s.teamAr) { p.clubs = [s.teamAr, ...p.clubs.filter(c => /منتخب/.test(c))]; p.team = s.team; } p.ours = true; p.nat = s.nat || 'ma';
  }
  const full = new Map(), last = new Map(), firsts = new Map(), put = (m, k, p) => { const l = m.get(k); if (l) { if (!l.includes(p)) l.push(p); } else m.set(k, [p]); };
  for (const p of list) for (const name of new Set([p.ar, p.also].filter(Boolean).map(norm))) {
    const t = name.split(' '); p.first ||= t[0];
    if (t.length > 1) { put(full, name, p); firsts.set(t[0], (firsts.get(t[0]) || 0) + 1); if (t.length > 2) put(full, `${t[0]} ${t.at(-1)}`, p); }
    put(last, PART.has(t.at(-2)) ? t.slice(-2).join(' ') : t.at(-1), p);
  }
  // كلمات النادي المميزة: «نادي التعاون السعودي» ← «التعاون»
  for (const p of list) p.near = p.clubs.map(c => norm(c).replace(/منتخب |نادي | لكره القدم| الوطني| السعودي| القطري| المصري| اف سي| تحت .*$/g, ' ').replace(/\s+/g, ' ').trim()).filter(c => c.length > 2);
  // «فيلا» و«برايا» جزء من اسم ناد، لا لقب لاعب
  const places = new Set(list.flatMap(p => p.clubs.filter(c => !/منتخب/.test(c)).flatMap(c => norm(c).split(' '))));
  const alias = ALIAS.map(([a, en, ctx]) => [a, by.get(latin(en)), ctx]).filter(a => a[1]);
  return { full, last, firsts, alias, by, places, byId: new Map(list.filter(p => p.q).map(p => [p.q, p])) };
}
const inText = (text, w) => new RegExp(`(^| )[وفبلك]?${w}( |$)`).test(text);
const context = (p, text) => p.near.some(c => inText(text, c));
function fullName(dir, title, text) {
  const t = title.split(' ');
  for (let i = 0; i < t.length; i++) for (let n = Math.min(4, t.length - i); n >= 2; n--) for (const w of bare(t[i])) {
    const l = dir.full.get([w, ...t.slice(i + 1, i + n)].join(' ')); if (!l) continue;
    // الاسم الشائع («محمد علي») يحتاج قرينة من النص
    const best = [...l].sort((a, b) => (context(b, text) - context(a, text)) || b.fame - a.fame)[0];
    if (context(best, text) || best.ours || best.fame >= 25 || (l.length === 1 && best.fame >= 10)) return [best, i];
  }
}
function lastName(dir, title, text, n) {
  const land = n.cc || (['ma', 'pros'].includes(n.section) ? 'ma' : n.nat), home = localClub(text, land);
  const t = title.split(' ');
  for (let i = 0; i < t.length; i++) for (const w of bare(t[i])) {
    const two = PART.has(w) && t[i + 1] ? `${w} ${t[i + 1]}` : ''; if (w.length < 4 && !two && !dir.alias.some(a => a[0] === w)) continue;
    const before = t[i - 1], named = before && (dir.firsts.get(before) || dir.firsts.get(before.replace(/^[وفبلك]/, '')) || 0) >= 4;
    const known = dir.alias.find(([a, p, ctx]) => a === (two || w) && (!ctx || ctx.test(text)) && (!named || p.first === before));
    if (known) return [known[1], i];
    if (COMMON.has(w) || dir.places.has(w) || dir.places.has(t[i])) continue;
    const l = (dir.last.get(two || w) || []).filter(p => !named || p.first === before); if (!l.length) continue;
    const rank = l.map(p => [p, p.fame + (context(p, text) ? 90 : 0) + (p.ours ? 20 : 0) + (p.ours && !home && land === p.nat ? 50 : 0)]).sort((a, b) => b[1] - a[1]), [[p, s], next] = rank;
    if ((context(p, text) || p.fame >= 48 || (p.ours && !home && land === p.nat)) && s >= 1.35 * (next?.[1] || 0)) return [p, i];
  }
}
export function subject(dir, n) {
  const title = norm(n.title), text = norm(`${n.title} ${n.text}`), hits = [fullName(dir, title, text), lastName(dir, title, text, n)].filter(Boolean).sort((a, b) => a[1] - b[1]);
  for (const [p, i] of hits) if (!ASIDE.test(title.split(' ').slice(0, i).join(' ') + ' ')) return p;
  // العنوان بلا اسم: أول اسم كامل في بداية النص، بشرط أن يكون ناديه مذكوراً أيضاً وألا يكون الخبر عن حكام أو مواعيد
  if (!hits.length && !n.id?.startsWith?.('a-') && !/حكام|حكم|القنوات|القناة|جدول|تذاكر|موعد/.test(n.title)) { const body = fullName(dir, norm(n.text).split(' ').slice(0, 30).join(' '), text); if (body && context(body[0], text)) return body[0]; }
  return null;
}

// ---------- أي صورة له؟ ----------
const COMMONS = 'https://qlever.dev/api/wikimedia-commons';
const PRE = 'PREFIX p: <http://www.wikidata.org/prop/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX schema: <http://schema.org/> ';
const fileOf = u => decodeURIComponent(u.split('?')[0].split('/').pop()).replace(/_/g, ' ');
// خمس صور على الأكثر من اليوم نفسه حتى يتنوع الأرشيف
const varied = l => { const days = {}; return l.filter(x => x.base || !x.d || (days[x.d] = (days[x.d] || 0) + 1) <= 5); };
// صور الشخص الصالحة للنشر: اسمه في اسم الملف، بدقة كافية، الأحدث أولاً
export function usable(p, rows) {
  const last = latin(p.en).split(' ').pop(), seen = new Map();
  for (const r of rows) {
    const f = fileOf(r.u), name = latin(f.replace(/\.\w+$/, '')), w = +r.w, h = +r.h, y = r.d ? +r.d.slice(0, 4) : 0;
    if (!/\.jpe?g$/i.test(f) || w < 800 || h < 500 || w / h > 2.4 || h / w > 1.9 || !name.includes(last) || BAD.test(name) || (y && y < 2018)) continue;
    const old = seen.get(f); seen.set(f, { f, w, h, d: r.d?.slice(0, 10) || '', by: old?.by || (r.by || r.by2 || '').replace(/^User:/, '').slice(0, 60), ...((old?.lic || r.lic) && { lic: old?.lic && old.lic !== 'GFDL 1.2' ? old.lic : r.lic || old.lic }), first: name.startsWith(latin(p.en).split(' ')[0]) || name.startsWith(last) });
  }
  return varied([...seen.values()].sort((a, b) => b.first - a.first || b.d.localeCompare(a.d))).slice(0, 36);
}
const SHAPE = 4; // زيادته تعيد قراءة كل معرض
export const LIC = { Q18199165: 'CC BY-SA 4.0', Q20007257: 'CC BY 4.0', Q6938433: 'CC0', Q14946043: 'CC BY-SA 3.0', Q14947546: 'CC BY 3.0', Q19068220: 'CC BY-SA 2.0', Q19125117: 'CC BY 2.0', Q18810333: 'CC BY 2.5', Q19113751: 'CC BY-SA 2.5', Q99240437: 'CC BY-SA 2.5 ES', Q75770766: 'CC BY 3.0 BR', Q47001652: 'CC BY-SA 1.0', Q98592850: 'ملكية عامة', Q50829104: 'GFDL 1.2' };
export async function gallery(store, people, now, problems, max = 90) {
  const old = g => !g?.at || g.s !== SHAPE || +now - new Date(g.at) > 10 * 864e5, todo = [...new Map(people.filter(p => p.q && old(store[p.q])).map(p => [p.q, p])).values()].slice(0, max);
  for (let i = 0; i < todo.length; i += 15) {
    const part = todo.slice(i, i + 15);
    try {
      const q = `SELECT ?q ?u ?w ?h ?d ?by ?by2 ?lic WHERE { VALUES ?q { ${part.map(p => `wd:${p.q}`).join(' ')} } ?f wdt:P180 ?q . ?f schema:contentUrl ?u . ?f schema:width ?w . ?f schema:height ?h . OPTIONAL { ?f wdt:P275 ?lic } OPTIONAL { ?f wdt:P571 ?d } OPTIONAL { ?f p:P170 ?c . OPTIONAL { ?c pq:P2093 ?by } OPTIONAL { ?c pq:P4174 ?by2 } } }`;
      const r = await fetch(COMMONS, { method: 'POST', body: new URLSearchParams({ query: PRE + q }), signal: AbortSignal.timeout(40000), headers: { accept: 'application/sparql-results+json', 'user-agent': 'football-news-site/1.0' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const rows = (await r.json()).results.bindings.map(b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, k === 'lic' ? LIC[v.value.split('/').pop()] || '' : v.value])));
      // ما عرفناه من قبل عن الصورة (المصور والرخصة) لا يضيع عند إعادة القراءة
      for (const p of part) { const was = new Map((store[p.q]?.l || []).map(x => [x.f, x])), l = usable(p, rows.filter(x => x.q.endsWith(`/${p.q}`))).map(x => { const o = was.get(x.f); was.delete(x.f); return o ? { ...x, ...(x.by || !o.by ? {} : { by: o.by }), ...(x.lic || !o.lic ? {} : { lic: o.lic }), ...(o.m && { m: 1, c: o.c, d: x.d || o.d }) } : x; }); store[p.q] = { at: now.toISOString(), s: SHAPE, l: varied([...l, ...[...was.values()].filter(x => x.w >= 800 || x.base)]).slice(0, 40) }; }
    } catch (e) { problems.push(`صور كومنز: ${e.message}`); break; }
  }
  // كثير من الصور لا تحمل وسم «من يظهر فيها»: نبحث بالاسم لمن صوره قليلة
  let fails = 0;
  for (const p of todo.filter(p => store[p.q] && store[p.q].l.length < 6).slice(0, 12)) {
    try {
      const r = await fetch(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrsearch: `intitle:"${p.en}" filetype:bitmap`, gsrnamespace: '6', gsrlimit: '30', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiextmetadatafilter: 'Artist|DateTimeOriginal|LicenseShortName', maxlag: '5' })}`, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'football-news-site/1.0 (static site build)' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const pages = (await r.json()).query?.pages || [], rows = pages.flatMap(({ imageinfo: [i] = [] }) => i ? [{ u: i.url, w: i.width, h: i.height, d: i.extmetadata?.DateTimeOriginal?.value?.match(/(19|20)\d\d-\d\d-\d\d/)?.[0], by: (i.extmetadata?.Artist?.value || '').replace(/<[^>]+>/g, '').replace(/&\w+;/g, ' ').trim(), lic: i.extmetadata?.LicenseShortName?.value || '' }] : []);
      store[p.q].l = [...new Map([...usable(p, rows), ...store[p.q].l].map(x => [x.f, x])).values()].slice(0, 36);
      await new Promise(ok => setTimeout(ok, 300));
    } catch (e) { problems.push(`بحث كومنز ${p.en}: ${e.message}`); if (++fails > 2) break; }
  }
}
// أي لقطة تناسب الخبر؟ التدريبات للإصابات والعودة، والمؤتمر للتصريحات، والاحتفال للأهداف والألقاب
const WANT = [[/تدريب|إصابة|يتعافى|عودة|جاهزية|يغيب|غياب|معسكر/, ['training', 'match']], [/يصرح|تصريح|يرد|يعترف|يكشف|يؤكد|مؤتمر|قال|رسالة|:/, ['press', 'face']], [/تتويج|يتوج|لقب|جائزة|هدف|يسجل|ثنائية|هاتريك|يتألق|يقود/, ['joy', 'match']], [/انتقال|صفقة|يوقع|عقد|ينضم|رسمياً|يقترب|عرض/, ['official', 'face', 'match']], [/مباراة|أمام|ضد|فوز|تعادل|خسارة|مواجهة|يواجه/, ['match']]];
// الأقرب إلى موضوع الخبر، مع تنويع الصور بين أخبار اللاعب نفسه
export function choose(p, n, store, used, now, lately = []) {
  const text = `${n.title} ${n.text}`, nation = /منتخب|كأس العالم|المونديال|كأس أمم|أسود الأطلس|الفراعنة/.test(text), team = latin(p.team || '').split(' ').filter(w => w.length > 3);
  const want = WANT.find(([re]) => re.test(n.title))?.[1] || [], kinds = lately.map(x => x.k), when = +new Date(n.date);
  const l = (store[p.q]?.l || []).filter(x => x.first && !x.gone); if (p.f && !l.some(x => x.f === p.f)) l.push({ f: p.f, d: '', by: '', base: 1 });
  const rank = l.map(x => {
    const name = latin(x.f), age = x.d ? (+now - new Date(x.d)) / 3156e7 : 9, own = latin(p.en).split(' '), rest = name.split(/ v | vs /)[0].split(' ').filter(w => !own.includes(w) && /^[a-z]+$/.test(w));
    // «مبابي ودييغو غوميز فرنسا»: لاعب آخر في الصورة، فنفضل صورة له وحده
    const duo = / (and|with|et|y) /.test(name) || (/ vs? /.test(name) && rest.length > 2) ? -3 : 0;
    return [x, (x.base ? 2 : 0) + (age < 1.2 ? 3 : age < 2.5 ? 2 : age < 4 ? 1 : 0) + duo + (!nation && team.some(w => name.includes(w)) ? 2.5 : 0) + (nation && EN[n.cc] && name.includes(EN[n.cc]) ? 1.5 : 0) + (x.w > x.h ? 0.5 : 0) - 1.2 * (used.get(x.f) || 0)
      // صورة من المباراة نفسها أولاً، ثم نوع اللقطة المناسب، ولا نكرر صورة أو نوعاً ظهر في الأخبار المجاورة
      + (x.d && Math.abs(when - new Date(x.d)) < 3 * 864e5 ? 4 : 0) + (k => k ? (want.includes(k) ? 1.6 - 0.4 * want.indexOf(k) : 0) - 0.4 * kinds.filter(y => y === k).length : 0)(kindOf(x, x.c)) - (lately.some(y => y.f === x.f) ? 6 : 0) + (x.w >= 1600 ? 0.5 : 0) + (x.lic ? 0.5 : 0) + (hash(n.id + x.f) % 100) / 150];
  }).sort((a, b) => b[1] - a[1]);
  const x = rank[0]?.[0]; if (!x) return null; used.set(x.f, (used.get(x.f) || 0) + 1);
  // لوسائل التواصل صورة عرضية واسعة لصاحب الخبر نفسه إن كانت الصورة الرئيسية طولية
  const k = kindOf(x, x.c), wide = x.w >= x.h * 1.2 ? null : rank.map(r => r[0]).find(y => y.w >= 1200 && y.w >= y.h * 1.3);
  return { f: x.f, who: p.also || p.ar, ...(p.q && { q: p.q }), ...(k && { k }), ...(x.lic && { lic: x.lic }), ...(wide && { s: wide.f }), ...(x.by && { by: x.by }), ...(x.d && { y: +x.d.slice(0, 4) }), ...((store[p.q] || !p.q) && { v: VERSION }) }; // بلا معرض بعد: نعيد الاختيار في التحديث التالي
}

// ---------- كل الأخبار ----------
const PLACE = /(افتتاح|تجديد|توسعة|إغلاق|إعادة فتح|أرضية|تحديث|هدم|بناء) (\p{L}+ )?ملعب/u;
export async function illustrate(list, { store, squad, ids, stadiums, now, problems }) {
  const dir = directory(JSON.parse(await readFile(new URL('../config/people.json', import.meta.url), 'utf8')), squad, ids);
  // ما اختاره المحرر بيده لا يُمس، وما اختير بهذه النسخة يبقى ثابتاً
  const todo = list.filter(n => !n.img && !n.video && !['moment', 'talent'].includes(n.section) && (n.auto || !n.pic?.f) && !n.pic?.v), found = new Map(), used = new Map();
  for (const n of list) if (n.pic?.v && n.pic.f) used.set(n.pic.f, (used.get(n.pic.f) || 0) + 1);
  for (const n of todo) { const named = n.player || n.person || n.star || (n.id.startsWith?.('a-day') && n.cands?.[0]), p = (named && dir.by.get(latin(named))) || subject(dir, n); if (p) found.set(n, p); }
  await gallery(store, [...found.values()], now, problems);
  const order = [...list].sort((a, b) => b.date.localeCompare(a.date)), place = new Map(order.map((n, i) => [n, i]));
  for (const n of todo) {
    const i = place.get(n), lately = order.slice(Math.max(0, i - 6), i + 7).filter(m => m !== n && m.pic?.f).map(m => m.pic);
    const p = found.get(n); let pic = p && choose(p, n, store, used, now, lately);
    if (!pic && PLACE.test(n.title)) { const f = stadiumOf(n, stadiums); if (f) pic = { f, place: 1, v: VERSION }; }
    n.pic = pic || { v: VERSION };
  }
  // خبر عن نادٍ بلا لاعب بعينه: ملعب النادي، بحد أقصى حتى لا تتكرر الصورة في كل مكان
  const OTHER = /البنك الأهلي|الأهلي (طرابلس|بنغازي|السعودي|الإماراتي|القطري)|أهلي (طرابلس|بنغازي)|استاد|ملعب/, OLD = /Highbury/;
  for (const n of order) {
    if (n.pic?.f || n.img || n.video || !n.pic?.v || OTHER.test(n.title) || ['moment', 'talent', 'fans'].includes(n.section)) continue;
    const f = stadiumOf(n, stadiums), i = place.get(n); if (!f || OLD.test(f) || (used.get(f) || 0) >= 4 || order.slice(Math.max(0, i - 8), i + 9).some(m => m.pic?.f === f)) continue;
    used.set(f, (used.get(f) || 0) + 1); n.pic = { f, place: 1, v: VERSION };
  }
  return { dir, people: found.size, none: todo.filter(n => !n.pic.f).length, todo: todo.length };
}
