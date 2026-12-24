// Приём заявок с сайта: getnamedin.com/api/lead.
// Проверяет Turnstile, ограничивает частоту и передаёт заявку прежнему приёмнику.
// Привязки: TURNSTILE_SECRET (секрет), LIMITS (KV). Без токена заявка не теряется:
// она проходит с пометкой и под строгим лимитом, ведь у части клиентов Cloudflare не грузится.
const TARGET = 'https://namedin-leads.marywjgkmpjennings.workers.dev';
const VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const SITE = 'https://getnamedin.com';
const MAX = { name: 80, dom: 200, cat: 160, to: 120, comp: 200 };
const MARK = '[без проверки] ';

const reply = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

async function hash(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// true: ещё можно. Сбой хранилища не должен терять заявку.
async function allow(env, key, max, ttl) {
  if (!env.LIMITS) return true;
  try {
    const n = Number(await env.LIMITS.get(key)) || 0;
    if (n >= max) return false;
    await env.LIMITS.put(key, String(n + 1), { expirationTtl: ttl });
  } catch (e) { console.log('limits unavailable'); }
  return true;
}

// 'ok' | 'bad' | 'none': 'none' значит «проверить не удалось», а не «бот».
async function check(env, token, ip) {
  if (!token || !env.TURNSTILE_SECRET) return 'none';
  try {
    const r = await fetch(VERIFY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(6000),
    });
    const v = await r.json();
    if (v.success) return v.hostname === 'getnamedin.com' ? 'ok' : 'bad';
    const codes = v['error-codes'] || [];
    if (codes.some((c) => c.includes('secret') || c === 'internal-error')) {
      console.log('turnstile config', codes.join()); return 'none';
    }
    return 'bad';
  } catch (e) { return 'none'; }
}

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return reply(405, { ok: false, error: 'method' });
    if (request.headers.get('Origin') !== SITE) return reply(403, { ok: false, error: 'origin' });
    let raw;
    try {
      const text = await request.text();
      if (text.length > 8000) return reply(413, { ok: false, error: 'size' });
      raw = JSON.parse(text);
    } catch (e) { return reply(400, { ok: false, error: 'json' }); }
    if (!raw || typeof raw !== 'object') return reply(400, { ok: false, error: 'json' });
    if (raw.site) return reply(200, { ok: true }); // ловушка: боту говорим «принято»

    const lead = { site: '' };
    for (const k of Object.keys(MAX)) lead[k] = String(raw[k] ?? '').trim().slice(0, MAX[k]);
    if (!lead.dom.includes('.') || lead.to.length < 5) return reply(400, { ok: false, error: 'fields' });

    const ip = request.headers.get('CF-Connecting-IP') || '';
    const token = typeof raw.token === 'string' ? raw.token.slice(0, 2048) : '';
    const verdict = await check(env, token, ip);
    if (verdict === 'bad') return reply(403, { ok: false, error: 'captcha' });

    const who = await hash(ip);
    if (verdict === 'ok') {
      if (!await allow(env, 'v:' + who, 6, 3600)) return reply(429, { ok: false, error: 'limit' });
    } else {
      const day = new Date().toISOString().slice(0, 10);
      if (!await allow(env, 'u:' + who, 2, 3600)) return reply(429, { ok: false, error: 'limit' });
      if (!await allow(env, 'day:' + day, 20, 172800)) return reply(429, { ok: false, error: 'limit' });
      lead.cat = (MARK + lead.cat).slice(0, MAX.cat);
    }

    try {
      const r = await fetch(TARGET, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin: SITE },
        body: JSON.stringify(lead), signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) { console.log('target', r.status); return reply(502, { ok: false, error: 'target' }); }
    } catch (e) { return reply(502, { ok: false, error: 'target' }); }
    return reply(200, { ok: true });
  },
};
