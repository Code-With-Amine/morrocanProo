// مهارات النجوم: لاعبون مهاريون من كل دولة عربية
import { SKILLS, skillKey } from './videos-list.js';
import { NATS, NAT } from './nats.js';
import { videos, clip } from './video.js';
export function skillsPage(arg, x) {
  if (!NAT[arg]) return `<div class="page"><h1>مهارات النجوم</h1><p>اختر الدولة وشاهد أمهر لاعبيها.</p></div><div class="flaggrid">${NATS.map(([c, l]) => `<a href="#/skills/${c}">${x.flag(c)}<span>${l}</span></a>`).join('')}</div>`;
  const own = x.S.all.filter(n => n.section === 'skills' && n.nat === arg && n.video);
  const list = SKILLS.map((p, i) => [p, x.S.videos[skillKey(i)], p[3]]).filter(([p]) => p[0] === arg);
  return `<div class="page"><h1>${x.flag(arg)} مهارات نجوم ${x.esc(NAT[arg].land)}</h1></div>${own.length ? `<div class="clips">${own.map(n => clip({ v: n.video, t: n.title })).join('')}</div>` : ''}
${list.map(([p, v, ch]) => `<section class="star"><h2>${p[1]} <small><bdi>${x.esc(p[2])}</bdi></small></h2>${videos(v?.slice(0, 2), ch, p[1]) || '<p class="empty">لم يُضف فيديو هذا اللاعب بعد.</p>'}</section>`).join('')}`;
}
