// ترتيب الدوريات من مواقع الروابط الرسمية نفسها (أحدث من ويكيبيديا)، حيث ينشر الموقع جدولاً كاملاً
const UA = { 'user-agent': 'MoroccanProsSite/1.0 (static football site)' };
const text = x => x.replace(/<[^>]+>/g, ' ').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const get = async (url, headers = {}) => {
  const r = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
};

async function qatar() {
  const page = await (await get('https://www.qsl.qa/index.php/ar/doha-bank-stars-league-standings')).text();
  const table = page.match(/<table[\s\S]*?<\/table>/)?.[0] || '';
  return (table.match(/<tr[\s\S]*?<\/tr>/g) || []).map(r => (r.match(/<t[hd][\s\S]*?<\/t[hd]>/g) || []).map(text)).filter(c => /^\d+$/.test(c[0]))
    // المركز، النادي، مباريات، فاز، خسارة، تعادل، له، عليه، الفرق، النقاط
    .map(([, name, p, w, l, d, gf, ga, gd, pts]) => ({ name, ar: name, p: +p, w: +w, d: +d, l: +l, gf: +gf, ga: +ga, gd: +gd, pts: +pts }));
}

const UAE_AR = { jazira: 'الجزيرة', wasl: 'الوصل', 'al ain': 'العين', shabab: 'شباب الأهلي', sharjah: 'الشارقة', wahda: 'الوحدة', nasr: 'النصر', bani: 'بني ياس', ajman: 'عجمان', kalba: 'اتحاد كلباء', khorfakkan: 'خورفكان', khor: 'خورفكان', dhafra: 'الظفرة', hatta: 'حتا', united: 'يونايتد', bataeh: 'البطائح', dibba: 'دبا الحصن', orooba: 'العروبة', emirates: 'الإمارات' };
async function uae() {
  const base = 'https://www.uaeproleague.ae/en/standings';
  const first = await get(base), page = await first.text();
  const season = JSON.parse(page.match(/var season\s*=\s*(\{[\s\S]*?\});/)[1]);
  const current = page.match(/<option value="(\d+)"\s+selected/)[1];
  const id = season[current].find(x => /pro league$/i.test(x.name) && !/u\d/i.test(x.name)).id; uaeSeason = id;
  const cookie = first.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
  const { html } = await (await get(`${base}/list?seasonCompetitionId=${id}&teamId=`, { cookie, 'x-requested-with': 'XMLHttpRequest' })).json();
  return html.split('section-standing__item accordion-title').slice(1).map(row => {
    // المركز، النادي، لعب، فاز، تعادل، خسر، عليه، له، الفارق، النقاط
    const [, name, ...n] = row.split(/<div class="section-standing__cell/).slice(1, 11).map(c => text('<x' + c));
    const [p, w, d, l, ga, gf, gd, pts] = n.map(Number);
    return { name, ar: Object.entries(UAE_AR).find(([k]) => name.toLowerCase().includes(k))?.[1], p, w, d, l, gf, ga, gd, pts };
  });
}

// لوائح الهدافين وصناع الأهداف كما تنشرها الرابطتان
async function qatarScorers() {
  const page = await (await get('https://www.qsl.qa/ar/doha-bank-stars-league-top-scorer-standings')).text(), t = page.match(/<table[\s\S]*?<\/table>/)?.[0] || '';
  // المتصدر في بطاقة فوق الجدول، والجدول يبدأ من المركز الثاني. من دونه لا ننشر اللائحة
  const m = page.match(/goal-text">\s*(\d+)[\s\S]{0,900}?<aside>\s*<p[^>]*>([^<]+)<\/p>\s*<p[^>]*>([^<]+)</), first = text((t.match(/<td[\s\S]*?<\/td>/) || [''])[0]);
  if (first !== '1' && !m) throw new Error('المتصدر غير موجود في الصفحة');
  const lead = first !== '1' ? [{ name: text(m[2]), team: text(m[3]), goals: +m[1] }] : [];
  return { goals: lead.concat((t.match(/<tr[\s\S]*?<\/tr>/g) || []).map(r => { const c = r.match(/<td[\s\S]*?<\/td>/g) || []; return c.length > 4 ? { name: text(c[1]), team: c[3].match(/title="([^"]+)"/)?.[1] || text(c[3]), goals: +text(c[4]) } : null; }).filter(Boolean)) };
}
async function uaeScorers() {
  const page = await (await get('https://www.uaeproleague.ae/en/stats')).text(), id = page.match(/<option[^>]*value="([0-9a-f-]{36})"[^>]*>\s*(?:ADNOC )?Pro League\s*</i)?.[1] || page.match(/id="statMainCompetition"[\s\S]*?value="([0-9a-f-]{36})"/)?.[1] || await uaeId();
  const list = async type => {
    const { html } = await (await get(`https://www.uaeproleague.ae/en/stats/getPlayerStat?${new URLSearchParams({ seasonCompetition: id, club: '', type })}`, { 'x-requested-with': 'XMLHttpRequest' })).json();
    return html.split('class="dataCellWrap"').slice(1).map(r => { const c = k => text(r.match(new RegExp(`class="cell ${k}">([\\s\\S]*?)</div>`))?.[1] || ''), team = c('club'); return { name: c('name'), team: Object.entries(UAE_AR).find(([k]) => team.toLowerCase().includes(k))?.[1] || team, goals: +c('stats') }; });
  };
  return { goals: await list('65'), assists: await list('59') };
}
let uaeSeason = ''; const uaeId = async () => { if (!uaeSeason) await uae(); return uaeSeason; };

// لا يُعتمد الجدول إلا إذا كان متسقاً حسابياً وليس أقدم من الموجود
const sound = t => t.length >= 8 && t.every(r => r.name && r.p === r.w + r.d + r.l && r.gd === r.gf - r.ga && Number.isFinite(r.pts));
const played = t => t.reduce((s, r) => s + r.p, 0);
export async function official(arab, { now, problems }) {
  for (const [key, load, source] of [['qa', qatar, 'الموقع الرسمي لدوري نجوم قطر'], ['ae', uae, 'الموقع الرسمي لرابطة المحترفين الإماراتية']]) {
    try {
      const table = await load();
      if (!sound(table)) throw new Error('جدول غير مكتمل');
      if (arab[key]?.table && played(table) < played(arab[key].table)) continue;
      arab[key] = { ...arab[key], table, source, at: now.toISOString() };
    } catch (e) { problems.push(`official ${key}: ${e.message}`); }
  }
  for (const [key, load, source] of [['qa', qatarScorers, 'الموقع الرسمي لدوري نجوم قطر'], ['ae', uaeScorers, 'الموقع الرسمي لرابطة المحترفين الإماراتية']]) {
    try {
      const clean = l => (l || []).filter(x => x.name && x.goals > 0).sort((a, b) => b.goals - a.goals).slice(0, 20), { goals, assists } = await load(), s = clean(goals);
      if (s.length < 3) throw new Error('لائحة هدافين غير مكتملة');
      arab[key] = { ...arab[key], scorers: s, ...(assists && { assists: clean(assists) }), scorersSource: source, scorersAt: now.toISOString(), scorersSeason: arab[key]?.season };
    } catch (e) { problems.push(`scorers ${key}: ${e.message}`); }
  }
  return arab;
}
