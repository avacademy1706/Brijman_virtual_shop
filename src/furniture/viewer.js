// The 3D viewer for the furniture shop: shows a piece assembled, step by step (the current step's parts fly in and
// join while the model turns slowly), or exploded. Renders only while something moves, and pauses when the page is
// hidden.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildModel, setFinish, disposeModel } from './model.js';

const RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => 1 - Math.pow(1 - t, 3);

/** A soft round shadow under the piece (a texture, cheaper than real shadows on phones). */
function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.38)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ onStepDone?: (i: number) => void }} [opts]
 */
export function createViewer(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight('#fff6ea', 1.4);
  key.position.set(2, 4, 3);
  scene.add(key, new THREE.HemisphereLight('#ffffff', '#b9a98f', 0.6));
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.001;
  scene.add(shadow);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.02, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * 0.52; // never under the floor
  controls.autoRotateSpeed = 1.1;
  let pauseRotateUntil = 0;
  controls.addEventListener('start', () => {
    pauseRotateUntil = Infinity;
    kick();
  });
  controls.addEventListener('change', () => kick());
  controls.addEventListener('end', () => {
    pauseRotateUntil = performance.now() + 4000; // the turn resumes a few seconds after the shopper lets go
    kick();
  });

  const S = {
    p: null,
    model: null,
    finish: 'oak',
    mode: 'assembled',
    step: -1,
    exploded: false,
    anims: [],
    rotate: !RM,
  };

  function frame() {
    if (!S.model) return;
    const { size } = S.model;
    const r = Math.max(size.x, size.y, size.z);
    const fov = (camera.fov * Math.PI) / 180;
    const fit = Math.max(r / Math.min(1, camera.aspect), r) / (2 * Math.tan(fov / 2));
    const dist = fit * 1.55 + 0.25;
    controls.target.set(0, size.y * 0.45, 0);
    camera.position.set(dist * 0.62, size.y * 0.45 + dist * 0.42, dist * 0.78);
    camera.near = dist / 100;
    camera.far = dist * 10;
    camera.updateProjectionMatrix();
    controls.minDistance = dist * 0.35;
    controls.maxDistance = dist * 2.4;
    controls.update();
    shadow.scale.set(size.x * 1.7 + 0.2, size.z * 1.7 + 0.2, 1);
  }

  function resize() {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    kick();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  function setProduct(p, finish) {
    if (S.model) {
      scene.remove(S.model.group);
      disposeModel(S.model);
    }
    S.p = p;
    S.finish = finish || S.finish;
    S.model = buildModel(p, S.finish);
    scene.add(S.model.group);
    S.anims = [];
    S.step = -1;
    S.exploded = false;
    S.mode = 'assembled';
    showAssembled();
    resize();
    frame();
    kick();
  }

  /** Every part solid and in place. */
  function showAssembled() {
    S.mode = 'assembled';
    S.step = -1;
    S.anims = [];
    for (const m of S.model.parts.values()) {
      m.node.visible = true;
      m.mesh.material = m.solid;
      m.edges.material.opacity = 0.28;
      m.node.position.copy(m.home);
      m.solid.emissiveIntensity = 0;
    }
    kick();
  }

  /** Where a part waits before its step: out along its step's direction, a little further for each part. */
  function startPos(m, k) {
    const { size } = S.model;
    const d = Math.max(size.x, size.y, size.z) * 0.6 + 0.15 + k * 0.04;
    return m.home.clone().addScaledVector(m.dir, d);
  }

  /**
   * Shows the piece up to step i: earlier steps in place, step i animated in, later steps as faint ghosts.
   * @param {number} i
   * @param {boolean} [animate]
   */
  function setStep(i, animate = true) {
    S.mode = 'guide';
    S.step = i;
    S.exploded = false;
    S.anims = [];
    const now = performance.now();
    let k = 0;
    for (const m of S.model.parts.values()) {
      m.solid.emissiveIntensity = 0;
      if (m.step < i) {
        m.mesh.material = m.solid;
        m.edges.material.opacity = 0.28;
        m.node.position.copy(m.home);
      } else if (m.step === i) {
        m.mesh.material = m.solid;
        m.edges.material.opacity = 0.28;
        if (animate && !RM) {
          const from = startPos(m, k);
          m.node.position.copy(from);
          S.anims.push({ m, from, to: m.home.clone(), t0: now + k * 140, dur: 1100, glow: true });
          k++;
        } else m.node.position.copy(m.home);
      } else {
        m.mesh.material = m.ghost;
        m.edges.material.opacity = 0.07;
        m.node.position.copy(m.home);
      }
    }
    S.stepEndsAt = now + (k ? (k - 1) * 140 + 1100 + 700 : 0);
    S.stepDoneSent = false;
    kick();
  }

  /** Spreads every part out along its step's direction (or puts it back). */
  function setExploded(on) {
    S.exploded = on;
    S.mode = on ? 'exploded' : 'assembled';
    const now = performance.now();
    S.anims = [];
    let k = 0;
    for (const m of S.model.parts.values()) {
      m.mesh.material = m.solid;
      m.edges.material.opacity = 0.28;
      m.solid.emissiveIntensity = 0;
      const target = on ? startPos(m, 0).lerp(m.home, 0.45) : m.home.clone();
      if (RM) m.node.position.copy(target);
      else S.anims.push({ m, from: m.node.position.clone(), to: target, t0: now + k * 25, dur: 800 });
      k++;
    }
    kick();
  }

  function setFinishTo(f) {
    S.finish = f;
    if (S.model) setFinish(S.model, S.p, f);
    kick();
  }

  /* ----- render loop: only while something moves ----- */
  let raf = 0;
  let last = performance.now();
  function kick() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(loop);
  }
  function loop(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let busy = false;
    for (const a of S.anims) {
      const t = Math.max(0, Math.min(1, (now - a.t0) / a.dur));
      a.m.node.position.lerpVectors(a.from, a.to, ease(t));
      if (a.glow) {
        // glows while it travels, flashes as it joins, then fades
        const after = (now - a.t0 - a.dur) / 600;
        a.m.solid.emissiveIntensity = t < 1 ? 0.18 : Math.max(0, 0.55 * (1 - after));
        if (after < 1) busy = true;
      }
      if (t < 1) busy = true;
    }
    if (!busy && S.anims.length) S.anims = [];
    if (S.mode === 'guide' && !S.stepDoneSent && now >= S.stepEndsAt) {
      S.stepDoneSent = true;
      if (opts.onStepDone) opts.onStepDone(S.step);
    }
    const rotate = S.rotate && now > pauseRotateUntil;
    controls.autoRotate = rotate;
    const moved = controls.update(dt); // true while the camera still glides after a drag

    renderer.render(scene, camera);
    // keep going while animating, turning, or gliding after a drag; otherwise sleep until the next change
    if (busy || rotate || moved || (S.mode === 'guide' && !S.stepDoneSent)) kick();
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      last = performance.now();
      kick();
    }
  });

  return {
    renderer,
    setProduct,
    setFinish: setFinishTo,
    showAssembled,
    setStep,
    setExploded,
    setRotate(on) {
      S.rotate = !!on && !RM;
      kick();
    },
    get rotating() {
      return S.rotate;
    },
    /** A clone of the assembled piece (real size, metres) for AR. */
    assembledClone() {
      const g = S.model.group.clone(true);
      g.traverse((o) => {
        if (o.isMesh) {
          const m = S.model.parts.get(o.parent.name);
          if (m) o.material = m.solid.clone();
          if (o.material.emissiveIntensity) o.material.emissiveIntensity = 0;
        }
      });
      for (const c of g.children) {
        const m = S.model.parts.get(c.name);
        if (m) c.position.copy(m.home);
      }
      return g;
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      if (S.model) disposeModel(S.model);
      renderer.dispose();
    },
  };
}

/** Renders a still of a piece for the catalogue cards; returns a data URL. One renderer for all thumbnails. */
let thumbR = null;
export function renderThumb(p, finish, w = 480, h = 360) {
  if (!thumbR) {
    const c = document.createElement('canvas');
    thumbR = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    thumbR.outputColorSpace = THREE.SRGBColorSpace;
    thumbR.toneMapping = THREE.ACESFilmicToneMapping;
    const pmrem = new THREE.PMREMGenerator(thumbR);
    thumbR.__env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  }
  thumbR.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  thumbR.setSize(w, h, false);
  const scene = new THREE.Scene();
  scene.environment = thumbR.__env;
  const key = new THREE.DirectionalLight('#fff6ea', 1.4);
  key.position.set(2, 4, 3);
  scene.add(key, new THREE.HemisphereLight('#ffffff', '#b9a98f', 0.6));
  const model = buildModel(p, finish);
  scene.add(model.group);
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.scale.set(model.size.x * 1.7 + 0.2, model.size.z * 1.7 + 0.2, 1);
  scene.add(sh);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.01, 60);
  const r = Math.max(model.size.x, model.size.y, model.size.z);
  const dist = (r / (2 * Math.tan((30 * Math.PI) / 360))) * 1.35 + 0.2;
  cam.position.set(dist * 0.62, model.size.y * 0.5 + dist * 0.38, dist * 0.78);
  cam.lookAt(0, model.size.y * 0.42, 0);
  thumbR.render(scene, cam);
  const url = thumbR.domElement.toDataURL('image/png');
  disposeModel(model);
  sh.geometry.dispose();
  sh.material.map.dispose();
  sh.material.dispose();
  return url;
}
