// كل فيديوهات يوتيوب تُشغّل داخل الموقع
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ID = /^[\w-]{11}$/;
const frame = (src, title) => `<iframe class="vid" src="${src}" title="${esc(title)}" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
// صورة مصغرة أولاً، والمشغل عند الضغط حتى تبقى الصفحة خفيفة
export const clip = x => ID.test(x.v) ? `<figure class="clip"><button type="button" data-yt="${x.v}" data-t="${esc(x.t)}" style="background-image:url(https://i.ytimg.com/vi/${x.v}/hqdefault.jpg)" aria-label="تشغيل: ${esc(x.t)}"><i></i></button><figcaption><bdi>${esc(x.t)}</bdi></figcaption></figure>` : '';
export const playYt = b => { b.outerHTML = frame(`https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&playsinline=1`, b.dataset.t); };
// فيديوهات القناة الرسمية (قائمة المرفوعات) عند غياب اختيار محدد
export const channel = (id, title) => /^UC[\w-]{22}$/.test(id || '') ? `<figure class="clip">${frame(`https://www.youtube-nocookie.com/embed/videoseries?list=UU${id.slice(2)}`, title)}<figcaption>قناة ${esc(title)} الرسمية</figcaption></figure>` : '';
export const videos = (list, ch, title) => list?.length ? `<div class="clips">${list.map(clip).join('')}</div>` : ch ? `<div class="clips">${channel(ch, title)}</div>` : '';
