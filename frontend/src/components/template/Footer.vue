<script setup>
import ShareButtons from './ShareButtons.vue';
import DesignPicker from './DesignPicker.vue';
import { discussionUrl } from './design';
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

    .design-controls
      DesignPicker(:design="design" @select-design="$emit('select-design', $event)")
      a.design-vote(:href="discussionUrl" target="_blank" rel="noopener noreferrer")
        i.fab.fa-telegram(aria-hidden="true")
        span {{ $t('design.vote') }}
    .footer-right
      a(href="/") vsqr.ru
      | &nbsp;&copy; {{ (new Date()).getFullYear() }}
</template>
