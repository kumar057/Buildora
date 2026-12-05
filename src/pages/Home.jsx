import { useEffect, useRef, useState } from 'react';

function HeroModel(){
  const host=useRef(null);
  const [paused,setPaused]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const pause=useRef(paused);
  useEffect(()=>{pause.current=paused},[paused]);
  useEffect(()=>{
    let cancelled=false,cleanup=()=>{};
    const el=host.current;
    import('three').then(T=>{
      if(cancelled)return;
      let renderer;
      try{renderer=new T.WebGLRenderer({alpha:true,antialias:true})}catch{return}
      const scene=new T.Scene(), camera=new T.PerspectiveCamera(38,1,.1,80);
      camera.position.set(10,7,12);camera.lookAt(0,1.4,0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
      el.appendChild(renderer.domElement);
      const house=new T.Group();scene.add(house);
      scene.add(new T.HemisphereLight(0xfff3df,0x304b3d,2.5));
      const sun=new T.DirectionalLight(0xffdfab,3);sun.position.set(5,9,6);scene.add(sun);
      const mats=[0xe9dfca,0x34483e,0x779fa5,0xb68a55,0x536f52].map((color,i)=>new T.MeshStandardMaterial({color,roughness:i===2?.25:.75,metalness:i===2?.35:0}));
      function box(x,y,z,w,h,d,m){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mats[m]);mesh.position.set(x,y,z);house.add(mesh);return mesh}
      box(0,-.15,0,8,.3,6,1);box(-1,1,0,3.7,2,3.8,0);box(1.8,1,0,1.8,2,3.8,2);
      box(0,2.1,0,6,.22,4.3,1);box(.3,3,-.3,4.4,1.65,3,0);box(.3,3.9,-.3,4.8,.2,3.4,1);
      for(const x of [-2,-.7,.6])box(x,1.15,1.93,.9,1.4,.08,2);
      for(const x of [-1,.25,1.5])box(x,3,1.23,.85,1.15,.08,2);
      box(.3,2.25,1.8,4.4,.15,1.3,3);box(.3,2.65,2.42,4.4,.65,.06,2);
      for(const x of [-3,3]){box(x,.45,2.2,.13,.9,.13,3);const tree=new T.Mesh(new T.IcosahedronGeometry(.55,1),mats[4]);tree.position.set(x,1.15,2.2);house.add(tree)}
      const resize=()=>{const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.render(scene,camera)};
      const ro=new ResizeObserver(resize);ro.observe(el);resize();
      let visible=true;const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting});io.observe(el);
      renderer.setAnimationLoop(()=>{if(!visible||document.hidden)return;if(!pause.current)house.rotation.y+=.003;renderer.render(scene,camera)});
      cleanup=()=>{io.disconnect();ro.disconnect();renderer.setAnimationLoop(null);house.traverse(o=>{if(o.isMesh)o.geometry.dispose()});mats.forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove()};
    }).catch(()=>{});
    return()=>{cancelled=true;cleanup()};
  },[]);
  return <div className="hero-model"><div className="hero-canvas" ref={host} aria-hidden="true"/><span className="eyebrow">Concept residence · 3D preview</span><button className="ghost" type="button" onClick={()=>setPaused(p=>!p)}>{paused?'Play animation':'Pause animation'}</button></div>
}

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
