// قائمة الانتظار = GitHub Issues: كل مسودة issue، ولا يُنشر إلا ما وضع عليه صاحب المستودع وسم «منشور»
export const LABELS = { draft: 'مسودة', live: 'منشور', no: 'مرفوض' };
const REPO = process.env.GITHUB_REPOSITORY, TOKEN = process.env.GITHUB_TOKEN;
export const hasRepo = !!(REPO && TOKEN);
export async function gh(path, body) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(25000), body: body && JSON.stringify(body),
    headers: { authorization: `Bearer ${TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'football-news-site' } });
  if (!r.ok) throw new Error(`GitHub HTTP ${r.status}`);
  return r.json();
}
// لا نقبل إلا ما أنشأه الروبوت أو صاحب المستودع: المستودع عمومي وأي شخص يمكنه فتح issue
const trusted = i => !i.pull_request && ['github-actions[bot]', REPO.split('/')[0]].includes(i.user?.login);
export async function issues(query, pages = 2) {
  const out = [];
  for (let p = 1; p <= pages; p++) { const l = await gh(`issues?${query}&per_page=100&page=${p}`); out.push(...l.filter(trusted)); if (l.length < 100) break; }
  return out.map(i => ({ ...i, ...parse(i.body) }));
}
export function parse(body = '') {
  const m = String(body || '').match(/<!--meta ([\s\S]*?)-->/); let meta = {};
  try { meta = JSON.parse(m?.[1] || '{}'); } catch { /* بيانات تالفة */ }
  return { text: String(body || '').replace(/<!--meta [\s\S]*?-->/, '').trim(), meta };
}
export const format = (text, meta) => `${text}\n\n<!--meta ${JSON.stringify(meta).replace(/>/g, '\\u003e')}-->`;
