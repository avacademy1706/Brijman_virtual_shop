// Builds a three.js model of a catalogue piece at its real size (metres), one group per part, so the assembly guide can
// move, hide and highlight parts one by one.
import * as THREE from 'three';
import { FINISHES, MATERIALS } from './catalogue.js';

const MM = 0.001;

function colourFor(mat, finish) {
  if (mat === 'wood') return (FINISHES.find((f) => f.id === finish) || FINISHES[0]).c;
  return MATERIALS[mat] || MATERIALS.board;
}

/**
 * @param {object} p catalogue product
 * @param {string} finish finish id
 * @returns {{ group: THREE.Group, parts: Map<string, object>, size: THREE.Vector3 }}
 *   parts: id -> { node, home: Vector3, dir: Vector3, step: number, mats: {solid, ghost}[], edges }
 */
export function buildModel(p, finish) {
  const group = new THREE.Group();
  group.name = p.name;
  const parts = new Map();
  const stepOf = new Map();
  const dirOf = new Map();
  p.steps.forEach((s, i) =>
    s.parts.forEach((id) => {
      stepOf.set(id, i);
      dirOf.set(id, new THREE.Vector3(...(s.from || [0, 1, 0])).normalize());
    }),
  );
  for (const part of p.parts) {
    let geo;
    if (part.shape === 'cyl') {
      geo = new THREE.CylinderGeometry(part.r * MM, part.r * MM, part.len * MM, 40);
      if (part.axis === 'x') geo.rotateZ(Math.PI / 2);
      if (part.axis === 'z') geo.rotateX(Math.PI / 2);
    } else {
      geo = new THREE.BoxGeometry(part.size[0] * MM, part.size[1] * MM, part.size[2] * MM);
    }
    const colour = new THREE.Color(colourFor(part.mat, finish));
    const metal = part.mat === 'metal' || part.mat === 'steel' || part.mat === 'brass';
    const solid = new THREE.MeshStandardMaterial({
      color: colour,
      roughness: metal ? 0.35 : 0.72,
      metalness: metal ? 0.8 : 0,
      emissive: new THREE.Color('#e08a3c'),
      emissiveIntensity: 0,
    });
    const ghost = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.08, depthWrite: false });
    const mesh = new THREE.Mesh(geo, solid);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 30),
      new THREE.LineBasicMaterial({ color: '#2a2017', transparent: true, opacity: 0.28 }),
    );
    const node = new THREE.Group();
    node.name = part.id;
    node.add(mesh, edges);
    const home = new THREE.Vector3(part.at[0] * MM, part.at[1] * MM, part.at[2] * MM);
    node.position.copy(home);
    group.add(node);
    parts.set(part.id, {
      id: part.id,
      node,
      mesh,
      edges,
      home,
      dir: dirOf.get(part.id) || new THREE.Vector3(0, 1, 0),
      step: stepOf.has(part.id) ? stepOf.get(part.id) : -1,
      solid,
      ghost,
    });
  }
  const size = new THREE.Vector3(p.dims[0] * MM, p.dims[1] * MM, p.dims[2] * MM);
  return { group, parts, size };
}

/** Changes the wood colour of a built model in place. */
export function setFinish(model, p, finish) {
  for (const part of p.parts) {
    const m = model.parts.get(part.id);
    if (!m || part.mat !== 'wood') continue;
    const c = new THREE.Color(colourFor('wood', finish));
    m.solid.color.copy(c);
    m.ghost.color.copy(c);
  }
}

/**
 * The assembled piece for AR: one mesh per part at its final place, with plain materials (colour, roughness and
 * metalness only). Apple's USDZ export writes a material's emissive colour even when its intensity is 0, so the
 * orange highlight the step animation uses must not reach the AR copy, or the piece would glow in AR Quick Look.
 * Real size: 1 unit = 1 metre, standing on y = 0, centred on the origin.
 * @param {{ parts: Map<string, object> }} model
 * @returns {THREE.Group}
 */
export function arClone(model) {
  const g = new THREE.Group();
  g.name = 'piece';
  for (const m of model.parts.values()) {
    const mat = new THREE.MeshStandardMaterial({
      color: m.solid.color.clone(),
      roughness: m.solid.roughness,
      metalness: m.solid.metalness,
    });
    mat.name = m.id;
    const mesh = new THREE.Mesh(m.mesh.geometry, mat);
    mesh.name = m.id;
    mesh.position.copy(m.home);
    g.add(mesh);
  }
  return g;
}

/** Frees the GPU memory of a model. */
export function disposeModel(model) {
  model.group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
  for (const m of model.parts.values()) {
    m.solid.dispose();
    m.ghost.dispose();
    m.edges.material.dispose();
  }
}
