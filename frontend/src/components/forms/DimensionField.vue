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

function nextValue(direction) {
  const current = Number.isFinite(value.value) ? value.value : (props.min ?? 0);
  return direction > 0 ? Math.floor(current) + 1 : Math.ceil(current) - 1;
}

function adjust(direction, event) {
  if (props.step !== 1) return;
  event.preventDefault();
  const next = nextValue(direction);
  if (next >= (props.min ?? -Infinity) && next <= (props.max ?? Infinity)) value.value = next;
}
</script>

<template lang="pug">
.field.is-horizontal
  .field-label.is-small
    label.label(:for="id") {{ label }}
  .field-body
    .field.has-addons
      .control(v-if="step === 1")
        button.button.is-small(type="button" :aria-label="label + ' −1 ' + unit" :disabled="nextValue(-1) < min" @click="adjust(-1, $event)") −
      .control
        input.input.is-small(:id='id' type='number' v-model.number='value' :class="{ 'whole-step': step === 1 }" :min='min' :max='max' :step="step === 1 ? 'any' : step" @change='commitValue' @keydown.up='adjust(1, $event)' @keydown.down='adjust(-1, $event)')
      .control(v-if="step === 1")
        button.button.is-small(type="button" :aria-label="label + ' +1 ' + unit" :disabled="nextValue(1) > max" @click="adjust(1, $event)") +
      p.control
        a.button.is-static.is-small {{ unit }}
</template>

<style scoped>
.whole-step { appearance: textfield; }
.whole-step::-webkit-inner-spin-button { appearance: none; }
</style>
