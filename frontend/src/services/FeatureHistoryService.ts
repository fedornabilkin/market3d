import type { FeatureDocument } from '@/v3d/constructor/features/FeatureDocument';
import type { FeatureDocumentJSON } from '@/v3d/constructor/features/types';
import { FeatureSnapshotCommand } from '@/v3d/constructor/features/commands/FeatureSnapshotCommand';
import type { HistoryManager } from '@/v3d/constructor/HistoryManager';

/** Owns FeatureDocument snapshots and the undo/redo command stack. */
export class FeatureHistoryService {
  private pendingSnapshot: FeatureDocumentJSON | null = null;

  constructor(
    private readonly manager: HistoryManager,
    private readonly getDocument: () => FeatureDocument | null,
  ) {}

  capture(): FeatureDocumentJSON | null {
    const document = this.getDocument();
    if (!document) return null;
    const snapshot = document.toJSON();
    // Undo/redo is synchronous. Keep references to imported meshes in memory
    // without putting geometry into saved files or localStorage.
    for (const feature of snapshot.features) {
      if (feature.type !== 'imported') continue;
      const source = document.graph.get(feature.id);
      if (source) feature.params = { ...source.params };
    }
    return snapshot;
  }

  push(before: FeatureDocumentJSON | null, after: FeatureDocumentJSON | null): boolean {
    const document = this.getDocument();
    if (!document || !before || !after) return false;
    // Import replaces the document in this slot. Older undo commands must
    // restore into the active document too. Switching slots clears the stack.
    this.manager.push(new FeatureSnapshotCommand(before, after, this.getDocument));
    return true;
  }

  begin(): void {
    this.pendingSnapshot = this.capture();
  }

  commit(): boolean {
    const before = this.pendingSnapshot;
    this.pendingSnapshot = null;
    return this.push(before, this.capture());
  }

  cancelPending(): void { this.pendingSnapshot = null; }

  undo(): boolean {
    if (!this.manager.canUndo()) return false;
    this.manager.undo();
    return true;
  }

  redo(): boolean {
    if (!this.manager.canRedo()) return false;
    this.manager.redo();
    return true;
  }

  clear(): void { this.manager.clear(); }
  canUndo(): boolean { return this.manager.canUndo(); }
  canRedo(): boolean { return this.manager.canRedo(); }
}
