// مركز البيانات: حسابات مشتركة بين الصفحات والسكريبت ولوحة الإدارة
export const LEAGUES = [['eng.1', 'الدوري الإنجليزي'], ['esp.1', 'الدوري الإسباني'], ['ita.1', 'الدوري الإيطالي'], ['ger.1', 'الدوري الألماني'], ['fra.1', 'الدوري الفرنسي'], ['ned.1', 'الدوري الهولندي'], ['por.1', 'الدوري البرتغالي'], ['tur.1', 'الدوري التركي'], ['ksa.1', 'الدوري السعودي']];
export const POS = { G: 'حارس مرمى', D: 'مدافع', M: 'وسط', F: 'مهاجم' };
export const KIND = { value: 'قيمة سوقية تقديرية', fee: 'سعر انتقال معلن', contract: 'نهاية العقد' };
export const TRUST = { official: 'رسمي: أعلنه النادي أو الاتحاد', press: 'تقرير صحفي موثوق', estimate: 'تقدير' };
export const ARAB = new Set(['Morocco', 'Algeria', 'Tunisia', 'Egypt', 'Saudi Arabia', 'Iraq', 'Jordan', 'Qatar', 'United Arab Emirates', 'Oman', 'Kuwait', 'Bahrain', 'Yemen', 'Syria', 'Lebanon', 'Palestine', 'Libya', 'Sudan', 'Mauritania', 'Comoros', 'Somalia', 'Djibouti']);

const byDate = (a, b) => a.date.localeCompare(b.date);
// سجلات المال لكل لاعب، مرتبة بالتاريخ
export function money(rows) {
  const by = new Map();
  for (const r of rows || []) { const x = by.get(r.player) || { values: [], fees: [], contract: null }; by.set(r.player, x); if (r.kind === 'value') x.values.push(r); else if (r.kind === 'fee') x.fees.push(r); else if (!x.contract || x.contract.date < r.date) x.contract = r; }
  for (const x of by.values()) {
    x.values.sort(byDate); x.fees.sort(byDate);
    x.value = x.values.at(-1) || null;
    x.change = x.values.length > 1 ? x.value.amount - x.values.at(-2).amount : 0;
  }
  return by;
}
export function clubStats(data, rows, id) {
  const squad = data.players.filter(p => p.c === id), m = money(rows), ages = squad.filter(p => p.age).map(p => p.age);
  const valued = squad.filter(p => m.get(p.id)?.value);
  const fees = (rows || []).filter(r => r.kind === 'fee'), sum = l => l.reduce((s, r) => s + r.amount, 0);
  const bought = fees.filter(r => r.to === id), sold = fees.filter(r => r.from === id);
  return {
    squad, age: ages.length ? +(ages.reduce((a, b) => a + b, 0) / ages.length).toFixed(1) : 0,
    goals: squad.reduce((s, p) => s + p.g, 0), nations: new Set(squad.map(p => p.nat).filter(Boolean)).size,
    value: sum(valued.map(p => m.get(p.id).value)), valued: valued.length,
    bought, sold, net: sum(bought) - sum(sold),
    in: data.moves.filter(x => x.to === id), out: data.moves.filter(x => x.from === id),
  };
}
// المواهب: 21 سنة فأقل، بترتيب مساهمتها لكل مباراة لعبتها
export const talents = (players, maxAge = 21) => players.filter(p => p.age && p.age <= maxAge && p.ap >= 3)
  .sort((a, b) => (b.g + b.as) / b.ap - (a.g + a.as) / a.ap || b.g + b.as - a.g - a.as || b.ap - a.ap);
