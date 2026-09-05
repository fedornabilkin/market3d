import { ref, type Ref } from 'vue';
import { allChecklistIds, type TestGroup } from './testChecklist';

const STORAGE_KEY = 'constructor_test_checklist_v1';

/**
 * Состояние чеклиста ручных тестов: множество отмеченных id, прогресс по
 * группам, персист в localStorage. Реактивен через Vue ref.
 *
 * Использование:
 *   const state = new TestChecklistState();
 *   state.load();
 *   state.toggle('prim-box');     // переключает галочку
 *   state.has('prim-box');        // true|false
 *   state.checkedCount(group);    // прогресс по группе
 */
export class TestChecklistState {
  /** Реактивное множество id отмеченных пунктов. */
  readonly checked: Ref<Set<string>> = ref(new Set());

  /**
   * Восстановить из localStorage. Stale-id (которых больше нет в чеклисте)
   * игнорируются — иначе при удалении пункта в коде накапливался бы мусор.
   */
  load(allKnownIds: Set<string> = allChecklistIds()): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return;
      const next = new Set<string>();
      for (const id of arr) {
        if (typeof id === 'string' && allKnownIds.has(id)) next.add(id);
      }
      this.checked.value = next;
    } catch (e) {
      console.warn('[TestChecklistState] load failed:', e);
    }
  }

  /** Сохранить в localStorage. Вызывается после каждой мутации. */
  save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.checked.value]));
    } catch (e) {
      console.warn('[TestChecklistState] save failed:', e);
    }
  }

  has(id: string): boolean {
    return this.checked.value.has(id);
  }

  /** Переключает галочку и сохраняет. Возвращает новое состояние пункта. */
  toggle(id: string): boolean {
    const next = new Set(this.checked.value);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.checked.value = next;
    this.save();
    return next.has(id);
  }

  /** Снять все галочки. */
  reset(): void {
    this.checked.value = new Set();
    this.save();
  }

  /** Отметить все галочки (для «всё проверено»). */
  checkAll(allKnownIds: Set<string> = allChecklistIds()): void {
    this.checked.value = new Set(allKnownIds);
    this.save();
  }

  /** Сколько в группе отмечено. */
  checkedCount(group: TestGroup): number {
    let n = 0;
    for (const it of group.items) if (this.checked.value.has(it.id)) n++;
    return n;
  }
}
