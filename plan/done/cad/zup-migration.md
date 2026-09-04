# Миграция Y-up → Z-up (Вариант A)

## Цель

Переориентировать сцену конструктора с three.js-дефолта (Y-up) на инженерную конвенцию Z-up (как у FreeCAD, SolidWorks, Fusion 360, Onshape). После миграции:

- Сетка лежит в **XY-плоскости** (Z=0).
- Высота — **Z** (`mesh.position.z = params.position.z + halfHeight`).
- Вертикальная ось у всех примитивов — **Z** (CylinderGeometry/ConeGeometry повёрнуты в createGeometry).
- Камера смотрит сверху-сбоку в Z-up конвенции.
- Генераторы (которые и так выдают XY-плоскую модель + Z-высоту) встают «как есть» — двойная конвенция «генератор-в-Z, конструктор-в-Y» уходит.

## Принципы

1. **Каждая фаза оставляет рабочее состояние.** dev-сервер не падает, основные действия (создать примитив, подвигать, сохранить) работают.
2. **Сначала data, потом UI.** Геометрии и halfHeight-конвенция переворачиваются первыми; потом подтягиваются гизмо и режимы.
3. **Минимум новых абстракций.** Никаких «обёрток-transform» или dual-coordinate систем. Просто Z-up везде.
4. **Тесты в фазе 1 и 2 (Feature Graph + entities) подсказывают регрессии раньше, чем UI.**
5. **Legacy-сохранёнки** мигрируются единоразово при загрузке: `params.position.y/z` swap.

## Фазы

### Фаза 0. Сетап (1 день)

- `THREE.Object3D.DEFAULT_UP = new Vector3(0, 0, 1)` в точке инициализации сцены конструктора (`ConstructorSceneService.mount` или ранее).
- Камера: начальная позиция и `up` под Z-up (например, position `(80, -80, 60)`, up `(0,0,1)`, target `(0,0,0)`).
- OrbitControls автоматически уважает `DEFAULT_UP` и `camera.up`.

**Файлы:** `ConstructorSceneService.ts` (mount/init).

### Фаза 1. Геометрия примитивов (1 день)

В `entities/*Entity.createGeometry()`:

- **CylinderEntity**: `geo.rotateX(Math.PI / 2)` после `new THREE.CylinderGeometry(...)`. Ось из Y → +Z.
- **ConeEntity**: то же.
- **TorusEntity**: `geo.rotateX(Math.PI / 2)`. Кольцо лежит плоско в XY (отверстие смотрит вверх).
- **PlaneEntity**: уже в XY-плоскости — после установки Z-up он будет горизонтальным «полом». Поведение ОК.
- **RingEntity**: лежит в XY (плоский диск), после Z-up — горизонтальный. ОК.
- **BoxEntity / SphereEntity**: симметричны, изменений не нужно.
- **ThreadEntity / KnurlEntity**: внутренние генераторы (ThreadGenerator/KnurlGenerator) делают геометрию вдоль Y. Опции:
  - (a) Изменить генераторы (рискованно — они ещё в `v3d/generator/*` использyются).
  - (b) Применить `geo.rotateX(Math.PI/2)` в Entity.createGeometry — самый локальный фикс.

  Идём по (b).

**Файлы:** `entities/CylinderEntity.ts`, `ConeEntity.ts`, `TorusEntity.ts`, `ThreadEntity.ts`, `KnurlEntity.ts`.

**halfHeight остаётся прежним** — он считается из `params.height`, не из bbox.

### Фаза 2. Конвенция halfHeight (1 день)

`Primitive.applyParamsToMesh` и `ImportedMeshNode.applyParamsToMesh`:

```diff
- mesh.position.set(position.x, (position.y ?? 0) + this.getHalfHeight(), position.z);
+ mesh.position.set(position.x, position.y ?? 0, (position.z ?? 0) + this.getHalfHeight());
```

То же — в `getNodeHalfHeight`-вызовах в `ConstructorSceneService` (строки ~896, 971, 1024, 1163), они применяют halfH к Y, теперь — к Z.

`ImportedMeshEntity.getHalfHeight()` сейчас читает `bb.max.y - bb.min.y`. После Z-up у импортированных STL высота тоже считается по Z: `bb.max.z - bb.min.z`. Если STL импортируется как «лежащий» в XY — это ОК.

**Файлы:** `nodes/Primitive.ts`, `nodes/ImportedMeshNode.ts`, `entities/ImportedMeshEntity.ts`, `ConstructorSceneService.ts` (4 точки).

### Фаза 3. Сетка и хелперы (1 день)

`GridService.create`:

- Линии в XY-плоскости (Z=0): `positions.push(x, -halfH, 0, x, halfH, 0)` вместо `(x, 0, -halfH, x, 0, halfH)`.
- Group offset: `group.position.set(halfW, halfH, 0)` (плита смещена в положительный квадрант XY).
- Стрелки осей: X (+X), Y (+Y), Z (+Z) — с правильными origin'ами в нижнем углу плиты.
- Sprite «мм» и axis labels: позиции в XY вместо XZ.

`updateProjection`/`updateShadows` в `GridService` — проектирование делается в плоскости grid'а; меняем конструктор плоскости с XZ на XY.

**Файлы:** `services/GridService.ts` (вся `create()` и `update*` методы).

### Фаза 4. ViewCubeNavigator (полдня)

- Cube остаётся симметричным.
- Лейблы граней: переименовать («top» → +Z вместо +Y; «front» → -Y вместо -Z и т.п.).
- Стрелки осей: переориентировать.
- Cube rotation в render(): уже использует `camera.quaternion`, изменений не требует.

**Файлы:** `services/ViewCubeNavigator.ts`.

### Фаза 5. PointerEventController — drag-plane и rotation-axes (1 день)

- `computeHandleConstraintPlane`: вертикальная плоскость для drag-target меняется. Plane-нормаль для горизонтального drag (`offsetY` → `offsetZ`) с `(0,1,0)` на `(0,0,1)`.
- `dragPlane` для plane-drag: `new THREE.Plane(new Vector3(0,1,0), 0)` → `(0,0,1)`. Двигаемся в XY-плоскости.
- `rotationPlaneAxes(handleType)`: rotateX/Y/Z — нормали и tangent-оси под Z-up.
- `targetPoint.x/z` (drag в XZ) → `targetPoint.x/y` (drag в XY).

**Файлы:** `events/PointerEventController.ts` (~10 точек).

### Фаза 6. ModificationGizmo (1–2 дня)

- Handle-меши `offsetY`-handle (вертикальная стрелка вверх) и `height`-handle: позиции и ориентация под Z-up.
- Edge handles (`edgeWidthLeft/Right`, `edgeLengthFront/Back`) — направления в XY вместо XZ.
- Corner handles — позиции в XY-плоскости снизу bbox (текущий «низ» в Y → новый «низ» в Z).
- Rotation rings: 3 кольца в XY/XZ/YZ-плоскостях. Текущий `buildRingGroup` рисует кольцо в XY-локально (нормаль локальная Z). Применяется через `mesh.lookAt(normal)` или явное rotation. Под Z-up меняется только нормаль к каждому ring'у.
- `updatePositions(box)`: позиции handles относительно bbox — XYZ маппинг меняется. Нужно перевести «верх» с Y на Z.

**Файлы:** `modes/ModificationGizmo.ts` (~250 строк имеют axis-логику).

### Фаза 7. applyHandleDragDelta (2–3 дня — самый объёмный кусок)

Все 12 ветвей в `ConstructorSceneService.applyHandleDragDelta`:

- `offsetY` → переименовать в `offsetZ`, dy применять к `params.position.z` вместо `.y`.
- `height` (вертикальный размер) — компенсация drift по `bbox.min.z` вместо `.y`.
- `edgeWidth*` / `edgeLength*` — `dx`/`dy` в XY-плоскости вместо XZ.
- `cornerXX` — то же.
- `rotateX/Y/Z` — pivot-логика опирается на `getNodeHalfHeight()` для Y-оффсета, теперь для Z. Конкретно строки 1015–1037 (`obj.position.y - halfH` → `obj.position.z - halfH`).

Параллельно — `growDim` helper и его обращения к `objBox.min/max[posAxis]`. Если posAxis был жёстко 'y' для height-handle — стало 'z'.

**Файлы:** `ConstructorSceneService.ts` (строки ~838–1170).

### Фаза 8. Modes (1 день)

- **AlignmentMode**: bbox-логика агностична, только лейблы маркеров и orientation плоскости (вертикальные маркеры — Z вместо Y).
- **MirrorMode/MirrorGizmo**: axis labels (X/Y/Z), orientation widgets. Передвинуть «нижний» widget с XZ-плоскости на XY.
- **ChamferMode**: edge-detection (axis: 'x'|'y'|'z') — переименование.
- **CruiseMode/GridMode**: snap directions, projection plane.

**Файлы:** `modes/*.ts`.

### Фаза 9. Forms и UI (1 день)

В `components/forms/*` и `views/Constructor.vue`:

- Лейблы position-полей: Y ↔ Z swap.
- Кнопки `OffsetField` axis='y' → axis='z' там, где это про вертикальное смещение.
- Иконки стрелок («вверх/вниз») если зашиты под Y, перепроверить.

**Файлы:** Constructor.vue, форма-компоненты Braille/Coaster/NameTag/QR/GRZ (все, что используют конструктор-настройки).

### Фаза 10. Миграция legacy-сохранёнок (полдня)

В `Serializer.fromJSON` или загрузчике `_loadFromLocalStorage`:

```js
function migrateYUpToZUp(json) {
  // Простой swap params.position.y ↔ params.position.z для каждой ноды.
  // Аналогично для rotation.x ↔ rotation.y если они задают «лежать на боку».
  // Конкретные случаи зависят от исходной конвенции.
}
```

При первой загрузке legacy-файла — мигрируем, сохраняем под новым флагом `version: 'zup-1'` или `coordsConvention: 'zup'`.

**Файлы:** `Serializer.ts`, `Constructor.vue` (`loadFromLocalStorage`).

### Фаза 11. Регрессионное тестирование (1–2 дня)

- Прокликать все генераторы (QR/ГРЗ/Брайль/Coaster/NameTag) — модели лежат правильно.
- В конструкторе: добавить все примитивы, подвигать handle'ами, повернуть, отзеркалить, выровнять, сделать чамфер, экспортировать STL.
- Загрузить старую сохранёнку — мигрируется без артефактов.
- Импортировать STL — корректно ориентируется.
- Featur Graph (Phase 1 unit-тесты) проходят.

## Критерии готовности

- ✅ Сетка горизонтальная под объектами (XY-плоскость, не XZ).
- ✅ Box, добавленный «как есть», стоит на сетке (низ на Z=0).
- ✅ Cylinder/Cone/Torus/Thread/Knurl стоят вертикально.
- ✅ Перетаскивание ручек работает (XY drag, Z-вертикаль).
- ✅ Поворот вокруг Z keeps примитив в плоскости сетки.
- ✅ Гизмо вращения и handles визуально соответствуют сцене.
- ✅ ViewCube корректно показывает «top/front/right».
- ✅ Старые сохранёнки конвертируются и не «лежат на боку».
- ✅ Генераторы (плоская плита) и конструктор — единая Z-up конвенция.
- ✅ Phase 1 тесты проходят.

## Риски и митигации

1. **Гизмо handle drag** — самый рискованный кусок. Делать пофайлово, после каждой ветви проверять в браузере.
2. **MirrorGizmo и Chamfer** — у них своя геометрия с axis-конвенциями. Может потребоваться больше времени.
3. **Импортированные STL** обычно идут уже в Z-up (большинство 3D-печатных STL). После миграции пользовательских STL «лежащие в Y-up» можно либо ничего не делать (пусть лежат), либо предложить кнопку «повернуть для Z-up».
4. **ChamferMode** — отдельный CSG-сценарий, который может «не подхватиться» сразу.

## Итог

**4–5 недель полного рабочего времени.** Делается фазами, каждая фаза — отдельный коммит с pre/post-проверкой.

---

## Статус выполнения

### Завершено в первой итерации

- ✅ **Фаза 0** — `THREE.Object3D.DEFAULT_UP = (0,0,1)`, камера `up=(0,0,1)`, начальная позиция в Z-up ракурсе. (`ConstructorSceneService.ts`)
- ✅ **Фаза 1** — Геометрии примитивов:
  - `CylinderEntity`, `ConeEntity`, `ThreadEntity`, `KnurlEntity` — добавлен `geo.rotateX(π/2)` после построения three.js-геометрии (ось Y → Z).
  - `BoxEntity` — поменял порядок аргументов `BoxGeometry(width, depth, height)` чтобы пользовательский `height` сел на ось Z.
  - `TorusEntity`, `RingEntity`, `PlaneEntity`, `SphereEntity` — без изменений (уже Z-up-friendly).
- ✅ **Фаза 2** — Конвенция halfHeight:
  - `Primitive.applyParamsToMesh`, `ImportedMeshNode.applyParamsToMesh` — `halfHeight` применяется к `position.z` вместо `.y`.
  - `ImportedMeshEntity.getHalfHeight` — читает `bb.max.z - bb.min.z`.
- ✅ **Фаза 3** — `GridService` полностью перестроен под XY-плоскость:
  - Линии grid в XY, оси-стрелки X/Y/Z в новых направлениях, лейблы и brand-метка переориентированы.
  - `updateShadows` и `updateProjection` теперь работают с XY (не XZ); тени плоско лежат на Z=0.
  - `GridMode.getCenter()` возвращает `(halfW, halfL, 0)`.
- ✅ **Фаза 5** — `PointerEventController`: drag-plane теперь нормаль `(0,0,1)`, drag в XY-плоскости. `dragOffset` и cruise-snap — координаты переведены X/Y вместо X/Z.
- ✅ **Фаза 7 (частично)** — `ConstructorSceneService.applyHandleDragDelta`:
  - Все `growDim`-вызовы для edge/corner: posAxis 'z' → 'y' (depth по Y).
  - `case 'height'`: bbox.min.y → .z, drift на Z, scaleAxis = remapAxis('z').
  - `case 'offsetY'`: переименован тип сохранён, но `p.y` → `p.z`.
  - Snap для offsetY → snap по Z.
  - Финальный `obj.position.set(...)`: halfH применяется к Z.
  - Pivot-correction для rotation: `params.position.y` → `.z` для retrieve.
- ✅ **Фаза 7 (доп)** — `moveSelectedByKey`: up/down → Z, forward/back/left/right в XY-плоскости. camDir/camRight собираются с `z=0` cross `(0,0,1)`.

### Не сделано (осталось)

- ✅ **Фаза 4** — `ViewCubeNavigator`. Мини-камера переориентирована вдоль +Y, up=+Z; лейблы граней оставлены прежними (X/Y/Z — нейтральные имена осей).
- ✅ **Фаза 6** — `ModificationGizmo.updatePositions`. Полный рефактор: edge/corner handles на нижней грани (Z=min.z), height/offsetY handles над bbox.max.z. Rotation handles: rotateX/Y вокруг горизонтальных осей размещены сбоку над bbox; rotateZ — yaw — на нижней грани у ближнего угла.
- ✅ **Фаза 7 (доп)** — `rotationPlaneAxes`. Tangents переориентированы под Z-up (для rotateX/Y reference на +Z, для rotateZ — на +Y).
- ⚠️ **Фаза 8** — Modes: AlignmentMode (markers переехали на Z=min.z; вертикальные Z-markers стоят в XZ плоскости) ✅, MirrorMode/MirrorGizmo (widgets перепозиционированы: X/Y лежат плоско в XY, Z вертикально на углу) ✅, CruiseMode ✅ (snap уже в XY через PointerEventController).
  ❌ **ChamferMode** — отдельная задача #7: edge-axis labels и cylinder rim positions требуют переписывания (rim теперь в XY вместо XZ, vertical edge axis = 'z').
- ✅ **Фаза 9** — Forms нейтральны: x/y/z поля раздельные, лейблы не привязаны к up-конвенции.
- ✅ **Фаза 10** — `Serializer.migrateLegacyYupToZupIfNeeded`: при загрузке старого JSON (без флага `coordsConvention='zup'`) рекурсивно меняет Y↔Z в position и rotation. `Serializer.toRootJSON` пишет флаг при сохранении. Подключено в `loadFromLocalStorage`, `loadSceneFromFile`, `switchScene`, `saveSceneToFile`, `_flushSave`.
- ❌ **Фаза 11** — Регрессионное тестирование в браузере. 6 тестов в `primitiveTransforms.test.ts` сломаны на Y-up предположениях бейка — обновить вместе с остальной регрессией.

### Что прямо сейчас работает / не работает

**Работает:**
- Сетка лежит в XY, оси X/Y/Z подписаны корректно.
- Камера и orbit-controls в Z-up ракурсе.
- Создание примитивов — стоят вертикально (Cylinder/Cone/Thread/Knurl), Box по `height` идёт вверх.
- Drag в XY (горизонтальное перемещение) — корректно.
- Стрелки клавиатуры: ←→↑↓ горизонтально, Ctrl+↑↓ по Z.

**Сломано / неоптимально:**
- Modification gizmo handles стоят не в тех местах вокруг bbox.
- ViewCube показывает «верх» в неправильную сторону.
- Mirror/Chamfer/Alignment modes не адаптированы.
- Старые сохранёнки откроются, но в Y-up интерпретации (объекты «упадут» в бок).
- Формы показывают `position.y` в полях, которые теперь должны быть `position.z`.

### Оставшаяся трудоёмкость

Сделано примерно **1–2 из 4–5 недель** работ — закрыты «лёгкие» фазы (геометрия, конвенция, сетка, drag-plane), плюс важная часть applyHandleDragDelta. Самые сложные оставшиеся куски — ModificationGizmo (Фаза 6) и режимы (Фаза 8). Forms (Фаза 9) и миграция (Фаза 10) — простые, но обязательные для пользователя.
