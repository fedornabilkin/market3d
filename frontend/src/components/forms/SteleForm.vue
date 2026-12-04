<script setup>
import { computed } from 'vue';
import DimensionField from './DimensionField.vue';
import TextForm from './Text.vue';
import Keychain from './Keychain.vue';
import { radiusLimits, standDimensions, stelePlacements } from '@/v3d/generator/SteleGenerator';

const props = defineProps(['options', 'unit']);
const stand = computed(() => standDimensions(props.options.width, props.options.height, props.options.depth));
const limits = computed(() => radiusLimits(props.options.width, props.options.height, props.options.depth));
</script>

<template lang="pug">
.field
  label.label {{ $t('stele.body') }}
.box.stele-body
  .columns.is-multiline
    .column
      DimensionField(v-model="options.width" :label="$t('form.width')" :unit="unit" :min="30" :max="2000" :step="1")
      DimensionField(v-model="options.height" :label="$t('form.height')" :unit="unit" :min="20" :max="1600" :step="1")
      DimensionField(v-model="options.depth" :label="$t('form.depth')" :unit="unit" :min="0.4" :max="100" :step="0.1")
      DimensionField(v-model="options.topRadius" :label="$t('stele.topRadius')" :unit="unit" :min="0" :max="limits.topRadius" :step="0.1")
    .column
      .field.is-horizontal(v-for="(key, part) in { body: 'bodyColor', heart: 'heartColor' }" :key="key")
        .field-label.is-small
          label.label(:for="key") {{ $t('stele.' + part) }}
        .field-body
          .control
            input.gen-color-input(:id="key" type="color" v-model="options[key]")
.field
  label.label {{ $t('stele.stand') }}
.box.stele-stand
  .columns.is-multiline
    .column
      p {{ $t('stele.dimensions', stand) }}
      p.help {{ $t('stele.joint') }}
      DimensionField(v-model="options.standRadius" :label="$t('stele.standRadius')" :unit="unit" :min="0" :max="limits.standRadius" :step="0.1")
    .column
      .field.is-horizontal
        .field-label.is-small
          label.label(for="stele-stand-color") {{ $t('form.color') }}
        .field-body
          .control
            input#stele-stand-color.gen-color-input(type="color" v-model="options.standColor")
template(v-for="side in ['left', 'right']" :key="side")
  TextForm(:options="{ text: options[side] }" :label="$t('stele.' + side)" :unit="unit")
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
