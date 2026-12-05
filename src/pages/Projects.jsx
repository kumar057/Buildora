import { useState } from 'react';
import { useApp } from '../context.js';
import { STAGES, stageProgress } from '../lib/workspace.js';
import { downloadCsv } from '../lib/csv.js';
import { Empty, Field, Meter, PageHead } from '../components/ui.jsx';

export default function Projects() {
  const { data, setData, notify } = useApp();
  const [name, setName] = useState('');
  const [stage, setStage] = useState(STAGES[0]);
  const update = (id, patch) => setData((d) => ({ ...d, projects: d.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));

  function add(e) {
    e.preventDefault();
    if (!name.trim()) return notify('Enter a project name.', 'error');
    setData((d) => ({ ...d, projects: [...d.projects, { id: crypto.randomUUID(), name: name.trim(), stage, progress: stageProgress(stage), amount: 0 }] }));
    setName('');
    return notify('Project added.');
  }

  return (
    <section>
      <PageHead eyebrow="Build" title="Projects and progress" />
      <form className="card row" onSubmit={add}>
        <Field label="Project name"><input value={name} maxLength={100} required onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Stage"><select value={stage} onChange={(e) => setStage(e.target.value)}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <button>Add project</button>
      </form>
      {data.projects.length === 0 && <Empty>No projects yet.</Empty>}
      <div className="grid">
        {data.projects.map((p) => (
          <article className="card" key={p.id}>
            <h2>{p.name}</h2>
            <Field label="Current stage"><select value={p.stage} onChange={(e) => update(p.id, { stage: e.target.value, progress: stageProgress(e.target.value) })}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select></Field>
            <Field label={`Progress: ${p.progress}%`}><input type="range" min="0" max="100" step="5" value={p.progress} onChange={(e) => update(p.id, { progress: Number(e.target.value) })} /></Field>
            <Meter value={p.progress} label={`${p.name} progress`} />
            <button className="danger" onClick={() => confirm(`Remove ${p.name}?`) && setData((d) => ({ ...d, projects: d.projects.filter((x) => x.id !== p.id) }))}>Remove</button>
          </article>
        ))}
      </div>
      <button disabled={!data.projects.length} onClick={() => downloadCsv('buildora-projects.csv', ['Name', 'Stage', 'Progress %'], data.projects.map((p) => [p.name, p.stage, p.progress]))}>Export CSV</button>
    </section>
  );
}
