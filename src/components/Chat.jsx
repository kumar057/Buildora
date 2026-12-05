import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context.js';
import { db } from '../lib/supabase.js';
import { offlineAnswer } from '../lib/guide.js';

export default function Chat() {
  const { user } = useApp();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const log = useRef(null);

  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages, busy, open]);
  useEffect(() => { setMessages([]); }, [user?.is_anonymous ? null : user?.id]);

  async function ask(e) {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy) return;
    setQuestion('');
    setMessages((m) => [...m, { who: 'You', text: q }]);
    setBusy(true);
    let reply;
    try {
      const { data, error } = await db.auth.getSession();
      if (error) throw error;
      let session = data.session;
      if (!session) {
        const guest = await db.auth.signInAnonymously();
        if (guest.error) throw new Error('Guest AI is temporarily unavailable. ' + guest.error.message);
        session = guest.data.session;
      }
      if (!session) throw new Error('Unable to start an AI session.');
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ question: q }),
        signal: AbortSignal.timeout(30000),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok || !body.answer) throw new Error(body.error || 'The AI service is unavailable.');
      reply = { who: 'AI assistant', text: body.answer };
    } catch (err) {
      reply = { who: 'Offline guide (not AI)', text: offlineAnswer(q), note: err.message };
    }
    setMessages((m) => [...m, reply]);
    setBusy(false);
  }

  return (
    <aside className="chat" aria-label="Construction assistant">
      {open && (
        <div className="chatbox">
          <h2>Buildora assistant</h2>
          <p className="muted">{user ? 'AI answers when the service is available.' : 'Guest AI is available when the service is configured.'}</p>
          <div className="log" ref={log} role="log" tabIndex={0} aria-label="Conversation">
            {messages.length === 0 && <p className="muted">Ask about budgets, materials or project stages.</p>}
            {messages.map((m, i) => (
              <div key={i} className="msg"><b>{m.who}</b><p>{m.text}</p>{m.note && <small>{m.note}</small>}</div>
            ))}
            {busy && <p role="status">Thinking…</p>}
          </div>
          <form onSubmit={ask} className="row">
            <input aria-label="Your question" value={question} maxLength={1500} onChange={(e) => setQuestion(e.target.value)} placeholder="Your question" required />
            <button disabled={busy}>Send</button>
          </form>
        </div>
      )}
      <button className="chat-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close assistant' : 'Ask Buildora'}</button>
    </aside>
  );
}
