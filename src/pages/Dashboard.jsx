import { useApp } from '../context.js';
import { inr } from '../lib/cost.js';
import { Empty, Meter, PageHead } from '../components/ui.jsx';
import Backup from '../components/Backup.jsx';

export default function Dashboard() {
  const { data, user } = useApp();
  const spent = data.expenses.reduce((s, e) => s + e.amount, 0);
  const average = data.projects.length ? Math.round(data.projects.reduce((s, p) => s + p.progress, 0) / data.projects.length) : 0;
  const stats = [
    ['Projects', data.projects.length], ['Average progress', `${average}%`],
    ['Total spent', inr(spent)], ['Budget remaining', data.budget ? inr(data.budget - spent) : 'Not set'],
    ['Quotations', data.quotes.length],
  ];
  return (
    <section>
      <PageHead eyebrow="Overview" title="Dashboard">{user ? `Signed in as ${user.email}` : 'Guest mode: data stays in this browser.'}</PageHead>
      <dl className="stats">{stats.map(([k, v]) => <div className="card" key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="grid">
        <div className="card">
          <h2>Project progress</h2>
          {data.projects.length === 0 ? <Empty>No projects yet. <a href="#/projects">Add your first project</a>.</Empty>
            : data.projects.map((p) => <div key={p.id}><p>{p.name} · {p.stage} · {p.progress}%</p><Meter value={p.progress} label={`${p.name} progress`} /></div>)}
        </div>
        <Backup />
      </div>
    </section>
  );
}
