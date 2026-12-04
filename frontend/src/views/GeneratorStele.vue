<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { Mesh } from 'three';
import { useGenerator } from '@/service/useGenerator';
import { useSeoHeadI18n } from '@/composables/useSeoHead';
import { saveAsArrayBuffer } from '@/utils';
import { assembleStele, createStele, reference, standDimensions } from '@/v3d/generator/SteleGenerator';

const settings = reactive({ ...reference, leftText: 'Я', rightText: 'ТекстильПрофи' });
const dims = computed(() => standDimensions(settings.width, settings.height));
const valid = computed(() => Number.isFinite(settings.width) && settings.width >= 70 && settings.width <= 2000
  && Number.isFinite(settings.height) && settings.height >= 50 && settings.height <= 1600);
const { v3dFacade, initScene, startAnimation } = useGenerator();
const exporting = ref('');
let parts;
useSeoHeadI18n('stele');

function refresh() {
  if (!valid.value) return;
  const box = v3dFacade.getBox();
  box.clear();
  parts = createStele(settings);
  const { upright, pedestal } = assembleStele(parts, dims.value);
  box.addNode('body', upright);
  box.addNode('stand', pedestal);
  box.placeAndFocusModel();
}

onMounted(() => {
  initScene();
  refresh();
  startAnimation();
});
watch(settings, refresh);

async function download(part) {
  if (!valid.value || !parts || exporting.value) return;
  exporting.value = part;
  const object = parts[part].clone();
  const filename = 'stele-' + part + '-' + settings.width + 'x' + settings.height + '.stl';
  try {
    const { buildPrintableModel } = await import('@/v3d/print/PrintableModelBuilder');
    const { geometry } = await buildPrintableModel([{ id: part, object, isBase: true }]);
    const mesh = new Mesh(geometry);
    try {
      const file = new STLExporter().parse(mesh, { binary: true });
      saveAsArrayBuffer(file, filename);
    } finally {
      geometry.dispose();
      mesh.material.dispose();
    }
  } catch (error) {
    ElMessage.error(error.message || 'Не удалось подготовить STL');
  } finally {
    exporting.value = '';
  }
}
</script>

<template lang="pug">
.section.stele-page
  el-alert.mb-4(:title="$t('stele.notice')" type="warning" show-icon :closable="false")
  h1.title.is-3 {{ $t('stele.title') }}
  .columns
    .column.is-5
      .box
        h2.title.is-5 {{ $t('stele.body') }}
        .field
          label.label(for="stele-width") {{ $t('stele.width') }}
          el-input-number#stele-width(v-model="settings.width" :min="70" :max="2000" :precision="1")
        .field
          label.label(for="stele-height") {{ $t('stele.height') }}
          el-input-number#stele-height(v-model="settings.height" :min="50" :max="1600" :precision="1")
        .field
          label.label(for="stele-left") {{ $t('stele.left') }}
          el-input#stele-left(v-model="settings.leftText" maxlength="24" clearable)
        .field
          label.label(for="stele-right") {{ $t('stele.right') }}
          el-input#stele-right(v-model="settings.rightText" maxlength="48" clearable)
        h2.title.is-5.mt-5 {{ $t('stele.stand') }}
        p(v-if="valid") {{ $t('stele.dimensions', { width: dims.width.toFixed(1), depth: dims.depth.toFixed(1), height: dims.height.toFixed(1) }) }}
        p.help {{ $t('stele.joint') }}
    .column
      .stele-viewport#container3d
      .buttons.mt-4
        el-button(type="primary" :disabled="!valid || !!exporting" :loading="exporting === 'body'" @click="download('body')") {{ $t('stele.downloadBody') }}
        el-button(:disabled="!valid || !!exporting" :loading="exporting === 'stand'" @click="download('stand')") {{ $t('stele.downloadStand') }}
</template>

<style scoped>
.stele-page { max-width: 1280px; margin: auto; }
.stele-viewport { width: 100%; height: clamp(320px, 55vh, 560px); overflow: hidden; border-radius: 12px; }
@media (max-width: 768px) { .stele-page { padding: 1rem; } }
</style>
