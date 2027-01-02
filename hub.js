// أقسام المسابقات (حسب القارة) والدوريات (كل دوري بترتيبه وهدافيه وفرقه وكأسه)
// [slug، الاسم]
export const COMPS = [
  ['europe', '🇪🇺', 'أوروبا', [['uefa.champions', 'دوري أبطال أوروبا'], ['uefa.europa', 'الدوري الأوروبي'], ['uefa.europa.conf', 'دوري المؤتمر الأوروبي'], ['uefa.super_cup', 'كأس السوبر الأوروبي'], ['uefa.nations', 'دوري الأمم الأوروبية'], ['uefa.euro', 'كأس أمم أوروبا 2024']]],
  ['africa', '🌍', 'أفريقيا', [['caf.champions', 'دوري أبطال أفريقيا'], ['caf.confed', 'كأس الكونفدرالية الأفريقية'], ['caf.nations', 'كأس أمم أفريقيا 2025']]],
  ['asia', '🌏', 'آسيا', [['afc.champions', 'دوري أبطال آسيا للنخبة'], ['afc.cup', 'دوري أبطال آسيا 2'], ['afc.asian.cup', 'كأس آسيا']]],
  ['america', '🌎', 'الأمريكتان', [['conmebol.libertadores', 'كوبا ليبرتادوريس'], ['conmebol.sudamericana', 'كوبا سود أمريكانا'], ['conmebol.america', 'كوبا أمريكا'], ['concacaf.champions', 'كأس أبطال الكونكاكاف']]],
  ['world', '🏆', 'العالم', [['fifa.world', 'كأس العالم 2026'], ['fifa.cwc', 'كأس العالم للأندية']]]];
// مفتاح: [الاسم، slug في ESPN أو ''، كأس البلد [slug، الاسم]]
export const LGS = {
  eng: ['الدوري الإنجليزي', 'eng.1', ['eng.fa', 'كأس الاتحاد الإنجليزي']], esp: ['الدوري الإسباني', 'esp.1', ['esp.copa_del_rey', 'كأس ملك إسبانيا']], ita: ['الدوري الإيطالي', 'ita.1', ['ita.coppa_italia', 'كأس إيطاليا']],
  ger: ['الدوري الألماني', 'ger.1', ['ger.dfb_pokal', 'كأس ألمانيا']], fra: ['الدوري الفرنسي', 'fra.1', ['fra.coupe_de_france', 'كأس فرنسا']], por: ['الدوري البرتغالي', 'por.1', ['por.taca.portugal', 'كأس البرتغال']],
  ned: ['الدوري الهولندي', 'ned.1', ['ned.cup', 'كأس هولندا']], bel: ['الدوري البلجيكي', 'bel.1'], tur: ['الدوري التركي', 'tur.1'], sco: ['الدوري الاسكتلندي', 'sco.1', ['sco.tennents', 'كأس اسكتلندا']],
  aut: ['الدوري النمساوي', 'aut.1'], gre: ['الدوري اليوناني', 'gre.1'], sui: ['الدوري السويسري', 'sui.1'], den: ['الدوري الدنماركي', 'den.1'],
  ma: ['البطولة المغربية', ''], eg: ['الدوري المصري', ''], sa: ['دوري روشن السعودي', 'ksa.1', ['ksa.kings.cup', 'كأس خادم الحرمين الشريفين']], qa: ['دوري نجوم قطر', ''], ae: ['دوري أدنوك الإماراتي', ''], tn: ['الدوري التونسي', ''], dz: ['الدوري الجزائري', ''],
  iq: ['دوري نجوم العراق', ''], jo: ['الدوري الأردني', ''], ly: ['الدوري الليبي', ''], sd: ['الدوري السوداني', ''], ye: ['الدوري اليمني', ''], sy: ['الدوري السوري', ''], lb: ['الدوري اللبناني', ''], ps: ['الدوري الفلسطيني', ''],
  kw: ['الدوري الكويتي', ''], bh: ['الدوري البحريني', ''], om: ['الدوري العماني', ''], mr: ['الدوري الموريتاني', ''], so: ['الدوري الصومالي', ''], dj: ['الدوري الجيبوتي', ''], km: ['دوري جزر القمر', ''],
  rsa: ['دوري جنوب أفريقيا', 'rsa.1'], bra: ['الدوري البرازيلي', 'bra.1'], arg: ['الدوري الأرجنتيني', 'arg.1'], usa: ['الدوري الأمريكي', 'usa.1'], mex: ['الدوري المكسيكي', 'mex.1'], jpn: ['الدوري الياباني', 'jpn.1'], chn: ['الدوري الصيني', 'chn.1'] };
export const LEAGUE_GROUPS = [['🇪🇺', 'دوريات أوروبا', ['eng', 'esp', 'ita', 'ger', 'fra', 'por', 'ned', 'bel', 'tur', 'sco', 'aut', 'gre', 'sui', 'den']],
  ['🌍', 'دوريات أفريقيا', ['ma', 'eg', 'tn', 'dz', 'ly', 'sd', 'mr', 'rsa']], ['🕌', 'الدوريات العربية', ['ma', 'eg', 'sa', 'qa', 'ae', 'tn', 'dz', 'iq', 'jo', 'ly', 'sd', 'ye', 'sy', 'lb', 'ps', 'kw', 'bh', 'om', 'mr', 'so', 'dj', 'km']]];

const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = u => /^https:\/\//.test(u || '') ? `<img src="${esc(u)}" alt="" loading="lazy">` : '';
const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
const empty = t => `<p class="empty">${t}</p>`;
const table = (head, rows) => `<section class="group wide"><div class="scroll"><table class="std"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div></section>`;
const name = (l, n) => `<span class="tm">${img(l)}<bdi>${esc(n)}</bdi></span>`;

export async function espnScorers(slug, kind = 'goalsLeaders') {
  const j = await get(`${SITE}/${slug}/statistics`);
  const l = j.stats?.find(s => s.name === kind)?.leaders || [];
  return l.slice(0, 20).map(x => ({ name: x.athlete.displayName, team: x.athlete.team?.displayName || '', logo: x.athlete.team?.logos?.[0]?.href || '', goals: x.value }));
}
export const scorersHtml = (l, tr = x => x, what = 'الأهداف') => l.length ? table(['#', 'اللاعب', 'الفريق', what], l.map((s, i) => `<tr><td>${i + 1}</td><td><bdi>${esc(s.name)}</bdi></td><td>${name(s.logo, tr(s.team))}</td><td>${esc(s.goals)}</td></tr>`)) : empty('لم تتوفر لائحة الهدافين بعد.');
const HEAD = ['#', 'الفريق', 'لعب', 'فاز', 'تعادل', 'خسر', 'له', 'عليه', 'الفارق', 'النقاط'];
const line = (t, i) => `<tr><td>${i + 1}</td><td>${name('', t.ar || t.name)}</td>${[t.p, t.w, t.d, t.l, t.gf, t.ga, t.gd, t.pts].map(v => `<td>${esc(v)}</td>`).join('')}</tr>`;
export const wikiTable = d => { const gs = [...new Set(d.table.map(t => t.g).filter(Boolean))], when = d.asOf || d.at;
  return (gs.length ? gs.map(g => `<h3 class="group-title">المجموعة ${esc(g)}</h3>${table(HEAD, d.table.filter(t => t.g === g).map(line))}`).join('') : table(HEAD, d.table.map(line)))
  + `<p class="note">المصدر: ${esc(d.source || 'ويكيبيديا')}. آخر تحديث للأرقام: ${when ? new Intl.DateTimeFormat('ar-MA-u-nu-latn', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(when)) : 'غير محدد'}.</p>`; };
export const teamsHtml = teams => teams.length ? `<ul class="clubs">${teams.map(t => `<li>${img(t.logo)}<bdi>${esc(t.name)}</bdi></li>`).join('')}</ul>` : empty('لم تتوفر لائحة الفرق بعد.');
