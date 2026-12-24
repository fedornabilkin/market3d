import { describe, expect, it, vi } from 'vitest';
import { DoubleSide, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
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

function generate(slug) {
  const data = demoSettings(slug);
  const settings = data.stele ?? data.nametag ?? data;
  settings.keychain.active = true;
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
  Object.assign(settings.keychain, { placement: 'left', offsetX: 3 });
  const generator = new ModelGenerator(settings);
  return { base: generator.getBaseMesh(), keychain: generator.getKeychainMesh(), border: generator.getBorderMesh() };
}

describe('downloaded STL', () => {
  it.each(['qr', 'barcode', 'grz', 'coaster', 'braille', 'nametag', 'stele'])(
    'keeps the %s tab joined, flush and open through the full thickness', async slug => {
      const nodes = generate(slug);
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
      const mesh = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }));
      let count = 0;
      root.traverse(tab => {
        const radius = tab.geometry?.userData.keychainHoleRadius;
        if (!radius) return;
        count++;
        const center = tab.getWorldPosition(new Vector3());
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
      expect(count).toBe(['coaster', 'stele'].includes(slug) ? 2 : 1);
      geometry.dispose();
      mesh.material.dispose();
    }, 15000,
  );
});
