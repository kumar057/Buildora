export class ChatError extends Error {
  constructor(message, status, code) { super(message); this.status = status; this.code = code; }
}

async function session(auth) {
  const { data, error } = await auth.getSession();
  if (!error && data.session) return data.session;
  const guest = await auth.signInAnonymously();
  if (guest.error || !guest.data.session) throw new ChatError('Guest AI access could not be started.', 0, 'guest');
  return guest.data.session;
}

// After a 401: refresh once; a guest whose session cannot be refreshed gets a new one.
async function renew(auth, old) {
  const { data, error } = await auth.refreshSession();
  if (!error && data.session) return data.session;
  if (!old.user?.is_anonymous) throw new ChatError('Your sign-in has expired. Please sign in again from the Account page.', 401, 'session');
  await auth.signOut({ scope: 'local' });
  return session(auth);
}

export async function askAssistant({ auth, question, history, language, onText, request = (...a) => fetch(...a), signal }) {
  let current = await session(auth);
  const send = () => request('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${current.access_token}` },
    body: JSON.stringify({ question, history, language, stream: true }),
    signal,
  });
  let r = await send();
  if (r.status === 401) { current = await renew(auth, current); r = await send(); }
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    throw new ChatError(body.error || `The AI service returned an error (${r.status}).`, r.status, body.code);
  }
  if ((r.headers.get('content-type') || '').includes('application/json')) {
    const { answer } = await r.json();
    if (!answer) throw new ChatError('The AI returned no answer.', 502, 'ai_empty');
    onText(answer);
    return answer;
  }
  const reader = r.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onText(text);
  }
  if (!text) throw new ChatError('The AI returned no answer.', 502, 'ai_empty');
  return text;
}
