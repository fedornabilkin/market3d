import { describe, expect, it, vi } from 'vitest';
import { Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader';
import { demoSettings } from '@/components/example/demoModels';
import { V3DFacade } from '../V3DFacade';
import ModelGenerator from '../generator/ModelGenerator';
import GRZGenerator from '../generator/GRZGenerator';
import BrailleGenerator from '../generator/BrailleGenerator';
import CoasterGenerator from '../generator/CoasterGenerator';
import NameTagGenerator from '../generator/NameTagGenerator';
import { createStele } from '../generator/SteleGenerator';
import { validatePrintableGeometry } from '../print/geometryValidator';

vi.mock('@/utils.js', () => ({ saveAsArrayBuffer: vi.fn() }));

function generate(slug, narrow = false) {
  const data = demoSettings(slug);
  const settings = data.stele ?? data.nametag ?? data;
  settings.keychain.active = true;
  if (narrow) {
    Object.assign(settings.keychain, {
      placement: 'topLeft', mirror: true, offsetX: 0, offsetY: 0,
      holeDiameter: 8, borderWidth: 1, height: 1,
    });
    if (slug === 'nametag') settings.message = 'vsqr';
    else if (settings.base) Object.assign(settings.base, { cornerRadius: 5, shape: 'roundedRectangle' });
  }
  if (slug === 'stele') {
    settings.keychain.mirror = true;
    const { body, stand } = createStele(settings);
    return { backing: body, base: stand };
  }
  if (slug === 'nametag') return new NameTagGenerator(settings).generate();
  if (slug === 'braille') return new BrailleGenerator(settings).generate();
  if (slug === 'grz') return new GRZGenerator(settings).generate();
  if (slug === 'coaster') {
    Object.assign(settings.keychain, { placement: 'topLeft', mirror: true });
    settings.icon.active = false;
    return new CoasterGenerator(settings).generate();
  }
  // Both code editors share the plate and tab generator. Include a border
  // over the bore, so a union without the final through-cut fails this test.
  if (!narrow) Object.assign(settings.keychain, { placement: 'left', offsetX: 3 });
  const generator = new ModelGenerator(settings);
  return { base: generator.getBaseMesh(), keychain: generator.getKeychainMesh(), border: generator.getBorderMesh() };
}

// A vertical ray alone cannot detect an absent or inside-out sidewall.
// Inspect each segment from the centre of the bore with backface culling on.
function checkInnerWall(mesh, origin, radius) {
  for (let i = 0; i < 64; ++i) {
    const angle = (i + 0.5) * Math.PI / 32;
    const direction = new Vector3(Math.cos(angle), Math.sin(angle), 0);
    const ray = new Raycaster(origin, direction, 0, radius + 0.01);
    const [hit] = ray.intersectObject(mesh, false);
    expect(hit?.distance).toBeGreaterThan(radius - 0.01);
    const normal = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
    expect(normal.dot(direction)).toBeLessThan(-0.99);
  }
}

describe('downloaded STL', () => {
  const generators = ['qr', 'barcode', 'grz', 'coaster', 'braille', 'nametag', 'stele'];
  it.each(generators.flatMap(slug => [
    { slug, narrow: false, scenario: 'example' },
    { slug, narrow: true, scenario: 'short mirrored tabs on corners' },
  ]))(
    'keeps the $slug tab joined, flush and open through the full thickness ($scenario)', async ({ slug, narrow }) => {
      const nodes = generate(slug, narrow);
      const root = new Group().add(...Object.values(nodes).filter(Boolean));
      root.position.set(45, 50, 0);
      root.updateMatrixWorld(true);
      const facade = new V3DFacade();
      facade.box = { getNodes: () => nodes, sceneGraphRoot: root };
      const onWarning = vi.fn();
      const blob = await facade.exportSTL({ filename: 'test.stl', onWarning });
      expect(onWarning).not.toHaveBeenCalled();
      const geometry = new STLLoader().parse(await blob.arrayBuffer());
      const validation = validatePrintableGeometry(geometry, { allowDisconnected: true });
      expect(validation.diagnostics).toEqual([]);
      expect(validation.componentCount).toBe(slug === 'stele' ? 2 : 1);
      geometry.computeBoundingBox();
      expect(geometry.boundingBox.min.z).toBeCloseTo(0, 4);
      const mesh = new Mesh(geometry, new MeshBasicMaterial());
      let count = 0;
      root.traverse(tab => {
        const radius = tab.geometry?.userData.keychainHoleRadius;
        if (!radius) return;
        count++;
        expect(validatePrintableGeometry(tab.geometry).diagnostics).toEqual([]);
        const depth = tab.geometry.parameters.options.depth;
        const center = tab.localToWorld(new Vector3(0, 0, depth / 2));
        checkInnerWall(tab, center, radius);
        checkInnerWall(mesh, center, radius);
        for (let i = 0; i < 8; ++i) {
          const angle = i * Math.PI / 4;
          const hits = r => new Raycaster(
            new Vector3(center.x + r * Math.cos(angle), center.y + r * Math.sin(angle), 30),
            new Vector3(0, 0, -1),
          ).intersectObject(mesh).length;
          expect(hits(radius - 0.1)).toBe(0);
          expect(hits(radius + 0.1)).toBeGreaterThan(0);
        }
      });
      expect(count).toBe(narrow || ['coaster', 'stele'].includes(slug) ? 2 : 1);
      geometry.dispose();
      mesh.material.dispose();
    }, 15000,
  );

  it('keeps the QR walls facing inward even in the raw STL fallback', async () => {
    const nodes = generate('qr', true);
    const root = new Group().add(...Object.values(nodes).filter(Boolean));
    const facade = new V3DFacade();
    facade.box = { getNodes: () => nodes, sceneGraphRoot: root };
    vi.spyOn(facade, '_buildPrintableMesh').mockRejectedValue(new Error('kernel unavailable'));
    const onWarning = vi.fn();
    const blob = await facade.exportSTL({ filename: 'fallback.stl', onWarning });
    expect(onWarning).toHaveBeenCalledOnce();
    const geometry = new STLLoader().parse(await blob.arrayBuffer());
    const mesh = new Mesh(geometry, new MeshBasicMaterial());
    expect(nodes.keychain.children).toHaveLength(2);
    for (const tab of nodes.keychain.children) {
      const center = tab.localToWorld(new Vector3(0, 0, tab.geometry.parameters.options.depth / 2));
      checkInnerWall(mesh, center, 4);
    }
    geometry.dispose();
    mesh.material.dispose();
  });
});
