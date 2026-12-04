import { describe, expect, it } from 'vitest';
import { Box3, Vector3 } from 'three';
import { buildPrintableModel } from '@/v3d/print/PrintableModelBuilder';
import { createStele, defaultSteleSettings, standDimensions } from './SteleGenerator';

describe('SteleGenerator', () => {
  it.each([
    [190, 135, 'Я', 'VSQR', 'topRight'],
    [70, 50, '', '', 'topLeft'],
    [320, 170, 'Мы', 'Наш город', 'left'],
    [197, 142, 'Я', 'VSQR', 'top'],
  ])('lays out printable solids at %s × %s mm with a %s inscription', async (width, height, left, right, placement) => {
    const settings = defaultSteleSettings();
    Object.assign(settings, { width, height });
    settings.left.message = left;
    settings.right.message = right;
    settings.keychain.placement = placement;
    const { body, stand } = createStele(settings);
    const bounds = new Box3().setFromObject(body, true);
    expect(new Box3().setFromObject(stand).min.y - bounds.max.y).toBeCloseTo(4);
    for (const [id, object] of Object.entries({ body, stand })) {
      const { geometry, validation } = await buildPrintableModel([{ id, object, isBase: true }]);
      expect(validation.componentCount).toBe(1);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      expect(min.z).toBeCloseTo(0);
      if (id === 'stand') {
        const dims = standDimensions(width, height);
        expect(max.x - min.x).toBeCloseTo(dims.width);
        expect(max.z).toBeCloseTo(dims.height);
        const hole = stand.geometry.parameters.shapes.holes[0].getPoints();
        expect(Math.max(...hole.map(p => p.x)) * 2 - dims.tenon).toBeCloseTo(0.4);
        expect(Math.max(...hole.map(p => p.y)) * 2 - dims.plate).toBeCloseTo(0.4);
      }
      geometry.dispose();
    }
  });

  it('uses physical mm for independent label offsets and attaches a pierced tab to the right arm', () => {
    const settings = defaultSteleSettings();
    const before = createStele(settings).body;
    Object.assign(settings.left, { offsetX: 2, offsetY: -1, color: '#123456' });
    const after = createStele(settings).body;
    const delta = after.children[1].position.clone().sub(before.children[1].position);
    expect(delta.toArray()).toEqual([2, -1, 0]);
    expect(after.children[2].position.equals(before.children[2].position)).toBe(true);
    const tab = after.children.at(-1).children[0];
    const center = tab.getWorldPosition(new Vector3());
    expect(center.x).toBeGreaterThan(new Box3().setFromObject(after).getCenter(new Vector3()).x);
    expect(tab.geometry.parameters.shapes.holes).toHaveLength(1);
    settings.keychain.active = false;
    expect(createStele(settings).body.children).toHaveLength(after.children.length - 1);
  });
});
