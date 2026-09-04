# Phase 2 prep — Source-of-Truth Flip на FeatureDocument

Закрытие техдолга Phase 1 перед стартом Phase 2 (Sketcher). Без этого
Sketcher пришлось бы строить поверх hybrid-архитектуры (две модели
одновременно), что усложнило бы все следующие фазы.

## Текущее состояние (после Phase 1)

```
ModelNode-tree                 ← PRIMARY (in-memory mutations)
   │
   │ on rebuildSceneFromTree:
   │ toRootJSON → migrate → inject-geometry → FeatureDocument
   ↓
FeatureDocument                ← DERIVED (rebuilt каждый rebuild)
   │
   │ FeatureRenderer.bindDocument
   ↓
THREE.js scene                 ← rendered output
```

**Save**: ModelNode → toRootJSON → migrate → v2 → localStorage.
**Load**: v2 → reverse → fromJSON → ModelNode → rebuild → featureDoc.
**History**: snapshots в FeatureDocumentJSON v2, restore через reverse + setTree.
**Form-edit**: schema-form → bridge `applyFeaturePatchToNode` → ModelNode params.

## Цель flip

```
FeatureDocument                ← PRIMARY (mutations target)
   │
   │ FeatureRenderer.bindDocument (one-time)
   │ events: feature-added/updated/removed/recompute-done
   ↓
THREE.js scene                 ← incremental updates
```

**Save**: `featureDoc.toJSON()` → localStorage напрямую.
**Load**: localStorage → `FeatureDocument.fromJSON()` напрямую.
**History**: `FeatureSnapshotCommand` с `target: featureDoc` (in-place loadFromJSON).
**Form-edit**: schema-form → `featureDoc.updateParams(id, patch)` напрямую.

ModelNode-tree удаляется полностью. Legacy v1 fallback — одноразовая миграция
на load (старый код в `migrateLegacyTreeToDocument`).

## Шаги (порядок сессий)

### Сессия P2-prep-1 — мелкие мутации + save/load flip (~3 ч)

**Цель**: featureDoc становится primary для add/remove операций и для
save/load флоу. Drag-handles + режимы пока остаются на ModelNode (legacy
codepaths активны для них).

#### Изменения

1. **`addPrimitiveOfType(type)`** в Constructor.vue:
   ```ts
   const featureId = generateFeatureId();
   const feature = createPrimitiveFeature(type, featureId);
   featureDoc.addFeature(feature);
   const rootIds = [...featureDoc.rootIds, featureId];
   featureDoc.setRootIds(rootIds);
   ```
   `createPrimitiveFeature(type, id)` — фабрика по строке типа в новый
   feature-instance с дефолтными params (использует `getDefaultParamsForType`
   из существующего code'а).

2. **`handleImportSTL`**:
   ```ts
   const binaryRef = await BinaryStorage.put(arrayBuffer);
   const feature = new ImportedMeshFeature(id, {
     filename, binaryRef, geometry: parsedBufferGeometry,
   });
   featureDoc.addFeature(feature);
   featureDoc.setRootIds([...featureDoc.rootIds, feature.id]);
   ```

3. **`deleteSelected`**:
   ```ts
   const fid = sceneService.getFeatureIdByNode(selectedNode);
   featureDoc.removeFeature(fid);
   featureDoc.setRootIds(featureDoc.rootIds.filter(id => id !== fid));
   ```

4. **`duplicateSelected`**:
   ```ts
   const json = feature.toJSON();
   json.id = generateFeatureId();
   const dup = registry.create(json);
   featureDoc.addFeature(dup);
   featureDoc.setRootIds([...featureDoc.rootIds, dup.id]);
   ```

5. **Save flow** — заменить `_writePrimaryV2`:
   ```ts
   function _flushSave() {
     const v2 = featureDoc.toJSON();
     localStorage.setItem(PRIMARY_KEYS[activeSceneIndex.value], JSON.stringify(v2));
     localStorage.removeItem(LEGACY_FALLBACK_KEYS[activeSceneIndex.value]);
   }
   ```
   Никакого `serializer.toRootJSON` или `loadFeatureDocument` — `featureDoc`
   уже primary, его JSON напрямую canonical.

6. **Load flow**:
   - `loadFromLocalStorage`: read PRIMARY → `FeatureDocument.fromJSON(v2)` →
     `featureRenderer.bindDocument(doc)`. Никакого `featureDocumentToLegacy`,
     `serializer.fromJSON`, `setTree`.
   - Legacy v1 fallback: read LEGACY → `migrateLegacyTreeToDocument` → `fromJSON`.
   - Imported geometry resolve через `loadFeatureDocument` (он уже умеет
     binaryRef → IDB → geometry inject).

7. **Bridge остаётся для drag-handles и mode-операций** — они пока на
   ModelNode. Но ModelNode-tree больше не source-of-truth для save —
   нужен синк ModelNode → featureDoc после каждой ModelNode-мутации (по
   аналогии с текущим rebuildSceneFromTree, но обратной направленности).
   Это hack-stage; уйдёт в P2-prep-2.

#### Acceptance

- В DevTools: `window.__featureDoc.graph.size()` корректно меняется на
  add/delete/duplicate/import без полного rebuild'а.
- localStorage `constructor_scene_v2_*` обновляется без посредника.
- Регресс-чеклист: всё что не drag/mirror/chamfer/alignment — должно работать.

### Сессия P2-prep-2 — drag-handles (~4 ч)

Самая крупная и рискованная. Drag — high-frequency: каждый pointermove
не должен триггерить полный recompute.

#### Live-update API на FeatureDocument

```ts
class FeatureDocument {
  /**
   * Lightweight params update без recompute и без эмита `recompute-done`.
   * Только mutate `feature.params` и эмит `feature-updated`. Используется
   * для high-frequency mid-drag updates.
   */
  updateParamsLive(id, patch): void;
}
```

FeatureRenderer подписывается на `feature-updated` и обновляет mesh
напрямую (decompose новой transform-матрицы → mesh.position/quaternion/scale)
без recompute зависимых фич.

На pointer-up: настоящий `updateParams(id, patch)` → `recompute(...)` →
`recompute-done` → renderer полная пересборка subtree → history snapshot
→ save.

#### Переписывание `applyHandleDragDelta`

7 handle-типов в `ConstructorSceneService.ts:~1000-1200`:

- `offsetY` (вертикальное смещение): `updateParamsLive(transformId, { position: [x, y, snappedZ] })`.
- `height` (Z-scale stretch): `updateParamsLive(transformId, { scale: [sx, sy, newSz] })` + position-compensation для сохранения bbox.min.z.
- `edgeWidthRight/Left/Front/Back` + `cornerXX`: scale + position growDim.
- `rotateX/Y/Z`: `updateParamsLive(transformId, { rotation: [...] })`.

Каждый handle нужен в **двух режимах**:
- **Live** (mid-drag): sync mesh позиция через event handler в FeatureRenderer.
- **Commit** (pointer-up): full updateParams + history.

`applyHandleDragDelta` должна получать `featureId` (не `node`) и работать
через featureDoc API. featureId резолвится из `selectedNode → getFeatureIdByNode`.

#### Тесты

- Unit: live-update эмитит `feature-updated` без `recompute-done`.
- Unit: full update эмитит оба events.
- Browser-регресс: каждый handle-тип на каждом примитиве.

### Сессия P2-prep-3 — режимы (~4 ч)

#### Mirror (`applyMirror`)

```ts
applyMirror(featureId, axis): void {
  const feature = featureDoc.graph.get(featureId);
  // Если это Transform — modify scale[axis] *= -1.
  // Если это другая фича — оборачиваем её в Transform.
  ...
  featureDoc.updateParams(transformId, { scale: newScale });
  // Compensation для сохранения bbox center — после recompute считаем
  // новый bbox через graph.getOutput → tweak position.
}
```

#### Alignment (`alignNodes`)

Сейчас итерирует selected nodes, считает bbox через `setFromObject(mesh)`,
обновляет `node.params.position`. После flip:

```ts
function alignNodes(mode) {
  const featureIds = selectedNodes.map(n => sceneService.getFeatureIdByNode(n));
  const bboxes = featureIds.map(id => computeFeatureBbox(featureDoc, id));
  const target = computeAnchorTarget(bboxes[0], mode);
  for (let i = 1; i < featureIds.length; i++) {
    const delta = target - currentAxis(bboxes[i], mode);
    const transformId = ensureTransformWrapper(featureDoc, featureIds[i]);
    const cur = (featureDoc.graph.get(transformId).params).position;
    featureDoc.updateParams(transformId, {
      position: [cur[0] + (mode.axis === 'x' ? delta : 0), ...]
    });
  }
}
```

`computeFeatureBbox(doc, id)` — utility: получить world-space AABB через
`graph.getOutput(id).geometry.boundingBox` + transform decompose.
`ensureTransformWrapper(doc, primId)` — если у фичи нет Transform-обёртки,
добавить (новая фича + перевязка inputs у parent).

#### Merge / Ungroup (`mergeSelected`, `ungroupSelected`)

```ts
function mergeSelected() {
  const featureIds = selectedNodes.map(n => sceneService.getFeatureIdByNode(n));
  // Создаём GroupFeature (если все union без holes) или BooleanFeature.
  const groupId = generateFeatureId();
  const groupFeature = new GroupFeature(groupId, {}, featureIds);
  featureDoc.addFeature(groupFeature);
  // Удаляем merged ids из rootIds, добавляем groupId.
  featureDoc.setRootIds([
    ...featureDoc.rootIds.filter(id => !featureIds.includes(id)),
    groupId,
  ]);
}

function ungroupSelected() {
  // Извлекаем inputs группы → промоутируем в rootIds родителя.
  const groupId = sceneService.getFeatureIdByNode(selectedNode);
  const group = featureDoc.graph.get(groupId);
  const childIds = group.getInputs();
  const parent = findParent(featureDoc, groupId);
  if (parent === null) {
    // group в rootIds:
    featureDoc.setRootIds([
      ...featureDoc.rootIds.filter(id => id !== groupId),
      ...childIds,
    ]);
  } else {
    // group внутри другого composite: replace в parent.inputs.
    const parentInputs = parent.getInputs();
    const idx = parentInputs.indexOf(groupId);
    const newInputs = [...parentInputs.slice(0, idx), ...childIds, ...parentInputs.slice(idx + 1)];
    featureDoc.updateInputs(parent.id, newInputs);
  }
  featureDoc.removeFeature(groupId);
}
```

#### Chamfer (`applyChamferToNode`, ~250 строк)

Сейчас создаёт legacy `GroupNode` с детьми (chamfer cylinder/box/torus),
оборачивает target Primitive в новый GroupNode. После flip:

```ts
function applyChamferToNode(featureId, edge, settings) {
  const target = featureDoc.graph.get(featureId);
  const chamferGroup = buildChamferFeatureGroup(edge, settings);
  // chamferGroup — это набор фич (cylinder/box/torus + Boolean).

  // Заменяем target на BooleanFeature(union, [target, chamferGroup, ...holes])
  const booleanId = generateFeatureId();
  const bool = new BooleanFeature(booleanId, { operation: 'union' },
    [target.id, ...chamferGroup.featureIds]);

  // Добавляем все новые фичи в featureDoc.
  for (const f of chamferGroup.allFeatures) featureDoc.addFeature(f);
  featureDoc.addFeature(bool);

  // Заменяем target.id → booleanId в parent.inputs или rootIds.
  replaceFeatureInParent(featureDoc, target.id, booleanId);
}
```

`buildChamferFeatureGroup` — refactor существующих `buildLinearChamfer`/
`buildCircularChamfer` под features API. Геометрические параметры/позиции
остаются те же (включая `bottomAnchorOffsetZ` логику и halfHeight
compensation, которая уже есть в `EvaluateVisitor.primitiveLeaf`).

#### Generator-mode (Thread/Knurl)

Сейчас `addThreadFromGenerator` / `addKnurlFromGenerator` создают
`new Primitive('thread', ...)`. После flip — `new ThreadFeature(...)`.
Тривиально.

### Сессия P2-prep-4 — history flip + cleanup + регресс (~3 ч)

#### History

```ts
function withHistory(mutate) {
  const before = featureDoc.toJSON();
  mutate();
  const after = featureDoc.toJSON();
  history.push(new FeatureSnapshotCommand(before, after, featureDoc));
}
```

`FeatureSnapshotCommand` уже принимает `target: FeatureDocument` — на
undo/redo вызывает `target.loadFromJSON(json)`. Нет нужды в callback.

`captureFeatureDocSnapshot` (текущий — через migrate) → удаляется. На
prim-key drag через `onBeforeDrag/onAfterDrag` тот же путь.

#### Cleanup — удаления

| Файл | Что удалить |
|---|---|
| `nodes/ModelNode.ts` | весь файл |
| `nodes/Primitive.ts` | весь файл |
| `nodes/GroupNode.ts` | весь файл (~340 строк, CSG логика теперь в `features/csg/booleanCsg.ts` через bvh) |
| `nodes/ImportedMeshNode.ts` | весь файл |
| `Serializer.ts` | весь файл (legacy save/load) |
| `migrations/legacyYupToZup.ts` | весь файл (Y↔Z миграция теперь one-shot в migrateLegacyTreeToDocument) |
| `commands/CSGOperation.ts` | (уже удалён) |
| `commands/SnapshotCommand.ts` | (уже удалён) |
| `features/bridge/applyFeaturePatchToNode.ts` + tests | весь модуль |
| `features/migration/featureDocumentToLegacy.ts` + tests | весь модуль (если legacy v1 загрузка остаётся, оставить только prosessor `migrateLegacyTreeToDocument`) |
| `ModelManager.ts` | весь файл |
| `ModelApp.ts` | весь файл |
| `memento/ModelMemento.ts` | проверить (используется только nodes?) |
| `entities/` | сохранить (используется EvaluateVisitor для построения BufferGeometry) |

Соответствующие удаления в:
- `v3d/constructor/index.ts` — экспорты.
- `Constructor.vue` — импорты, создание ModelManager/ModelApp/Serializer/HistoryManager.
- `ConstructorSceneService.ts` — `pairTrees`, `nodeByFeatureId`/`featureIdByNode` (больше не нужны если selection идёт по featureId напрямую), `buildNodeObject3D` (legacy fallback тоже уходит), `migrateLegacyTreeToDocument` вызовы из rebuild.
- `loadFeatureDocument.ts` — упрощается, не нужен dual-format support если legacy v1 теперь не fallback (или оставляем как one-shot migration).

#### Selection refactor

После удаления ModelNode, `selectedNode` становится `selectedFeatureId: string | null`.
- `onSelectNode(node)` → `onSelectFeature(featureId)`.
- `setSelection(nodes)` → `setSelection(featureIds)`.
- `findObject3DByNode` → `findObject3DByFeatureId`.
- `userData.node` на мешах → `userData.featureId` (FeatureRenderer уже это ставит, ModelNode pointer уберётся).

PointerEventController тоже переезжает на FeatureId.

#### Тесты обновляются

- `applyFeaturePatchToNode.test.ts` — удаляется (модуль удалён).
- `featureDocumentToLegacy.test.ts` — удаляется (если reverse-конвертер удаляется).
- Constructor.vue ручной регресс по тест-чеклисту — все 50+ пунктов.

#### Acceptance

- `nodes/` директория не существует.
- `Serializer.ts` не существует.
- В Constructor.vue нет импортов: `ModelApp`, `ModelManager`, `HistoryManager`,
  `Serializer`, `ModelNode`, `GroupNode`, `Primitive`, `ImportedMeshNode`.
- Тест-чеклист зелёный (50+ пунктов).
- 200+ unit-тестов зелёные (часть тестов для удалённых модулей удалена,
  часть переписана под новые пути).

## Риски

1. **Drag-handles регрессия** — самая частотная UX-операция, любой баг сразу
   виден. Live-update API нужно тщательно тестировать.
2. **Generator-mode preview** — там сложная state-машина с превью geometry.
   Перевод на features может выявить unrelated баги.
3. **Chamfer на сложных сценах** — много edge-cases (повёрнутые цилиндры,
   масштабированные boxes). Регресс-сценарии должны включать эти кейсы.
4. **Performance** — full-rebuild на каждой мутации может стать медленнее
   incremental-updates. Нужен профайлинг на сценах 50+ узлов.
5. **Legacy v1 пользователи** — после flip их сохранёнки больше не первого
   класса. Нужен один-time migration на load: read v1 → `migrateLegacyTreeToDocument`
   → save as v2 → удалить v1 ключ.

## Альтернатива: «не делать flip»

Возможна, но не рекомендуется:
- Phase 2 (Sketcher) поверх hybrid: SketchFeature мутируется через bridge.
- Bridge постепенно растёт под каждую новую фичу/операцию.
- Технологический долг копится: каждая фаза будет тащить ModelNode-tree.

Решение делать flip принято на основании: все следующие фазы (sketcher,
fillet/extrude/revolve, expressions, constraints, assembly) проще делать на
single-source-of-truth модели.

## Объём

| Сессия | Часы | Что делает |
|---|---|---|
| P2-prep-1 | 3–4 | add/STL/delete/duplicate + save/load flip |
| P2-prep-2 | 3–4 | drag-handles (live + commit + history) |
| P2-prep-3 | 3–4 | mirror + alignment + merge/ungroup + chamfer + generator |
| P2-prep-4 | 2–3 | history flip + cleanup + регресс |
| **Итого** | **12–16 ч** | 3–4 сессии |

После — старт **Phase 2 (Sketcher)** на чистой single-source архитектуре.

## После flip — упрощения

`ConstructorSceneService.rebuildSceneFromTree` → один вызов:
```ts
rebuildSceneFromTree(): void {
  this.featureRenderer?.bindDocument(this.featureDoc);
}
```
(или вообще не нужен — featureDoc сам эмитит recompute-done на каждой мутации.)

Selection через featureId везде. PointerEventController → FeatureId.
Mode-классы (Mirror/Alignment/Chamfer/Generator) → operate on featureDoc API.

Code base уменьшается на ~1500 LOC (nodes/, Serializer, bridge, reverse,
ModelManager, ModelApp). Архитектура становится симметричной: single graph,
single mutation API, single render reaction.

## Критерии готовности Phase 2 prep

- ✅ FeatureDocument — single source-of-truth: все мутации через `addFeature`/`removeFeature`/`updateParams`/`updateInputs`.
- ✅ Save/load directly через `toJSON`/`fromJSON`. Legacy v1 — one-time migration.
- ✅ Drag-handles работают через live-update API без full rebuild.
- ✅ Mirror/Alignment/Merge/Ungroup/Chamfer/Generator — на features API.
- ✅ History через `FeatureSnapshotCommand` с `target: featureDoc`.
- ✅ `nodes/`, `Serializer.ts`, `bridge/`, `featureDocumentToLegacy` — удалены.
- ✅ Selection через FeatureId.
- ✅ Регресс-чеклист зелёный.
- ✅ Unit-тесты зелёные.
- ✅ Performance не хуже Phase 1 на типичных сценах (<10ms drag-handle latency).

После этого — старт Phase 2 (Sketcher) на single-source архитектуре.
