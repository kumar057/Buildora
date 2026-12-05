import { useState } from 'react';
import { useApp } from '../context.js';
import { compareQuotes } from '../lib/workspace.js';
import { inr } from '../lib/cost.js';
import { downloadCsv } from '../lib/csv.js';
import { Empty, Field, PageHead } from '../components/ui.jsx';

const blank = { name: '', item: '', amount: '' };

export default function Quotes() {
  const { data, setData, notify } = useApp();
  const [form, setForm] = useState(blank);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  function add(e) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!form.name.trim() || !form.item.trim() || !(amount > 0)) return notify('Complete all fields with a positive amount.', 'error');
    setData((d) => ({ ...d, quotes: [...d.quotes, { id: crypto.randomUUID(), name: form.name.trim(), item: form.item.trim(), amount }] }));
    setForm({ ...blank, item: form.item });
    return notify('Quotation saved.');
  }

  return (
    <section>
      <PageHead eyebrow="Source" title="Supplier quotation comparison">Quotes for the same item are compared. Check that specifications match.</PageHead>
      <form className="card row" onSubmit={add}>
        <Field label="Supplier"><input required maxLength={100} value={form.name} onChange={set('name')} /></Field>
        <Field label="Material or service"><input required maxLength={100} value={form.item} onChange={set('item')} /></Field>
        <Field label="Quoted total (₹)"><input required type="number" min="1" step="0.01" value={form.amount} onChange={set('amount')} /></Field>
        <button>Save quotation</button>
      </form>
      {data.quotes.length === 0 && <Empty>No quotations yet.</Empty>}
      <div className="grid">
        {compareQuotes(data.quotes).map((g) => (
          <article className="card" key={g.item.toLowerCase()}>
            <h2>{g.item}</h2>
            {g.quotes.length > 1 && <p className="muted">Difference between highest and lowest: {inr(g.spread)}</p>}
            <ul className="list">{g.quotes.map((q, i) => (
              <li key={q.id}><span>{q.name} · {inr(q.amount)} {i === 0 && g.quotes.length > 1 && <em className="badge">Lowest</em>}</span>
                <button className="danger" aria-label={`Remove quote from ${q.name}`} onClick={() => setData((d) => ({ ...d, quotes: d.quotes.filter((y) => y.id !== q.id) }))}>Remove</button></li>
            ))}</ul>
          </article>
        ))}
      </div>
      <button disabled={!data.quotes.length} onClick={() => downloadCsv('buildora-quotations.csv', ['Supplier', 'Item', 'Amount INR'], data.quotes.map((q) => [q.name, q.item, q.amount]))}>Export CSV</button>
    </section>
  );
}
