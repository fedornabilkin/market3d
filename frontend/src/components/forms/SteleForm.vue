<script setup>
import { computed, ref, watch } from 'vue';
import DimensionField from './DimensionField.vue';
import OffsetField from './OffsetField.vue';
import TextForm from './Text.vue';
import Keychain from './Keychain.vue';
import { maxStandHeight, radiusLimits, standDimensions, stelePlacements } from '@/v3d/generator/SteleGenerator';

const props = defineProps(['options', 'unit']);
const stand = computed(() => standDimensions(props.options));
const limits = computed(() => radiusLimits(props.options));
const standHeight = ref();
watch(() => stand.value.height, height => { standHeight.value = height; }, { immediate: true });

function updateStandHeight(value) {
  standHeight.value = value;
  if (Number.isFinite(value) && value >= stand.value.minHeight && value <= maxStandHeight) {
    props.options.standDepthRatio = value / props.options.width;
  }
}

function finishStandHeight() {
  if (standHeight.value === '') props.options.standDepthRatio = null;
  standHeight.value = stand.value.height;
}

const diagonals = [
  { axis: 'x', sign: 1, increase: 'upRight', decrease: 'downLeft' },
  { axis: 'y', sign: -1, increase: 'upLeft', decrease: 'downRight' },
];

// Keep saved positions in print-bed coordinates. Each control moves one mm along its diagonal.
function diagonalOffset(text, sign) {
  return (sign * text.offsetX + text.offsetY) * Math.SQRT1_2;
}

function setDiagonalOffset(text, sign, value) {
  const delta = (value - diagonalOffset(text, sign)) * Math.SQRT1_2;
  text.offsetX += sign * delta;
  text.offsetY += delta;
}
</script>

<template lang="pug">
.field
  label.label {{ $t('stele.body') }}
.box.stele-body
  .columns.is-multiline
    .column
      DimensionField(v-model="options.width" :label="$t('form.width')" :unit="unit" :min="30" :max="2000" :step="1")
      DimensionField(v-model="options.height" :label="$t('form.height')" :unit="unit" :min="20" :max="1600" :step="1")
      DimensionField(v-model="options.depth" :label="$t('form.depth')" :unit="unit" :min="0.4" :max="100" :step="1")
      DimensionField(v-model="options.topRadius" :label="$t('stele.topRadius')" :unit="unit" :min="0" :max="limits.topRadius" :step="1")
    .column
      .field.is-horizontal(v-for="(key, part) in { body: 'bodyColor', heart: 'heartColor' }" :key="key")
        .field-label.is-small
          label.label(:for="key") {{ $t('stele.' + part) }}
        .field-body
          .control
            input.gen-color-input(:id="key" type="color" v-model="options[key]")
      DimensionField(v-model="options.heartDepth" :label="$t('stele.heartDepth')" :unit="unit" :min="0.1" :max="200" :step="1")
.field.is-horizontal.gen-activation.stele-stand-toggle
  .field-label.is-small
    label.label(for="stele-stand-enabled") {{ $t('stele.stand') }}
  .field-body
    .control
      label.checkbox
        input#stele-stand-enabled(type="checkbox" v-model="options.standEnabled")
        span.is-size-7 {{ $t('stele.includeStand') }}
.box.stele-stand(v-if="options.standEnabled")
  p.mb-2 {{ $t('stele.dimensions', stand) }}
  .columns.is-multiline
    .column
      DimensionField(v-model="options.standDepth" :label="$t('stele.standDepth')" :unit="unit" :min="0.4" :max="200" :step="1")
      DimensionField(:modelValue="standHeight" :label="$t('stele.standHeight')" :unit="unit" :min="stand.minHeight" :max="maxStandHeight" :step="1" @update:modelValue="updateStandHeight" @change="finishStandHeight")
      label.checkbox
        input(type="checkbox" v-model="options.clearanceEnabled")
        span.is-size-7 {{ $t('stele.includeClearance') }}
      p.help {{ $t('stele.joint', { clearance: $n(stand.clearance, { maximumFractionDigits: 3 }) }) }}
    .column
      DimensionField(v-model="options.standRadius" :label="$t('stele.standRadius')" :unit="unit" :min="0" :max="limits.standRadius" :step="1")
      .field.is-horizontal
        .field-label.is-small
          label.label(for="stele-stand-color") {{ $t('form.color') }}
        .field-body
          .control
            input#stele-stand-color.gen-color-input(type="color" v-model="options.standColor")
template(v-for="side in ['left', 'right']" :key="side")
  TextForm(:options="{ text: options[side] }" :label="$t('stele.' + side)" :unit="unit")
    template(#offsets)
      .field.is-horizontal(v-for="direction in diagonals" :key="direction.axis")
        .field-body
          OffsetField(
            diagonal :axis="direction.axis"
            :title="[$t('stele.' + direction.increase), $t('stele.' + direction.decrease)].join(' / ')"
            :increaseTitle="$t('stele.' + direction.increase)" :decreaseTitle="$t('stele.' + direction.decrease)"
            :modelValue="Number(diagonalOffset(options[side], direction.sign).toFixed(6))"
            @update:modelValue="setDiagonalOffset(options[side], direction.sign, $event)"
          )
    template(v-if="side === 'left'" #controls)
      .field
        .control
          button.button.is-small(type="button" @click="options.leftRotation = (options.leftRotation + 90) % 360")
            span.icon.is-small
              i.fa.fa-redo(aria-hidden="true")
            span {{ $t('stele.rotateLeft') }}
          span.ml-2.is-size-7(aria-live="polite") {{ options.leftRotation }}°
Keychain(:options="options" :unit="unit" :placements="stelePlacements")
</template>
