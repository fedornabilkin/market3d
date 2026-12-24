<template lang="pug">
div(:class="{'modal': true, 'is-active': isActive}")
  div.modal-background
  div.modal-card
    header.modal-card-head
      p.modal-card-title {{ $t('e.modalTitle', { format: status.format }) }}
      button.delete(aria-label="close" @click="$emit('close')")
    section.modal-card-body
      p.is-size-4.mb-2
        span(v-if="status.busy") {{ $t('e.preparing') }}
        span(v-else) {{ $t('e.downloadStarted') }}
        progress.progress.is-small.is-primary(max="100" :value="status.busy ? undefined : 100")

      p.mb-2(v-if="status.format === '3MF'") {{ $t('e.orcaHint') }}
      .notification.is-warning.is-light.mt-3(v-if="warning" role="alert")
        p.has-text-weight-semibold Файл скачан с предупреждением
        p.is-size-6 {{ warning }}

      .my-2
        p Проект разрабатывает один человек на энтузиазме
        p Кнопка для передачи энтузиазмов
        PaymentMethodsButton
      .cross
      //.isd
        img(src="/monetisation/qr/yookassa-qr.png")
        //Yoomoney
        //YoomoneyWidget
      //.is-light
        a.button(href="/examples") {{ $t('e.exampleButton') }}
    footer.modal-card-foot
      button.button.mr-1(@click="$emit('close')") {{ $t('g.close') }}
      span {{ $t('e.thankYouSupport') }}
</template>

<script>

import Yoomoney from "@/components/monetisation/Yoomoney.vue";
import SbpMoney from "@/components/monetisation/SbpMoney.vue";
import YoomoneyWidget from "@/components/monetisation/YoomoneyWidget.vue";
import PaymentMethodsButton from "@/components/monetisation/PaymentMethodsButton.vue";

export default {
  name: 'ExportModal',
  components: {PaymentMethodsButton, YoomoneyWidget, SbpMoney, Yoomoney},
  props: {
    isActive: {
      type: Boolean,
      required: true,
    },
    status: { type: Object, required: true },
    warning: {
      type: String,
      default: '',
    },
  },
  emits: ['close'],
}
</script>
