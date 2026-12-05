import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useApp } from '../context.js';
import { db } from '../lib/supabase.js';
import { offlineAnswer } from '../lib/guide.js';
import { askAssistant, ChatError } from '../lib/chatClient.js';

const Markdown = lazy(() => import('./Markdown.jsx'));

const SUGGESTIONS = {
  en: ['How much does a 1500 sq. ft. house cost in Hyderabad?', 'Suggest a modern bedroom design.', 'Give me a modular kitchen design.', 'How can I design a luxury living room?'],
  te: ['నిర్మాణ బడ్జెట్‌ను ఎలా ప్లాన్ చేయాలి?', 'ఆధునిక బెడ్‌రూమ్ డిజైన్ సూచించండి.', 'మాడ్యులర్ కిచెన్ డిజైన్ ఇవ్వండి.'],
};
const keyFor = (owner) => `buildora-chat:${owner}`;
const load = (owner) => {
  try { const list = JSON.parse(sessionStorage.getItem(keyFor(owner))); return Array.isArray(list) ? list : []; } catch { return []; }
};

function explain(err) {
  if (err instanceof ChatError) return err.message;
  if (err?.name === 'TimeoutError') return 'The assistant took too long to reply.';
  return 'Network problem. Check your connection and try again.';
}

function Conversation({ owner, signedIn }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState(() => load(owner));
  const [language, setLanguage] = useState('en');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(null);
  const log = useRef(null);
  const abort = useRef(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages, busy]);
  useEffect(() => {
    if (busy) return;
    try { sessionStorage.setItem(keyFor(owner), JSON.stringify(messages.slice(-40))); } catch { /* history is optional */ }
  }, [messages, busy, owner]);

  async function ask(q, before = messages) {
    if (!q || busy) return;
    const asked = [...before, { role: 'user', text: q }];
    setMessages(asked);
    setBusy(true);
    const controller = new AbortController();
    abort.current = controller;
    const timer = setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), 60000);
    let partial = '';
    const history = before.filter((m) => m.role === 'user' || m.kind === 'ai').map((m) => ({ role: m.role, content: m.text }));
    try {
      const text = await askAssistant({
        auth: db.auth, question: q, history, language, signal: controller.signal,
        onText: (t) => { partial = t; setMessages([...asked, { role: 'assistant', kind: 'ai', text: t }]); },
      });
      setMessages([...asked, { role: 'assistant', kind: 'ai', text }]);
    } catch (err) {
      setMessages([...asked, partial
        ? { role: 'assistant', kind: 'partial', text: partial, note: 'The reply was interrupted and may be incomplete.' }
        : { role: 'assistant', kind: 'offline', text: offlineAnswer(q, language), note: explain(err) }]);
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy) return;
    setQuestion('');
    ask(q);
  }

  const retry = (i) => ask(messages[i - 1].text, messages.slice(0, i - 1));

  async function copy(i) {
    try { await navigator.clipboard.writeText(messages[i].text); setCopied(i); } catch { setCopied(null); }
  }

  const waiting = busy && messages.at(-1)?.role === 'user';
  const labels = { ai: 'AI assistant', partial: 'AI assistant (incomplete)', offline: 'Offline guide (not AI)' };

  return (
    <>
      <p className="muted">{signedIn ? 'Signed in.' : 'Guest mode: no registration needed.'} Estimates are indicative only.</p>
      <div className="row chat-tools">
        <select aria-label="Reply language" value={language} onChange={(e) => setLanguage(e.target.value)}>
          <option value="en">English</option><option value="te">తెలుగు</option>
        </select>
        <button type="button" className="ghost" disabled={busy || !messages.length} onClick={() => setMessages([])}>Clear chat</button>
      </div>
      <div className="log" ref={log} role="log" tabIndex={0} aria-label="Conversation">
        {messages.length === 0 && (
          <div className="suggestions">
            {SUGGESTIONS[language].map((s) => <button type="button" className="ghost" key={s} onClick={() => ask(s)}>{s}</button>)}
          </div>
        )}
        {messages.map((m, i) => (m.role === 'user'
          ? <div key={i} className="msg user"><b>You</b><p>{m.text}</p></div>
          : (
            <div key={i} className={`msg ${m.kind}`}>
              <b>{labels[m.kind]}</b>
              <Suspense fallback={<p>{m.text}</p>}><Markdown text={m.text} /></Suspense>
              {m.note && <small>{m.note}</small>}
              {!(busy && i === messages.length - 1) && (
                <div className="msg-actions">
                  <button type="button" className="text" onClick={() => copy(i)}>{copied === i ? 'Copied' : 'Copy'}</button>
                  {i === messages.length - 1 && <button type="button" className="text" onClick={() => retry(i)}>Retry</button>}
                </div>
              )}
            </div>
          )))}
        {waiting && <p className="typing" role="status"><span className="sr">Assistant is typing</span><i /><i /><i /></p>}
      </div>
      <form onSubmit={submit} className="row">
        <input aria-label="Your question" value={question} maxLength={1500} onChange={(e) => setQuestion(e.target.value)} placeholder={language === 'te' ? 'మీ ప్రశ్న' : 'Your question'} required />
        <button disabled={busy}>{busy ? <span className="spinner" aria-label="Sending" /> : 'Send'}</button>
      </form>
    </>
  );
}

export default function Chat() {
  const { user } = useApp();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const owner = user?.id ?? 'guest';

  return (
    <aside className="chat" aria-label="Construction assistant">
      {seen && (
        <div className={`chatbox${open ? '' : ' closed'}`} inert={!open}>
          <h2>Buildora assistant</h2>
          <Conversation key={owner} owner={owner} signedIn={Boolean(user)} />
        </div>
      )}
      <button className="chat-toggle" aria-expanded={open} onClick={() => { setOpen(!open); setSeen(true); }}>{open ? 'Close assistant' : 'Ask Buildora'}</button>
    </aside>
  );
}
