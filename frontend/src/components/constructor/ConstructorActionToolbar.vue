<template lang="pug">
.action-toolbar
  span.selection-counter(v-if="selectedCount" title="Выбрано")
    i.fas.fa-mouse-pointer
    |  {{ selectedCount }}
  .toolbar-separator(v-if="selectedCount")
  button.btn-icon(@click="$emit('merge')" :disabled="!canMerge" title="Группа")
    i.fas.fa-object-group
  button.btn-icon(@click="$emit('ungroup')" :disabled="!canUngroup" title="Разгруппировать")
    i.fas.fa-object-ungroup
  .toolbar-separator
  button.btn-icon(@click="$emit('undo')" :disabled="!canUndo" title="Отменить")
    i.fas.fa-undo
  button.btn-icon(@click="$emit('redo')" :disabled="!canRedo" title="Повторить")
    i.fas.fa-redo
  .toolbar-separator
  button.btn-icon(@click="$emit('duplicate', $event)" :disabled="!canDelete" title="Дублировать")
    i.fas.fa-clone
  button.btn-icon(:class="{ 'is-active-tool': mirrorActive }" @click="$emit('mirror')" :disabled="!canDelete" title="Зеркалирование")
    i.fas.fa-arrows-alt-h
  button.btn-icon(:class="{ 'is-active-tool': cruiseActive }" @click="$emit('cruise')" title="Прилипание")
    i.fas.fa-magnet
  button.btn-icon(:class="{ 'is-active-tool': alignmentActive }" @click="$emit('alignment')" title="Выравнивание")
    i.fas.fa-ruler-combined
  button.btn-icon(:class="{ 'is-active-tool': chamferActive }" @click="$emit('chamfer')" :disabled="!hasSceneObjects" title="Фаска")
    i.fas.fa-bezier-curve
  button.btn-icon(:class="{ 'is-active-tool': generatorActive }" @click="$emit('generator')" title="Генератор")
    i.fas.fa-cogs
  .toolbar-separator
  button.btn-icon.btn-delete(@click="$emit('delete')" :disabled="!canDelete" title="Удалить")
    i.fas.fa-trash
</template>

<script setup lang="ts">
defineProps<{
  selectedCount: number; canMerge: boolean; canUngroup: boolean; canUndo: boolean;
  canRedo: boolean; canDelete: boolean; hasSceneObjects: boolean;
  mirrorActive: boolean; cruiseActive: boolean; alignmentActive: boolean;
  chamferActive: boolean; generatorActive: boolean;
}>();
defineEmits<{ merge: []; ungroup: []; undo: []; redo: []; duplicate: [event: MouseEvent]; mirror: []; cruise: []; alignment: []; chamfer: []; generator: []; delete: [] }>();
</script>
