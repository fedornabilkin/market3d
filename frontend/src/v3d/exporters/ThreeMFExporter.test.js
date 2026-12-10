import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import JSZip from 'jszip';
import { ThreeMFExporter } from './ThreeMFExporter';
import { buildMaterialVolumes } from '../print/ManifoldKernel';

function box(color, x) {
  const mesh = new Mesh(new BoxGeometry(2, 2, 2), new MeshBasicMaterial({ color }));
  mesh.position.x = x;
  return mesh;
}

function volumeOf({ positions, indices }) {
  const vertex = index => new Vector3().fromArray(positions, 3 * index);
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = vertex(indices[i]);
    const b = vertex(indices[i + 1]);
    const c = vertex(indices[i + 2]);
    sum += a.dot(b.cross(c));
  }
  return sum / 6;
}

describe('3MF export', () => {
  it('partitions overlapping materials, preserving nested transforms and repeated colours', async () => {
    const detail = new Group();
    detail.position.x = 1;
    detail.add(box('#4876ab', 0), box('#ffffff', 1));
    const volumes = await buildMaterialVolumes([box('#ffffff', 0), detail]);
    expect(volumes.map(v => v.color)).toEqual(['#FFFFFF', '#4876AB']);
    // The three boxes overlap by one mm along X. Each point belongs to one filament.
    expect(volumes.map(volumeOf)).toEqual([12, 4]);
  });

  it('writes shared vertices, independent build items, and matching core and Prusa filament assignments', async () => {
    const body = new Group();
    body.userData.printObjectName = 'Body';
    body.add(box('#ffffff', 0), box('#4876ab', 1));
    const stand = box('#ffffff', 6);
    stand.userData.printObjectName = 'Stand';
    const blob = await new ThreeMFExporter().parse({ body, stand });
    const archive = await JSZip.loadAsync(await blob.arrayBuffer());
    const model = await archive.file('3D/3dmodel.model').async('string');
    const config = await archive.file('Metadata/Slic3r_PE_model.config').async('string');
    const profile = await archive.file('Metadata/Slic3r_PE.config').async('string');
    expect(model).toContain('<item objectid="2"/><item objectid="3"/>');
    expect([...model.matchAll(/displaycolor="(.*?)"/g)].map(m => m[1])).toEqual(['#FFFFFFFF', '#4876ABFF']);
    expect(profile).toContain('; filament_colour = #FFFFFF;#4876AB');
    expect(profile).toContain('; nozzle_diameter = 0.4,0.4');
    const configs = [...config.matchAll(/<object .*?<\/object>/g)];
    for (const [i, match] of [...model.matchAll(/<object .*?<\/object>/g)].entries()) {
      const triangles = [...match[0].matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)" pid="1" p1="(\d+)"\/>/g)];
      let first = 0;
      for (const range of configs[i][0].matchAll(/<volume firstid="(\d+)" lastid="(\d+)">(.*?)<\/volume>/g)) {
        expect(Number(range[1])).toBe(first);
        const extruder = Number(range[3].match(/key="extruder" value="(\d+)"/)[1]);
        const edges = new Map();
        for (const [, a, b, c, material] of triangles.slice(first, Number(range[2]) + 1)) {
          expect(Number(material) + 1).toBe(extruder);
          for (const [v, w] of [[a, b], [b, c], [c, a]]) {
            const edge = [v, w].sort().join(':');
            edges.set(edge, (edges.get(edge) ?? 0) + 1);
          }
        }
        expect(new Set(edges.values())).toEqual(new Set([2]));
        first = Number(range[2]) + 1;
      }
      expect(first).toBe(triangles.length);
    }
  });
});
