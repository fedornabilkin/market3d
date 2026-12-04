<script setup>
import { onMounted, ref } from 'vue';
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
  v3dFacade, initScene, startAnimation, expSettings, exportReady, sceneReady, isGenerating,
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

onMounted(() => {
  fillExportList();
  initScene();
  startAnimation();
});
</script>

<template lang="pug">
.generator-page
  el-alert.mb-4(:title="$t('stele.notice')" type="warning" show-icon :closable="false")
  header.generator-header
    h1.title.is-3 {{ $t('stele.title') }}
  SteleTour(:ready="expSettings.active")
  GeneratorLayout(:settingsReady="sceneReady" :isGenerating="isGenerating" :tooltip="$t('stele.printHint')")
    template(#settings)
      SteleMenu(ref="menu" :v3dFacade="v3dFacade" @generating="awaitModel(true)" @invalid="awaitModel(false)" @exportReady="exportReady")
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
  HistoryModal(v-if="historyDownloadModalVisible" :key="history.getCollection().length" :isActive="true" :store="history" :title="$t('e.downloadHistory')" @recovery="item => menu.restore(item.options)" @close="historyDownloadModalVisible = false")
</template>
