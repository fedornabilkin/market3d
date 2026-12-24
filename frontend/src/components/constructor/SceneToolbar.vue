<template lang="pug">
.scene-toolbar
  button.btn-icon(@click="$emit('export')" title="Экспорт модели")
    i.fas.fa-download
  button.btn-icon(@click="$emit('import')" title="Импорт STL")
    i.fas.fa-upload
  button.btn-icon(:class="{ 'is-active-tool': debug }" @click="$emit('debug')" title="Отладка")
    i.fas.fa-bug
  button.btn-icon(:class="{ 'is-active-tool': checklist }" @click="$emit('checklist')" title="Тест-чеклист")
    i.fas.fa-tasks
</template>
<script setup lang="ts">
defineProps<{ debug: boolean; checklist: boolean }>();
defineEmits<{ export: []; import: []; debug: []; checklist: [] }>();
</script>
