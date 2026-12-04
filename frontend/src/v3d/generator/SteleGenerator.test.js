import { describe, expect, it } from 'vitest';
import { buildPrintableModel } from '@/v3d/print/PrintableModelBuilder';
import { createStele, reference, standDimensions } from './SteleGenerator';

describe('SteleGenerator', () => {
  it.each([
    [reference.width, reference.height, 'Я', 'ТекстильПрофи'],
    [70, 50, '', ''],
    [320, 170, 'Мы', 'Наш город'],
  ])('builds two connected, flat-bottomed print solids at %s × %s mm', async (width, height, leftText, rightText) => {
    const parts = createStele({ width, height, leftText, rightText });
    expect(Object.keys(parts)).toEqual(['body', 'stand']);
    for (const [id, object] of Object.entries(parts)) {
      const { geometry, validation } = await buildPrintableModel([{ id, object, isBase: true }]);
      expect(validation.componentCount).toBe(1);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      expect(min.z).toBeCloseTo(0);
      if (id === 'body') {
        expect(max.x - min.x).toBeCloseTo(width);
        expect(max.y).toBeCloseTo(height);
      } else {
        expect(max.x - min.x).toBeCloseTo(width * 140 / reference.width);
        expect(max.z).toBeCloseTo(height * 14 / reference.height);
        const hole = object.geometry.parameters.shapes.holes[0].getPoints();
        const dims = standDimensions(width, height);
        expect(Math.max(...hole.map(p => p.x)) * 2 - dims.tenon).toBeCloseTo(0.4);
        expect(Math.max(...hole.map(p => p.y)) * 2 - dims.plate).toBeCloseTo(0.4);
      }
      geometry.dispose();
    }
  });
});
