import { useState } from 'react';
import { useApp } from '../context.js';
import { CATEGORIES } from '../lib/workspace.js';
import { inr } from '../lib/cost.js';
import { downloadCsv } from '../lib/csv.js';
import { Empty, Field, Meter, PageHead } from '../components/ui.jsx';

const blank = { name: '', amount: '', category: CATEGORIES[0] };

export default function Expenses() {
  const { data, setData, notify } = useApp();
  const [form, setForm] = useState(blank);
  const spent = data.expenses.reduce((s, e) => s + e.amount, 0);
  const used = data.budget ? Math.round((spent / data.budget) * 100) : 0;

  function add(e) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!form.name.trim() || !(amount > 0)) return notify('Enter a description and a positive amount.', 'error');
    setData((d) => ({ ...d, expenses: [...d.expenses, { ...form, name: form.name.trim(), amount, id: crypto.randomUUID() }] }));
    setForm({ ...blank, category: form.category });
    return notify('Expense recorded.');
  }

  return (
    <section>
      <PageHead eyebrow="Manage" title="Budget and expenses" />
      <div className="grid">
        <div className="card">
          <Field label="Total budget (₹)"><input type="number" min="0" value={data.budget || ''} onChange={(e) => setData((d) => ({ ...d, budget: Math.max(0, Number(e.target.value) || 0) }))} /></Field>
          <p className="total" data-testid="spent">{inr(spent)}</p>
          <p>{data.budget ? `${used}% of budget used · ${inr(data.budget - spent)} remaining` : 'Set a budget to track what remains.'}</p>
          {data.budget > 0 && <Meter value={used} label="Budget used" />}
          {data.budget > 0 && spent > data.budget && <p className="warning" role="alert">Spending is over budget.</p>}
        </div>
        <form className="card" onSubmit={add}>
          <Field label="Description"><input required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Amount (₹)"><input required type="number" min="1" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
          <Field label="Category"><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <button>Record expense</button>
        </form>
      </div>
      {data.expenses.length === 0 ? <Empty>No expenses recorded.</Empty> : (
        <div className="scroll" tabIndex={0} role="region" aria-label="Expense list"><table>
          <thead><tr><th>Description</th><th>Category</th><th>Amount</th><th><span className="sr">Actions</span></th></tr></thead>
          <tbody>{data.expenses.map((x) => <tr key={x.id}><td>{x.name}</td><td>{x.category}</td><td>{inr(x.amount)}</td><td><button className="danger" aria-label={`Remove ${x.name}`} onClick={() => setData((d) => ({ ...d, expenses: d.expenses.filter((y) => y.id !== x.id) }))}>Remove</button></td></tr>)}</tbody>
        </table></div>
      )}
      <button disabled={!data.expenses.length} onClick={() => downloadCsv('buildora-expenses.csv', ['Description', 'Category', 'Amount INR'], data.expenses.map((x) => [x.name, x.category, x.amount]))}>Export CSV</button>
    </section>
  );
}
