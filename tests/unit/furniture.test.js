// The furniture catalogue: ten pieces whose parts and assembly steps agree, at sizes that fit their stated dimensions.
import { describe, it, expect } from 'vitest';

import {
  PRODUCTS,
  byId,
  FINISHES,
  FITTINGS,
  MATERIALS,
  fittingsTotal,
  partsList,
  dimsLabel,
  money,
} from '../../src/furniture/catalogue.js';

/** Extent of a part along each axis, in mm: [min, max] for x, y, z. */
function extent(part) {
  const half =
    part.shape === 'cyl'
      ? part.axis === 'x'
        ? [part.len / 2, part.r, part.r]
        : part.axis === 'z'
          ? [part.r, part.r, part.len / 2]
          : [part.r, part.len / 2, part.r]
      : part.size.map((v) => v / 2);
  return part.at.map((c, i) => [c - half[i], c + half[i]]);
}

describe('furniture catalogue', () => {
  it('has ten pieces with unique ids', () => {
    expect(PRODUCTS).toHaveLength(10);
    expect(new Set(PRODUCTS.map((p) => p.id)).size).toBe(10);
    for (const p of PRODUCTS) expect(byId[p.id]).toBe(p);
  });

  for (const p of PRODUCTS) {
    describe(p.name, () => {
      it('has what its page shows', () => {
        for (const k of ['name', 'category', 'blurb']) expect(p[k]).toBeTruthy();
        expect(p.price).toBeGreaterThan(0);
        expect(p.time).toBeGreaterThan(0);
        expect([1, 2]).toContain(p.people);
        expect(p.tools.length).toBeGreaterThan(0);
        expect(p.dims).toHaveLength(3);
      });
      it('uses every part in exactly one step, and only parts it has', () => {
        const ids = p.parts.map((x) => x.id);
        expect(new Set(ids).size).toBe(ids.length);
        const used = p.steps.flatMap((s) => s.parts);
        expect(new Set(used).size).toBe(used.length);
        expect([...used].sort()).toEqual([...ids].sort());
      });
      it('describes every step with known fittings', () => {
        expect(p.steps.length).toBeGreaterThanOrEqual(3);
        for (const s of p.steps) {
          expect(s.title).toBeTruthy();
          expect(s.text.length).toBeGreaterThan(20);
          for (const f of s.fix) {
            expect(FITTINGS[f.kind]).toBeTruthy();
            expect(f.n).toBeGreaterThan(0);
          }
          if (s.from) expect(Math.hypot(...s.from)).toBeGreaterThan(0);
        }
      });
      it('keeps every part above the floor and inside its stated size', () => {
        const [W, H, D] = p.dims;
        const lo = [Infinity, Infinity, Infinity],
          hi = [-Infinity, -Infinity, -Infinity];
        for (const part of p.parts) {
          const e = extent(part);
          expect(e[1][0], part.id + ' below the floor').toBeGreaterThanOrEqual(-0.001);
          e.forEach(([a, b], i) => {
            lo[i] = Math.min(lo[i], a);
            hi[i] = Math.max(hi[i], b);
          });
          expect(['wood', ...Object.keys(MATERIALS)]).toContain(part.mat);
        }
        // the parts together make up the piece's stated width, height and depth
        expect(hi[0] - lo[0], 'width').toBeCloseTo(W, 0);
        expect(hi[2] - lo[2], 'depth').toBeCloseTo(D, 0);
        const top = hi[1];
        expect(top, 'tallest part reaches the stated height').toBeGreaterThan(H - 1);
      });
    });
  }

  it('sums fittings and groups numbered parts', () => {
    const table = byId.f01;
    expect(fittingsTotal(table)).toEqual({ dowel: 8, bolt: 8 });
    expect(partsList(table)).toEqual([
      { name: 'Leg', n: 4 },
      { name: 'Lower shelf', n: 1 },
      { name: 'Table top', n: 1 },
    ]);
  });
  it('labels sizes in centimetres and prices in rupees', () => {
    expect(dimsLabel(byId.f01)).toBe('45 × 49 × 45 cm');
    expect(money(15990)).toBe('₹15,990');
  });
  it('offers three finishes with colours', () => {
    expect(FINISHES).toHaveLength(3);
    for (const f of FINISHES) expect(f.c).toMatch(/^#[0-9a-f]{6}$/);
  });
});
