// "View in your room": places a piece at its real size in the shopper's room.
//  - Android (Chrome with ARCore): WebXR with hit testing finds the floor; tap to place, buttons to turn and move it.
//  - iPhone and iPad: the model is converted to USDZ on the device and opened in Apple's AR Quick Look.
//  - Anything else: the model over the live camera picture (not to scale), so the shopper still gets an idea.
// Nothing is uploaded: the camera picture and the model stay on the device.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const el = (tag, attrs, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v != null) e.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) e.append(k);
  return e;
};

/** What this device can do. */
export async function arSupport() {
  let webxr = false;
  try {
    webxr = !!(navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar')));
  } catch (e) {
    webxr = false;
  }
  const a = document.createElement('a');
  const quickLook = !!(a.relList && a.relList.supports && a.relList.supports('ar'));
  return { webxr, quickLook };
}

function lights(scene) {
  const key = new THREE.DirectionalLight('#ffffff', 1.6);
  key.position.set(1, 3, 2);
  scene.add(key, new THREE.HemisphereLight('#ffffff', '#8c7a63', 1.0));
}

/**
 * WebXR AR session with floor detection.
 * @param {THREE.Object3D} model real size, metres, standing on y = 0
 * @param {string} name
 * @param {() => void} onEnd
 */
export async function startWebXR(model, name, onEnd) {
  const hint = el('p', { class: 'ar-hint', 'aria-live': 'polite' }, 'Move your phone slowly to find the floor…');
  const closeBtn = el('button', { class: 'ar-btn', type: 'button' }, 'Close');
  const turnBtn = el('button', { class: 'ar-btn', type: 'button', disabled: '' }, 'Turn 45°');
  const overlay = el(
    'div',
    { class: 'ar-overlay' },
    el('div', { class: 'ar-bar' }, el('b', null, name), closeBtn),
    hint,
    el('div', { class: 'ar-actions' }, turnBtn),
  );
  document.body.append(overlay);
  // taps on the buttons must not also place the piece
  overlay.addEventListener('beforexrselect', (e) => e.preventDefault());

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio || 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.xr.enabled = true;
  renderer.domElement.className = 'ar-canvas';
  document.body.append(renderer.domElement);
  const scene = new THREE.Scene();
  lights(scene);
  const camera = new THREE.PerspectiveCamera();
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.09, 0.12, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }),
  );
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);
  const piece = model;
  piece.visible = false;
  scene.add(piece);

  let session;
  try {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay'],
      domOverlay: { root: overlay },
    });
  } catch (e) {
    overlay.remove();
    renderer.domElement.remove();
    renderer.dispose();
    throw e;
  }
  renderer.xr.setReferenceSpaceType('local');
  await renderer.xr.setSession(session);
  const viewerSpace = await session.requestReferenceSpace('viewer');
  const hitSource = await session.requestHitTestSource({ space: viewerSpace });

  session.addEventListener('select', () => {
    if (!reticle.visible) return;
    piece.position.setFromMatrixPosition(reticle.matrix);
    piece.visible = true;
    turnBtn.removeAttribute('disabled');
    hint.textContent = 'Placed at its real size. Tap the floor again to move it.';
  });
  turnBtn.addEventListener('click', () => {
    piece.rotation.y += Math.PI / 4;
  });
  closeBtn.addEventListener('click', () => session.end());
  session.addEventListener('end', () => {
    renderer.setAnimationLoop(null);
    hitSource.cancel && hitSource.cancel();
    overlay.remove();
    renderer.domElement.remove();
    renderer.dispose();
    if (onEnd) onEnd();
  });

  let found = false;
  renderer.setAnimationLoop((t, frame) => {
    if (frame) {
      const hits = frame.getHitTestResults(hitSource);
      if (hits.length) {
        const pose = hits[0].getPose(renderer.xr.getReferenceSpace());
        reticle.visible = !!pose;
        if (pose) reticle.matrix.fromArray(pose.transform.matrix);
        if (!found) {
          found = true;
          if (!piece.visible) hint.textContent = 'Tap to place the ' + name.toLowerCase() + ' on the floor.';
        }
      } else reticle.visible = false;
    }
    renderer.render(scene, camera);
  });
}

/**
 * iPhone and iPad: converts the model to USDZ on the device and opens it in AR Quick Look.
 * @param {THREE.Object3D} model
 */
export async function openQuickLook(model) {
  const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
  const scene = new THREE.Scene();
  scene.add(model);
  const data = await new USDZExporter().parseAsync(scene, { quickLookCompatible: true });
  const url = URL.createObjectURL(new Blob([data], { type: 'model/vnd.usdz+zip' }));
  const a = el('a', { rel: 'ar', href: url + '#allowsContentScaling=0' }, el('img', { alt: '' }));
  a.style.display = 'none';
  document.body.append(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 60000);
}

/**
 * The model over the live back camera (no floor tracking here, so not to scale). Drag to turn, pinch to zoom.
 * @param {THREE.Object3D} model
 * @param {string} name
 */
export async function startCameraPreview(model, name) {
  const video = el('video', { class: 'ar-video', playsinline: '', muted: '', autoplay: '' });
  video.muted = true;
  const canvas = el('canvas', { class: 'ar-canvas ar-canvas-preview' });
  const closeBtn = el('button', { class: 'ar-btn', type: 'button' }, 'Close');
  const root = el(
    'div',
    { class: 'ar-overlay ar-preview', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Room preview' },
    video,
    canvas,
    el('div', { class: 'ar-bar' }, el('b', null, name), closeBtn),
    el(
      'p',
      { class: 'ar-hint' },
      'Preview over your camera: drag to turn, pinch to zoom. For true size in your room, open this page on an Android phone with Chrome or on an iPhone.',
    ),
  );
  document.body.append(root);
  // Close works at once, even while the camera is still starting: anything started later is stopped too.
  let closed = false,
    stream = null,
    raf = 0,
    controls = null,
    renderer = null;
  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    if (controls) controls.dispose();
    if (renderer) renderer.dispose();
    if (stream) for (const t of stream.getTracks()) t.stop();
    root.remove();
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onHide);
  }
  const onKey = (e) => e.key === 'Escape' && close();
  // the camera stops if the page is hidden
  function onHide() {
    if (document.hidden) close();
  }
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onHide);
  closeBtn.addEventListener('click', close);
  setTimeout(() => closeBtn.focus(), 30);

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    if (closed) {
      for (const t of stream.getTracks()) t.stop();
      return;
    }
    video.srcObject = stream;
    await video.play().catch(() => {});
  } catch (e) {
    root.classList.add('no-camera');
  }
  if (closed) return;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  lights(scene);
  scene.add(model);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 50);
  const r = Math.max(size.x, size.y, size.z);
  camera.position.set(r * 1.1, size.y * 0.8 + r * 0.6, r * 1.6);
  controls = new OrbitControls(camera, canvas);
  controls.target.set(0, size.y * 0.45, 0);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.update();
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    controls.update();
    renderer.render(scene, camera);
  };
  loop();
}
