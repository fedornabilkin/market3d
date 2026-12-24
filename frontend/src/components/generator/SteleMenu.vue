<script setup>
import { useRoute } from 'vue-router';
import { settingsForExample } from '@/components/example/demoModels';
import { onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import GeneratorSettingsPanel from './GeneratorSettingsPanel.vue';
import SteleForm from '@/components/forms/SteleForm.vue';
import { buildSteleFileName } from '@/service/steleFileName';
import { buildGeneratorSettingsPayload } from '@/service/generatorSettingsFileName';
import { save } from '@/utils';
import { createStele, defaultSteleSettings, radiusLimits, restoreSteleSettings, stelePlacements } from '@/v3d/generator/SteleGenerator';

const props = defineProps({ v3dFacade: { type: Object, required: true } });
const emit = defineEmits(['generating', 'modelReady', 'exportReady', 'invalid']);
const { t } = useI18n();
const settings = reactive(settingsForExample(useRoute(), 'stele')?.stele ?? defaultSteleSettings());
const formError = ref('');
const importError = ref('');
const busy = ref(false);
const progress = ref(0);
const seconds = ref(0);

function valid(s) {
  const within = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
  const color = (value) => /^#[0-9a-f]{6}$/i.test(value);
  const offsets = (part) => [part.offsetX, part.offsetY].every(value => within(value, -2000, 2000));
  const label = (part) => part && typeof part.message === 'string' && part.message.length <= 120
    && typeof part.active === 'boolean' && color(part.color) && offsets(part)
    && within(part.depth, 0.1, 50) && within(part.size, 0.1, 2100);
  const kc = s?.keychain;
  return s && typeof s.standEnabled === 'boolean' && typeof s.clearanceEnabled === 'boolean'
    && within(s.standDepth, 0.4, 200)
    && (s.standDepthRatio === null || (Number.isFinite(s.standDepthRatio) && s.standDepthRatio > 0))
    && within(s.width, 30, 2000) && within(s.height, 20, 1600) && within(s.depth, 0.4, 100) && within(s.heartDepth, 0.1, 200)
    && [s.topRadius, s.standRadius].every(r => Number.isFinite(r) && r >= 0)
    && [0, 90, 180, 270].includes(s.leftRotation)
    && [s.bodyColor, s.heartColor, s.standColor].every(color) && label(s.left) && label(s.right)
    && kc && typeof kc.active === 'boolean' && typeof kc.mirror === 'boolean' && color(kc.color)
    && stelePlacements.includes(kc.placement) && offsets(kc)
    && within(kc.holeDiameter, 1, 100) && within(kc.borderWidth, 1, 50) && within(kc.height, 0, 100);
}

function restore(payload) {
  const restored = restoreSteleSettings(payload?.stele);
  if (!valid(restored)) {
    importError.value = t('stele.invalid');
    return;
  }
  Object.assign(settings, restored);
  importError.value = '';
}

function saveSettings() {
  const payload = buildGeneratorSettingsPayload({ stele: settings });
  save(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), `vsqr-${buildSteleFileName({ stele: settings })}.json`);
}

async function loadSettings(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    restore(JSON.parse(await file.text()));
  } catch {
    importError.value = t('stele.invalid');
  }
}

async function generate(cancelled) {
  const started = performance.now();
  try {
    const { buildPrintableModel } = await import('@/v3d/print/PrintableModelBuilder');
    if (cancelled()) return;
    const box = props.v3dFacade.getBox();
    const { body, stand } = createStele(settings);
    const firstModel = !box.getNodes().backing;
    // Independent bases retain their print faces at Z=0 in the common export pipeline.
    box.replaceModelNodes({ backing: body, base: stand });
    if (firstModel) box.placeAndFocusModel();
    emit('modelReady', stand && { depth: settings.depth, standDepth: settings.standDepth });
    progress.value = 50;
    // The stand is separate by design. Letters and the loop must belong to the body.
    const { geometry } = await buildPrintableModel([{ id: 'backing', object: body, isBase: true }]);
    geometry.dispose();
    if (cancelled()) return;
    progress.value = 100;
    emit('exportReady', { stele: JSON.parse(JSON.stringify(settings)) });
  } catch (error) {
    if (cancelled()) return;
    formError.value = error.diagnostics?.some(d => d.code === 'disconnected-components')
      ? t('stele.detached') : error.message;
    emit('invalid');
  } finally {
    if (!cancelled()) {
      busy.value = false;
      seconds.value = (performance.now() - started) / 1000;
    }
  }
}

onMounted(() => watch(settings, (_, previous, onCleanup) => {
  formError.value = '';
  progress.value = 0;
  seconds.value = 0;
  if (!valid(settings)) {
    busy.value = false;
    formError.value = t('stele.invalid');
    emit('invalid');
    return;
  }
  // Resizing can shorten an edge below the previous corner radius.
  const limits = radiusLimits(settings);
  settings.topRadius = Math.min(settings.topRadius, limits.topRadius);
  settings.standRadius = Math.min(settings.standRadius, limits.standRadius);
  busy.value = true;
  emit('generating');
  let cancelled = false;
  const timer = setTimeout(() => generate(() => cancelled), previous ? 200 : 0);
  onCleanup(() => {
    cancelled = true;
    clearTimeout(timer);
  });
}, { immediate: true }));

defineExpose({ restore });
</script>

<template lang="pug">
GeneratorSettingsPanel(
  :generateError="importError || formError" :isGenerating="busy"
  :progressGenerating="progress" :generationSeconds="seconds" teleportReady
  @export="saveSettings" @import="loadSettings"
)
  SteleForm(:options="settings" unit="mm")
</template>
