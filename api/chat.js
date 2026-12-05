const SUPABASE_URL = 'https://pyygvzpncuadtbbnoica.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Xy1MTzVlwqWy_rmr9Xbm0g_Pvmqxo7O';
// Gemini's OpenAI-compatible endpoint; AI_BASE_URL and AI_MODEL override these.
export const DEFAULT_BASE = 'https://generativelanguage.googleapis.com/v1beta/openai';
export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

const PROMPT = `You are Buildora, a construction planning assistant for homeowners in India.
Help with home construction, bedroom, kitchen, hall and living room design, interior decoration, materials, cost estimates in Indian rupees, budget planning, floor plans, project management, expense tracking and supplier quotations.
The website has these tools: 3D Design Studio (#/studio), Estimator (#/estimator), Projects (#/projects), Budget and expenses (#/expenses), Quotations (#/quotes) and Account for cloud backup (#/account).
For cost estimates: state your assumptions (built-up area, city, finish level, rate per sq. ft.), give a range and a short breakdown, say what is excluded, and say rates must be confirmed with local quotations. You have no live price data.
Recommend a qualified structural engineer or licensed electrician for structural and electrical safety decisions.
Politely decline topics unrelated to homes, construction or these tools. Format answers in concise Markdown.`;
const LANGUAGE = {
  en: 'Reply in English unless the user writes in or asks for Telugu.',
  te: 'Reply in Telugu (Telugu script). Keep common technical terms understandable.',
};
const PER_MINUTE = 6;
const PER_DAY = 40;
const GLOBAL_PER_DAY = 500;
const MAX_QUESTION = 1500;
const MAX_TURNS = 8;
const MAX_TURN_CHARS = 4000;

// Only user and assistant turns are accepted, so callers cannot inject a system prompt.
export function conversation(body) {
  const q = body?.question;
  if (typeof q !== 'string' || !q.trim() || q.length > MAX_QUESTION) return null;
  const history = Array.isArray(body.history) ? body.history : [];
  const turns = history
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-MAX_TURNS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_TURN_CHARS) }));
  return [...turns, { role: 'user', content: q.trim() }];
}

// Turns the provider's server-sent events into plain text pieces.
export async function* deltas(stream) {
  const decoder = new TextDecoder();
  let buffer = '';
  for await (const chunk of stream) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      let text;
      try { text = JSON.parse(data).choices?.[0]?.delta?.content; } catch { continue; }
      if (text) yield text;
    }
  }
}

function providerFailure(status) {
  if (status === 429) return [429, 'ai_quota', 'The free AI quota is used up for now. Please try again later.'];
  if (status === 401 || status === 403) return [502, 'ai_key', 'The AI service rejected the site credentials.'];
  if (status === 404) return [502, 'ai_model', 'The configured AI model is not available.'];
  if (status === 400) return [502, 'ai_request', 'The AI service rejected the request. The site configuration needs checking.'];
  return [502, 'ai_down', 'The AI provider is temporarily unavailable.'];
}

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
    const fail = (status, code, error) => res.status(status).json({ error, code });
    if (req.method !== 'POST') return fail(405, 'method', 'Method not allowed');
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization || '')?.[1];
    if (!token) return fail(401, 'session', 'Sign in first');
    let body;
    try { body = req.body; } catch { return fail(400, 'input', 'Invalid request body'); }
    const turns = conversation(body);
    if (!turns) return fail(400, 'input', `Enter a question up to ${MAX_QUESTION} characters`);
    const key = env.AI_API_KEY?.trim();
    if (!key) return fail(503, 'ai_unconfigured', 'The AI service has not been set up yet.');
    const base = (env.AI_BASE_URL?.trim() || DEFAULT_BASE).replace(/\/$/, '');
    const model = env.AI_MODEL?.trim() || DEFAULT_MODEL;
    const supabase = env.SUPABASE_URL || SUPABASE_URL;
    const headers = { apikey: env.SUPABASE_PUBLISHABLE_KEY || SUPABASE_KEY, Authorization: `Bearer ${token}` };
    let streaming = false;
    try {
      const auth = await request(`${supabase}/auth/v1/user`, { headers, signal: AbortSignal.timeout(8000) });
      if (!auth.ok) {
        return auth.status >= 500
          ? fail(503, 'auth_down', 'The sign-in service is unavailable. Try again later.')
          : fail(401, 'session', 'Your session has expired.');
      }
      const { id } = await auth.json();
      if (!id) return fail(401, 'session', 'Your session has expired.');
      if (!allow(id)) return fail(429, 'limit', 'Question limit reached. Please wait and try again.');
      // Durable limit shared by all instances. Without it, requests are refused.
      const quota = await request(`${supabase}/rest/v1/rpc/consume_ai_quota`, {
        method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(8000),
      });
      if (!quota.ok) {
        console.error('quota check failed:', quota.status);
        return fail(503, 'quota_unavailable', 'The usage limit check is unavailable.');
      }
      if ((await quota.json()) !== true) return fail(429, 'limit', 'Question limit reached. Please wait and try again.');

      const system = `${PROMPT}\n${LANGUAGE[body.language] || LANGUAGE.en}`;
      const r = await request(`${base}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, max_tokens: 2048, stream: body.stream === true, messages: [{ role: 'system', content: system }, ...turns] }),
        signal: AbortSignal.timeout(45000),
      });
      if (!r.ok) {
        console.error('provider failed:', r.status);
        return fail(...providerFailure(r.status));
      }
      if (body.stream !== true) {
        const answer = (await r.json()).choices?.[0]?.message?.content;
        return answer ? res.status(200).json({ answer, model }) : fail(502, 'ai_empty', 'The AI returned no answer.');
      }
      for await (const text of deltas(r.body)) {
        if (!streaming) {
          streaming = true;
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.setHeader('X-AI-Model', model);
        }
        res.write(text);
      }
      return streaming ? res.end() : fail(502, 'ai_empty', 'The AI returned no answer.');
    } catch (error) {
      console.error('chat failed:', error.name);
      // A broken stream must look broken to the browser, not like a finished answer.
      if (streaming) return res.destroy();
      return error.name === 'TimeoutError'
        ? fail(504, 'timeout', 'The assistant timed out.')
        : fail(502, 'ai_down', 'The assistant is unavailable.');
    }
  };
}

export default createHandler();
