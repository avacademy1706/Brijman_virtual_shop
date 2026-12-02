// The AR model on iPhone and iPad: AR Quick Look opens the USDZ file the page makes on the device. This builds that
// file for every piece, as the page does, and checks what Quick Look relies on: real size in metres, Y up, a floor
// (plane) anchor, one mesh per part, plain materials (no emissive glow) and the piece's stated size.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { unzipSync, strFromU8 } from 'three/addons/libs/fflate.module.js';

import { PRODUCTS } from '../../src/furniture/catalogue.js';
import { buildModel, arClone } from '../../src/furniture/model.js';

async function usdz(p, finish = 'walnut') {
  const model = buildModel(p, finish);
  const piece = arClone(model);
  const scene = new THREE.Scene();
  scene.add(piece);
  const data = await new USDZExporter().parseAsync(scene, { quickLookCompatible: true });
  const files = unzipSync(new Uint8Array(data));
  // Quick Look reads the first file in the package as the scene
  const first = Object.keys(files)[0];
  return { piece, bytes: data.byteLength, first, usda: strFromU8(files[first]), files };
}

describe('AR Quick Look model (iPhone and iPad)', () => {
  for (const p of PRODUCTS) {
    it(p.name + ': real size, upright, anchored to the floor, one mesh per part, no glow', async () => {
      const { piece, bytes, first, usda, files } = await usdz(p);
      expect(first).toBe('model.usda');
      expect(bytes).toBeGreaterThan(1000);
      expect(usda).toMatch(/metersPerUnit = 1\b/);
      expect(usda).toMatch(/upAxis = "Y"/);
      expect(usda).toMatch(/preliminary:anchoring:type = "plane"/);
      // the animation's orange highlight must not be written into the AR materials
      expect(usda).not.toMatch(/emissiveColor/);
      // one placed mesh per part, and every mesh it refers to is in the package
      const refs = [...usda.matchAll(/references = @\.\/(geometries\/[^@]+)@/g)].map((m) => m[1]);
      expect(refs).toHaveLength(p.parts.length);
      for (const r of refs) expect(strFromU8(files[r])).toMatch(/def Mesh /);
      // the piece stands on the floor at its stated size (metres)
      const box = new THREE.Box3().setFromObject(piece);
      expect(box.min.y).toBeCloseTo(0, 3);
      const size = box.getSize(new THREE.Vector3());
      expect(size.x).toBeCloseTo(p.dims[0] / 1000, 2);
      expect(size.y).toBeCloseTo(p.dims[1] / 1000, 2);
      expect(size.z).toBeCloseTo(p.dims[2] / 1000, 2);
    });
  }

  it('uses the chosen finish', async () => {
    const oak = (await usdz(PRODUCTS[0], 'oak')).usda;
    const walnut = (await usdz(PRODUCTS[0], 'walnut')).usda;
    expect(oak).not.toBe(walnut);
  });
});
