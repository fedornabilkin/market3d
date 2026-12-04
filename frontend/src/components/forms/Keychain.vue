<script setup>
import OffsetField from '@/components/forms/OffsetField.vue'

const props = defineProps({
  options: Object,
  unit: String,
  placements: { type: Array, default: () => ['top', 'left', 'topLeft', 'topRight'] },
})
const directionKeys = {
  top: ['form.top'], left: ['form.left'],
  topLeft: ['form.top', 'form.left'], topRight: ['form.top', 'form.right'],
}
</script>

<template lang="pug">
.field.is-horizontal.form-bg-diff.form-bg--keychain
  .field-label.is-small
    label.label {{ $t('form.keychain.active') }}
  .field-body
    .control
      label.checkbox
        .field
          input(type='checkbox' v-model='props.options.keychain.active')
          span.is-size-7
            i.fa.fa-key &nbsp;
            | {{ $t('form.keychain.activeLabel') }}
.box.form-bg-diff.form-bg--keychain(v-if='props.options.keychain.active')
  .columns.is-multiline
    .column
      .field.is-horizontal
        .field-label.is-small
          label.label {{ $t('form.keychain.placement') }}
        .field-body
          .field
            .control
              .select.is-small
                select(v-model='props.options.keychain.placement')
                  option(v-for="placement in placements" :key="placement" :value="placement") {{ directionKeys[placement].map(key => $t(key)).join('-') }}
      .field.is-horizontal
        .field-label.is-small
          label.label {{ $t('form.keychain.height') }}
        .field-body
          .field.has-addons
            .control
              input.input.is-small(type='number' v-model.number='props.options.keychain.height')
            p.control
              a.button.is-static.is-small {{ unit }}
      .field.is-horizontal
        .field-label.is-small
          label.label {{ $t('form.keychain.mirror') }}
        .field-body
          .control
            label.checkbox
              .field
                input(type='checkbox' v-model='props.options.keychain.mirror')
                span.is-size-7 {{ $t('form.keychain.mirrorLabel') }}
      .field.is-horizontal
        .field-body
          .field
            .control
              input.gen-color-input(type='color' :value='props.options.keychain.color || "#ffffff"' @input='props.options.keychain.color = $event.target.value')

    .column
      .field.is-horizontal
        .field-label.is-small
          label.label {{ $t('form.keychain.holeDiameter') }}
        .field-body
          .field.has-addons
            .control
              input.input.is-small(type='number' v-model.number='props.options.keychain.holeDiameter')
            p.control
              a.button.is-static.is-small {{ unit }}
      .field.is-horizontal
        .field-label.is-small
          label.label {{ $t('form.keychain.borderWidth') }}
        .field-body
          .field.has-addons
            .control
              input.input.is-small(type='number' v-model.number='props.options.keychain.borderWidth')
            p.control
              a.button.is-static.is-small {{ unit }}

      .field.is-horizontal
        .field-body
          OffsetField(
            axis='x'
            :title="$t('form.icon.offsetX')"
            :modelValue='props.options.keychain.offsetX'
            @update:modelValue='props.options.keychain.offsetX = $event'
          )

      .field.is-horizontal
        .field-body
          OffsetField(
            axis='y'
            :title="$t('form.icon.offsetY')"
            :modelValue='props.options.keychain.offsetY'
            @update:modelValue='props.options.keychain.offsetY = $event'
          )
</template>

