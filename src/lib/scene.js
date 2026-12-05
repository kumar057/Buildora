import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const LIGHTS = { day: ['#9fb8a8', '#fff0d6', 3, 2], sunset: ['#8a5a48', '#ffae65', 3, 1.4], night: ['#0b1424', '#9eb9ff', 0.7, 0.6] };

export function createScene(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 5;
  controls.maxDistance = 28;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;

  const hemi = new THREE.HemisphereLight(0xfff5df, 0x46564a, 2);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(6, 11, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 10, bottom: -4 });
  scene.add(hemi, sun);

  let house = new THREE.Group();
  let parts = [];
  let state = { view: 'exterior', light: 'day', animation: 'manual' };
  let started = performance.now();

  const clear = () => {
    scene.remove(house);
    house.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    parts = [];
    house = new THREE.Group();
  };

  function add(geometry, color, position, { shell = false, ground = false, ...material } = {}) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...material }));
    mesh.position.set(...position);
    mesh.castShadow = !ground;
    mesh.receiveShadow = true;
    mesh.userData.shell = shell;
    house.add(mesh);
    if (!ground) parts.push({ mesh, home: mesh.position.clone() });
    return mesh;
  }
  const box = (w, h, d, color, position, options) => add(new THREE.BoxGeometry(w, h, d), color, position, options);

  let floorCount = 2;

  function build({ wall, roof, floor, floors }) {
    floorCount = floors;
    clear();
    box(14, 0.2, 11, '#4f6650', [0, -0.12, 0], { ground: true });
    box(3, 0.04, 1.8, '#4f9bb0', [3.6, 0.01, 3.2], { ground: true, roughness: 0.15, metalness: 0.3 });
    box(1.1, 0.03, 3, '#c9bfa8', [0, 0.01, 3.6], { ground: true });
    const glass = { shell: true, transparent: true, opacity: 0.65, roughness: 0.1, metalness: 0.5 };
    for (let i = 0; i < floors; i += 1) {
      const y = i * 1.6;
      box(5.2, 0.14, 4, floor, [0, y + 0.09, 0]);
      box(5.2, 1.45, 0.16, wall, [0, y + 0.88, -1.92]);
      box(0.16, 1.45, 3.7, wall, [-2.52, y + 0.88, 0]);
      box(0.16, 1.45, 3.7, wall, [2.52, y + 0.88, 0], { shell: true });
      for (const x of [-2.2, 0, 2.2]) box(0.5, 1.45, 0.16, wall, [x, y + 0.88, 1.92], { shell: true });
      for (const x of [-1.1, 1.1]) box(1.7, 1.3, 0.06, '#8fc0c4', [x, y + 0.82, 1.92], glass);
      box(1.5, 0.35, 0.7, '#efe7d6', [-1.2, y + 0.34, -0.9]);
      box(1.5, 0.35, 0.18, '#efe7d6', [-1.2, y + 0.65, -1.25]);
      box(0.9, 0.3, 0.9, '#6d4c35', [0.9, y + 0.31, 0]);
      if (i > 0) {
        box(5.4, 0.1, 0.9, floor, [0, y + 0.07, 2.4], { shell: true });
        box(5.4, 0.4, 0.04, '#b9dadd', [0, y + 0.32, 2.82], glass);
      }
    }
    const top = floors * 1.6;
    box(5.7, 0.22, 4.5, roof, [0, top + 0.13, 0], { shell: true });
    box(2.8, 0.18, 2.3, roof, [-1, top + 0.33, -0.5], { shell: true });
    for (const x of [-1.7, 1.7]) box(0.14, 1.5, 0.14, '#d8ccb2', [x, 0.76, 2.75]);
    for (const [x, z] of [[-4.5, -2.5], [-4.8, 2], [4.6, -2.8]]) {
      add(new THREE.CylinderGeometry(0.1, 0.14, 1.1, 8), '#76573b', [x, 0.55, z]);
      add(new THREE.IcosahedronGeometry(0.75, 1), '#5f7d49', [x, 1.45, z], { flatShading: true });
    }
    // Separate furnished cutaway rooms, sharing the studio materials and animation engine.
    const room = (name, furnish) => {
      const b = (w,h,d,c,x,y,z) => { const mesh = box(w,h,d,c,[x,y,z]); mesh.userData.room = name; return mesh; };
      b(6,.18,5,floor,0,0,0); b(6,3,.16,wall,0,1.5,-2.42); b(.16,3,5,wall,-2.92,1.5,0);
      b(2.1,1.3,.08,'#8fc0c4',1.2,1.85,-2.31); b(.06,1.3,.08,'#b89a65',1.2,1.85,-2.24);
      furnish(b);
    };
    room('bedroom', b => {
      b(2.3,.45,3,'#79563b',-.6,.3,-.55); b(2.2,.24,2.9,'#f5eee0',-.6,.65,-.55);
      b(2.4,1.4,.18,roof,-.6,.8,-2.05);
      for(const x of [-1.15,-.05]) b(.85,.18,.55,'#ffffff',x,.86,-1.55);
      b(2.2,.12,1.5,'#b89a65',-.6,.8,.1); b(.65,.8,.65,'#79563b',-2.15,.5,-1.6);
      b(1.2,2.3,.85,roof,2.05,1.25,-1.8); b(.04,1.8,.05,'#b89a65',2.05,1.25,-1.34);
    });
    room('kitchen', b => {
      for(let i=0;i<5;i++) { b(.98,.95,.8,roof,-2.1+i*1.05,.57,-1.88); b(.5,.04,.05,'#b89a65',-2.1+i*1.05,.85,-1.44); }
      b(5.4,.13,.95,'#eee6d6',0,1.1,-1.88); b(2.2,.8,.65,'#79563b',-1.6,2.15,-1.95);
      b(2.7,1,1.1,roof,0,.6,.55); b(2.9,.14,1.3,'#eee6d6',0,1.17,.55);
      b(.85,.05,.6,'#87999c',1.5,1.19,-1.88); b(.9,.06,.65,'#242b2b',-1.4,1.19,-1.88);
      for(const x of [-1.65,-1.15]) for(const z of [-2.05,-1.7]) b(.25,.03,.25,'#777777',x,1.24,z);
      b(.08,.35,.08,'#b8b8b8',1.5,1.36,-2.15); b(.08,.08,.25,'#b8b8b8',1.5,1.53,-2.04);
      for(const x of [-.8,.8]) { b(.12,.7,.12,'#b89a65',x,.45,1.7); b(.65,.12,.65,'#79563b',x,.85,1.7); }
    });
    room('hall', b => {
      b(3.6,.6,1.1,'#e8ddc9',-.65,.4,-1.4); b(3.6,.75,.3,'#e8ddc9',-.65,.9,-1.9);
      for(const x of [-2.3,1]) b(.3,.65,1.1,'#e8ddc9',x,.75,-1.4);
      for(const x of [-1.7,-.65,.4]) b(.55,.35,.22,'#b89a65',x,.95,-1.68);
      b(3,.04,2.3,'#b89a65',0,.12,.55); b(1.6,.14,.9,'#79563b',0,.55,.3); b(.2,.4,.2,roof,0,.3,.3);
      b(1.4,.6,.65,'#79563b',2,.4,-1.8); b(1.4,.85,.08,'#20252a',2,1.25,-2.2);
    });
    scene.add(house);
    controls.target.set(0, floors * 0.75, 0);
    apply();
    started = performance.now();
  }

  function apply() {
    house.traverse((o) => { if (o.isMesh) o.visible = ['bedroom','kitchen','hall'].includes(state.view) ? o.userData.room === state.view : !o.userData.room && !(state.view === 'interior' && o.userData.shell); });
    const [sky, colour, strength, ambient] = LIGHTS[state.light];
    scene.background = new THREE.Color(sky);
    sun.color.set(colour);
    sun.intensity = strength;
    hemi.intensity = ambient;
    controls.autoRotate = state.animation === 'orbit';
    controls.autoRotateSpeed = 1.2;
  }

  function rotate(degrees) {
    const room = ['bedroom','kitchen','hall'].includes(state.view);
    const r = room ? (camera.aspect < 1 ? 13 : 9) : (camera.aspect < 1 ? 19 : 13.5);
    const a = (degrees * Math.PI) / 180;
    camera.position.set(Math.sin(a) * r, room ? 5 : 7, Math.cos(a) * r);
    controls.update();
  }

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  rotate(40);

  renderer.setAnimationLoop(() => {
    const t = (performance.now() - started) / 1000;
    const visibleParts = parts.filter(({mesh}) => mesh.visible);
    visibleParts.forEach(({ mesh, home }, i) => {
      mesh.position.copy(home);
      if (state.animation === 'assembly') {
        const v = THREE.MathUtils.smoothstep((t % (visibleParts.length * 0.08 + 3)) - i * 0.08, 0, 0.8);
        mesh.position.y += (1 - v) * 5;
      } else if (state.animation === 'explode') {
        const v = THREE.MathUtils.smoothstep(t, 0, 1.5);
        mesh.position.set(home.x * (1 + v * 0.4), home.y * (1 + v * 0.8), home.z * (1 + v * 0.4));
      }
    });
    if (state.animation === 'tour') {
      camera.position.set(Math.sin(t * 0.3) * 6, 3.6, Math.cos(t * 0.3) * 6);
      controls.target.set(0, 0.8, 0);
    }
    controls.update();
    renderer.render(scene, camera);
  });

  return {
    build,
    rotate,
    set(next) {
      if (next.animation !== state.animation) {
        started = performance.now();
        controls.target.set(0, floorCount * 0.75, 0);
      }
      const changed = next.view !== state.view;
      state = { ...state, ...next };
      apply();
      if (changed) { started = performance.now(); controls.target.set(0, ['bedroom','kitchen','hall'].includes(state.view) ? 1 : floorCount * .75, 0); rotate(40); }
    },
    dispose() {
      observer.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      clear();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
