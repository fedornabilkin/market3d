<template lang="pug">
el-tour(
  v-model="tourStore.constructorOpen"
  v-model:current="current"
  @finish="finish"
  @close="close"
  @change="change"
  :next-button-props="{ children: 'Далее' }"
  :prev-button-props="{ children: 'Назад' }"
)
  el-tour-step(
    :target="targets.tourButton"
    title="Кнопка запуска тура"
    description="Нажмите эту кнопку в любой момент, чтобы пройти тур по текущей странице заново."
  )
  el-tour-step(
    :target="targets.nodes"
    title="Дерево сцены"
    description="Добавляйте фигуры, выбирайте детали и сохраняйте сцену в файл."
    :placement="tp('right')"
  )
  el-tour-step(
    :target="targets.settings"
    title="Свойства детали"
    description="Здесь можно изменить размеры, положение и цвет выбранной детали."
    :placement="tp('left')"
  )
  el-tour-step(
    :target="targets.actions"
    title="Управление объектом"
    description="Группировка, отмена/повтор, дублирование, зеркалирование, прилипание, фаска, удаление — действия над выделенными объектами."
    placement="top"
  )
  el-tour-step(
    :target="targets.export"
    title="Экспорт и импорт"
    description="Скачайте модель в STL/OBJ или загрузите существующий STL-файл в сцену."
    placement="top"
    :next-button-props="{ children: 'Готово' }"
  )
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useTourStore } from '@/store/tour';
import { useTourPlacement } from '@/service/useTourPlacement';

const emit = defineEmits<{ 'show-settings': [value: boolean] }>();
const STEPS = [
  'common.tourButton',
  'constructor.nodes',
  'constructor.settings',
  'constructor.actions',
  'constructor.export',
];

const tourStore = useTourStore();
const { tp } = useTourPlacement();
const current = ref(0);

const visibleTarget = (selector: string) => () => {
  const element = document.querySelector<HTMLElement>(selector);
  return element && element.offsetWidth > 0 ? element : null;
};

const targets = {
  tourButton: visibleTarget('.gen-tour-btn'),
  nodes: visibleTarget('.constructor-panel--nodes'),
  settings: visibleTarget('.constructor-panel--settings'),
  actions: visibleTarget('.action-toolbar'),
  export: visibleTarget('.scene-toolbar'),
};

watch(() => tourStore.constructorOpen, (open) => {
  if (!open) return;
  current.value = tourStore.startStepFor(STEPS);
  change(current.value);
});

function change(index: number): void {
  if (index === 1 || index === 2) emit('show-settings', index === 2);
  tourStore.markStepSeen(STEPS[index]);
}

function close(): void {
  tourStore.constructorOpen = false;
}

function finish(): void {
  tourStore.markAllSeen(STEPS);
  close();
}
</script>
