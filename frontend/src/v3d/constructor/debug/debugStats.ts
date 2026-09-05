import type { FeatureDocument } from '../features';

export interface FeatureDocStats {
  featureCount: number;
  rootIds: string[];
  failed: { id: string; type: string; error: string }[];
  /** Сводка `box:2 group:1 transform:1` для быстрой ориентации. */
  byType: string;
}

export interface StorageStat {
  /** Размер v2 (canonical) ключа (отформатированный, e.g. "12.3 КБ" или "—"). */
  v2: string;
}

/**
 * Сводная статистика FeatureDocument для debug-панели. Возвращает null,
 * если документа нет (shadow ещё не построен).
 */
export function buildFeatureDocStats(
  doc: FeatureDocument | null | undefined,
): FeatureDocStats | null {
  if (!doc) return null;
  const features = [...doc.graph.values()];
  const byTypeMap = new Map<string, number>();
  for (const f of features) byTypeMap.set(f.type, (byTypeMap.get(f.type) ?? 0) + 1);
  const byType = [...byTypeMap.entries()].map(([t, n]) => `${t}:${n}`).join(' ');
  const failed = features
    .filter((f) => f.error)
    .map((f) => ({ id: f.id, type: f.type, error: f.error ?? '' }));
  return {
    featureCount: features.length,
    rootIds: [...doc.rootIds],
    failed,
    byType,
  };
}

/**
 * Размер v2-сохранёнок в localStorage по сценам.
 */
export function buildStorageStats(v2Keys: string[]): StorageStat[] {
  const stats: StorageStat[] = [];
  for (let i = 0; i < v2Keys.length; i++) {
    const v2 = localStorage.getItem(v2Keys[i]);
    stats.push({
      v2: v2 ? `${(v2.length / 1024).toFixed(1)} КБ` : '—',
    });
  }
  return stats;
}
