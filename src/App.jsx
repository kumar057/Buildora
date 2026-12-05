import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AppContext } from './context.js';
import { db, friendly } from './lib/supabase.js';
import { KEY, load } from './lib/workspace.js';
import Chat from './components/Chat.jsx';
import Boundary from './components/Boundary.jsx';
import Home from './pages/Home.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Estimator from './pages/Estimator.jsx';
import Projects from './pages/Projects.jsx';
import Expenses from './pages/Expenses.jsx';
import Quotes from './pages/Quotes.jsx';
import Account from './pages/Account.jsx';
import NotFound from './pages/NotFound.jsx';

const Studio = lazy(() => import('./pages/Studio.jsx'));

const ROUTES = {
  '/': ['Home', Home], '/dashboard': ['Dashboard', Dashboard], '/studio': ['3D Studio', Studio],
  '/estimator': ['Estimator', Estimator], '/projects': ['Projects', Projects],
  '/expenses': ['Budget', Expenses], '/quotes': ['Quotations', Quotes], '/account': ['Account', Account],
};
const path = () => location.hash.replace(/^#/, '') || '/';
const params = new URLSearchParams(location.search);

export default function App() {
  const [route, setRoute] = useState(path);
  const [user, setUser] = useState(null);
  const [recovery, setRecovery] = useState(params.get('flow') === 'recovery');
  const [toast, setToast] = useState(null);
  const [data, setData] = useState(() => load(window.localStorage));

  const notify = useCallback((message, kind = 'success') => setToast({ message, kind, at: Date.now() }), []);

  useEffect(() => {
    const change = () => { setRoute(path()); window.scrollTo(0, 0); };
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);

  useEffect(() => {
    const { data: sub } = db.auth.onAuthStateChange((event, session) => {
      // Anonymous guest sessions are only for the assistant, never shown as accounts.
      setUser(session?.user && !session.user.is_anonymous ? session.user : null);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
    });
    const failure = params.get('error_description');
    if (failure) notify(failure, 'error');
    if (failure || recovery) location.hash = '/account';
    db.auth.getSession().catch((e) => notify(friendly(e), 'error'));
    return () => sub.subscription.unsubscribe();
    // Runs once on startup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { notify('Browser storage is unavailable. Changes will not persist.', 'error'); }
  }, [data, notify]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const [title, Page] = ROUTES[route] ?? ['Not found', NotFound];
  useEffect(() => { document.title = `${title} · Buildora`; }, [title]);

  const value = useMemo(() => ({ user, data, setData, notify, recovery, setRecovery }), [user, data, notify, recovery]);

  return (
    <AppContext.Provider value={value}>
      <button className="skip" onClick={() => document.getElementById('main').focus()}>Skip to content</button>
      <header>
        <a className="brand" href="#/">BUILDORA</a>
        <nav aria-label="Main">
          {Object.entries(ROUTES).slice(1).map(([href, [label]]) => (
            <a key={href} href={`#${href}`} aria-current={route === href ? 'page' : undefined}>
              {href === '/account' && user ? 'Profile' : label}
            </a>
          ))}
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <Boundary key={route}>
          <Suspense fallback={<p className="loading" role="status">Loading…</p>}><Page /></Suspense>
        </Boundary>
      </main>
      <footer>
        <b className="brand">BUILDORA</b>
        <p>Concept planning tool. Confirm structural, legal and cost decisions with qualified local professionals.</p>
      </footer>
      <Chat />
      <div className="toasts" aria-live="polite">
        {toast && <div className={`toast ${toast.kind}`} key={toast.at}>{toast.message}<button aria-label="Dismiss notification" onClick={() => setToast(null)}>×</button></div>}
      </div>
    </AppContext.Provider>
  );
}
