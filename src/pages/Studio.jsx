import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context.js';
import { createScene } from '../lib/scene.js';
import { Field, PageHead } from '../components/ui.jsx';

const ANIMATIONS = [['orbit', '360° rotation'], ['assembly', 'Construction assembly'], ['explode', 'Exploded architecture'], ['tour', 'Interior camera tour'], ['manual', 'Manual']];

export default function Studio() {
  const { data, setData } = useApp();
  const { design } = data;
  const host = useRef(null);
  const scene = useRef(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState('exterior');
  const [light, setLight] = useState('day');
  const [angle, setAngle] = useState(40);
  const [animation, setAnimation] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'manual' : 'orbit'));

  useEffect(() => {
    try { scene.current = createScene(host.current); } catch { setFailed(true); return undefined; }
    return () => { scene.current.dispose(); scene.current = null; };
  }, []);
  useEffect(() => { scene.current?.build(design); }, [design]);
  useEffect(() => { scene.current?.set({ view, light, animation }); }, [view, light, animation]);

  const change = (k, v) => setData((d) => ({ ...d, design: { ...d.design, [k]: v } }));
  const select = (label, value, onChange, options) => (
    <Field label={label}><select value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
  );

  return (
    <section>
      <PageHead eyebrow="Design" title="3D house studio">Drag to rotate, pinch or scroll to zoom. A concept model, not an engineered plan.</PageHead>
      <div className="studio" ref={host} role="img" aria-label="Interactive three dimensional house and furnished room model">
        {failed && <p role="alert">3D graphics are unavailable on this device.</p>}
      </div>
      <div className="controls card">
        {select('Animation', animation, (v) => { setAnimation(v); if (v === 'tour' && view === 'exterior') setView('interior'); else if (animation === 'tour') scene.current?.rotate(angle); }, ANIMATIONS)}
        {select('View', view, setView, [['exterior', 'Exterior'], ['interior', 'Interior cutaway'], ['bedroom', 'Bedroom'], ['kitchen', 'Kitchen'], ['hall', 'Hall / Living room']])}
        {select('Lighting', light, setLight, [['day', 'Daylight'], ['sunset', 'Golden hour'], ['night', 'Night']])}
        {select('Floors', String(design.floors), (v) => change('floors', Number(v)), [['1', '1'], ['2', '2'], ['3', '3']])}
        {[['wall', 'Wall colour'], ['roof', 'Roof colour'], ['floor', 'Floor colour']].map(([k, label]) => (
          <Field key={k} label={label}><input type="color" value={design[k]} onChange={(e) => change(k, e.target.value)} /></Field>
        ))}
        <Field label={`Rotate: ${angle}°`}><input type="range" min="0" max="360" value={angle} onChange={(e) => { const a = Number(e.target.value); setAngle(a); setAnimation('manual'); scene.current?.rotate(a); }} /></Field>
        <button onClick={() => { setAnimation('manual'); setView('exterior'); setAngle(40); scene.current?.rotate(40); }}>Reset camera</button>
      </div>
    </section>
  );
}
