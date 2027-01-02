// الصفحات الثابتة (من نحن، الخصوصية، الشروط): تعرض النص المعدَّل من المحرر إن وُجد
import { show } from './clean.js';
const name = location.pathname.split('/').pop().replace('.html', ''), article = document.querySelector('article.story');
const key = `p:${name}`;
try { if (localStorage.getItem('adminMode') === '1') article.insertAdjacentHTML('beforebegin', `<p class="adminbar"><a class="btn" href="editor.html?key=${encodeURIComponent(key)}">✏️ تعديل هذه الصفحة</a></p>`); } catch { /* التخزين مغلق */ }
const url = (await fetch('api.json').then(r => r.json()).catch(() => ({}))).url;
if (url) fetch(`${url}?q=page&key=${encodeURIComponent(key)}`).then(r => r.json()).then(r => {
  if (!r.page?.html) return;
  const h = document.createElement('h1'); h.textContent = r.page.title || article.querySelector('h1')?.textContent || '';
  article.innerHTML = show(r.page.html); article.prepend(h);
}).catch(() => {});
