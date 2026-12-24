<script setup>
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { AmbientLight, Box3, DirectionalLight, Group, Vector3 } from 'three';
import { useSeoHeadI18n } from '@/composables/useSeoHead';
import { settingsForExample } from '@/components/example/demoModels';
import DimensionField from '@/components/forms/DimensionField.vue';
import GeneratorLayout from '@/components/generator/GeneratorLayout.vue';
import GeneratorSettingsPanel from '@/components/generator/GeneratorSettingsPanel.vue';
import ExportPanel from '@/components/generator/ExportPanel.vue';
import ExportModal from '@/components/generator/ExportModal.vue';
import HistoryModal from '@/components/generator/HistoryModal.vue';
import { defaultWhistleSettings, makeWhistle } from '@/features/keychain-calculator/whistle';
import { buildGeneratorSettingsPayload } from '@/service/generatorSettingsFileName';
import { useGenerator } from '@/service/useGenerator';
import { save } from '@/utils';

useSeoHeadI18n('whistle');
const { t } = useI18n();
const settings = reactive(settingsForExample(useRoute(), 'whistle')?.whistle ?? defaultWhistleSettings());
const error = ref('');
const fileName = () => `whistle_${settings.scale}pct_${Date.now()}`;
const {
  v3dFacade, initScene, sceneReady, expSettings, exportReady, exportSTL, exportOBJ, export3MF, exportPNG,
  exportStatus, exportWarning, exportModalVisible, historyDownloadModalVisible, fillExportList, storeExport,
} = useGenerator({ fileName });

function valid(value) {
  return Number.isFinite(value?.scale) && value.scale >= 50 && value.scale <= 200
    && [value.bodyColor, value.trimColor].every(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c));
}

const history = {
  getCollection: () => storeExport.getCollection().filter(item => valid(item.options?.whistle)),
  removeItem: storeExport.removeItem,
};

function restore(value) {
  if (!valid(value)) {
    error.value = t('whistle.invalid');
    return;
  }
  const { scale, bodyColor, trimColor } = value;
  Object.assign(settings, { scale, bodyColor, trimColor });
  error.value = '';
}

function saveSettings() {
  if (!valid(settings)) return;
  const payload = buildGeneratorSettingsPayload({ whistle: settings });
  save(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), fileName() + '.json');
}

async function loadSettings(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    restore(JSON.parse(await file.text())?.whistle);
  } catch {
    error.value = t('whistle.invalid');
  }
}

const render = () => v3dFacade.render();
let resize;
onMounted(() => {
  fillExportList();
  initScene();
  const box = v3dFacade.getBox();
  // The bed lights both point away from the colored end of the mouthpiece.
  const sideLight = new DirectionalLight(0xffffff, 2);
  sideLight.position.set(1, 0, 0);
  box.scene.add(new AmbientLight(0xffffff, 0.72), sideLight);
  for (const label of box.grid.children) {
    if (label.isSprite) label.material.depthTest = true;
  }
  box.controls.addEventListener('change', render);
  let currentScale;
  function fit() {
    // Let visitors see the openings, then retain their viewing direction when resizing.
    const { camera, controls } = box;
    const direction = currentScale ? camera.position.clone().sub(controls.target) : new Vector3(0.75, 0.32, 1);
    box.placeAndFocusModel();
    direction.setLength(camera.position.distanceTo(controls.target));
    camera.position.copy(controls.target).add(direction);
    controls.update();
  }
  watch(settings, () => {
    if (!valid(settings)) {
      error.value = t('whistle.invalid');
      expSettings.active = false;
      return;
    }
    error.value = '';
    const base = new Group().add(...Object.values(makeWhistle(settings)));
    base.position.z = -new Box3().setFromObject(base, true).min.z;
    box.replaceModelNodes({ base });
    if (currentScale !== settings.scale) fit();
    currentScale = settings.scale;
    render();
    exportReady({ whistle: { ...settings } });
  }, { immediate: true });
  resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (width && height && box.renderer) {
      v3dFacade.setSize(width, height);
      fit();
      render();
    }
  });
  resize.observe(box.renderer.domElement.parentElement);
});
onBeforeUnmount(() => resize?.disconnect());
</script>

<template lang="pug">
.generator-page
  header.generator-header
    h1.title.is-3 {{ $t('whistle.title') }}
  GeneratorLayout(:settingsReady="sceneReady" :tooltip="$t('whistle.description')")
    template(#settings)
      GeneratorSettingsPanel(:generateError="error" @export="saveSettings" @import="loadSettings")
        .box
          DimensionField(v-model="settings.scale" :label="$t('whistle.scale')" unit="%" :min="50" :max="200" :step="1")
          .field.is-horizontal(v-for="field in ['bodyColor', 'trimColor']" :key="field")
            .field-label.is-small
              label.label(:for="field") {{ $t('whistle.' + field) }}
            .field-body
              .control
                input.gen-color-input(:id="field" type="color" v-model="settings[field]")
    ExportPanel(:disabled="!expSettings.active" v-model:multiple="expSettings.multiple" v-model:ascii="expSettings.ascii" @exportSTL="exportSTL" @exportOBJ="exportOBJ" @export3MF="export3MF" @exportPNG="exportPNG")
      button.button.is-small.gen-export-btn(:title="$t('e.downloadHistory')" :aria-label="$t('e.downloadHistory')" @click="historyDownloadModalVisible = true")
        span.icon
          i.fa.fa-calendar-day
        span.is-hidden-mobile {{ $t('e.downloadHistory') }}
        span ({{ history.getCollection().length }})
  ExportModal(v-if="exportModalVisible" :isActive="true" :status="exportStatus" :warning="exportWarning" @close="exportModalVisible = false")
  HistoryModal(v-if="historyDownloadModalVisible" :isActive="true" :store="history" :title="$t('e.downloadHistory')" @recovery="item => restore(item.options.whistle)" @close="historyDownloadModalVisible = false")
</template>
