<template lang="pug">
.scene-settings-modal(v-if="visible")
  .scene-settings-backdrop(@click="!exporting && $emit('close')")
  .scene-settings-content(@click.stop)
    .scene-settings-header Экспорт модели
    .scene-settings-body
      .field
        label.label Формат файла
        select.select.is-small(aria-label="Формат файла" v-model="format" :disabled="exporting")
          option(value="stl") STL
          option(value="obj") OBJ
      .field
        label.checkbox
          input(type="checkbox" v-model="onlySelected" :disabled="!hasSelection || exporting")
          span Только активный объект
      .export-progress(v-if="exporting")
        .export-progress-label {{ status }}
        .export-progress-bar
          .export-progress-fill(:style="{ width: percent + '%' }")
      .export-warning(v-if="warning" role="alert")
        strong Файл скачан с предупреждением
        span {{ warning }}
    .scene-settings-footer
      button.button.is-small(@click="$emit('close')" :disabled="exporting") Отмена
      button.button.is-small.is-primary(@click="$emit('export')" :disabled="exporting") {{ exporting ? 'Экспорт...' : 'Скачать' }}
</template>
<script setup lang="ts">
defineProps<{
  visible: boolean;
  exporting: boolean;
  hasSelection: boolean;
  percent: number;
  status: string;
  warning?: string;
}>();
const format = defineModel<'stl' | 'obj'>('format', { default: 'stl' });
const onlySelected = defineModel<boolean>('onlySelected', { default: false });
defineEmits<{ close: []; export: [] }>();
</script>
<style scoped>
.scene-settings-modal { position:fixed; inset:0; z-index:20; }
.scene-settings-backdrop { position:absolute; inset:0; background:rgba(0,0,0,.25); }
.scene-settings-content { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:calc(100% - 24px); max-height:90dvh; overflow:auto; max-width:420px; background:var(--paper); border:1px solid var(--line); border-radius:var(--radius); padding:1rem; color:var(--ink); box-shadow:0 4px 20px rgba(0,0,0,.15); }
.scene-settings-header { font-weight:600; margin-bottom:.75rem; }
.scene-settings-body .field { margin-bottom:.75rem; }
.scene-settings-footer { display:flex; justify-content:flex-end; gap:.4rem; margin-top:.5rem; }
.export-progress { margin-top:.5rem; }
.export-progress-label { font-size:.8rem; color:var(--muted); margin-bottom:.3rem; }
.export-progress-bar { height:6px; background:var(--line); border-radius:3px; overflow:hidden; }
.export-progress-fill { height:100%; background:var(--accent); border-radius:3px; transition:width .15s ease; }
.export-warning { display:flex; flex-direction:column; gap:.3rem; margin-top:.75rem; padding:.65rem; border:1px solid #d99b16; border-radius:6px; background:#fff5d6; color:#714f00; font-size:.8rem; }
</style>
