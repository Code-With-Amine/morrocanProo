// المنتخبات وألوان أطقمها: [الرمز، الاسم، القميص، السروال، اللون الثاني]. ألوان فقط، بلا شعارات اتحادات أو أندية.
export const TEAMS = [
  ['ma', 'المغرب', '#C1272D', '#0B6B3A', '#0B6B3A'], ['dz', 'الجزائر', '#F4F6F4', '#F4F6F4', '#0A7B3E'], ['tn', 'تونس', '#E3122B', '#E3122B', '#FFFFFF'], ['eg', 'مصر', '#CE1126', '#FFFFFF', '#111111'],
  ['sa', 'السعودية', '#0B7A3B', '#FFFFFF', '#FFFFFF'], ['qa', 'قطر', '#7A1236', '#7A1236', '#FFFFFF'], ['ae', 'الإمارات', '#FFFFFF', '#FFFFFF', '#C8102E'], ['iq', 'العراق', '#0E8A45', '#0E8A45', '#FFFFFF'],
  ['jo', 'الأردن', '#D01C2E', '#111111', '#FFFFFF'], ['ly', 'ليبيا', '#D4213D', '#111111', '#239E46'], ['ps', 'فلسطين', '#B5121B', '#111111', '#FFFFFF'], ['sd', 'السودان', '#D21034', '#FFFFFF', '#007229'],
  ['sy', 'سوريا', '#0F7B3F', '#FFFFFF', '#FFFFFF'], ['lb', 'لبنان', '#D4202A', '#FFFFFF', '#FFFFFF'], ['ye', 'اليمن', '#CE1126', '#FFFFFF', '#111111'], ['om', 'عمان', '#C8102E', '#C8102E', '#FFFFFF'],
  ['kw', 'الكويت', '#1560BD', '#1560BD', '#FFFFFF'], ['bh', 'البحرين', '#CE1126', '#CE1126', '#FFFFFF'], ['mr', 'موريتانيا', '#0A7A3F', '#F2C500', '#F2C500'], ['so', 'الصومال', '#4189DD', '#FFFFFF', '#FFFFFF'],
  ['dj', 'جيبوتي', '#6AB2E7', '#FFFFFF', '#12AD2B'], ['km', 'جزر القمر', '#13803F', '#13803F', '#FFFFFF'],
  ['br', 'البرازيل', '#F7D117', '#1B4FA8', '#0B8F3C'], ['ar', 'الأرجنتين', '#75AADB', '#111111', '#FFFFFF'], ['fr', 'فرنسا', '#1D3A8A', '#FFFFFF', '#E1000F'], ['es', 'إسبانيا', '#C60B1E', '#1B2A5B', '#FFC400'], ['pt', 'البرتغال', '#B4122B', '#0A6B3B', '#0A6B3B'], ['de', 'ألمانيا', '#FFFFFF', '#111111', '#DD0000'],
].map(([cc, name, shirt, shorts, second]) => ({ cc, name, shirt, shorts, second }));
export const team = cc => TEAMS.find(t => t.cc === cc) || TEAMS[0];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// إن تشابه القميصان يلعب الضيف بلون بديل
export function away(home, t) {
  const d = Math.hypot(...rgb(home.shirt).map((v, i) => v - rgb(t.shirt)[i]));
  return d > 90 ? t : { ...t, shirt: rgb(home.shirt).reduce((a, b) => a + b) > 560 ? '#2A0F5C' : '#F4F2FA', shorts: t.shirt, second: t.shirt };
}
