// لعبتان أصليتان: ركلات الترجيح وتصديات الحارس
const ZONES = ['أعلى اليمين', 'أعلى الوسط', 'أعلى اليسار', 'أسفل اليمين', 'أسفل الوسط', 'أسفل اليسار'];
const G = { pk: { shots: 0, goals: 0, ball: -1, keeper: -1, msg: 'اختر زاوية التسديد' }, gk: { shots: 0, saves: 0, ball: -1, dive: -1, wait: false, msg: 'اضغط «سدد» ثم ارتمِ نحو الكرة', timer: 0 } };
const goal = (kind, s) => `<div class="goalbox">${ZONES.map((z, i) => `<button data-game="${kind}" data-z="${i}" aria-label="${z}" class="${s.ball === i ? 'hasball' : ''} ${(kind === 'pk' ? s.keeper : s.dive) === i ? 'haskeeper' : ''}">${s.ball === i ? '⚽' : ''}${(kind === 'pk' ? s.keeper : s.dive) === i ? '🧤' : ''}</button>`).join('')}</div>`;
export function gameHtml(kind) {
  const s = G[kind], done = s.shots >= 5;
  return `<div class="game2">${goal(kind, s)}<p role="status"><b>${s.msg}</b></p><p>${kind === 'pk' ? `الأهداف: ${s.goals}` : `التصديات: ${s.saves}`} من ${s.shots} (خمس تسديدات)</p>
<div class="row">${kind === 'gk' && !done ? `<button class="btn" data-game="gk" data-shoot ${s.wait ? 'disabled' : ''}>سدد</button>` : ''}${done ? `<button class="btn" data-game="${kind}" data-reset>العب من جديد</button>` : ''}</div></div>`;
}
export function gameClick(b, redraw) {
  const kind = b.dataset.game, s = G[kind];
  if ('reset' in b.dataset) Object.assign(s, { shots: 0, goals: 0, saves: 0, ball: -1, keeper: -1, dive: -1, wait: false, msg: kind === 'pk' ? 'اختر زاوية التسديد' : 'اضغط «سدد»' });
  else if (kind === 'pk' && s.shots < 5) {
    s.ball = +b.dataset.z; s.keeper = Math.floor(Math.random() * 6); s.shots++;
    const save = s.ball === s.keeper; if (!save) s.goals++;
    s.msg = s.shots === 5 ? `انتهت: سجلت ${s.goals} من 5` : save ? 'تصدى الحارس!' : 'هدف!';
  } else if (kind === 'gk' && s.shots < 5) {
    if ('shoot' in b.dataset) {
      if (s.wait) return;
      const target = Math.floor(Math.random() * 6); Object.assign(s, { ball: target, dive: -1, wait: true, msg: 'ارتمِ الآن!' });
      s.timer = setTimeout(() => { s.wait = false; s.shots++; s.msg = s.shots === 5 ? `انتهت: ${s.saves} تصديات` : 'هدف! تأخرت'; redraw(); }, 900);
    } else if (s.wait) {
      clearTimeout(s.timer); s.wait = false; s.dive = +b.dataset.z; s.shots++;
      const save = s.dive === s.ball; if (save) s.saves++;
      s.msg = s.shots === 5 ? `انتهت: ${s.saves} تصديات` : save ? 'تصدٍ رائع!' : 'هدف!';
    }
  }
  redraw();
}
