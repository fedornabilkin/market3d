<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import GeneratorLayout from '@/components/generator/GeneratorLayout.vue';
import SteleMenu from '@/components/generator/SteleMenu.vue';
import SteleTour from '@/components/generator/SteleTour.vue';
import ExportPanel from '@/components/generator/ExportPanel.vue';
import ExportModal from '@/components/generator/ExportModal.vue';
import HistoryModal from '@/components/generator/HistoryModal.vue';
import { useGenerator } from '@/service/useGenerator';
import { useSeoHeadI18n } from '@/composables/useSeoHead';

useSeoHeadI18n('stele');
const menu = ref(null);
const {
  v3dFacade, initScene, options, expSettings, exportReady, sceneReady, isGenerating,
  exportSTL, exportOBJ, export3MF, exportPNG, exportWarning, exportModalVisible,
  historyDownloadModalVisible, storeExport, fillExportList,
} = useGenerator({ fileName: ({ stele }) => `stele-${stele.width}x${stele.height}` });

const history = {
  getCollection: () => storeExport.getCollection().filter(item => item.options?.stele),
  removeItem: storeExport.removeItem,
};

function awaitModel(busy) {
  isGenerating.value = busy;
  expSettings.active = false;
}

let controls;
const renderScene = () => v3dFacade.render();

function downloadPNG() {
  exportPNG();
  renderScene();
}

onMounted(() => {
  fillExportList();
  initScene();
  controls = v3dFacade.getBox().controls;
  controls.addEventListener('change', renderScene);
  renderScene();
});
onBeforeUnmount(() => controls?.removeEventListener('change', renderScene));
</script>

<template lang="pug">
.generator-page
  header.generator-header
    h1.title.is-3 {{ $t('stele.title') }}
  SteleTour(:ready="expSettings.active")
  GeneratorLayout(:settingsReady="sceneReady" :tooltip="$t('stele.printHint')")
    template(#settings)
      SteleMenu(ref="menu" :v3dFacade="v3dFacade" @generating="awaitModel(true)" @invalid="awaitModel(false)" @exportReady="exportReady")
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
