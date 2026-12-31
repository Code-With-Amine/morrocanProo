// اللعب عبر الإنترنت: اتصال مباشر بين المتصفحين (WebRTC). خدمة PeerJS المجانية تعرّف الجهازين ببعضهما فقط.
// لاستبدالها لاحقاً (Socket.io أو Supabase أو Firebase) يكفي ملف يعيد الدوال نفسها: send وclose.
const PREFIX = 'yallahpro-pk1-', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
const newCode = () => [...crypto.getRandomValues(new Uint8Array(4))].map(b => LETTERS[b % 32]).join('');
let lib;
const load = () => lib ||= new Promise((ok, no) => {
  if (window.Peer) return ok();
  const s = document.createElement('script'); s.src = new URL('peerjs.min.js', import.meta.url); s.onload = ok; s.onerror = () => { lib = null; no(new Error('load')); }; document.head.append(s);
});
/* on: { ready(code), open(), message(data), lost(), left(), fail(reason) }
   lost: انقطع الاتصال ونحاول إعادته، left: غادر الخصم نهائياً */
export async function room(code, on) {
  const host = !code, token = Math.random().toString(36).slice(2);
  let peer, conn, heard = 0, beat, dead = false, retry, lostAt = 0, opened = false, guestToken = '', tries = 0;
  const api = {
    host, code,
    send(m) { if (conn?.open) conn.send(JSON.stringify(m)); },
    close(bye = true) { if (dead) return; if (bye) api.send({ k: 'bye' }); dead = true; clearInterval(beat); clearInterval(retry); setTimeout(() => peer?.destroy(), 200); },
  };
  const end = f => { if (dead) return; api.close(false); f(); };
  function drop() {
    if (dead || lostAt || !opened) return;
    lostAt = Date.now(); on.lost();
    // الضيف يعيد الاتصال، والمضيف ينتظره، 15 ثانية ثم تنتهي المباراة
    retry = setInterval(() => {
      if (Date.now() - lostAt > 15000) return end(on.left);
      if (peer.disconnected && !peer.destroyed) peer.reconnect();
      if (!host && !conn?.open) join();
    }, 2500);
  }
  function wire(c) {
    c.on('data', raw => {
      if (c !== conn || typeof raw !== 'string' || raw.length > 2000) return;
      let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
      heard = Date.now();
      if (m.k === 'full') return end(() => on.fail('full'));
      if (m.k === 'bye') return end(on.left);
      if (m.k !== 'ping') on.message(m);
    });
    c.on('close', () => { if (c === conn) drop(); });
    c.on('error', () => { if (c === conn) drop(); });
  }
  function live(c) {
    conn = c; heard = Date.now(); opened = true; lostAt = 0; clearInterval(retry); on.open();
  }
  function join() {
    const c = peer.connect(PREFIX + api.code, { reliable: true, serialization: 'json', metadata: { token } });
    if (!c) return; wire(c); c.on('open', () => { if (dead || (conn?.open && conn !== c)) return c.close(); live(c); });
  }
  function open() {
    if (host) api.code = newCode();
    peer = new window.Peer(host ? PREFIX + api.code : undefined, { ...window.PK_PEER });
    peer.on('open', () => { if (dead || opened) return; if (host) on.ready(api.code); else { join(); setTimeout(() => { if (!opened) end(() => on.fail('timeout')); }, 15000); } });
    peer.on('connection', c => {
      // الغرفة للاعبين اثنين: لا يدخل بعد الضيف الأول إلا هو نفسه إذا انقطع
      const t = String(c.metadata?.token || '');
      if (!host || (guestToken && t !== guestToken)) { c.on('open', () => { c.send(JSON.stringify({ k: 'full' })); setTimeout(() => c.close(), 3000); }); return; }
      guestToken = t; wire(c); c.on('open', () => live(c));
    });
    peer.on('disconnected', () => { if (!dead && !peer.destroyed) setTimeout(() => { if (!dead && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 1000); });
    peer.on('error', e => {
      if (dead) return;
      if (e.type === 'unavailable-id' && host && !opened && tries++ < 4) { peer.destroy(); return open(); }
      if (opened) return;
      end(() => on.fail(e.type === 'peer-unavailable' ? 'nocode' : 'network'));
    });
  }
  try { await load(); } catch { on.fail('network'); return api; }
  if (dead) return api;
  open();
  beat = setInterval(() => { api.send({ k: 'ping' }); if (opened && !lostAt && Date.now() - heard > 9000) { try { conn.close(); } catch { /* مغلق */ } drop(); } }, 2000);
  return api;
}
