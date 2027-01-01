// محترفون عرب لا تظهر جنسيتهم أو دورياتهم في ESPN: من قوائم المنتخبات الوطنية الـ22 في ويكيبيديا (النادي وبلده والعمر والمركز والمباريات الدولية)
import { plain } from './extra.mjs';
const LAND = { ma: 'Morocco', dz: 'Algeria', tn: 'Tunisia', eg: 'Egypt', ly: 'Libya', mr: 'Mauritania', so: 'Somalia', km: 'Comoros', dj: 'Djibouti', sd: 'Sudan', ye: 'Yemen', sa: 'Saudi Arabia', qa: 'Qatar', ae: 'United Arab Emirates', bh: 'Bahrain', kw: 'Kuwait', om: 'Oman', iq: 'Iraq', jo: 'Jordan', lb: 'Lebanon', sy: 'Syria', ps: 'Palestine' };
// رمز البلد في قوائم المنتخبات (فيفا أو الأولمبية) ← ISO
export const ISO = Object.fromEntries(`MAR ma,ALG dz,TUN tn,EGY eg,LBY ly,LBA ly,MTN mr,SOM so,COM km,DJI dj,SUD sd,SDN sd,YEM ye,KSA sa,SAU sa,QAT qa,UAE ae,ARE ae,BHR bh,KUW kw,OMA om,IRQ iq,JOR jo,LBN lb,LIB lb,SYR sy,PLE ps,ENG gb-eng,SCO gb-sct,WAL gb-wls,NIR gb-nir,IRL ie,FRA fr,ESP es,ITA it,GER de,NED nl,BEL be,POR pt,TUR tr,GRE gr,SUI ch,SWI ch,AUT at,DEN dk,SWE se,NOR no,FIN fi,ISL is,RUS ru,UKR ua,POL pl,CZE cz,SVK sk,HUN hu,ROU ro,ROM ro,BUL bg,CYP cy,CRO hr,SRB rs,SVN si,SLO si,BIH ba,MNE me,MKD mk,ALB al,KOS xk,KVX xk,MLT mt,LUX lu,EST ee,LVA lv,LTU lt,BLR by,MDA md,GEO ge,ARM am,AZE az,KAZ kz,UZB uz,KGZ kg,TJK tj,TKM tm,AND ad,SMR sm,GIB gi,FRO fo,IRN ir,ISR il,CHN cn,JPN jp,JAP jp,KOR kr,IND in,THA th,VIE vn,MAS my,IDN id,SGP sg,PHI ph,HKG hk,BAN bd,PAK pk,MDV mv,MYA mm,CAM kh,AUS au,NZL nz,USA us,CAN ca,MEX mx,CRC cr,HON hn,GUA gt,SLV sv,PAN pa,JAM jm,TRI tt,DOM do,HAI ht,ARG ar,BRA br,CHI cl,COL co,PER pe,ECU ec,URU uy,PAR py,BOL bo,VEN ve,RSA za,NGA ng,GHA gh,CIV ci,SEN sn,MLI ml,CMR cm,GAB ga,COD cd,CGO cg,ANG ao,KEN ke,UGA ug,TAN tz,ETH et,ERI er,RWA rw,BDI bi,ZAM zm,ZIM zw,MOZ mz,MAD mg,MRI mu,REU re,MYT yt,GUI gn,GAM gm,GNB gw,BFA bf,TOG tg,BEN bj,NIG ne,CHA td,CPV cv,SSD ss,BOT bw,NAM na,MWI mw`.split(',').map(x => x.split(' ')));
const region = new Intl.DisplayNames(['ar'], { type: 'region' });
const UKS = { 'gb-eng': 'إنجلترا', 'gb-sct': 'اسكتلندا', 'gb-wls': 'ويلز', 'gb-nir': 'أيرلندا الشمالية' };
export const landOf = cc => UKS[cc] || region.of(cc.toUpperCase());
export const norm = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[øØ]/g, 'o').replace(/[ıİ]/g, 'i').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const key = s => norm(s).split(' ').sort().join(' ');
export const nameKey = key;
export const clubKey = s => norm(s).split(' ').filter(w => !/^(fc|sc|cf|ac|as|afc|sk|fk|cd|ud|rc|club|de|the|\d+)$/.test(w)).join(' ');

// القالب كاملاً مع ما بداخله من أقواس
function templates(text, re) {
  const out = [];
  for (const m of text.matchAll(re)) {
    let i = m.index, depth = 0;
    for (; i < text.length; i++) { if (text.startsWith('{{', i)) { depth++; i++; } else if (text.startsWith('}}', i)) { depth--; i++; if (!depth) break; } }
    out.push(text.slice(m.index + 2, i - 1));
  }
  return out;
}
// نقسم على | خارج الروابط والقوالب المتداخلة
function fields(t) {
  const out = {}; let cur = '', d = 0;
  const put = s => { const i = s.indexOf('='); if (i > 0) out[s.slice(0, i).trim().toLowerCase()] = s.slice(i + 1).trim(); };
  for (let i = 0; i < t.length; i++) {
    const two = t.slice(i, i + 2);
    if (two === '{{' || two === '[[') { d++; cur += two; i++; } else if (two === '}}' || two === ']]') { d--; cur += two; i++; } else if (t[i] === '|' && !d) { put(cur); cur = ''; } else cur += t[i];
  }
  put(cur); return out;
}
export function parseSquad(text, cc, now = new Date()) {
  const seen = new Map();
  for (const t of templates(text, /\{\{\s*nat fs (?:g |r )?player/gi)) {
    const f = fields(t), name = bare(plain(f.name || '').replace(/\s*\(.*?\)/g, '')), team = plain(f.club || ''), land = ISO[(f.clubnat || '').trim().toUpperCase()];
    if (!name || !team || !land || /unattached|free agent|without club/i.test(team)) continue;
    const b = (f.age || '').match(/(\d{4})\|\s*(\d{1,2})\|\s*(\d{1,2})/), born = b ? `${b[1]}-${b[2].padStart(2, '0')}-${b[3].padStart(2, '0')}` : '';
    const page = (f.name || '').match(/\[\[([^\]|#]+)/)?.[1]?.trim() || '';
    const row = { name, ...(page && { page }), team, land, pos: ({ GK: 'G', DF: 'D', MF: 'M', FW: 'F' })[(f.pos || '').trim().toUpperCase()] || '', born, age: born ? Math.floor((now - new Date(born)) / 31557600000) : null,
      caps: /^\d+$/.test(plain(f.caps || '')) ? +plain(f.caps) : null, ngoals: /^\d+$/.test(plain(f.goals || '')) ? +plain(f.goals) : null, nat: cc };
    if (!seen.has(key(name))) seen.set(key(name), row);
  }
  return [...seen.values()];
}
export async function squads({ problems }) {
  const out = {}, all = Object.entries(LAND);
  for (let i = 0; i < all.length; i += 6) {
    const part = all.slice(i, i + 6);
    for (let k = 0; k < 4; k++) try {
      const r = await fetch(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'revisions', rvprop: 'content|timestamp', rvslots: 'main', titles: part.map(x => `${x[1]} national football team`).join('|') })}`,
        { headers: { 'user-agent': 'MoroccanProsSite/1.0 (static football site)' }, signal: AbortSignal.timeout(30000) });
      if (r.status === 429 && k < 3) { await new Promise(ok => setTimeout(ok, (+r.headers.get('retry-after') || 20) * 1000)); continue; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      for (const p of (await r.json()).query.pages) {
        const cc = part.find(x => p.title.startsWith(x[1]))?.[0], v = p.revisions?.[0]; if (!cc || !v) continue;
        const l = parseSquad(v.slots.main.content, cc); if (l.length >= 11) out[cc] = { at: v.timestamp.slice(0, 10), l }; else problems.push(`قائمة منتخب ${p.title}: ${l.length} لاعباً فقط`);
      }
      break;
    } catch (e) { problems.push(`قوائم المنتخبات: ${e.message}`); break; }
    await new Promise(ok => setTimeout(ok, 1500));
  }
  return out;
}
// الاسم العربي كما هو في ويكيبيديا العربية، بدل الترجمة الآلية. يُسأل عن كل لاعب مرة واحدة ('' = لا صفحة عربية)
export async function arabicNames(squads, { problems = [] } = {}) {
  const people = Object.values(squads).flatMap(x => x.l), pages = [...new Set(people.filter(p => p.page && p.ar == null).map(p => p.page))], ar = {};
  for (let i = 0; i < pages.length; i += 50) try {
    const r = await fetch(`https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', redirects: '1', prop: 'langlinks', lllang: 'ar', lllimit: '500', titles: pages.slice(i, i + 50).join('|') })}`, { headers: { 'user-agent': 'MoroccanProsSite/1.0 (static football site)' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const q = (await r.json()).query, back = {}; for (const x of [...q.normalized || [], ...q.redirects || []]) back[x.to] = back[x.from] || x.from;
    for (const t of pages.slice(i, i + 50)) ar[t] = '';
    for (const p of q.pages) if (p.langlinks?.[0]) ar[back[p.title] || p.title] = p.langlinks[0].title.replace(/\s*\(.*?\)/g, '');
    await new Promise(ok => setTimeout(ok, 1500));
  } catch (e) { problems.push(`أسماء المنتخبات: ${e.message}، نكمل في التحديث القادم`); break; }
  for (const p of people) if (ar[p.page] != null && p.ar == null) p.ar = ar[p.page];
}
// رموز ويكيبيديا بعد الاسم: مصاب، اعتزل دولياً، منسحب…
const bare = n => String(n).replace(/\s+(?:INJ|RET|WD|SUS|PRE|COV|OTH|PER|QUA|ILL)\b.*$/, '');
// الاسم الواحد يُكتب بأكثر من صورة: Al-Tamari وAl-Taamari، Jussef وYussef
const gap = (a, b) => { let r = [...b].map((_, i) => i + 1); r.unshift(0); for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = n; } return r[b.length]; };
const near = (a, b) => { const x = norm(a.name).replace(/ /g, ''), y = norm(b.name).replace(/ /g, ''); return x.length > 7 && y.length > 7 && a.age && b.age && Math.abs(a.age - b.age) <= 1 && norm(a.name).split(' ').pop()[0] === norm(b.name).split(' ').pop()[0] && gap(x, y) <= 2; };
const sameMan = (a, b) => key(a.name) === key(b.name) || near(a, b) || (norm(a.name).split(' ').pop() === norm(b.name).split(' ').pop() && norm(a.name)[0] === norm(b.name)[0] && a.age && b.age && Math.abs(a.age - b.age) <= 1 && norm(a.team).split(' ').some(w => w.length > 3 && norm(b.team).split(' ').includes(w)));
// يضيف الناقصين، ويكمل بيانات الموجودين دون أن يمس أرقام ESPN
export function mergePros(list, extra, src, at) {
  let added = 0; const out = [...list];
  for (const raw of extra) {
    const x = { ...raw, name: bare(raw.name) };
    const old = out.find(p => (p.nat || 'ma') === x.nat && sameMan(p, x));
    if (old) { if (x.caps != null) Object.assign(old, { caps: x.caps, ngoals: x.ngoals }); old.age ||= x.age; old.born ||= x.born; old.pos ||= x.pos; old.cm ||= x.cm || null; continue; }
    if (x.land === x.nat) continue; // يلعب في بلده
    added++;
    const row = { id: `${src}-${x.nat}-${key(x.name).replace(/ /g, '-')}`, name: x.name, team: x.team, teamId: `${src}${norm(x.team).replace(/ /g, '')}`, logo: '', slug: null, league: x.league || `أندية في ${landOf(x.land)}`, cc: x.land, tier: 0, pos: x.pos, age: x.age, born: x.born, num: '', cm: x.cm || null,
      apps: null, goals: null, assists: null, caps: x.caps ?? null, ngoals: x.ngoals ?? null, injured: false, src, at };
    if (x.nat !== 'ma') row.nat = x.nat; out.push(row);
  }
  return { list: out, added };
}
