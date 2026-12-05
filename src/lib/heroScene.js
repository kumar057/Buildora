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
