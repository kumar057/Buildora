import { useState } from 'react';
import { useApp } from '../context.js';
import { breakdown, estimate, inr } from '../lib/cost.js';
import { downloadCsv } from '../lib/csv.js';
import { Field, PageHead } from '../components/ui.jsx';

const FIELDS = [['area', 'Area per floor (sq ft)', 1, 100000], ['floors', 'Floors', 1, 10], ['rate', 'Rate (₹ per sq ft)', 1, 100000], ['contingency', 'Contingency (%)', 0, 50]];

export default function Estimator() {
  const { setData, notify } = useApp();
  const [form, setForm] = useState({ area: '1500', floors: '2', rate: '2200', contingency: '5' });
  const [server, setServer] = useState('');
  const n = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v === '' ? NaN : Number(v)]));
  const valid = FIELDS.every(([k, , min, max]) => n[k] >= min && n[k] <= max) && Number.isInteger(n.floors);
  const total = valid ? estimate(n.area, n.rate, n.floors, n.contingency) : null;
  const parts = valid ? breakdown(total) : [];

  async function verify() {
    setServer('Checking…');
    try {
      const r = await fetch('/api/estimate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(n), signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error();
      const body = await r.json();
      setServer(`Server calculation: ${inr(body.total)}`);
    } catch {
      setServer('Server check unavailable. The figure above was calculated in your browser.');
    }
  }

  return (
    <section>
      <PageHead eyebrow="Plan" title="Construction cost calculator">Preliminary figures from your own rate.</PageHead>
      <div className="grid">
        <div className="card">
          {FIELDS.map(([k, label, min, max]) => (
            <Field key={k} label={label}><input type="number" min={min} max={max} value={form[k]} onChange={(e) => { setForm({ ...form, [k]: e.target.value }); setServer(''); }} /></Field>
          ))}
        </div>
        <div className="card">
          <p className="eyebrow">Estimated construction cost</p>
          <p className="total" data-testid="total">{valid ? inr(total) : 'Enter valid values'}</p>
          <table><tbody>{parts.map((p) => <tr key={p.label}><th scope="row">{p.label}</th><td>{inr(p.amount)}</td></tr>)}</tbody></table>
          <p className="muted">Illustrative only. Excludes land and statutory fees.</p>
          <div className="row">
            <button disabled={!valid} onClick={() => downloadCsv('buildora-estimate.csv', ['Area', 'Floors', 'Rate', 'Contingency %', 'Total INR'], [[n.area, n.floors, n.rate, n.contingency, total]])}>Export CSV</button>
            <button disabled={!valid} onClick={() => { setData((d) => ({ ...d, budget: total })); notify('Saved as your project budget.'); }}>Use as budget</button>
            <button disabled={!valid} onClick={verify}>Verify on server</button>
          </div>
          <p role="status">{server}</p>
        </div>
      </div>
    </section>
  );
}
