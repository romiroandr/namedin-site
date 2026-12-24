import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './lead.js';
const good = { name: 'А', dom: 'site.ru', cat: 'CRM', to: 'a@b.ru', comp: '', site: '' };
function kv() { const m = new Map(); return { get: async (k) => m.get(k) ?? null, put: async (k, v) => void m.set(k, v) }; }
function run(body, { verify = { success: true, hostname: 'getnamedin.com' }, env, origin = 'https://getnamedin.com', method = 'POST', target = 200, ip = '1.1.1.1' } = {}) {
  const sent = [];
  globalThis.fetch = async (url, o) => {
    if (String(url).includes('siteverify')) { if (verify === 'down') throw new Error('x'); return Response.json(verify); }
    sent.push(JSON.parse(o.body)); return new Response('{}', { status: target });
  };
  const req = new Request('https://getnamedin.com/api/lead', { method, headers: { Origin: origin, 'CF-Connecting-IP': ip }, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
  return worker.fetch(req, env ?? { TURNSTILE_SECRET: 's', LIMITS: kv() }).then((r) => ({ s: r.status, sent }));
}
test('проверенная заявка уходит без пометки', async () => { const r = await run({ ...good, token: 't' }); assert.equal(r.s, 200); assert.equal(r.sent[0].cat, 'CRM'); assert.ok(!('token' in r.sent[0])); });
test('плохой токен не проходит', async () => { const r = await run({ ...good, token: 't' }, { verify: { success: false, 'error-codes': ['invalid-input-response'] } }); assert.equal(r.s, 403); assert.equal(r.sent.length, 0); });
test('токен с чужого сайта не проходит', async () => assert.equal((await run({ ...good, token: 't' }, { verify: { success: true, hostname: 'evil.com' } })).s, 403));
test('без токена проходит с пометкой', async () => { const r = await run(good); assert.equal(r.s, 200); assert.match(r.sent[0].cat, /^\[без проверки\]/); });
test('Turnstile недоступен: заявка с пометкой', async () => { const r = await run({ ...good, token: 't' }, { verify: 'down' }); assert.equal(r.s, 200); assert.match(r.sent[0].cat, /без проверки/); });
test('неверный секрет не теряет заявки', async () => assert.equal((await run({ ...good, token: 't' }, { verify: { success: false, 'error-codes': ['invalid-input-secret'] } })).s, 200));
test('ловушка: ничего не отправляем', async () => { const r = await run({ ...good, site: 'x' }); assert.equal(r.s, 200); assert.equal(r.sent.length, 0); });
test('лимит без проверки: 2 в час с адреса, 20 в день всего', async () => {
  const env = { TURNSTILE_SECRET: 's', LIMITS: kv() };
  assert.deepEqual([(await run(good, { env })).s, (await run(good, { env })).s, (await run(good, { env })).s], [200, 200, 429]);
  let ok = 0; for (let i = 0; i < 30; i++) if ((await run(good, { env, ip: '2.2.2.' + i })).s === 200) ok++;
  assert.equal(ok, 18);
});
test('лимит с проверкой: 6 в час', async () => { const env = { TURNSTILE_SECRET: 's', LIMITS: kv() }; const s = []; for (let i = 0; i < 7; i++) s.push((await run({ ...good, token: 't' }, { env })).s); assert.deepEqual(s, [200, 200, 200, 200, 200, 200, 429]); });
test('чужой сайт, GET, мусор, пустые и огромные', async () => {
  assert.equal((await run(good, { origin: 'https://evil.com' })).s, 403);
  assert.equal((await run(good, { method: 'GET' })).s, 405);
  assert.equal((await run('{')).s, 400); assert.equal((await run('null')).s, 400);
  assert.equal((await run({ ...good, dom: '' })).s, 400); assert.equal((await run('"' + 'x'.repeat(9000) + '"')).s, 413);
});
test('прежний приёмник упал: честная ошибка', async () => assert.equal((await run({ ...good, token: 't' }, { target: 500 })).s, 502));
test('поля режутся', async () => { const r = await run({ ...good, name: 'я'.repeat(500), token: 't' }); assert.equal(r.sent[0].name.length, 80); });
