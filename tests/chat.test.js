import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../api/chat.js';

const env = { AI_API_KEY: 'k', AI_BASE_URL: 'https://ai.test/v1', AI_MODEL: 'm' };
const ok = async (url) => (url.includes('/rpc/')
  ? { ok: true, status: 200, json: async () => true }
  : url.includes('/auth/')
  ? { ok: true, json: async () => ({ id: 'u1' }) }
  : { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'answer' } }] }) });

async function call(handler, { method = 'POST', token = 't', question = 'hi' } = {}) {
  const res = { setHeader() {}, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: { question } }, res);
  return res;
}

test('rejects bad method, missing token and bad input', async () => {
  const h = createHandler({ fetch: ok, env });
  assert.equal((await call(h, { method: 'GET' })).code, 405);
  assert.equal((await call(h, { token: '' })).code, 401);
  assert.equal((await call(h, { question: 'x'.repeat(1501) })).code, 400);
});

test('reports missing provider and invalid session', async () => {
  assert.equal((await call(createHandler({ fetch: ok, env: {} }))).code, 503);
  assert.equal((await call(createHandler({ fetch: async () => ({ ok: false }), env }))).code, 401);
});

test('answers, then rate limits', async () => {
  const h = createHandler({ fetch: ok, env, now: () => 1000 });
  for (let i = 0; i < 6; i += 1) assert.equal((await call(h)).body.answer, 'answer');
  assert.equal((await call(h)).code, 429);
});

test('timeouts return 504', async () => {
  const h = createHandler({ fetch: async () => { throw Object.assign(new Error('slow'), { name: 'TimeoutError' }); }, env });
  assert.equal((await call(h)).code, 504);
});

test('database quota is enforced, and tolerated when not installed', async () => {
  const withQuota = (quota) => async (url) => (url.includes('/rpc/') ? quota : ok(url));
  const used = createHandler({ fetch: withQuota({ ok: true, status: 200, json: async () => false }), env });
  assert.equal((await call(used)).code, 429);
  const missing = createHandler({ fetch: withQuota({ ok: false, status: 404 }), env });
  assert.equal((await call(missing)).code, 200);
  const broken = createHandler({ fetch: withQuota({ ok: false, status: 500 }), env });
  assert.equal((await call(broken)).code, 503);
});
