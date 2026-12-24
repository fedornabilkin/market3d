<script setup>
import Header from "@/components/template/Header.vue";
import Footer from "@/components/template/Footer.vue";
import { computed, provide, ref } from 'vue';
import { useThemeStore } from '@/store/theme';
import { bedPalettes, loadDesign, saveDesign } from './design';
import { useRoute } from 'vue-router';

const route = useRoute();
const design = ref(loadDesign());
// Reset the form when switching between an example and the same generator in the menu.
const exampleKey = computed(() => route.path.startsWith('/generator/') && typeof route.query.example === 'string' ? route.query.example : undefined);
const theme = useThemeStore();
provide('bedPalette', computed(() => bedPalettes[design.value][theme.effectiveTheme]));

function selectDesign(value) {
  design.value = value;
  saveDesign(value);
}

provide('designPicker', { design, selectDesign });

const isConstructor = () => route.name === 'Constructor';
</script>

<template lang="pug">
  .app-layout(:data-design="design" :class="{ 'is-constructor': isConstructor() }")
    .app-header
      Header
    .app-body
      router-view(:key="exampleKey")
    .app-footer(v-if="!isConstructor()")
      Footer(:design="design" @select-design="selectDesign")
</template>

<style scoped>
.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.app-header {
  flex-shrink: 0;
}
.app-body {
  flex: 1;
  padding: 1rem 0;
}
.app-footer {
  flex-shrink: 0;
}

/* Constructor: body fills all remaining space, no padding */
.app-layout.is-constructor {
  height: 100vh;
  height: 100dvh;
  min-height: 0;
}
.app-layout.is-constructor .app-body {
  padding: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>
