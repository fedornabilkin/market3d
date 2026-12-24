<template lang="pug">
.snap-toolbar
  .snap-block
    button.snap-grid-toggle(:class="{ 'is-active': showGrid }" @click="$emit('toggle-grid')" title="Сетка" :aria-pressed="showGrid")
      i.fas.fa-th
  .toolbar-separator
  .snap-block
    span.snap-icon(title="Шаг привязки")
      i.fas.fa-magnet
    button.snap-step-btn(v-for="step in steps" :key="step" :aria-pressed="step === modelValue" :class="{ 'is-active': step === modelValue }" @click="$emit('update:modelValue', step)") {{ step }}
    span.snap-toolbar-unit мм
    select.snap-compact(aria-label="Шаг привязки, мм" :value="modelValue" @change="$emit('update:modelValue', Number($event.target.value))")
      option(value="0") Выкл.
      option(v-for="step in steps" :key="step" :value="step") {{ step }}
  .toolbar-separator
  .snap-block
    span.snap-icon(title="Скорость масштабирования")
      i.fas.fa-search-plus
    select.snap-compact(aria-label="Скорость масштабирования" :value="zoomSpeed" @change="$emit('zoom', Number($event.target.value))")
      option(v-for="speed in zoomSpeeds" :key="speed" :value="speed") {{ speed }}
    button.snap-speed-btn(v-for="speed in zoomSpeeds" :key="speed" :aria-pressed="zoomSpeed === speed" :class="{ 'is-active': zoomSpeed === speed }" @click="$emit('zoom', speed)") {{ speed }}
  .toolbar-separator
  .snap-block
    input.snap-size(type="number" min="10" step="10" aria-label="Ширина сетки, мм" :value="gridWidth" @change="$emit('size', Number($event.target.value), gridLength)")
    span ×
    input.snap-size(type="number" min="10" step="10" aria-label="Длина сетки, мм" :value="gridLength" @change="$emit('size', gridWidth, Number($event.target.value))")
  .toolbar-separator
  .snap-block
    input.snap-color(type="color" aria-label="Цвет фона" title="Цвет фона" :value="background" @input="$emit('background', $event.target.value)")
</template>
<script setup lang="ts">
defineProps<{ steps: readonly number[]; modelValue: number; showGrid: boolean; zoomSpeed: number; zoomSpeeds: readonly number[]; gridWidth: number; gridLength: number; background: string }>();
defineEmits<{ 'update:modelValue': [value: number]; 'toggle-grid': []; zoom: [value: number]; size: [width: number, length: number]; background: [value: string] }>();
</script>
