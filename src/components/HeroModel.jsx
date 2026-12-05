import { useEffect, useRef, useState } from 'react';

export default function HeroModel() {
  const host = useRef(null);
  const hero = useRef(null);
  const [view, setView] = useState('Exterior');
  const [status, setStatus] = useState('loading');
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    let cancelled = false;
    // Loaded after first paint so the headline never waits for Three.js.
    import('../lib/heroScene.js')
      .then(({ createHero }) => {
        if (cancelled) return;
        hero.current = createHero(host.current);
        setStatus('ready');
      })
      .catch(() => { if (!cancelled) setStatus('failed'); });
    return () => { cancelled = true; hero.current?.dispose(); hero.current = null; };
  }, []);

  useEffect(() => { hero.current?.setPaused(paused); }, [paused, status]);

  useEffect(() => { hero.current?.setView(view); }, [view, status]);

  return (
    <div className="hero-model">
      <div className="hero-canvas" ref={host} role="img" aria-label={view + " three dimensional architectural concept"}>
        {status === 'loading' && <p role="status">Loading 3D preview…</p>}
        {status === 'failed' && <p>3D preview is unavailable on this device. All planning tools still work.</p>}
      </div>
      <span className="eyebrow">{view} · 3D preview</span>
      {status === 'ready' && <label className="field"><span>Choose room view</span><select value={view} onChange={e => setView(e.target.value)}>{['Exterior','Bedroom','Kitchen','Hall'].map(name => <option key={name}>{name}</option>)}</select></label>}
      {status === 'ready' && <button className="ghost" type="button" onClick={() => setPaused((p) => !p)}>{paused ? 'Play animation' : 'Pause animation'}</button>}
    </div>
  );
}
