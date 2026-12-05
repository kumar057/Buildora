import HeroModel from '../components/HeroModel.jsx';

const GALLERY = [
  ['photo-1600596542815-ffad4c1539a9', 'Contemporary living', 'Modern luxury home exterior'],
  ['photo-1600607687939-ce8a6c25118c', 'Interior inspiration', 'Open-plan architectural interior'],
  ['photo-1600566753086-00f18fb6b3ea', 'Material and space', 'Residential architectural details'],
];
const TOOLS = [
  ['studio', '3D design studio', 'Rotate, recolour and take apart a concept home.'],
  ['estimator', 'Cost calculator', 'Turn area, floors and rate into a clear budget.'],
  ['projects', 'Progress tracking', 'Follow every project from planning to handover.'],
  ['expenses', 'Budget and expenses', 'Record spending against your budget.'],
  ['quotes', 'Quotation comparison', 'Line up supplier prices item by item.'],
  ['account', 'Private cloud backup', 'Sign in to save and restore your workspace.'],
];
const src = (id, w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=75`;
const hide = (e) => { e.currentTarget.style.visibility = 'hidden'; };

export default function Home() {
  return (
    <>
      <div className="hero hero-architect">
        <img src={src('photo-1600596542815-ffad4c1539a9', 1800)} alt="" onError={hide} fetchPriority="high" />
        <div>
          <p className="eyebrow">Design · Plan · Build</p>
          <h1>Build your extraordinary.</h1>
          <p className="lead">Imagine your home, understand its cost and manage the build in one calm workspace.</p>
          <p className="actions"><a className="btn" href="#/studio">Explore the 3D studio</a><a className="btn ghost" href="#/dashboard">Continue as guest</a></p>
        </div>
        <HeroModel />
      </div>
      <section>
        <h2>Everything for the build</h2>
        <div className="grid">{TOOLS.map(([href, title, copy]) => <a className="card link" key={href} href={`#/${href}`}><h3>{title}</h3><p>{copy}</p></a>)}</div>
      </section>
      <section>
        <h2>Architecture collection</h2>
        <div className="gallery">{GALLERY.map(([id, caption, alt]) => <figure key={id}><img loading="lazy" src={src(id, 900)} alt={alt} onError={hide} /><figcaption>{caption}</figcaption></figure>)}</div>
        <p className="muted">Inspiration photography via Unsplash.</p>
      </section>
    </>
  );
}
