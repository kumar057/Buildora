const SUPABASE_URL = 'https://pyygvzpncuadtbbnoica.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Xy1MTzVlwqWy_rmr9Xbm0g_Pvmqxo7O';
const PROMPT = 'You are Buildora, a construction planning assistant. Give concise practical guidance, label cost estimates as illustrative, and refer structural, electrical and legal decisions to qualified local professionals.';
const PER_MINUTE = 6;
const PER_DAY = 40;
const GLOBAL_PER_DAY = 500;

export function createHandler({ fetch: request = (...a) => fetch(...a), env = process.env, now = Date.now } = {}) {
  // First, a cheap per-instance guard in front of the database quota.
  const users = new Map();
  let all = [];

  function allow(id) {
    const t = now();
    const recent = (list) => list.filter((x) => t - x < 86400000);
    const mine = recent(users.get(id) || []);
    all = recent(all);
    if (all.length >= GLOBAL_PER_DAY || mine.length >= PER_DAY || mine.filter((x) => t - x < 60000).length >= PER_MINUTE) return false;
    mine.push(t);
    all.push(t);
    users.set(id, mine);
    return true;
  }

  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const fail = (status, error) => res.status(status).json({ error });
    if (req.method !== 'POST') return fail(405, 'Method not allowed');
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization || '')?.[1];
    if (!token) return fail(401, 'Sign in first');
    let q;
    try { q = req.body?.question; } catch { return fail(400, 'Invalid request body'); }
    if (typeof q !== 'string' || !q.trim() || q.length > 1500) return fail(400, 'Enter a question up to 1500 characters');
    const { AI_API_KEY: key, AI_BASE_URL: base, AI_MODEL: model } = env;
    if (!key || !base || !model) return fail(503, 'AI provider not configured');
    try {
      const auth = await request(`${env.SUPABASE_URL || SUPABASE_URL}/auth/v1/user`, {
        headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY || SUPABASE_KEY, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!auth.ok) return fail(401, 'Invalid session');
      const { id } = await auth.json();
      if (!id) return fail(401, 'Invalid session');
      if (!allow(id)) return fail(429, 'Question limit reached. Try again later.');
      // Durable limit shared by all instances. A 404 means the migration is not applied yet.
      const quota = await request(`${env.SUPABASE_URL || SUPABASE_URL}/rest/v1/rpc/consume_ai_quota`, {
        method: 'POST',
        headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY || SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
        signal: AbortSignal.timeout(8000),
      });
      if (!quota.ok && quota.status !== 404) return fail(503, 'Usage check unavailable. Try again later.');
      if (quota.ok && (await quota.json()) !== true) return fail(429, 'Question limit reached. Try again later.');
      const r = await request(`${base.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: 500, messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: q.trim() }] }),
        signal: AbortSignal.timeout(20000),
      });
      if (r.status === 429) return fail(429, 'The free AI quota is used up for now.');
      if (!r.ok) return fail(502, 'AI provider unavailable');
      const answer = (await r.json()).choices?.[0]?.message?.content;
      return answer ? res.status(200).json({ answer }) : fail(502, 'The AI returned no answer');
    } catch (error) {
      console.error('chat failed:', error.name);
      return error.name === 'TimeoutError' ? fail(504, 'The assistant timed out') : fail(502, 'Assistant unavailable');
    }
  };
}

export default createHandler();
