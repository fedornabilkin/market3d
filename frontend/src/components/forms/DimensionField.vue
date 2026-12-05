<script setup>
import { useId } from 'vue';

const props = defineProps({ label: String, unit: String, min: Number, max: Number, step: Number });
const value = defineModel();
const id = useId();

function commitValue() {
  if (Number.isFinite(value.value)) {
    value.value = Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, value.value));
  }
}
</script>

<template lang="pug">
.field.is-horizontal
  .field-label.is-small
    label.label(:for="id") {{ label }}
  .field-body
    .field.has-addons
      .control
        input.input.is-small(:id="id" type="number" v-model.number="value" :min="step === 1 && min != null ? Math.floor(min) : min" :max="max" :step="step" @change="commitValue")
      p.control
        a.button.is-static.is-small {{ unit }}
</template>
