# المحترفون المغاربة

موقع ثابت لمباريات وأخبار اللاعبين المغاربة خارج المغرب. بلا مكتبات وبلا خادم.

- `scripts/update.mjs` يجلب اللاعبين (مرة كل صباح) والمباريات والأخبار (كل 20 دقيقة تقريباً) عبر GitHub Actions وينشر الموقع في فرع `gh-pages`.
- النتائج المباشرة يجلبها المتصفح من ESPN كل 30 ثانية.
- أرقام القنوات لكل مباراة من LiveOnSat كل 3 ساعات. `site/data/channels.json` بديل لكل بطولة قبل إعلان الأرقام، ويُحدَّث يدوياً في بداية كل موسم.
- صور اللاعبين من Wikimedia Commons، والمصادر في صفحة `#/credits`. شعارات القنوات في `site/ch` وملك لأصحابها.
- `config/names.mjs`: تصحيح الأسماء العربية. `config/leagues.mjs`: الدول والدوريات.

## الاستضافة
Settings ← Pages ← Deploy from a branch ← `gh-pages` / `(root)`.

## فيديوهات يوتيوب (اختياري)
أضف مفتاح YouTube Data API v3 المجاني في Settings ← Secrets and variables ← Actions باسم `YOUTUBE_API_KEY`. بدونه يظهر رابط بحث في يوتيوب.

## المصادر
واجهة ESPN غير موثقة رسمياً وقد تتغير. الأخبار من Google News وRSS الصحف: عنوان مترجم ورابط للمصدر. الدوريات غير المتوفرة في ESPN تُكمَّل من ويكي بيانات.

## التجربة محلياً
`node scripts/update.mjs && python3 -m http.server -d site`
