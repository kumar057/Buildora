import {
  BoxGeometry, ConeGeometry, CylinderGeometry, DirectionalLight, Group, HemisphereLight, IcosahedronGeometry,
  Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, WebGLRenderer,
} from 'three';

const FRAME_MS = 1000 / 30; // A slow turntable does not need more, and this spares mobile GPUs.

export function createHero(host) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) throw new Error('WebGL unavailable');
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  host.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.1, 80);
  camera.position.set(10, 7.5, 12);
  camera.lookAt(0, 1.3, 0);
  const sun = new DirectionalLight(0xffdfab, 3);
  sun.position.set(5, 9, 6);
  scene.add(new HemisphereLight(0xfff3df, 0x304b3d, 2.4), sun);

  const house = new Group();
  house.rotation.y = -0.15;
  scene.add(house);

  const material = (color, extra) => new MeshStandardMaterial({ color, roughness: 0.75, ...extra });
  const m = {
    wall: material(0xe9dfca), dark: material(0x2f473c), gold: material(0xc4a065), lawn: material(0x45674a),
    leaf: material(0x5f8a58, { flatShading: true }), wood: material(0x73543a),
    glass: material(0x8dc0c6, { roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.8 }),
    rail: material(0xbfe0e2, { roughness: 0.1, transparent: true, opacity: 0.4 }),
    water: material(0x4e9fb4, { roughness: 0.1, metalness: 0.3 }),
  };
  const add = (geometry, mat, x, y, z) => {
    const mesh = new Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    house.add(mesh);
    return mesh;
  };
  const box = (x, y, z, w, h, d, mat) => add(new BoxGeometry(w, h, d), mat, x, y, z);

  // Garden
  add(new CylinderGeometry(5.2, 5.4, 0.35, 48), m.lawn, 0, -0.2, 0);
  box(0, 0, 3.3, 1, 0.05, 2.2, m.wall);
  box(2.9, 0.02, 2.7, 2, 0.06, 1.3, m.water);
  // Ground floor
  box(-1, 1, 0, 3.7, 2, 3.8, m.wall);
  box(1.8, 1, 0, 1.8, 2, 3.8, m.glass);
  box(0, 2.1, 0, 6, 0.22, 4.3, m.dark);
  for (const x of [-2.2, -1, 0.3]) box(x, 0.95, 1.93, 0.8, 1.45, 0.08, m.glass);
  // Upper floor, balcony and roof
  box(0.3, 3.02, -0.3, 4.4, 1.65, 3, m.wall);
  box(0.3, 3.93, -0.3, 4.8, 0.2, 3.4, m.dark);
  for (const x of [-1, 0.25, 1.5]) box(x, 3, 1.23, 0.85, 1.15, 0.08, m.glass);
  box(0.3, 2.28, 1.8, 4.4, 0.14, 1.3, m.gold);
  box(0.3, 2.65, 2.42, 4.4, 0.6, 0.05, m.rail);
  box(0.3, 2.97, 2.42, 4.45, 0.06, 0.09, m.gold);
  // Planting
  for (const [x, z, s] of [[-3.7, 1.8, 1], [-3.9, -1.6, 1.2], [3.8, -1.9, 0.9], [1.6, -3.6, 1]]) {
    add(new CylinderGeometry(0.09, 0.13, 1.1 * s, 7), m.wood, x, 0.5 * s, z);
    add(new IcosahedronGeometry(0.65 * s, 1), m.leaf, x, 1.35 * s, z);
  }
  for (const x of [-2.6, -1.8, -1]) add(new IcosahedronGeometry(0.3, 0), m.leaf, x, 0.2, 2.5);
  for (const x of [-4, 3.2]) add(new ConeGeometry(0.35, 1.2, 8), m.leaf, x, 0.55, x < 0 ? 0.2 : -3);

  const exterior = [...house.children];
  const rooms = {};
  function room(name, furnish) {
    const group = new Group(); house.add(group); group.visible = false; rooms[name] = group;
    function b(x,y,z,w,h,d,mat){const mesh = new Mesh(new BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);group.add(mesh);}
    b(0,-.1,0,6,.2,5,m.wood);b(0,1.5,-2.45,6,3,.15,m.wall);b(-2.95,1.5,0,.15,3,5,m.wall);
    b(.9,1.8,-2.34,2.2,1.5,.08,m.glass);b(.9,1.8,-2.27,.07,1.5,.05,m.gold);
    furnish(b);
  }
  room('Bedroom',b=>{
    b(-.8,.35,-.7,2.3,.5,3,m.wood);b(-.8,.7,-.7,2.2,.25,2.9,m.wall);b(-.8,1,-2,2.4,1.5,.18,m.dark);
    for(const x of [-1.35,-.25])b(x,.9,-1.65,.85,.2,.55,m.wall);
    b(-.8,.86,.1,2.2,.12,1.5,m.gold);b(-2.35,.4,-1.6,.65,.8,.65,m.wood);b(1.9,1,-1.65,1.2,2,1,m.dark);
  });
  room('Kitchen',b=>{
    b(0,.5,-1.9,5.5,1,.85,m.dark);b(0,1.04,-1.9,5.5,.12,.95,m.wall);
    b(-2.3,1.9,-1.95,1.1,.85,.65,m.wood);b(-.6,2.1,-2,2,.8,.6,m.wood);
    b(0,.5,.5,2.8,1,1.1,m.wood);b(0,1.05,.5,3,.15,1.3,m.wall);
    b(1.5,1.08,-1.9,.9,.04,.65,m.glass);b(-1.3,1.12,-1.9,.9,.06,.6,m.dark);
    for(const x of [-.8,.8]){b(x,.35,1.7,.12,.7,.12,m.gold);b(x,.75,1.7,.65,.12,.65,m.dark);}
  });
  room('Hall',b=>{
    b(-.7,.3,-1.4,3.6,.6,1.1,m.wall);b(-.7,.85,-1.9,3.6,.7,.3,m.wall);
    for(const x of [-2.4,1])b(x,.7,-1.4,.3,.65,1.1,m.wall);
    b(0,.35,.3,1.7,.14,1,m.gold);b(0,.15,.3,.12,.3,.12,m.wood);
    b(-2.5,.02,.2,.7,.04,3,m.gold);b(2.1,.35,-1.9,1.1,.7,.6,m.wood);b(2.1,1.1,-2.2,1.1,.8,.08,m.dark);
  });
  const render = () => renderer.render(scene, camera);
  let paused = true;
  let visible = true;
  let last = 0;
  const frame = (time) => {
    if (time - last < FRAME_MS) return;
    house.rotation.y += Math.min(time - last, 100) * 0.00022;
    last = time;
    render();
  };
  const update = () => renderer.setAnimationLoop(!paused && visible && !document.hidden ? frame : null);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 46 : 38;
    camera.updateProjectionMatrix();
    render();
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  const views = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
  views.observe(host);
  document.addEventListener('visibilitychange', update);

  let dragX = null;
  canvas.addEventListener('pointerdown', (e) => { dragX = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    house.rotation.y += (e.clientX - dragX) * 0.012;
    dragX = e.clientX;
    render();
  });
  const release = () => { dragX = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  resize();

  return {
    setView(name) { exterior.forEach(o => { o.visible = name === 'Exterior'; }); Object.entries(rooms).forEach(([key, group]) => { group.visible = key === name; }); house.rotation.y = -0.15; render(); },
    setPaused(value) { paused = value; update(); },
    dispose() {
      renderer.setAnimationLoop(null);
      sizes.disconnect();
      views.disconnect();
      document.removeEventListener('visibilitychange', update);
      house.traverse((o) => o.geometry?.dispose());
      Object.values(m).forEach((x) => x.dispose());
      renderer.dispose();
      canvas.remove();
    },
  };
}
