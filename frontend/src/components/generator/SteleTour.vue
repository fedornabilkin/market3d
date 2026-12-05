<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import { useTourStore } from '@/store/tour';
import { useTourPlacement } from '@/service/useTourPlacement';

const props = defineProps({ ready: Boolean });
const tour = useTourStore();
const { tp } = useTourPlacement();
const current = ref(0);
const steps = [
  ['common.tourButton', '.gen-tour-btn', 'button', 'bottom'],
  ['stele.body', '.stele-body', 'body', 'right'],
  ['stele.stand', '.stele-stand-toggle', 'stand', 'right'],
  ['stele.text', '.gen-settings-body .form-bg--text', 'text', 'right'],
  ['stele.keychain', '.gen-settings-body .form-bg--keychain', 'loop', 'right'],
  ['stele.scene', '.gen-viewport', 'scene', 'left'],
  ['stele.export', '.gen-export-panel', 'exports', 'top'],
];
const keys = steps.map(([key]) => key);

watch(() => props.ready, ready => {
  if (ready && tour.hasUnseen(keys)) tour.steleOpen = true;
}, { once: true, flush: 'post' });

watch(() => tour.steleOpen, open => {
  if (open) {
    current.value = tour.startStepFor(keys);
    tour.markStepSeen(keys[current.value]);
  }
});

onBeforeUnmount(() => { tour.steleOpen = false; });
</script>

<template lang="pug">
el-tour(
  v-model="tour.steleOpen" v-model:current="current"
  @change="index => tour.markStepSeen(keys[index])" @finish="tour.markAllSeen(keys)"
)
  el-tour-step(
    v-for="([key, selector, name, placement], index) in steps" :key="key"
    :target="selector" :placement="tp(placement)"
    :title="$t('stele.tour.' + name + '.title')" :description="$t('stele.tour.' + name + '.description')"
    :prev-button-props="{ children: $t('stele.tour.previous') }"
    :next-button-props="{ children: $t(index === steps.length - 1 ? 'stele.tour.done' : 'stele.tour.next') }"
  )
</template>
