<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import TextForm from '@/components/forms/Text.vue';
import Keychain from '@/components/forms/Keychain.vue';
import ExportPanel from '@/components/generator/ExportPanel.vue';
import ExportModal from '@/components/generator/ExportModal.vue';
import HistoryModal from '@/components/generator/HistoryModal.vue';
import { useGenerator } from '@/service/useGenerator';
import { buildGeneratorSettingsFileName, buildGeneratorSettingsPayload } from '@/service/generatorSettingsFileName';
import { useSeoHeadI18n } from '@/composables/useSeoHead';
import { save } from '@/utils';
import { createStele, defaultSteleSettings, standDimensions } from '@/v3d/generator/SteleGenerator';

const { t } = useI18n();
useSeoHeadI18n('stele');
const settings = reactive(defaultSteleSettings());
const dims = computed(() => standDimensions(settings.width, settings.height));
const inputFile = ref(null);
const formError = ref('');
const importError = ref('');
const {
  v3dFacade, initScene, startAnimation, expSettings, exportReady,
  exportSTL, exportOBJ, export3MF, exportPNG, exportWarning, exportModalVisible,
  historyDownloadModalVisible, storeExport, fillExportList,
} = useGenerator({ fileName: ({ stele }) => `stele-${stele.width}x${stele.height}` });

const history = {
  getCollection: () => storeExport.getCollection().filter(item => item.options?.stele),
  removeItem: storeExport.removeItem,
};

function valid(s) {
  const within = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
  const color = (value) => /^#[0-9a-f]{6}$/i.test(value);
  const offsets = (part) => [part.offsetX, part.offsetY].every(value => within(value, -2000, 2000));
  const label = (part) => part && typeof part.message === 'string' && part.message.length <= 120
    && typeof part.active === 'boolean' && color(part.color) && offsets(part)
    && within(part.depth, 0.1, 50) && within(part.size, 1, 200);
  const kc = s?.keychain;
  return s && Number.isInteger(s.width) && within(s.width, 70, 2000) && Number.isInteger(s.height) && within(s.height, 50, 1600)
    && [s.bodyColor, s.heartColor, s.standColor].every(color) && label(s.left) && label(s.right)
    && kc && typeof kc.active === 'boolean' && typeof kc.mirror === 'boolean' && color(kc.color)
    && ['topRight', 'topLeft', 'top', 'left'].includes(kc.placement) && offsets(kc)
    && within(kc.holeDiameter, 1, 100) && within(kc.borderWidth, 1, 50) && within(kc.height, 0, 100);
}

function restore(payload) {
  if (!valid(payload?.stele)) {
    importError.value = t('stele.invalid');
    return;
  }
  Object.assign(settings, JSON.parse(JSON.stringify(payload.stele)));
  importError.value = '';
}

function saveSettings() {
  const payload = buildGeneratorSettingsPayload({ stele: settings });
  save(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), buildGeneratorSettingsFileName('stele'));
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

async function refresh(_current, _previous, onCleanup) {
  let stale = false;
  onCleanup(() => { stale = true; });
  expSettings.active = false;
  formError.value = '';
  if (!valid(settings)) {
    formError.value = t('stele.invalid');
    return;
  }
  const box = v3dFacade.getBox();
  const { body, stand } = createStele(settings);
  box.clear();
  // Both are independent bases. The shared export pipeline seats decorative
  // nodes slightly lower; these two base roles preserve their Z=0 print faces.
  box.addNode('backing', body);
  box.addNode('base', stand);
  box.placeAndFocusModel();
  // Offsets can move individual letters or the loop clear of the body.
  // The combined export allows separate shells because the stand is separate.
  // Validate the body alone before enabling that export.
  try {
    const { buildPrintableModel } = await import('@/v3d/print/PrintableModelBuilder');
    if (stale) return;
    const { geometry } = await buildPrintableModel([{ id: 'backing', object: body, isBase: true }]);
    geometry.dispose();
    if (!stale) exportReady({ stele: JSON.parse(JSON.stringify(settings)) });
  } catch (error) {
    if (!stale) formError.value = error.diagnostics?.some(d => d.code === 'disconnected-components')
      ? t('stele.detached') : error.message;
  }
}

onMounted(() => {
  fillExportList();
  initScene();
  watch(settings, refresh, { immediate: true });
  startAnimation();
});

</script>

<template lang="pug">
.section.stele-page
  el-alert.mb-4(:title="$t('stele.notice')" type="warning" show-icon :closable="false")
  h1.title.is-3 {{ $t('stele.title') }}
  .columns
    .column.is-5
      .box
        .level.is-mobile
          h2.title.is-5.mb-0 {{ $t('form.optionsTitle') }}
          .buttons.are-small
            button.button(type="button" @click="saveSettings" :title="$t('form.exportSettings')" :aria-label="$t('form.exportSettings')")
              i.fa.fa-download
            button.button(type="button" @click="inputFile.click()" :title="$t('form.importSettings')" :aria-label="$t('form.importSettings')")
              i.fa.fa-upload
            input(ref="inputFile" type="file" accept=".json" hidden @change="loadSettings")
        p.help.is-danger(v-if="importError" role="alert") {{ importError }}
        .columns.is-mobile
          .column
            label.label(for="stele-width") {{ $t('stele.width') }}
            el-input-number#stele-width(v-model="settings.width" :min="70" :max="2000" :precision="0" size="small")
          .column
            label.label(for="stele-height") {{ $t('stele.height') }}
            el-input-number#stele-height(v-model="settings.height" :min="50" :max="1600" :precision="0" size="small")
        .field.is-grouped.is-grouped-multiline
          label.control(v-for="(key, part) in { body: 'bodyColor', heart: 'heartColor', stand: 'standColor' }" :key="key")
            span.is-block {{ $t('stele.' + part) }}
            input.gen-color-input(type="color" v-model="settings[key]")
        p(v-if="Number.isFinite(dims.width) && Number.isFinite(dims.height)") {{ $t('stele.stand') }} · {{ $t('stele.dimensions', dims) }}
        p.help {{ $t('stele.joint') }}
      details.box(v-for="side in ['left', 'right']" :key="side" open)
        summary.label {{ $t('stele.' + side) }}
        TextForm(:options="{ text: settings[side] }" unit="mm")
      .box
        Keychain(:options="settings" unit="mm")
    .column
      .stele-preview
        .stele-viewport#container3d
        p.help.is-danger(v-if="formError" role="alert") {{ formError }}
        ExportPanel(v-if="expSettings.active" v-model:multiple="expSettings.multiple" v-model:ascii="expSettings.ascii" @exportSTL="exportSTL" @exportOBJ="exportOBJ" @export3MF="export3MF" @exportPNG="exportPNG")
          button.button.is-small.gen-export-btn(@click="historyDownloadModalVisible = true")
            span.icon
              i.fa.fa-calendar-day
            span.is-hidden-mobile {{ $t('e.downloadHistory') }}
            span ({{ history.getCollection().length }})
          button.button.is-small.gen-export-btn(v-if="storeExport.getDownloadAll() > 0")
            span.icon
              i.fa.fa-arrow-circle-down
            span.is-hidden-mobile {{ $t('e.downloadAll') }}
            span ({{ storeExport.getDownloadAll() }})
  ExportModal(v-if="exportModalVisible" :isActive="exportModalVisible" :warning="exportWarning" @close="exportModalVisible = false")
  HistoryModal(v-if="historyDownloadModalVisible" :key="history.getCollection().length" :isActive="true" :store="history" :title="$t('e.downloadHistory')" @recovery="item => restore(item.options)" @close="historyDownloadModalVisible = false")
</template>

<style scoped>
.stele-page { max-width: 1280px; margin: auto; }
.stele-preview { position: sticky; top: 4.5rem; }
.stele-viewport { width: 100%; height: clamp(320px, 55vh, 560px); overflow: hidden; border-radius: 12px; }
@media (max-width: 768px) { .stele-page { padding: 1rem; } .stele-preview { position: static; } }
</style>
