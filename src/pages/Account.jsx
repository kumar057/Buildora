import { useEffect, useState } from 'react';
import { useApp } from '../context.js';
import { db, friendly } from '../lib/supabase.js';
import { Field, PageHead } from '../components/ui.jsx';
import Backup from '../components/Backup.jsx';

const TITLES = { signin: 'Sign in', register: 'Create account', forgot: 'Reset your password' };

export default function Account() {
  const { user, notify, recovery, setRecovery } = useApp();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { setName(user?.user_metadata?.full_name || ''); setPassword(''); }, [user]);

  async function run(action, success) {
    setBusy(true);
    try {
      const { data, error } = await action();
      if (error) throw error;
      if (success) notify(typeof success === 'function' ? success(data) : success);
      return true;
    } catch (e) {
      notify(friendly(e), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    const home = `${location.origin}/`;
    if (mode === 'forgot') return run(() => db.auth.resetPasswordForEmail(email, { redirectTo: `${home}?flow=recovery` }), 'If that address has an account, a reset link is on its way. Open it in this browser.');
    if (mode === 'register') return run(() => db.auth.signUp({ email, password, options: { emailRedirectTo: home } }), (d) => (d.session ? 'Account created.' : 'Check your email to confirm your account.'));
    return run(() => db.auth.signInWithPassword({ email, password }), 'Signed in.');
  }

  async function newPassword(e) {
    e.preventDefault();
    if (await run(() => db.auth.updateUser({ password }), 'Password updated.')) {
      setRecovery(false);
      setPassword('');
      history.replaceState(null, '', `${location.pathname}#/account`);
    }
  }

  const passwordField = (label, autoComplete) => (
    <Field label={label}><input type="password" required minLength={8} autoComplete={autoComplete} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
  );

  if (user) {
    return (
      <section>
        <PageHead eyebrow="Account" title={recovery ? 'Choose a new password' : 'Your profile'}>{user.email}</PageHead>
        <div className="grid">
          {!recovery && (
            <form className="card" onSubmit={(e) => { e.preventDefault(); run(() => db.auth.updateUser({ data: { full_name: name.trim() } }), 'Profile saved.'); }}>
              <Field label="Full name"><input maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <button disabled={busy}>Save profile</button>
            </form>
          )}
          <form className="card" onSubmit={newPassword}>{passwordField('New password', 'new-password')}<button disabled={busy}>Update password</button></form>
          <Backup />
        </div>
        <button disabled={busy} onClick={() => run(() => db.auth.signOut(), 'Signed out. Browser data remains on this device.')}>Sign out</button>
      </section>
    );
  }

  return (
    <section className="narrow">
      <PageHead eyebrow="Account" title={TITLES[mode]} />
      {recovery && <p className="warning">Waiting for the reset session. If nothing happens, the link may have expired: request a new one.</p>}
      <form className="card" onSubmit={submit}>
        <Field label="Email"><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        {mode !== 'forgot' && passwordField('Password', mode === 'register' ? 'new-password' : 'current-password')}
        <button disabled={busy}>{busy ? 'Please wait…' : { signin: 'Sign in', register: 'Register', forgot: 'Send reset link' }[mode]}</button>
        {mode === 'signin' && <button type="button" className="ghost" disabled={busy} onClick={() => run(() => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/` } }))}>Continue with Google</button>}
        <div className="row">
          {mode !== 'signin' && <button type="button" className="text" onClick={() => setMode('signin')}>Back to sign in</button>}
          {mode === 'signin' && <button type="button" className="text" onClick={() => setMode('register')}>Create an account</button>}
          {mode === 'signin' && <button type="button" className="text" onClick={() => setMode('forgot')}>Forgot password?</button>}
        </div>
      </form>
      <p><a href="#/dashboard">Continue as guest</a></p>
    </section>
  );
}
