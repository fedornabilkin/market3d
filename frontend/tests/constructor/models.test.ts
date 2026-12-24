import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { loadFeatureDocument } from '../../src/v3d/constructor/features/loader/loadFeatureDocument';
import { ModelExporter } from '../../src/v3d/constructor/ModelExporter';
import { validatePrintableGeometry } from '../../src/v3d/print/geometryValidator';
import plate from './models/01-plate.json';
import rook from './models/02-rook.json';
import tokens from './models/03-tokens.json';

// Use the same ESM implementation as Vite. Its CommonJS build has a circular BVH import.
vi.mock('three-bvh-csg', () => import('three-bvh-csg/src/index.js'));

afterEach(() => vi.restoreAllMocks());

const examples = [
  { title: 'Пластина с двумя отверстиями', scene: plate, size: [66, 28, 6], bodies: 1 },
  { title: 'Ладья', scene: rook, size: [36, 36, 48], bodies: 1 },
  { title: 'Фишки', scene: tokens, size: [80 + 18 * Math.sqrt(3), 20 + 12 * Math.sqrt(2), 8], bodies: 3 },
];

describe.each(examples)('$title', ({ scene, size, bodies }) => {
  it('сохраняет параметры, имена, цвета и связи после повторной загрузки', async () => {
    const doc = await loadFeatureDocument(JSON.stringify(scene));
    const copy = await loadFeatureDocument(JSON.stringify(doc.toJSON()));
    expect(copy.toJSON()).toMatchObject(scene);
    expect(copy.graph.size()).toBe(scene.features.length);
    expect([...copy.graph.values()].filter(f => f.error)).toEqual([]);
    expect(copy.getOutput('root')).toBeDefined();
  });

  it.each(['stl', 'obj'])('экспортирует замкнутые тела в %s без изменения сцены', async format => {
    const doc = await loadFeatureDocument(JSON.stringify(scene));
    const preview = doc.getOutput('root');
    const exporter = new ModelExporter(() => doc, () => null);
    const warning = vi.fn();
    // Intercept only the final browser download and parse the actual bytes.
    const save = vi.spyOn(ModelExporter as unknown as { downloadBlob(blob: Blob, name: string): void }, 'downloadBlob')
      .mockImplementation(() => {});
    if (format === 'stl') await exporter.exportSTLAsync('test.stl', false, undefined, warning);
    else await exporter.exportOBJAsync('test.obj');
    expect(warning).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledTimes(1);
    const [blob, name] = save.mock.calls[0];
    expect(name).toBe('test.' + format);
    if (format === 'obj') {
      // Check raw OBJ references too. A loader that welds by coordinates can
      // hide disconnected faces which OrcaSlicer sees as individual parts.
      const edges = new Map<string, number>();
      for (const line of (await blob.text()).split('\n')) {
        if (!line.startsWith('f ')) continue;
        const face = line.split(' ').slice(1).map(token => Number(token.split('/')[0]));
        for (let i = 0; i < 3; i++) {
          const edge = [face[i], face[(i + 1) % 3]].sort().join(':');
          edges.set(edge, (edges.get(edge) ?? 0) + 1);
        }
      }
      expect(new Set(edges.values())).toEqual(new Set([2]));
    }
    const object = format === 'stl'
      ? new THREE.Mesh(new STLLoader().parse(await blob.arrayBuffer()))
      : new OBJLoader().parse(await blob.text());
    const bounds = new THREE.Box3().setFromObject(object);
    bounds.getSize(new THREE.Vector3()).toArray().forEach((value, i) => {
      expect(Math.abs(value - size[i])).toBeLessThan(0.03);
    });
    expect(bounds.min.z).toBeCloseTo(0, 4);
    let count = 0;
    object.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      const result = validatePrintableGeometry(child.geometry, { allowDisconnected: true });
      expect(result.diagnostics).toEqual([]);
      count += result.componentCount;
    });
    expect(count).toBe(bodies);
    if (scene === plate) {
      for (const x of [77, 100, 123]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(x, 100, 10), new THREE.Vector3(0, 0, -1));
        expect(ray.intersectObject(object, true).length > 0).toBe(x === 100);
      }
    }
    expect(doc.getOutput('root')).toBe(preview);
    expect(doc.toJSON()).toMatchObject(scene);
  });
});

it('отменяет загрузку файла и предыдущее редактирование в активной сцене', async () => {
  const { FeatureHistoryService } = await import('../../src/services/FeatureHistoryService');
  const { HistoryManager } = await import('../../src/v3d/constructor/HistoryManager');
  let doc = await loadFeatureDocument(JSON.stringify(tokens));
  const history = new FeatureHistoryService(new HistoryManager(), () => doc);
  history.begin();
  doc.updateParams('square', { color: '#eeff00' });
  history.commit();
  history.begin();
  doc = await loadFeatureDocument(JSON.stringify(rook));
  history.commit();
  history.undo();
  expect(doc.graph.get('square')?.params).toMatchObject({ color: '#eeff00' });
  history.undo();
  expect(doc.toJSON()).toMatchObject(tokens);
  history.redo();
  history.redo();
  expect(doc.toJSON()).toMatchObject(rook);
});

it('восстанавливает STL без IndexedDB на столе и сохраняет геометрию при повторе', async () => {
  const { STLExporter } = await import('three/examples/jsm/exporters/STLExporter.js');
  const { FeatureHistoryService } = await import('../../src/services/FeatureHistoryService');
  const { HistoryManager } = await import('../../src/v3d/constructor/HistoryManager');
  const object = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 6).translate(80, 90, 3));
  const stlBase64 = btoa(new STLExporter().parse(object));
  const doc = await loadFeatureDocument(JSON.stringify({
    version: 2, rootIds: ['root'], features: [
      { id: 'import', type: 'imported', params: { filename: 'test.stl', stlBase64 } },
      { id: 'root', type: 'group', inputs: ['import'], params: {} },
    ],
  }));
  const history = new FeatureHistoryService(new HistoryManager(), () => doc);
  history.begin();
  doc.updateInputs('root', []);
  history.commit();
  history.undo();
  const saved = doc.toJSON();
  expect(saved.features[0].params).toEqual({ filename: 'test.stl', stlBase64 });
  for (const current of [doc, await loadFeatureDocument(JSON.stringify(saved))]) {
    const output = current.getOutput('import');
    if (output?.kind !== 'leaf') throw new Error('Нет геометрии STL');
    const box = new THREE.Box3().setFromBufferAttribute(output.geometry.getAttribute('position') as THREE.BufferAttribute);
    box.translate(new THREE.Vector3(0, 0, output.bottomAnchorOffsetZ));
    expect(box.min.toArray()).toEqual([-14, -6, 0]);
    expect(box.max.toArray()).toEqual([14, 6, 6]);
  }
});
