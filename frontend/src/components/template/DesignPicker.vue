<script setup>
import { designs } from './design';

defineProps({ design: String });
defineEmits(['select-design']);
</script>

<template lang="pug">
.design-picker(role="group" :aria-label="$t('design.title')")
  button(
    v-for="name in designs" :key="name" type="button"
    :aria-label="$t('design.' + name)" :title="$t('design.' + name)"
    :aria-pressed="design === name" @click="$emit('select-design', name)"
  )
    span.swatch(:class="name" aria-hidden="true")
      i.fas.fa-check(v-if="design === name")
    span.design-name {{ $t('design.' + name) }}
</template>
