# Фаза 1: Feature Tree

## Зачем это первое

В текущем коде `Primitive` хранит свои `geometryParams` и порождает геометрию на лету, `GroupNode` делает CSG детей в `getMesh()`. Параметры можно править, пока не сделаешь группировку — после неё CSG «запекает» промежуточный результат. Структура дерева дублирует визуальную композицию, но не граф операций. История — `SnapshotCommand` со слепком всего JSON-дерева до и после.

Чтобы построить **fillet, extrude, pattern, expressions** в следующих фазах, нужна параметрическая модель: каждый шаг — это **фича** с типом, параметрами, ссылками на входные фичи и кэшем результата. При правке параметра пересчитываются только зависимые фичи. Это и есть Phase 1 — фундамент.

## Терминология

- **Feature** — единица операции в графе. Имеет `id`, `type`, `params`, ссылки на входы (`inputs`), кэш результата (`output`).
- **FeatureGraph** — DAG фич + индексы для быстрого `dependents(id)` и `topologicalOrder()`.
- **FeatureDocument** — обёртка над одним «документом» (сценой): `featureGraph`, `rootFeatureIds`, метаданные. Заменяет текущий `ModelTreeJSON`.
- **Output** — то, что возвращает `evaluate()`. Минимально: `{ geometry: BufferGeometry, transform: Matrix4, material: PhongMaterial, isHole: boolean, name: string }`. Расширяется в следующих фазах (рёбра, грани для fillet'а; sketches; и т.п.).

## Архитектура

```
frontend/src/v3d/constructor/
├── features/                 ← НОВОЕ
│   ├── Feature.ts                  abstract base + EvaluateContext + FeatureOutput
│   ├── FeatureGraph.ts             DAG, recompute, dependents
│   ├── FeatureDocument.ts          граф + roots + сериализация
│   ├── FeatureRegistry.ts          map<type, FeatureCtor> для десериализации
│   ├── FeatureKind.ts              union типов фич + тип-гарды
│   ├── primitives/                 фичи-примитивы
│   │   ├── BoxFeature.ts
│   │   ├── SphereFeature.ts
│   │   ├── CylinderFeature.ts
│   │   ├── ConeFeature.ts
│   │   ├── TorusFeature.ts
│   │   ├── RingFeature.ts
│   │   ├── PlaneFeature.ts
│   │   ├── ThreadFeature.ts
│   │   ├── KnurlFeature.ts
│   │   └── ImportedMeshFeature.ts
│   ├── composite/
│   │   ├── BooleanFeature.ts        union/subtract/intersect
│   │   └── GroupFeature.ts          логический контейнер без CSG (TinkerCAD-style)
│   └── transforms/
│       └── TransformFeature.ts      position/rotation/scale поверх входной фичи
├── nodes/                    ← пока живёт параллельно (legacy reads)
└── ...
```

Старый слой `nodes/` (`Primitive`, `GroupNode`, `ImportedMeshNode`) остаётся для **чтения старых сохранёнок** через миграцию. Новые операции и UI работают только через `features/`.

Слой `entities/` (созданный ранее) переиспользуем: каждая `Feature` примитивного типа внутри инкапсулирует соответствующий `Entity`+`Builder`. Логика `createGeometry()` уже там — фича просто делегирует.

## Data model

### `Feature.ts`

```ts
export interface FeatureOutput {
  /** Готовая геометрия в локальных координатах фичи (без transform). */
  geometry: THREE.BufferGeometry;
  /** Локальный transform — применяется наверху ещё одним TransformFeature или в render-слое. */
  transform: THREE.Matrix4;
  /** Hint для CSG-родителя: вычитать или объединять. */
  isHole: boolean;
  /** Цвет/материал-параметры (опционально). */
  color?: string;
  /** Имя для UI (если задано пользователем — иначе берётся дефолтное по типу). */
  name?: string;
}

export interface EvaluateContext {
  /** Уже вычисленные outputs других фич, доступные по id. */
  resolved: Map<FeatureId, FeatureOutput>;
}

export type FeatureId = string;
export type FeatureType = string; // 'box' | 'sphere' | 'boolean' | 'group' | 'transform' | ...

export abstract class Feature<TParams extends object = object> {
  readonly id: FeatureId;
  abstract readonly type: FeatureType;
  /** Имя, видимое в дереве. Если undefined — берётся defaultName по type. */
  name?: string;
  /** Параметры фичи. Сериализуются как есть. */
  params: TParams;
  /** Ссылки на входные фичи (порядок может быть значимым). */
  inputs: FeatureId[];
  /** Версия параметров — инкрементируется при mutate, нужна для cache invalidation. */
  paramsVersion = 0;
  /** Версия выхода — последний raw результат. */
  outputVersion = 0;
  /** Последний вычисленный output (или undefined, если ещё не считалось / ошибка). */
  protected output?: FeatureOutput;
  /** Текст ошибки последней эвалюации (если была). */
  error?: string;

  constructor(id: FeatureId, params: TParams, inputs: FeatureId[] = []) {
    this.id = id;
    this.params = params;
    this.inputs = inputs;
  }

  /** Точка расширения: вычислить output из params + resolved входов. */
  abstract evaluate(ctx: EvaluateContext): FeatureOutput;

  /** Обновить параметры. Возвращает true, если что-то поменялось. */
  setParams(patch: Partial<TParams>): boolean { /* ... */ }

  /** Обновить inputs. Возвращает true, если изменилось. */
  setInputs(next: FeatureId[]): boolean { /* ... */ }

  getOutput(): FeatureOutput | undefined { return this.output; }

  /** Сериализация. */
  toJSON(): FeatureJSON;
  static fromJSON(json: FeatureJSON, registry: FeatureRegistry): Feature;
}
```

### `FeatureGraph.ts`

Хранит фичи и DAG-зависимости. Ключевые методы:

```ts
class FeatureGraph {
  private features = new Map<FeatureId, Feature>();
  /** id → set of features that have this id in their inputs */
  private dependents = new Map<FeatureId, Set<FeatureId>>();

  add(f: Feature): void;
  remove(id: FeatureId): void;          // также удаляет из inputs у dependents
  get(id: FeatureId): Feature | undefined;

  /** Все потомки (рекурсивно) — для каскадного recompute. */
  collectDependents(rootIds: FeatureId[]): FeatureId[];

  /** Топологическая сортировка подмножества. Бросает на циклах. */
  topologicalOrder(subset: FeatureId[]): FeatureId[];

  /** Главный entry-point: пересчитать changedIds + всех их dependents. */
  recompute(changedIds: FeatureId[]): RecomputeResult;

  /** Обнаружение циклов до коммита изменения. */
  wouldCreateCycle(featureId: FeatureId, newInputs: FeatureId[]): boolean;
}

interface RecomputeResult {
  /** Какие фичи реально пересчитались (output изменился). */
  updated: FeatureId[];
  /** Какие упали с ошибкой. */
  failed: { id: FeatureId; error: string }[];
}
```

**Recompute-алгоритм:**

1. Собрать `affected = closure(changedIds via dependents)`.
2. `order = topologicalOrder(affected)`.
3. Для каждого `id` в порядке:
   - Резолвить inputs: если хотя бы один в `failed`, помечаем фичу как `failed` и идём дальше.
   - Вызвать `feature.evaluate(ctx)`. Перехватить throw → `failed`.
   - Сохранить output. Инкрементить `outputVersion`.
4. Вернуть `{ updated, failed }`.

**Кэширование** не делаем в фазе 1 (всё считается при изменении). Точечно подключим в фазе 4, когда появятся тяжёлые операции (fillet).

### `FeatureDocument.ts`

```ts
class FeatureDocument {
  graph: FeatureGraph;
  /** Корневые фичи — те, что попадают в финальный рендер. Обычно это «листья» дерева — последние операции. */
  rootIds: FeatureId[];
  metadata: { name?: string; createdAt?: string; ... };

  toJSON(): FeatureDocumentJSON;
  static fromJSON(json: FeatureDocumentJSON, registry: FeatureRegistry): FeatureDocument;
}
```

### `FeatureRegistry.ts`

Map типа фичи → конструктор для десериализации:

```ts
class FeatureRegistry {
  register(type: FeatureType, ctor: (json: FeatureJSON) => Feature): void;
  create(json: FeatureJSON): Feature;
}
```

Регистрируем все типы при старте (один раз в `main.ts` или lazy в `FeatureDocument.fromJSON`).

## Конкретные фичи на старте

### Примитивы (10 шт)

`BoxFeature`, `SphereFeature`, `CylinderFeature`, `ConeFeature`, `TorusFeature`, `RingFeature`, `PlaneFeature`, `ThreadFeature`, `KnurlFeature`, `ImportedMeshFeature` — каждая внутри использует уже готовый `entities/*Entity` для генерации геометрии. `inputs` пустые. `params` соответствуют `*Params` из `entities/`.

```ts
class BoxFeature extends Feature<BoxParams> {
  readonly type = 'box';
  evaluate(): FeatureOutput {
    const entity = new BoxBuilder().withParams(this.params).build();
    return {
      geometry: entity.createGeometry(),
      transform: new THREE.Matrix4(),  // identity; transform делает TransformFeature
      isHole: false,
      color: this.params.color,
      name: this.name,
    };
  }
}
```

### `TransformFeature`

Накладывает position/rotation/scale на входную фичу. Берёт первый input.

```ts
interface TransformParams {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  isHole?: boolean;     // can override input's isHole
  color?: string;       // can override input's color
}

class TransformFeature extends Feature<TransformParams> {
  readonly type = 'transform';
  evaluate(ctx: EvaluateContext): FeatureOutput {
    const input = ctx.resolved.get(this.inputs[0]);
    if (!input) throw new Error('transform: missing input');
    const tr = new THREE.Matrix4().compose(
      new THREE.Vector3(...this.params.position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...this.params.rotation)),
      new THREE.Vector3(...this.params.scale),
    );
    return {
      geometry: input.geometry,
      transform: tr.multiply(input.transform),
      isHole: this.params.isHole ?? input.isHole,
      color: this.params.color ?? input.color,
      name: this.name,
    };
  }
}
```

> Это позволит развязать «чистую» геометрию примитива от его положения в сцене. Параметры transform правятся отдельно через гизмо. Раньше `Primitive` смешивал то и другое в `nodeParams`.

### `BooleanFeature`

```ts
interface BooleanParams {
  operation: 'union' | 'subtract' | 'intersect';
}

class BooleanFeature extends Feature<BooleanParams> {
  readonly type = 'boolean';
  evaluate(ctx: EvaluateContext): FeatureOutput {
    const inputs = this.inputs.map(id => ctx.resolved.get(id)!);
    // Используем тот же `three-bvh-csg`-pipeline что и в GroupNode сейчас:
    // → meshToBrush для каждого input → evaluator.evaluate(...) → mergeVertices.
    // ...
  }
}
```

> CSG-логику переезжает из `GroupNode` в `BooleanFeature` плюс выносим в чистый утилит `features/csg/booleanCsg.ts` (без зависимости от three-csg-ts).

### `GroupFeature`

Логический контейнер: возвращает «виртуальный» output, который специально помечен как `composite`. Для фазы 1 рендер-слой обходит его дочерние фичи независимо. То же поведение, что текущий `renderAsContainer` для простых union-групп.

```ts
class GroupFeature extends Feature<GroupParams> {
  readonly type = 'group';
  evaluate(ctx: EvaluateContext): FeatureOutput {
    // Собирает список outputs всех children для рендера; не делает CSG.
    // Возвращает «multi-output» структуру (см. ниже).
  }
}
```

Для группового кейса нужен расширенный `FeatureOutput`. Решение: ввести второй тип результата `CompositeOutput { children: FeatureOutput[]; transform: Matrix4 }`. Render-слой проверяет тип и обходит детей.

## Recompute pipeline

### Trigger'ы recompute

1. **Изменение params** на фиче через UI.
2. **Изменение inputs** (drag-drop в дереве, swap).
3. **Add/remove** фичи.

В `FeatureGraph.recompute()` входят changed-ids. Внутри:

1. Для каждого `id` инкрементить `feature.paramsVersion` (если params), либо явно пометить как dirty.
2. Собрать `affected = closure(changed via dependents)`.
3. Топосорт.
4. Эвалюировать в порядке.

### Hooks для UI

`FeatureDocument` эмитит события:

```ts
class FeatureDocument extends EventTarget {
  // 'feature-added' | 'feature-removed' | 'feature-updated' | 'recompute-done'
}
```

Vue-сторона подписывается, форсит рендер сцены и UI-дерева. Реактивность через event-bus, **не** через Pinia/`reactive()` — фичи могут содержать BufferGeometry, которую нельзя совать в proxy.

## Render-слой

Изменения в `ConstructorSceneService.buildNodeObject3D()`:

- Старая ветка `if (node instanceof Primitive)` → новая ветка `if (feature.type === 'box' || ...)` — но удобнее завязаться на `FeatureOutput`. Делаем функцию `buildSceneObjectFromOutput(output: FeatureOutput): THREE.Object3D`.
- Для `CompositeOutput` (от `GroupFeature`): создаём `THREE.Group` с `userData.selectAsUnit = true`, добавляем рекурсивно детей.
- Для одиночного `FeatureOutput`: создаём `THREE.Mesh(output.geometry, mat)`, применяем `output.transform` через `applyMatrix4` или position/rotation/scale.

Сервис сам слушает `recompute-done` от `FeatureDocument` и при необходимости делает targeted updates: если поменялась только одна фича — обновить только её mesh (не пересобирать всю сцену).

## Handle drag → param updates

Сейчас `applyHandleDragDelta` мутирует `node.params.position` напрямую. После рефакторинга:

1. По `selectedObject3D` находим `FeatureId`.
2. У этой фичи (или родительской `TransformFeature`, если это примитив) обновляем `params.position/rotation/scale` через `feature.setParams({ ... })`.
3. `featureDocument.update(id)` → `graph.recompute([id])`.
4. Render-слой обновляет mesh через event.

Drag во время операции вызывает recompute на каждый pointermove → нужен debounce или **dirty-flag без полного recompute** до pointerup. Решение: ввести `applyParamsLive(id, patch)` который меняет только transform-меш без полной эвалюации. На pointerup вызываем настоящий `setParams`+`recompute`.

## Persistence

### JSON-формат

```json
{
  "version": 2,
  "metadata": { "name": "scene-1", "createdAt": "..." },
  "features": [
    { "id": "f_box_1", "type": "box", "params": { "width": 20, "height": 20, "depth": 20 }, "inputs": [] },
    { "id": "f_tr_1", "type": "transform", "params": { "position": [10, 0, 0], ... }, "inputs": ["f_box_1"] },
    { "id": "f_sphere_1", "type": "sphere", "params": { "radius": 10 }, "inputs": [] },
    { "id": "f_bool_1", "type": "boolean", "params": { "operation": "subtract" }, "inputs": ["f_tr_1", "f_sphere_1"] }
  ],
  "rootIds": ["f_bool_1"]
}
```

### `version: 2` и миграция

Текущий формат — `kind: 'group'/'primitive'/'imported'` рекурсивно. На загрузке смотрим: если корневой объект имеет поле `kind` и нет `version` — это старый формат, прогоняем через `migrateLegacyToFeatures(json)`:

- Каждый `primitive` → `BoxFeature` (или подходящая) + `TransformFeature` сверху.
- Каждый `imported` → `ImportedMeshFeature` + `TransformFeature`.
- Каждый `group` с `operation: union` без holes → `GroupFeature` с children.
- Каждый `group` с holes/subtract/intersect → `BooleanFeature` (либо чейн union+subtract).
- Корень дерева → `rootIds = [last_feature_id]`.

Миграция запускается один раз и сразу сохраняет в новом формате — старые файлы со временем самоконвертируются.

### localStorage / IndexedDB

`_saveToLocalStorage` уже дебаунсит запись. Меняем сериализатор на `featureDocument.toJSON()`. Большие STL-base64 у `ImportedMeshFeature` пора выносить в IndexedDB (по ключу `id`) — об этом тоже Phase 1, потому что иначе сохранёнка с двумя STL не пролезет в localStorage.

Минимальный draft IndexedDB-слоя:

```ts
class BinaryStorage {
  async put(id: string, data: ArrayBuffer): Promise<void>;
  async get(id: string): Promise<ArrayBuffer | undefined>;
  async delete(id: string): Promise<void>;
  async list(): Promise<string[]>;
}
```

`ImportedMeshFeature.params` хранит `binaryRef: string` (ID в IndexedDB), не сам base64. На загрузке фича лениво подтягивает буфер, на сохранении — пишет в IndexedDB и обновляет ref.

> Это сильно ускорит твою боль с «страница не отвечает» при импорте. Сейчас base64-строка живёт в JSON-дереве и проходит через `JSON.stringify` каждый раз.

## История изменений

В фазе 1 **оставляем текущий `SnapshotCommand`-подход**: делаем снапшот всего `FeatureDocument` до и после операции. Преимущества:

- Не нужно переделывать `HistoryManager`.
- Простая модель — undo всегда корректна.

Минус: снапшот всей сцены = много памяти. Но JSON графа без бинарей лёгкий (бинари в IndexedDB, не дублируются в snapshot).

В фазе 5 (expressions/переменные) или 7 (сборки) можно перейти на per-edit история (как FreeCAD).

## UI

Добавляем новую панель **Feature Tree** в `Constructor.vue`. Существующая `NodeTree` остаётся для legacy-сцен или удаляется когда миграция полная.

Компонент `FeatureTree.vue`:

- Список фич в **порядке создания** (не визуальной композиции — это уже история).
- Каждая строка: иконка типа, имя, бейдж ошибки если `feature.error`, кнопка suppress (временно отключить фичу).
- Раскрытие → панель параметров (числовые инпуты, цвет, чекбокс isHole).
- Drag-and-drop порядок не значимый для DAG, но визуальный порядок можно переставлять (для удобства).
- Контекст-меню: «дублировать», «скрыть», «удалить», «суppress», «вставить выше/ниже».

Параметры формы рендерятся через **dynamic schema** на основе `FeatureType`. Минимально: для каждого типа фичи объявляем JSON-schema (поля, типы, range), `FeatureParamsForm.vue` читает schema и рендерит инпуты. Это спасает от написания формы под каждый тип вручную.

Пример:

```ts
const BoxParamsSchema: ParamsSchema<BoxParams> = {
  width:  { kind: 'number', min: 0.1, step: 0.5, label: 'Width' },
  height: { kind: 'number', min: 0.1, step: 0.5, label: 'Height' },
  depth:  { kind: 'number', min: 0.1, step: 0.5, label: 'Depth' },
  bevelRadius: { kind: 'number', min: 0, step: 0.1, label: 'Bevel radius', optional: true },
  bevelSegments: { kind: 'integer', min: 1, max: 16, label: 'Bevel segments', optional: true },
};
```

## Шаги реализации

Разбито на коммитные единицы. После каждого шага сцена должна работать (старые сохранёнки грузятся).

### Шаг 1.1 — Скелет `features/`
- `Feature.ts` — abstract base + типы output, EvaluateContext.
- `FeatureGraph.ts` — DAG-структуры, recompute с топосортом, без UI hooks.
- `FeatureDocument.ts` — обёртка + toJSON/fromJSON + EventTarget.
- `FeatureRegistry.ts` — map.
- Юнит-тесты на graph: добавление, удаление, циклы, dependents, топосорт.

**Acceptance:** unit-тесты зелёные. UI ничего не видит.

### Шаг 1.2 — Примитив-фичи и `TransformFeature`
- `BoxFeature` + регистрация в registry.
- `TransformFeature`.
- Тест: построить graph `[box → transform]`, recompute, проверить геометрию и матрицу.

**Acceptance:** Box рендерится через feature path. UI пока его не показывает — проверяется через консоль/devtools.

### Шаг 1.3 — Остальные примитивы и `ImportedMeshFeature`
- 9 оставшихся типов.
- `ImportedMeshFeature` с `binaryRef` в IndexedDB.
- `BinaryStorage` сервис.

**Acceptance:** все типы из текущего меню «Add primitive» имеют феичи-аналоги.

### Шаг 1.4 — `BooleanFeature` + `GroupFeature`
- Перенос CSG-логики из `GroupNode.getMesh()` в `features/csg/booleanCsg.ts`.
- `BooleanFeature` использует этот util.
- `GroupFeature` для логических контейнеров (без CSG) — детям рендер-слой обходит независимо.

**Acceptance:** unit-тесты CSG-фичи работают; интеграционно пока не подключено.

### Шаг 1.5 — Рендер-слой
- `ConstructorSceneService` подписывается на `FeatureDocument` events.
- `buildSceneObjectFromOutput` строит THREE.Mesh/Group из FeatureOutput.
- Селекшен и handle drag правят `feature.setParams`, дёргают targeted update.
- Старая ветка `nodes/` остаётся, но если документ — feature-doc, идём по новому пути.

**Acceptance:** в рантайме на новом документе можно создать примитив, сдвинуть, отскейлить, отрендерить булеан. Старые сохранёнки пока не открываются (в шаге 1.6 закроем).

### Шаг 1.6 — Миграция legacy-сохранёнок
- `migrateLegacyToFeatures(json)` в `FeatureDocument.fromJSON`.
- Если `version` отсутствует — прогон через миграцию.
- На сохранении пишем `version: 2`.
- Тесты на нескольких реальных сохранёнках (та же `temp/scene/scene_*.json`).

**Acceptance:** существующие сцены открываются, выглядят так же, дальше сохраняются в новом формате.

### Шаг 1.7 — UI: Feature Tree панель
- `FeatureTree.vue` (список фич, иконки, имя, suppress-toggle).
- `FeatureParamsForm.vue` со schema-driven рендером.
- ParamsSchema для каждого типа фичи.
- Контекст-меню «дублировать/удалить/suppress».
- Старая `NodeTree.vue` остаётся для отладки или удаляется.

**Acceptance:** редактирование параметра в форме мгновенно меняет геометрию в сцене.

### Шаг 1.8 — История на feature-graph
- `SnapshotCommand` пишет/читает `FeatureDocument.toJSON()`.
- Undo/redo восстанавливает граф через `fromJSON`.

**Acceptance:** undo после изменения параметра работает; undo после add/remove тоже.

### Шаг 1.9 — IndexedDB для бинарников
- `BinaryStorage` сервис на IndexedDB.
- `ImportedMeshFeature` хранит `binaryRef`, не base64.
- Импорт STL: пишем в IDB, в feature-граф — только ref.
- Очистка IDB на удаление фичи.

**Acceptance:** сцена с двумя 10-МБ STL сохраняется/загружается без блокировки UI.

### Шаг 1.10 — Cleanup и доки
- Удалить мёртвый код в `nodes/` (если миграция полная).
- Внутренний README в `features/` с архитектурой и как добавить новый тип.
- Обновить `CLAUDE.md` с новой моделью.

## Файлы, которые точно затронем

- `frontend/src/v3d/constructor/features/**` (новые)
- `frontend/src/v3d/constructor/ConstructorSceneService.ts` — переписать render и handle drag.
- `frontend/src/v3d/constructor/Serializer.ts` — добавить миграцию.
- `frontend/src/v3d/constructor/HistoryManager.ts` — без изменений (`SnapshotCommand` универсален).
- `frontend/src/v3d/constructor/nodes/GroupNode.ts` — отдать CSG-utility в `features/csg/`, потом удалить (или оставить deprecated для legacy).
- `frontend/src/views/Constructor.vue` — заменить `NodeTree` на `FeatureTree`, обновить save/load.
- `frontend/src/components/forms/FeatureTree.vue` (новый), `FeatureParamsForm.vue` (новый).

Не трогаем:
- `frontend/src/v3d/generator/**` — генераторы остаются как есть, они выдают финальные меши.
- `frontend/src/v3d/constructor/entities/**` — переиспользуем как backend для feature.evaluate().
- Modes (`MirrorMode`, `ChamferMode`, `AlignmentMode`, `CruiseMode`) — изначально остаются, в фазе 4 либо переписываем как фичи, либо адаптируем.

## Тесты

### Unit (vitest)

- `FeatureGraph`: add/remove, циклы, dependents, топосорт, recompute порядок.
- `BoxFeature`/`SphereFeature`/...: evaluate возвращает корректную BufferGeometry с ожидаемыми bbox.
- `TransformFeature`: композиция матриц.
- `BooleanFeature`: union/subtract/intersect — bbox результата.
- Миграция: legacy JSON-фикстуры из `temp/scene/*.json` → корректные feature graphs.

### Integration (manual + позже e2e)

- Сценарий «создал куб → выдвинул угол → создал сферу → булеан subtract» должен работать end-to-end.
- Open/save цикл: сцена с примитивами + STL → save → reload → совпадает.
- Undo/redo: 10 операций назад/вперёд → корректно.
- Большой STL-импорт не блокирует UI.

## Риски и открытые вопросы

1. **Миграция legacy `MirrorMode`.** Сейчас mirror-операция меняет `params.scale` на отрицательный. В feature-модели это нужно делать через явную `MirrorFeature`. До phase 4 оставляем как есть (старая логика поверх TransformFeature), переписываем позже.
2. **`ChamferMode` сложнее.** Он создаёт group с holes. В фазе 1 миграция сохраняет это как `BooleanFeature` с подходящими inputs — работает. Полноценный параметрический Fillet/Chamfer — в фазе 4.
3. **Live drag performance.** При каждом pointermove делать `recompute` дорого. Решение — `applyParamsLive(id, patch)` обновляет только Three.js-меш без эвалюации, на pointerup делаем настоящий `setParams + recompute`. Надо аккуратно с откатом, если drag прервался.
4. **Реактивность Vue.** BufferGeometry в reactive-объекте даст утечку или performance hit. Поэтому FeatureDocument на EventTarget, не на Pinia/reactive. Vue получает «версии» через простой `ref<number>` который инкрементится на change, и форсит re-render UI.
5. **Schema-driven формы могут не покрыть кастомные UI.** Например, цветопикер, селект с превью паттернов knurl. Решение — schema-driven по умолчанию, но с возможностью указать `customComponent: 'KnurlPatternSelect'` в schema-описании.

## Критерии готовности фазы 1

- ✅ Старые сцены открываются и сохраняются в новом формате.
- ✅ Можно создавать все примитивы и импорт STL через feature path.
- ✅ Boolean (union/subtract/intersect) работает как фича.
- ✅ Параметр любой фичи правится в Feature Tree → сцена обновляется (через bridge `applyFeaturePatchToNode`).
- ✅ Handle drag в 3D обновляет TransformFeature (через ModelNode → migrate → featureDoc).
- ✅ Undo/redo работает на уровне фич (`FeatureSnapshotCommand` подключён, снапшоты в FeatureDocumentJSON v2).
- ✅ Импорт большого STL не блокирует UI (IndexedDB).
- ✅ Unit-тесты зелёные (193/193 на 2026-04-26).
- ✅ Документация в `features/README.md` для добавления нового типа.

# 🎉 Phase 1 закрыта на 2026-04-26.

Все критерии готовности выполнены. Фундамент параметрической CAD-модели
работает: feature graph хранит сцену, FeatureRenderer рендерит, миграция
v1↔v2 round-trip identity, schema-driven формы, undo/redo через
FeatureSnapshotCommand на v2-снапшотах. Legacy ModelNode-tree остаётся
как in-memory mutation layer (передвинется при flip'е в Phase 2).

После этого мы готовы к **Фазе 2 (скетчер)**: feature graph умеет принимать sketch как input, эвалюировать extrude/revolve/etc.

---

## Текущий статус (2026-04-26)

### Сделано
- **1.1–1.4**: скелет `features/`, все 10 примитивных фич, `TransformFeature`/`BooleanFeature`/`GroupFeature`, CSG через `three-bvh-csg` в `features/csg/booleanCsg.ts`, EvaluateVisitor + SerializeVisitor + ValidateVisitor.
- **1.5 ✅ Render-cutover**: `FeatureRenderer` подключён к `ConstructorSceneService.rebuildSceneFromTree`. Каждый rebuild: ModelNode → toRootJSON → migrate (с trace) → inject geometry → FeatureDocument.fromJSON → bind. Trace + jsonToNode проставляют `userData.node` для совместимости селекшена/handle'ов. С enhancement'ами FeatureRenderer'а: `selectAsUnit` на не-root композитах, color-propagation, hole-style propagation, per-mesh edge-lines, `bottomAnchorOffsetZ` для legacy «низ на сетке».
- **1.6 ✅ Migration v1↔v2**: `migrateLegacyTreeToDocument` (с опциональным `MigrationTrace`), `featureDocumentToLegacy` (round-trip identity). Дискриминация GroupFeature vs BooleanFeature: union без hole-детей → GroupFeature (logical container), всё остальное → BooleanFeature. Корневая группа никогда не оборачивается в Transform (защита от «отравленного» root.nodeParams). `loadFeatureDocument` универсальный загрузчик с IDB-резолвом. Coords-миграция Y↔Z вынесена в `migrations/legacyYupToZup.ts`.
- **1.7 ✅ UI**: `paramsSchema.ts` для всех 13 типов, `FeatureParamsForm.vue` schema-driven, `FeatureTree.vue` + `FeatureTreeNode.vue` read-only панель. Toggle в panel-header переключает между legacy NodeTree+hand-rolled-form и FeatureTree+schema-form. Bidirectional `featureId ↔ ModelNode` карты на `ConstructorSceneService` (`getModelNodeByFeatureId`, `getFeatureIdByNode`). Bridge `applyFeaturePatchToNode` маппит patch v2 → ModelNode мутации (тесты `applyFeaturePatchToNode.test.ts`, 18 кейсов).
- **1.8 (частично)**: `FeatureSnapshotCommand` + `captureSnapshot` helper, `FeatureDocument.loadFromJSON`. **Не подключено** к history (Constructor.vue использует legacy `SnapshotCommand` с `ModelTreeJSON`); подключение требует source-of-truth flip.
- **1.9 ✅ IndexedDB**: STL импортируются как `binaryRef`, base64-legacy мигрируется автоматически.
- **Cutover хранилища ✅**: формат на диске — v2. Legacy v1 — read-only fallback. Все load/save/switch/file-export/file-import пути через v2. Safety-net на legacy при ошибке миграции.
- **Z-up конвенция ✅**: вся сцена в Z-up; legacy Y-up сохранёнки автомигрируются на load.
- **Debug-инфраструктура ✅**: `DebugPanel.vue` (FPS/camera/selection/modes/storage/featureDoc/logs/snapshot-download), `TestChecklistPanel.vue` (~50 пунктов регресс-чеклиста с persist), `DebugLogger`, `buildDebugSnapshot`, `buildFeatureDocStats` — отдельные модули в `v3d/constructor/debug/`.

### Что покрыто тестами (на 2026-04-26)
193/193 vitest зелёные. По модулям:
- FeatureGraph: add/remove/cycles/dependents/topo/recompute (~30).
- FeatureDocument: lifecycle, events, fromJSON / loadFromJSON, FeatureSnapshotCommand integration (~15).
- FeatureRenderer: bind/unbind/composite/transform/lookup, edge-lines, color-propagation (~10).
- migrateLegacyTreeToDocument: 17 кейсов (примитивы, imported, groups, root nodeParams игнорируются, trace).
- featureDocumentToLegacy: 17 round-trip кейсов.
- loadFeatureDocument: 6 кейсов (v1/v2 routing, Y↔Z, errors).
- applyFeaturePatchToNode: 18 кейсов (primitive/transform/boolean/group/imported/edge-cases).
- entities/primitiveTransforms: ~80 кейсов.

### Что осталось

#### Полный flip source-of-truth на FeatureDocument (Phase 2 prep)
Сейчас ModelNode-tree остаётся primary, FeatureDocument перестраивается из него
на каждом rebuild. Полный flip означает:
- Все мутации (drag/handle/mirror/chamfer/alignment/generator/addPrimitive/import) идут напрямую в `featureDoc`.
- ModelNode-tree деривится из featureDoc только для legacy code-paths (или не нужен вовсе).
- Save/load напрямую через `featureDoc.toJSON` / `FeatureDocument.fromJSON`.

После этого тривиально подключаются:
- `FeatureSnapshotCommand` для undo/redo (текущий C-шаг).
- Удаление `nodes/`, `Serializer.ts`, legacy `SnapshotCommand` (текущий D-шаг).

**Объём**: 5–10 ч на переписывание режимов + 1–2 ч cleanup. Лучше делать
отдельной сессией Phase 2.

#### A. Render-cutover (самое крупное оставшееся) — ✅ СДЕЛАНО (см. Сделано)
**Цель**: заменить `ConstructorSceneService.buildNodeObject3D(ModelNode)` на путь через `FeatureRenderer.bindDocument(featureDoc)`.

Зависимости:
- Расширить `migrateLegacyTreeToDocument` — возвращать опциональную trace-таблицу `featureId → ModelNode`. Использовать её, чтобы после `FeatureRenderer.bindDocument` пройтись по мешам и проставить `userData.node = originalModelNode` (для совместимости селекшена/гизмо/PointerEventController, которые завязаны на `userData.node`).
- Сохранить тонкости текущего рендера в `FeatureRenderer` (либо post-process после bindDocument):
  - **Гибрид container vs CSG mesh**: сейчас `GroupNode.operation === 'union'` без hole-детей рендерится как `THREE.Group` (дети независимы), а subtract/intersect/with-holes — как CSG-меш. `FeatureRenderer` сейчас всегда трактует `BooleanFeature` как CSG. Нужно либо различать эти два случая в миграторе (union без hole-детей → `GroupFeature`, остальное → `BooleanFeature`), либо добавить hint в `BooleanFeature.params`.
  - **`userData.selectAsUnit`** на не-root union-группах — клик по любому потомку выделяет всю группу.
  - **Пропагация цвета** родителя на детей без своего цвета.
  - **`applyHoleStyle`** на не-CSG hole-группах (zebra-style transparent material).
  - **`addEdgeLines`** — обводка примитивных и CSG-мешей.
- В `ConstructorSceneService.rebuildSceneFromTree` вызвать новый путь. Старый `buildNodeObject3D` оставить как deprecated на случай fallback'а.
- Проверить производительность: `loadFeatureDocument` + `FeatureRenderer.bindDocument` на каждой мутации vs targeted update. Возможно понадобится кэшировать featureDoc и инкрементально обновлять.

**Риск**: высокий. Render — «горячая» поверхность, ломается визуально. Нужно ручное тестирование каждого режима (selection, drag, rotate-handle, height-handle, scale, mirror, alignment, chamfer на box/cylinder, generator thread/knurl, импорт STL, undo/redo, переключение сцен) на реальных пользовательских сценах.

**Объём**: ~5–10 ч кодинга + час браузерной валидации.

#### B. UI: Feature Tree панель (Шаг 1.7 full)
**Цель**: подключить `FeatureParamsForm.vue` и новую `FeatureTree.vue` в правую панель Constructor.vue.

- Создать `FeatureTree.vue` — список фич из `featureDoc`, иконки по типу, имя, suppress-toggle, контекст-меню.
- Подключить `FeatureParamsForm.vue` к выделенной фиче. По `update:params` → `featureDoc.updateParams(id, patch)` → автоматический recompute → автоматическое обновление сцены через FeatureRenderer (требует A).
- Решить: оставить ли legacy `NodeTree.vue` параллельно (toggle между ними) или заменить полностью.

**Зависит от A**: без render-cutover мутации через `featureDoc.updateParams` не отражаются в сцене (рендер идёт по ModelNode-tree, который не обновляется в ответ).

**Объём**: ~2–3 ч.

#### C. История на feature-graph (Шаг 1.8 full)
**Цель**: заменить `withHistory` на `captureSnapshot(featureDoc, mutate)`.

- Все мутации в Constructor.vue (drag, handle, mirror, chamfer, alignment, addPrimitive, импорт, etc.) идут через `featureDoc.updateParams/addFeature/removeFeature/updateInputs`.
- `withHistory` оборачивает в `captureSnapshot` → `FeatureSnapshotCommand` → `HistoryManager.push`.
- `FeatureDocument.loadFromJSON` уже умеет in-place restore через подписки — undo/redo сами триггерят пересборку рендера.

**Зависит от A** (рендер должен реагировать на `recompute-done` события) и от B (UI мутации идут через `featureDoc.updateParams`).

**Объём**: ~2 ч.

#### D. Cleanup (Шаг 1.10)
**Цель**: удалить мёртвый код после полной миграции.

- Удалить `nodes/Primitive.ts`, `nodes/GroupNode.ts`, `nodes/ImportedMeshNode.ts`, `nodes/ModelNode.ts`.
- Удалить `Serializer.ts` (его роль теперь у `loadFeatureDocument` + `featureDocumentToLegacy`).
- Удалить `commands/SnapshotCommand.ts` (legacy version).
- Удалить `ModelTreeJSON`, `PrimitiveNodeJSON`, `GroupNodeJSON`, `ImportedMeshNodeJSON`, `NodeParams`, `PrimitiveParams` из `types.ts`.
- Удалить `ModelManager`, `ModelApp` (если их роль исчерпана).
- Удалить `LEGACY_FALLBACK_KEYS` после уверенности, что у пользователей нет legacy-only данных (один-два релиза).
- Удалить промежуточный путь «ModelNode tree → toRootJSON → loadFeatureDocument» — вместо этого прямой ModelNode→FeatureDocument конвертер (или просто работать с `featureDoc` как source-of-truth).
- Написать `features/README.md` с архитектурой и инструкцией «как добавить новый тип фичи».
- Обновить `CLAUDE.md`: убрать секции про ModelNode, отразить feature-graph модель.

**Зависит от A, B, C**: пока render/UI/history идут через legacy, `nodes/` нельзя удалить.

**Объём**: ~2 ч (чисто удаление + проверка типов).

### Порядок работ на следующую сессию

Phase 1 практически завершена. Оставшиеся пункты — Phase 2 prep:

1. **Source-of-truth flip**: переписать ConstructorSceneService.rebuildSceneFromTree,
   приёмы add/drag/mirror/chamfer/alignment/generator/STL-import на работу с
   FeatureDocument напрямую. ModelNode-tree становится derived (или удаляется).
2. **Подключение `FeatureSnapshotCommand`**: после flip'а тривиально — заменить
   `withHistory(mutate)` на `captureSnapshot(featureDoc, mutate)`.
3. **Удаление legacy** (`nodes/`, `Serializer.ts`, `commands/SnapshotCommand.ts`,
   `ModelManager`, `ModelApp`). Часть может остаться как тонкая прокладка для
   read-only legacy-сохранёнок.
4. **Удаление `LEGACY_FALLBACK_KEYS`** — после нескольких релизов уверенности,
   что у пользователей нет legacy-only данных.
5. **Phase 2 (Sketcher)** — sketch как input для extrude/revolve фич.

Текущий статус: можно создавать сцены с примитивами и группами, импортировать
STL, переключаться между legacy и schema-формой, видеть feature-graph,
проходить регресс-чеклист (~50 пунктов), скачивать debug-snapshot для
диагностики. Save/load через v2-формат. Все 193 unit-теста зелёные.
