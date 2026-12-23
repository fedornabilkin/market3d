import { describe, expect, it } from 'vitest';
import { Box3, Vector3 } from 'three';
import { buildPrintableModel } from '@/v3d/print/PrintableModelBuilder';
import { createStele, defaultSteleSettings, restoreSteleSettings, standDimensions } from './SteleGenerator';

describe('SteleGenerator', () => {
  it('sets the depth of both inscriptions and controls heart depth independently of the body', () => {
    const settings = defaultSteleSettings();
    expect([settings.left.depth, settings.right.depth, settings.heartDepth]).toEqual([1, 1, 4]);
    Object.assign(settings, { depth: 2.5, heartDepth: 5.75 });
    const { body } = createStele(settings);
    const [plate, heart] = body.children[0].children;
    expect(plate.geometry.parameters.options.depth).toBe(2.5);
    const heartBox = new Box3().setFromObject(heart, true);
    expect(heartBox.min.z).toBe(0);
    expect(heartBox.max.z).toBeCloseTo(5.75);
    for (const label of body.children.slice(1, 3)) {
      expect(new Box3().setFromObject(label, true).getSize(new Vector3()).z).toBeCloseTo(1);
    }
  });

  it.each([0.4, 1.5, 6.25, 12])('extrudes the stand to %s mm in Z without resizing its footprint or slot', async standDepth => {
    const settings = { ...defaultSteleSettings(), standDepth };
    const { body, stand } = createStele(settings);
    const { geometry, validation } = await buildPrintableModel([{ id: 'base', object: stand, isBase: true }]);
    geometry.computeBoundingBox();
    const size = geometry.boundingBox.getSize(new Vector3());
    expect(size.x).toBeCloseTo(28);
    expect(size.y).toBeCloseTo(9);
    expect(size.z).toBeCloseTo(standDepth);
    expect(geometry.boundingBox.min.z).toBeCloseTo(0);
    expect(validation.componentCount).toBe(1);
    geometry.dispose();
    const { clearance } = standDimensions(settings);
    const slot = stand.geometry.parameters.shapes.holes[0].getPoints();
    expect(Math.max(...slot.map(p => p.y)) * 2).toBeCloseTo(settings.depth + 2 * clearance);
    const [frame, heart] = body.children[0].children;
    const tab = -Math.min(...frame.geometry.parameters.shapes.getPoints().map(p => p.y));
    expect(tab).toBeGreaterThan(0);
    expect(tab).toBeLessThanOrEqual(standDepth);
    expect(frame.geometry.parameters.options.depth).toBe(3);
    expect(heart.geometry.parameters.options.depth).toBe(4);
    expect(restoreSteleSettings(settings).standDepth).toBe(standDepth);
  });

  it('keeps the original print dimensions of older stands with a custom footprint', () => {
    const saved = { ...defaultSteleSettings(), height: 60, standDepthRatio: 12.75 / 40 };
    delete saved.standDepth;
    const restored = restoreSteleSettings(saved);
    expect(standDimensions(restored)).toMatchObject({ width: 28, height: 12.75, depth: 6 });
    expect(saved).not.toHaveProperty('standDepth');
  });

  it('fits the slot exactly to the tab when clearance is disabled', () => {
    const settings = { ...defaultSteleSettings(), width: 40.25, height: 20.25, depth: 3.5, clearanceEnabled: false };
    const { body, stand } = createStele(settings);
    const outline = body.children[0].children[0].geometry.parameters.shapes.getPoints();
    const tab = outline.filter(p => p.y < 0);
    const slot = stand.geometry.parameters.shapes.holes[0].getPoints();
    const span = (points, axis) => Math.max(...points.map(p => p[axis])) - Math.min(...points.map(p => p[axis]));
    expect(span(slot, 'x')).toBeCloseTo(span(tab, 'x'), 6);
    expect(span(slot, 'y')).toBeCloseTo(settings.depth, 6);
    expect(restoreSteleSettings(settings).clearanceEnabled).toBe(false);
  });

  it('scales a legacy footprint with the stele and leaves enough material around the slot', async () => {
    const settings = { ...defaultSteleSettings(), standDepthRatio: 12.75 / 40 };
    for (const [width, plate, expected] of [[40, 3, 12.75], [80, 3, 25.5], [30, 11, 14]]) {
      Object.assign(settings, { width, depth: plate });
      const { stand } = createStele(settings);
      const { geometry } = await buildPrintableModel([{ id: 'base', object: stand, isBase: true }]);
      geometry.computeBoundingBox();
      expect(geometry.boundingBox.getSize(new Vector3()).y).toBeCloseTo(expected);
      geometry.dispose();
    }
    expect(restoreSteleSettings(settings).standDepthRatio).toBe(settings.standDepthRatio);
  });

  it.each([['Ю', 'ЛЮБЛЮ'], ['ЮЛИЯ', 'Ю'], ['*Ю*', '*Юлия*']])(
    'prints uppercase Cyrillic Yu in both inscriptions (%s, %s)', async (left, right) => {
      const settings = defaultSteleSettings();
      settings.left.message = left;
      settings.right.message = right;
      const { body } = createStele(settings);
      const { geometry, validation } = await buildPrintableModel([{ id: 'backing', object: body, isBase: true }]);
      expect(validation.componentCount).toBe(1);
      expect(validation.diagnostics).toEqual([]);
      geometry.dispose();
    },
  );

  it.each([
    [40, 30, 'Я', 'VSQR', 'topRight', 3, 3, 3, 0],
    [40.75, 30.5, 'Я', 'VSQR', 'topRight', 2.75, 1.25, 2.125, 0],
    [30, 20, 'Я', 'VSQR', 'topLeft', 3, 1, 2, 90],
    [30, 20, 'Я', 'VSQR', 'topRight', 8, 2, 4, 270],
    [320, 170, 'Мы', 'Наш город', 'topLeft', 6, 3, 15, 180],
    [197, 142, '', '', 'topRight', 4, 0, 0, 0],
  ])('lays out printable solids at %s × %s mm with a %s inscription', async (width, height, left, right, placement, depth, topRadius, standRadius, leftRotation) => {
    const settings = defaultSteleSettings();
    Object.assign(settings, { width, height, depth, topRadius, standRadius, leftRotation });
    settings.left.message = left;
    settings.right.message = right;
    settings.keychain.placement = placement;
    const { body, stand } = createStele(settings);
    const plate = body.children[0].children[0];
    expect(plate.geometry.parameters.options.depth).toBe(depth);
    const arcs = plate.geometry.parameters.shapes.curves.filter(c => c.isEllipseCurve);
    expect(arcs).toHaveLength(topRadius ? 4 : 0);
    for (const arc of arcs) expect(arc.xRadius).toBeCloseTo(topRadius);
    const fillets = stand.geometry.parameters.shapes.curves.filter(c => c.isQuadraticBezierCurve);
    expect(fillets).toHaveLength(standRadius ? 4 : 0);
    const bounds = new Box3().setFromObject(body, true);
    expect(new Box3().setFromObject(stand).min.y - bounds.max.y).toBeCloseTo(4);
    for (const [id, object] of Object.entries({ body, stand })) {
      const { geometry, validation } = await buildPrintableModel([{ id, object, isBase: true }]);
      expect(validation.componentCount).toBe(1);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      expect(min.z).toBeCloseTo(0);
      if (id === 'stand') {
        const dims = standDimensions(settings);
        expect(max.x - min.x).toBeCloseTo(dims.width);
        expect(max.y - min.y).toBeCloseTo(dims.height);
        expect(max.z).toBeCloseTo(dims.depth);
        const hole = stand.geometry.parameters.shapes.holes[0].getPoints();
        const clearance = Math.min(0.15, 0.2 * width / 196.9, 0.2 * height / 141.8);
        expect(Math.max(...hole.map(p => p.x)) * 2 - dims.tenon).toBeCloseTo(2 * clearance, 6);
        expect(Math.max(...hole.map(p => p.y)) * 2 - depth).toBeCloseTo(2 * clearance, 6);
        expect(dims.height - depth - 2 * clearance).toBeGreaterThanOrEqual(2);
      }
      geometry.dispose();
    }
  });

  it('removes the mounting tab and stand together, leaving a single printable body', async () => {
    const settings = defaultSteleSettings();
    expect(settings).toMatchObject({ standEnabled: true, depth: 3, topRadius: 3, standRadius: 3 });
    const lowestProfilePoint = body => Math.min(...body.children[0].children[0].geometry.parameters.shapes.getPoints().map(p => p.y));
    expect(lowestProfilePoint(createStele(settings).body)).toBeLessThan(0);
    settings.standEnabled = false;
    const { body, stand } = createStele(settings);
    expect(stand).toBeNull();
    expect(lowestProfilePoint(body)).toBe(0);
    const { geometry, validation } = await buildPrintableModel([{ id: 'backing', object: body, isBase: true }]);
    expect(validation.componentCount).toBe(1);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox.min.z).toBeCloseTo(0);
    geometry.dispose();
    expect(restoreSteleSettings(settings).standEnabled).toBe(false);
    delete settings.standEnabled;
    expect(restoreSteleSettings(settings).standEnabled).toBe(true);
  });

  it('rotates only the left text clockwise about its centre even with unequal scale factors', () => {
    expect(defaultSteleSettings().leftRotation).toBe(90);
    const settings = { ...defaultSteleSettings(), width: 80, leftRotation: 0 };
    settings.left.message = 'VSQR';
    const { body } = createStele(settings);
    for (const rotation of [90, 180, 270, 0]) {
      const { body: next } = createStele({ ...settings, leftRotation: rotation });
      expect(next.children[1].rotation.z - body.children[1].rotation.z).toBeCloseTo(-rotation * Math.PI / 180);
      expect(next.children[1].position.equals(body.children[1].position)).toBe(true);
      expect(next.children[1].children[0].scale.equals(body.children[1].children[0].scale)).toBe(true);
      expect(next.children[2].rotation.z).toBe(body.children[2].rotation.z);
    }
  });

  it.each([['top', 'topRight'], ['left', 'topLeft']])('restores legacy %s settings for the new controls', (oldPlacement, expected) => {
    const old = { ...defaultSteleSettings(), width: 190, height: 135 };
    for (const key of ['depth', 'topRadius', 'standRadius', 'leftRotation', 'heartDepth', 'clearanceEnabled', 'standDepthRatio']) delete old[key];
    old.keychain.placement = oldPlacement;
    old.left.size = 20;
    const restored = restoreSteleSettings(old);
    expect(restored.depth).toBeCloseTo(6 * 190 / 196.9);
    expect(restored.heartDepth).toBeCloseTo(6.8 * 190 / 196.9);
    expect(restored.clearanceEnabled).toBe(true);
    expect(restored.standDepthRatio).toBeNull();
    expect(restored.leftRotation).toBe(0);
    expect(restored.left.size).toBeCloseTo(20 * 190 / 196.9);
    expect(restored.keychain.placement).toBe(expected);
    expect(restoreSteleSettings(restored)).toEqual(restored);
    expect(old.keychain.placement).toBe(oldPlacement);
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
