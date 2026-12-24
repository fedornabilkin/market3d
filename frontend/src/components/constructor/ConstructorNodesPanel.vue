<template lang="pug">
.constructor-panel.constructor-panel--nodes
  .scene-switcher
    button.scene-tab(
      v-for="index in sceneCount"
      :key="index"
      :aria-pressed="activeSceneIndex === index - 1"
      @click="$emit('switch-scene', index - 1)"
    ) Сцена {{ index }}
  .panel-header
    span Дерево сцены
    .panel-header-actions
      button.btn-icon(@click="$emit('save')" title="Сохранить сцену в файл")
        i.fas.fa-save
      button.btn-icon(@click="$emit('load')" title="Загрузить сцену из файла")
        i.fas.fa-folder-open
      button.btn-icon(@click="$emit('clear')" title="Очистить сцену")
        i.fas.fa-trash-alt
  .node-list(v-show="!generatorActive")
    FeatureTree(
      :doc="document"
      :selected-ids="selectedIds"
      :key="treeVersion"
      @select="$emit('select', $event)"
    )
  .panel-actions
    .shape-icons(role="group" aria-label="Добавить фигуру")
      button.shape-btn(
        v-for="shape in shapes"
        :key="shape.type"
        :title="shape.title"
        :aria-label="shape.title"
        :disabled="addDisabled"
        @click="$emit('add', shape.type)"
      )
        svg.shape-svg(viewBox="0 0 24 24" fill="currentColor")
          path(:d="shape.icon")
</template>

<script setup lang="ts">
import FeatureTree from './FeatureTree.vue';
import type { FeatureDocument } from '@/v3d/constructor/features/FeatureDocument';
import type { PrimitiveType } from '@/v3d/constructor';

defineProps<{
  sceneCount: number;
  activeSceneIndex: number;
  document: FeatureDocument | null;
  selectedIds: readonly string[];
  treeVersion: number;
  generatorActive: boolean;
  addDisabled: boolean;
  shapes: readonly { type: PrimitiveType; title: string; icon: string }[];
}>();

defineEmits<{
  'switch-scene': [index: number];
  save: [];
  load: [];
  clear: [];
  select: [payload: { id: string; shiftKey: boolean }];
  add: [type: PrimitiveType];
}>();
</script>
