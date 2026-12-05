import { useState } from 'react';
import { useApp } from '../context.js';
import { db, friendly } from '../lib/supabase.js';
import { fromBackup } from '../lib/workspace.js';

export default function Backup() {
  const { user, data, setData, notify } = useApp();
  const [busy, setBusy] = useState(false);

  const row = async () => {
    const { data: found, error } = await db.from('workspaces').select('data').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return found?.data;
  };

  async function run(restore) {
    if (!confirm(restore ? 'Replace the data in this browser with your cloud backup?' : 'Replace your cloud backup with the data in this browser?')) return;
    setBusy(true);
    try {
      const existing = await row();
      if (restore) {
        const next = fromBackup(existing);
        if (!next) throw new Error('No cloud backup found yet.');
        setData(next);
        notify('Workspace restored.');
      } else {
        // Keep any older backup fields already stored in the row.
        const { error } = await db.from('workspaces').upsert({ user_id: user.id, data: { ...existing, v2: data }, updated_at: new Date().toISOString() });
        if (error) throw error;
        notify('Cloud backup saved.');
      }
    } catch (e) {
      notify(friendly(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h2>Cloud backup</h2>
      <p>{user ? 'Backup and restore run only when you ask.' : <><a href="#/account">Sign in</a> to save or restore your workspace.</>}</p>
      <div className="row">
        <button disabled={!user || busy} onClick={() => run(false)}>Save to cloud</button>
        <button disabled={!user || busy} onClick={() => run(true)}>Restore backup</button>
      </div>
      {busy && <p role="status">Working…</p>}
    </div>
  );
}
