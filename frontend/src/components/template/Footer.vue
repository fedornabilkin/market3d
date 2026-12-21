<script setup>
import ShareButtons from './ShareButtons.vue';
import { designs, discussionUrl } from './design';
import LanguageSelector from "@/components/template/LanguageSelector.vue";
import PaymentMethodsButton from "@/components/monetisation/PaymentMethodsButton.vue";

defineProps({ design: String });
defineEmits(['select-design']);
</script>

<template lang="pug">
footer.footer
  .container
    .columns.is-vcentered.is-multiline
      .column.is-narrow
        PaymentMethodsButton
      .column.is-narrow
        a.button.is-info(href="/examples") {{ $t('t.exampleButton') }}
      .column.is-narrow
        ShareButtons
      .column.is-narrow
        LanguageSelector

    .footer-bottom
      .design-controls
        .design-picker(role="group" :aria-label="$t('design.title')")
          span.picker-label
            i.fas.fa-palette(aria-hidden="true")
            | {{ $t('design.title') }}
          button(
            v-for="name in designs" :key="name" type="button"
            :aria-pressed="design === name" @click="$emit('select-design', name)"
          )
            span.swatch(:class="name" aria-hidden="true")
              i.fas.fa-check(v-if="design === name")
            | {{ $t('design.' + name) }}
        a.design-vote(:href="discussionUrl" target="_blank" rel="noopener noreferrer")
          i.fab.fa-telegram(aria-hidden="true")
          span {{ $t('design.vote') }}
          i.fas.fa-arrow-up(aria-hidden="true")
      .footer-right
        a(href="/") vsqr.ru
        | &nbsp;&copy; {{ (new Date()).getFullYear() }}
</template>
