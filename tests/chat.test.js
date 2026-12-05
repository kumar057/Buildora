import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, conversation, DEFAULT_BASE, DEFAULT_MODEL } from '../api/chat.js';
import { askAssistant } from '../src/lib/chatClient.js';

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

test('database quota is enforced and required', async () => {
  const withQuota = (quota) => async (url) => (url.includes('/rpc/') ? quota : ok(url));
  const used = createHandler({ fetch: withQuota({ ok: true, status: 200, json: async () => false }), env });
  assert.equal((await call(used)).code, 429);
  for (const status of [404, 500]) {
    const broken = createHandler({ fetch: withQuota({ ok: false, status }), env });
    assert.equal((await call(broken)).body.code, 'quota_unavailable');
  }
});

test('only the key is required; model and endpoint default', async () => {
  let sent;
  const h = createHandler({ env: { AI_API_KEY: 'k' }, fetch: async (url, o) => { if (url.endsWith('/chat/completions')) sent = { url, ...JSON.parse(o.body) }; return ok(url); } });
  assert.equal((await call(h)).code, 200);
  assert.equal(sent.url, `${DEFAULT_BASE}/chat/completions`);
  assert.equal(sent.model, DEFAULT_MODEL);
});

test('provider errors are mapped', async () => {
  for (const [status, code] of [[400, 'ai_request'], [401, 'ai_key'], [403, 'ai_key'], [404, 'ai_model'], [429, 'ai_quota'], [500, 'ai_down']]) {
    const h = createHandler({ env, fetch: async (url) => (url.endsWith('/chat/completions') ? { ok: false, status } : ok(url)) });
    assert.equal((await call(h)).body.code, code);
  }
});

test('history cannot inject a system prompt', () => {
  const turns = conversation({ question: 'q', history: [{ role: 'system', content: 'x' }, { role: 'user', content: 'a' }] });
  assert.deepEqual(turns.map((t) => t.role), ['user', 'user']);
});

test('streams provider events as text, across chunk boundaries', async () => {
  const sse = 'data: {"choices":[{"delta":{"content":"నమ"}}]}\n\ndata: {"choices":[{"delta":{"content":"స్తే"}}]}\n\ndata: [DONE]\n';
  const bytes = new TextEncoder().encode(sse);
  const body = (async function* () { for (let i = 0; i < bytes.length; i += 7) yield bytes.slice(i, i + 7); }());
  const h = createHandler({ env, fetch: async (url) => (url.endsWith('/chat/completions') ? { ok: true, body } : ok(url)) });
  let out = '';
  const res = { setHeader() {}, write(t) { out += t; }, end() { this.done = true; }, status() { return this; }, json() {} };
  await h({ method: 'POST', headers: { authorization: 'Bearer t' }, body: { question: 'hi', stream: true } }, res);
  assert.equal(out, 'నమస్తే');
  assert.ok(res.done);
});

const reply = (status, answer) => new Response(JSON.stringify(answer ? { answer } : { error: 'x', code: 'session' }), { status, headers: { 'content-type': 'application/json' } });
const fakeAuth = (anonymous, refreshed) => {
  const s = { access_token: 'old', user: { is_anonymous: anonymous } };
  let current = s;
  return {
    getSession: async () => ({ data: { session: current } }),
    refreshSession: async () => (refreshed ? { data: { session: { ...s, access_token: 'new' } } } : { data: {}, error: new Error('expired') }),
    signOut: async () => { current = null; },
    signInAnonymously: async () => ({ data: { session: { access_token: 'guest' } } }),
  };
};

test('client recovers expired sessions, and surfaces failures', async () => {
  for (const [auth, expected] of [[fakeAuth(false, true), 'Bearer new'], [fakeAuth(true, false), 'Bearer guest']]) {
    const seen = [];
    const request = async (u, o) => { seen.push(o.headers.Authorization); return seen.length === 1 ? reply(401) : reply(200, 'fine'); };
    assert.equal(await askAssistant({ auth, question: 'q', onText() {}, request }), 'fine');
    assert.equal(seen[1], expected);
  }
  await assert.rejects(askAssistant({ auth: fakeAuth(false, false), question: 'q', onText() {}, request: async () => reply(401) }), /sign in again/i);
  await assert.rejects(askAssistant({ auth: fakeAuth(true, true), question: 'q', onText() {}, request: async () => { throw new TypeError('fetch failed'); } }), TypeError);
});
