// Runs against a disposable local Supabase stack (see CI). Never point this at production.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { fromBackup, normalize } from '../../src/lib/workspace.js';

const { API_URL, ANON_KEY, SERVICE_ROLE_KEY } = process.env;
assert.match(API_URL || '', /127\.0\.0\.1|localhost/, 'integration tests only run against a local stack');

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const client = (key = ANON_KEY, storage = memory()) => createClient(API_URL, key, { auth: { storage, autoRefreshToken: false, persistSession: true } });
const admin = client(SERVICE_ROLE_KEY);
const stamp = Date.now();
const must = ({ data, error }) => { assert.ifError(error); return data; };

async function register(name) {
  const email = `${name}-${stamp}@example.com`;
  const password = 'Test-password-1';
  const link = must(await admin.auth.admin.generateLink({ type: 'signup', email, password }));
  const db = client();
  assert.ok((await db.auth.signInWithPassword({ email, password })).error, 'unverified email must not sign in');
  must(await db.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: 'signup' }));
  must(await db.auth.signOut());
  const storage = memory();
  const session = client(ANON_KEY, storage);
  const { user } = must(await session.auth.signInWithPassword({ email, password }));
  return { db: session, user, email, password, storage };
}

let a;
let b;

test('registration, email verification, login and session persistence', async () => {
  a = await register('a');
  b = await register('b');
  const reopened = client(ANON_KEY, a.storage);
  assert.equal(must(await reopened.auth.getSession()).session.user.id, a.user.id);
});

test('profile update', async () => {
  must(await a.db.auth.updateUser({ data: { full_name: 'Test Builder' } }));
  assert.equal(must(await a.db.auth.getUser()).user.user_metadata.full_name, 'Test Builder');
});

test('workspace insert, select, update and restore', async () => {
  const workspace = normalize({
    projects: [{ name: 'Villa', stage: 'Structure' }], expenses: [{ name: 'Cement', amount: 500, category: 'Materials' }],
    quotes: [{ name: 'Alpha', item: 'Steel', amount: 900 }], budget: 100000, design: { wall: '#aa5533', floors: 3 },
  });
  must(await a.db.from('workspaces').insert({ user_id: a.user.id, data: { v2: workspace } }));
  workspace.budget = 200000;
  must(await a.db.from('workspaces').upsert({ user_id: a.user.id, data: { v2: workspace } }));
  const row = must(await a.db.from('workspaces').select('data').single());
  assert.deepEqual(fromBackup(row.data), workspace);
});

test('another user and anonymous visitors cannot reach the data', async () => {
  assert.deepEqual(must(await b.db.from('workspaces').select('*')), []);
  assert.deepEqual(must(await b.db.from('workspaces').update({ data: {} }).eq('user_id', a.user.id).select()), []);
  assert.deepEqual(must(await b.db.from('workspaces').delete().eq('user_id', a.user.id).select()), []);
  assert.ok((await b.db.from('workspaces').insert({ user_id: a.user.id, data: {} })).error);
  assert.ok((await client().from('workspaces').select('*')).error);
});

test('AI quota allows six a minute and cannot be bypassed', async () => {
  for (let i = 0; i < 6; i += 1) assert.equal(must(await a.db.rpc('consume_ai_quota')), true);
  assert.equal(must(await a.db.rpc('consume_ai_quota')), false);
  assert.ok((await a.db.from('ai_usage').delete().eq('user_id', a.user.id)).error);
  assert.deepEqual(must(await b.db.from('ai_usage').select('*')), []);
  assert.ok((await client().rpc('consume_ai_quota')).error);
});

test('password reset and logout', async () => {
  const link = must(await admin.auth.admin.generateLink({ type: 'recovery', email: a.email }));
  const db = client();
  must(await db.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: 'recovery' }));
  must(await db.auth.updateUser({ password: 'Changed-password-2' }));
  must(await db.auth.signOut());
  assert.equal(must(await db.auth.getSession()).session, null);
  assert.ok((await client().auth.signInWithPassword({ email: a.email, password: a.password })).error);
  must(await client().auth.signInWithPassword({ email: a.email, password: 'Changed-password-2' }));
});

test('owner can delete their own test row', async () => {
  const fresh = client();
  must(await fresh.auth.signInWithPassword({ email: a.email, password: 'Changed-password-2' }));
  assert.equal(must(await fresh.from('workspaces').delete().eq('user_id', a.user.id).select()).length, 1);
});
