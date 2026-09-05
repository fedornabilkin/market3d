/**
 * Минимальный список регресс-проверок конструктора. Каждая позиция —
 * атомарная операция, которую можно проверить в браузере. Используется
 * `TestChecklistPanel.vue` для отображения с чекбоксами и сохранения
 * прогресса в localStorage.
 *
 * Cвойство `id` каждой проверки — стабильный ключ. При переименовании
 * текста меняйте только `text`; `id` оставляйте, чтобы не сбросить уже
 * пройденные пользователем галочки.
 */

export interface TestItem {
  id: string;
  text: string;
}

export interface TestGroup {
  id: string;
  title: string;
  items: TestItem[];
}

export const TEST_CHECKLIST: TestGroup[] = [
  {
    id: 'primitives',
    title: 'Создание примитивов (на сетке, в инпуте Z=0)',
    items: [
      { id: 'prim-box', text: 'Box' },
      { id: 'prim-sphere', text: 'Sphere' },
      { id: 'prim-cylinder', text: 'Cylinder' },
      { id: 'prim-cone', text: 'Cone' },
      { id: 'prim-torus', text: 'Torus' },
      { id: 'prim-ring', text: 'Ring' },
      { id: 'prim-plane', text: 'Plane' },
    ],
  },
  {
    id: 'selection',
    title: 'Селекшен',
    items: [
      { id: 'sel-click-prim', text: 'Клик по примитиву → выделяется' },
      { id: 'sel-click-empty', text: 'Клик в пустоту → снимает выделение' },
      { id: 'sel-shift-add', text: 'Shift+клик → добавляет к выделению' },
      { id: 'sel-tree-root', text: 'Выделение root в дереве — без NaN-ошибок в консоли' },
      { id: 'sel-union-child', text: 'Клик по ребёнку union-группы → выделяется группа целиком' },
      { id: 'sel-root-child-prim', text: 'Клик по примитиву в корне → выделяется примитив (а не сцена)' },
    ],
  },
  {
    id: 'gizmo',
    title: 'Гизмо и handles',
    items: [
      { id: 'gizmo-translate', text: 'Стрелочные handles перемещают объект' },
      { id: 'gizmo-edge', text: 'Edge-handle меняет ширину/глубину' },
      { id: 'gizmo-corner', text: 'Corner-handle меняет два размера сразу' },
      { id: 'gizmo-height', text: 'Height-handle растягивает по Z' },
      { id: 'gizmo-offsetY', text: 'Вертикальная стрелка + snap=1 → низ ровно на сетке' },
      { id: 'gizmo-rotate', text: 'Rotation handles X/Y/Z вращают вокруг своей оси' },
    ],
  },
  {
    id: 'mirror',
    title: 'Зеркалирование',
    items: [
      { id: 'mirror-x', text: 'Mirror X → флип на месте, без сдвига' },
      { id: 'mirror-y', text: 'Mirror Y → флип на месте' },
      { id: 'mirror-z', text: 'Mirror Z → флип на месте' },
    ],
  },
  {
    id: 'chamfer',
    title: 'Фаска',
    items: [
      { id: 'chamfer-box-edge', text: 'На ребре box — без артефактов на соседних рёбрах' },
      { id: 'chamfer-cyl-rim', text: 'На ободе цилиндра (верх и низ)' },
      { id: 'chamfer-cyl-rotated', text: 'На повёрнутом на 90° цилиндре' },
    ],
  },
  {
    id: 'grouping',
    title: 'Группировка / CSG',
    items: [
      { id: 'group-merge', text: 'Ctrl+G — выделенные объединяются в группу' },
      { id: 'group-hole-csg', text: 'Hole + solid в группе → CSG-вычитание' },
      { id: 'group-standalone-hole', text: 'Одиночный hole в корне → прозрачный (zebra), не вычитается' },
      { id: 'group-ungroup', text: 'Ungroup — группа разбирается' },
    ],
  },
  {
    id: 'alignment',
    title: 'Выравнивание',
    items: [
      { id: 'align-x', text: 'min/max/center X' },
      { id: 'align-y', text: 'min/max/center Y' },
      { id: 'align-z', text: 'min/max/center Z' },
      { id: 'align-repeat-no-drift', text: 'Повторный align не сдвигает второй объект (без дрифта)' },
    ],
  },
  {
    id: 'stl',
    title: 'Импорт STL',
    items: [
      { id: 'stl-import', text: 'Drop файла → создаётся ImportedMesh' },
      { id: 'stl-color', text: 'Назначение цвета работает' },
      { id: 'stl-drag', text: 'Drag импортированного объекта' },
      { id: 'stl-mirror', text: 'Mirror импортированного — на месте' },
    ],
  },
  {
    id: 'history',
    title: 'История',
    items: [
      { id: 'history-undo', text: 'Undo возвращает предыдущее состояние' },
      { id: 'history-redo', text: 'Redo восстанавливает' },
      { id: 'history-chain', text: 'Цепочка 5+ undo/redo без рассинхронизации' },
    ],
  },
  {
    id: 'persistence',
    title: 'Сохранение / загрузка',
    items: [
      { id: 'save-v2', text: 'После мутации в localStorage появляется constructor_scene_v2_*' },
      { id: 'save-reload', text: 'F5 → сцена восстанавливается через v2' },
      { id: 'save-switch', text: 'Переключение сцен 1/2/3 работает' },
      { id: 'save-export', text: 'Export в файл (Сохранить в файл)' },
      { id: 'save-import-v1', text: 'Import legacy v1 .json файла' },
      { id: 'save-import-v2', text: 'Import v2 .json файла' },
    ],
  },
  {
    id: 'generators',
    title: 'Генераторы',
    items: [
      { id: 'gen-thread', text: 'Thread: preview + apply' },
      { id: 'gen-knurl', text: 'Knurl: preview + apply' },
    ],
  },
  {
    id: 'modes',
    title: 'Прочие режимы',
    items: [
      { id: 'mode-cruise', text: 'Cruise (прилипание) — guides появляются' },
      { id: 'mode-snap', text: 'Снэп-step меняется в нижней панели' },
      { id: 'mode-grid-toggle', text: 'Toggle сетки скрывает/показывает' },
    ],
  },
];

/** Общее число пунктов в чеклисте. */
export function totalChecklistCount(groups: TestGroup[] = TEST_CHECKLIST): number {
  return groups.reduce((sum, g) => sum + g.items.length, 0);
}

/** Все валидные id — для очистки stale-ключей в localStorage. */
export function allChecklistIds(groups: TestGroup[] = TEST_CHECKLIST): Set<string> {
  const ids = new Set<string>();
  for (const g of groups) for (const it of g.items) ids.add(it.id);
  return ids;
}
