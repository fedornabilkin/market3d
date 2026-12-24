import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { EvaluateVisitor } from './features/visitors/EvaluateVisitor';
import type { FeatureDocument } from './features/FeatureDocument';
import type { CompositeOutput, FeatureId, FeatureOutput, LeafOutput } from './features/types';

export type ExportProgressCallback = (done: number, total: number) => void;
export type ExportWarningCallback = (warning: string) => void;

export class ModelExporter {
  constructor(
    private readonly getDocument: () => FeatureDocument | null,
    private readonly getSelectedFeatureId: () => FeatureId | null,
  ) {}

  async exportSTL(
    filename = 'scene.stl',
    onlySelected = false,
    onWarning?: ExportWarningCallback,
  ): Promise<void> {
    const object = await this.getExportObjectAsync(onlySelected);
    if (!object) return;
    await this.exportPrintableSTL(object, filename, onWarning);
  }

  exportOBJ(filename = 'scene.obj', onlySelected = false): void {
    const object = this.getExportObject(onlySelected);
    if (!object) return;
    this.downloadOBJ(object, filename);
  }

  async exportSTLAsync(
    filename = 'scene.stl',
    onlySelected = false,
    onProgress?: ExportProgressCallback,
    onWarning?: ExportWarningCallback,
  ): Promise<void> {
    const object = await this.getExportObjectAsync(onlySelected, onProgress);
    if (!object) return;
    await new Promise((r) => setTimeout(r, 0));
    await this.exportPrintableSTL(object, filename, onWarning);
  }

  async exportOBJAsync(
    filename = 'scene.obj',
    onlySelected = false,
    onProgress?: ExportProgressCallback,
  ): Promise<void> {
    const object = await this.getExportObjectAsync(onlySelected, onProgress);
    if (!object) return;
    await new Promise((r) => setTimeout(r, 0));
    this.downloadOBJ(object, filename);
  }

  private downloadOBJ(object: THREE.Object3D, filename: string): void {
    try {
      // OBJ supports independent position, UV and normal indices. Three duplicates
      // vertices at seams. Slicers use the position index to identify shared edges.
      const indices = [0];
      const unique = new Map<string, number>();
      let count = 0;
      const lines = new OBJExporter().parse(object).split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.startsWith('o ')) unique.clear();
        if (line.startsWith('v ')) {
          const key = line.slice(2).split(' ').map(n => Math.round(Number(n) * 1e5)).join(',');
          if (unique.has(key)) lines[i] = '';
          else unique.set(key, ++count);
          indices.push(unique.get(key)!);
        } else if (line.startsWith('f ')) {
          lines[i] = line.replace(/ (\d+)/g, (_, vertex) => ' ' + indices[Number(vertex)]);
        }
      }
      ModelExporter.downloadBlob(new Blob([lines.join('\n')], { type: 'text/plain' }), filename);
    } finally {
      ModelExporter.disposeObject(object);
    }
  }

  private getExportObject(onlySelected: boolean): THREE.Object3D | null {
    const output = this.pickOutput(onlySelected);
    if (!output) return null;
    const object = this.buildObject(output);
    object.updateMatrixWorld(true);
    return object;
  }

  private async getExportObjectAsync(
    onlySelected: boolean,
    onProgress?: ExportProgressCallback,
  ): Promise<THREE.Object3D | null> {
    const output = await this.printOutput(onlySelected);
    if (!output) return null;
    const total = ModelExporter.countOutputs(output);
    let done = 0;
    onProgress?.(0, total);
    const object = this.buildObject(output, () => {
      done += 1;
      onProgress?.(done, total);
    });
    object.updateMatrixWorld(true);
    return object;
  }

  // Re-evaluate only the exported graph. Preview CSG is fast, but its split
  // triangles can leave open edges in STL/OBJ. Never replace live scene caches.
  private async printOutput(onlySelected: boolean): Promise<FeatureOutput | null> {
    const doc = this.getDocument();
    const id = onlySelected ? this.getSelectedFeatureId() : doc?.rootIds.length === 1 ? doc.rootIds[0] : null;
    const preview = this.pickOutput(onlySelected);
    if (!doc || !id || !preview) return preview;
    const dependencies = doc.graph.collectDependencies([id]);
    const order = doc.graph.topologicalOrder(dependencies);
    if (!order.some(key => doc.graph.get(key)?.type === 'boolean')) return preview;
    try {
      const { initManifoldKernel, combineConstructorSolids } = await import('../print/ManifoldKernel');
      const kernel = await initManifoldKernel();
      if (doc.getOutput(id) !== preview) return preview;
      const resolved = new Map<FeatureId, FeatureOutput>();
      const visitor = new EvaluateVisitor({ resolved }, (inputs, operation) =>
        combineConstructorSolids(kernel, inputs, operation));
      for (const key of order) {
        const feature = doc.graph.get(key)!;
        const output = feature.getInputs().length ? feature.accept(visitor) : doc.getOutput(key);
        if (!output) return preview;
        resolved.set(key, output);
      }
      return resolved.get(id) ?? preview;
    } catch (error) {
      // Preserve the existing export path and STL validation for open imports.
      console.warn('[Export] Using preview geometry:', error);
      return preview;
    }
  }

  private pickOutput(onlySelected: boolean): FeatureOutput | null {
    const doc = this.getDocument();
    if (!doc) return null;
    if (onlySelected) {
      const id = this.getSelectedFeatureId();
      return id ? doc.getOutput(id) ?? null : null;
    }
    if (doc.rootIds.length === 1) return doc.getOutput(doc.rootIds[0]) ?? null;
    const rootOutputs = doc.rootIds
      .map((id) => doc.getOutput(id))
      .filter((output): output is FeatureOutput => !!output);
    if (rootOutputs.length === 0) return null;
    return {
      kind: 'composite',
      transform: new THREE.Matrix4(),
      isHole: false,
      children: rootOutputs,
      name: 'scene',
    };
  }

  private buildObject(output: FeatureOutput, onBuilt?: () => void): THREE.Object3D {
    if (output.kind === 'leaf') return this.buildLeaf(output, onBuilt);
    return this.buildComposite(output, onBuilt);
  }

  private buildLeaf(output: LeafOutput, onBuilt?: () => void): THREE.Mesh {
    const mesh = new THREE.Mesh(output.geometry.clone(), new THREE.MeshBasicMaterial());
    output.transform.decompose(mesh.position, mesh.quaternion, mesh.scale);
    if (output.bottomAnchorOffsetZ) mesh.position.z += output.bottomAnchorOffsetZ;
    mesh.name = output.name?.replace(/[\r\n]+/g, ' ') ?? '';
    onBuilt?.();
    return mesh;
  }

  private buildComposite(output: CompositeOutput, onBuilt?: () => void): THREE.Group {
    const group = new THREE.Group();
    output.transform.decompose(group.position, group.quaternion, group.scale);
    group.name = output.name ?? '';
    for (const child of output.children) group.add(this.buildObject(child, onBuilt));
    onBuilt?.();
    return group;
  }

  private static countOutputs(output: FeatureOutput): number {
    if (output.kind === 'leaf') return 1;
    return 1 + output.children.reduce((sum, child) => sum + ModelExporter.countOutputs(child), 0);
  }

  private async exportPrintableSTL(
    object: THREE.Object3D,
    filename: string,
    onWarning?: ExportWarningCallback,
  ): Promise<void> {
    try {
      let geometry: THREE.BufferGeometry;
      try {
        const { buildPrintableModel } = await import('../print/PrintableModelBuilder');
        ({ geometry } = await buildPrintableModel([{
          id: 'constructor',
          object,
          isBase: true,
          applyPlanarOverlap: true,
        }], { allowDisconnected: true }));
      } catch (error) {
        const warning = ModelExporter.createManifoldWarning(error);
        console.warn('[Export] Printable model fallback:', error);
        onWarning?.(warning);
        const result = new STLExporter().parse(object, { binary: true });
        ModelExporter.downloadBlob(new Blob([result], { type: 'application/octet-stream' }), filename);
        return;
      }
      const material = new THREE.MeshBasicMaterial();
      const mesh = new THREE.Mesh(geometry, material);
      try {
        const result = new STLExporter().parse(mesh, { binary: true });
        ModelExporter.downloadBlob(new Blob([result], { type: 'application/octet-stream' }), filename);
      } finally {
        geometry.dispose();
        material.dispose();
      }
    } finally {
      ModelExporter.disposeObject(object);
    }
  }

  private static createManifoldWarning(error: unknown): string {
    const reason = error instanceof Error ? error.message : String(error);
    return 'Модель содержит неманифолдную геометрию. Файл скачан без исправления '
      + `и может потребовать ремонта в слайсере. Причина: ${reason}`;
  }

  private static disposeObject(object: THREE.Object3D): void {
    object.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((material) => material.dispose());
    });
  }

  private static downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
