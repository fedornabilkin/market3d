import type { DebugLogEntry } from './DebugLogger';
import type { FeatureDocStats, StorageStat } from './debugStats';

export interface DebugSnapshotInput {
  activeSceneIndex: number;
  treeVersion: number;
  fps: number;
  camera: { x: string; y: string; z: string; tx: string; ty: string; tz: string } | null;
  selection: {
    count: number;
    primary: {
      type: string;
      name: string | null;
      uuid: string | null;
      params: unknown;
      geometryParams: unknown;
    } | null;
  };
  modes: {
    mirror: boolean;
    cruise: boolean;
    alignment: boolean;
    chamfer: boolean;
    generator: boolean;
    generatorType: string;
  };
  snapStep: number;
  sceneSettings: Record<string, unknown>;
  sceneInfo: Array<{ index: number; type: string; name: string; visible: boolean; childrenCount: number }>;
  gizmo: string;
  history: { canUndo: boolean; canRedo: boolean };
  featureDoc: FeatureDocStats | null;
  storage: StorageStat[];
  logs: DebugLogEntry[];
  legacyTree?: unknown;
  legacyTreeError?: string;
  featureDocJson?: unknown;
  featureDocJsonError?: string;
}

/**
 * Собирает полный snapshot диагностических данных конструктора в plain
 * объект, готовый к JSON.stringify. Schema-versioned — в начале файла
 * пишется `schema: 'constructor-debug-v1'`, чтобы получатели могли
 * различить формат.
 */
export function buildDebugSnapshot(input: DebugSnapshotInput): Record<string, unknown> {
  return {
    schema: 'constructor-debug-v1',
    capturedAt: new Date().toISOString(),
    ...input,
  };
}

/**
 * Скачивает snapshot как `constructor-debug_<timestamp>.json` в браузере.
 * Использует Blob → ObjectURL → click → revoke (стандартный паттерн).
 */
export function downloadDebugSnapshot(snapshot: Record<string, unknown>): void {
  const json = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `constructor-debug_${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
