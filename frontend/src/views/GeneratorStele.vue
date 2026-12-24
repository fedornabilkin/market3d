<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import GeneratorLayout from '@/components/generator/GeneratorLayout.vue';
import SteleMenu from '@/components/generator/SteleMenu.vue';
import SteleTour from '@/components/generator/SteleTour.vue';
import ExportPanel from '@/components/generator/ExportPanel.vue';
import ExportModal from '@/components/generator/ExportModal.vue';
import HistoryModal from '@/components/generator/HistoryModal.vue';
import { buildSteleFileName } from '@/service/steleFileName';
import { StelePreview, updatePrintFrame } from '@/v3d/generator/StelePreview';
import { useGenerator } from '@/service/useGenerator';
import { useSeoHeadI18n } from '@/composables/useSeoHead';

useSeoHeadI18n('stele');
const menu = ref(null);
const {
  v3dFacade, initScene, options, expSettings, exportReady, sceneReady, isGenerating,
  exportSTL, exportOBJ, export3MF, exportPNG, exportWarning, exportModalVisible,
  historyDownloadModalVisible, storeExport, fillExportList,
} = useGenerator({ fileName: buildSteleFileName });

const history = {
  getCollection: () => storeExport.getCollection().filter(item => item.options?.stele),
  removeItem: storeExport.removeItem,
};

function awaitModel(busy) {
  isGenerating.value = busy;
  expSettings.active = false;
}

const dimensions = ref(null);
const assembled = ref(false);
let preview;
let printFrame;
let resizeObserver;
let controls;
const renderScene = () => v3dFacade.render();

function setView(showAssembly) {
  assembled.value = showAssembly && !!dimensions.value;
  if (assembled.value) {
    preview ??= new StelePreview(v3dFacade.getBox());
    preview.show(dimensions.value);
  } else if (v3dFacade.getBox().preview) {
    preview.hide();
  }
  renderScene();
}

function modelReady(nextDimensions) {
  printFrame = updatePrintFrame(v3dFacade.getBox(), printFrame);
  // Default to assembly when the stand first appears. Keep manual view changes during edits.
  const standAdded = !dimensions.value && !!nextDimensions;
  dimensions.value = nextDimensions;
  setView(standAdded || assembled.value);
}

function downloadPNG() {
  exportPNG();
  renderScene();
}

onMounted(() => {
  fillExportList();
  initScene();
  const box = v3dFacade.getBox();
  controls = box.controls;
  controls.addEventListener('change', renderScene);
  const viewport = box.renderer.domElement.parentElement;
  resizeObserver = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = viewport;
    if (!width || !height || !box.renderer) return;
    v3dFacade.setSize(width, height);
    if (printFrame) printFrame = updatePrintFrame(box, printFrame);
    if (assembled.value) preview.fit();
    renderScene();
  });
  resizeObserver.observe(viewport);
  renderScene();
});
onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  controls?.removeEventListener('change', renderScene);
});
</script>

<template lang="pug">
.generator-page
  header.generator-header
    h1.title.is-3 {{ $t('stele.title') }}
  SteleTour
  GeneratorLayout(:settingsReady="sceneReady" :tooltip="$t(dimensions ? 'stele.printHint' : 'stele.enableStand')")
    template(#settings)
      SteleMenu(ref="menu" :v3dFacade="v3dFacade" @modelReady="modelReady" @generating="awaitModel(true)" @invalid="awaitModel(false)" @exportReady="exportReady")
    template(#view)
      .stele-view(role="group" :aria-label="$t('stele.view')")
        button(type="button" :aria-pressed="!assembled" @click="setView(false)")
          i.fa.fa-layer-group(aria-hidden="true")
          | {{ $t('stele.printView') }}
        button(type="button" :aria-pressed="assembled" :disabled="!dimensions" @click="setView(true)")
          i.fa.fa-cube(aria-hidden="true")
          | {{ $t('stele.assembledView') }}
    ExportPanel(v-if="options.stele" :disabled="!expSettings.active" :aria-busy="isGenerating" v-model:multiple="expSettings.multiple" v-model:ascii="expSettings.ascii" @exportSTL="exportSTL" @exportOBJ="exportOBJ" @export3MF="export3MF" @exportPNG="downloadPNG")
      button.button.is-small.gen-export-btn(:title="$t('e.downloadHistory')" :aria-label="$t('e.downloadHistory') + ' ' + history.getCollection().length" @click="historyDownloadModalVisible = true")
        span.icon
          i.fa.fa-calendar-day
        span.is-hidden-mobile {{ $t('e.downloadHistory') }}
        span ({{ history.getCollection().length }})
      button.button.is-small.gen-export-btn(:title="$t('e.downloadAll')" :aria-label="$t('e.downloadAll') + ' ' + storeExport.getDownloadAll()" v-if="storeExport.getDownloadAll() > 0")
        span.icon
          i.fa.fa-arrow-circle-down
        span.is-hidden-mobile {{ $t('e.downloadAll') }}
        span ({{ storeExport.getDownloadAll() }})
  ExportModal(v-if="exportModalVisible" :isActive="exportModalVisible" :warning="exportWarning" @close="exportModalVisible = false")
  HistoryModal(v-if="historyDownloadModalVisible" :key="history.getCollection().length" :isActive="true" :store="history" :title="$t('e.downloadHistory')" @recovery="item => menu.restore(item.options)" @close="historyDownloadModalVisible = false")
</template>

<style scoped>
.stele-view {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  padding: 4px;
  margin-bottom: 8px;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: calc(var(--edge) + 4px);
}
.stele-view button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: var(--tap);
  font: 700 14px var(--type);
  color: var(--ink);
  background: transparent;
  border: 0;
  border-radius: var(--edge);
  cursor: pointer;
  transition: background-color .18s, color .18s;
}
.stele-view button:disabled { opacity: .5; cursor: default; }
.stele-view button:enabled:hover { background: var(--tint); }
.stele-view button[aria-pressed="true"]:enabled {
  background: var(--accent);
  color: var(--on-accent);
}
@media (max-width: 1023px) {
  .generator-page { --view-switch-height: calc(var(--tap) + 14px); }
  .generator-page :deep(.container-3d) { background: var(--paper); }
  .stele-view { margin-bottom: 4px; }
}
</style>
