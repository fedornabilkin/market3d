<script setup>
import DimensionField from './DimensionField.vue'

const props = defineProps(['options', 'unit'])
</script>

<template lang="pug">
.field
  label.label {{ $t("form.base.title") }}
.box.base-settings
  .columns.is-multiline
    .column
      //.field.is-horizontal
      //  .field-label.is-small
      //    label.label {{ $t("shape") }}
      //  .field-body
      //    .field
      //      .control.has-icons-left
      //        .select.is-small
      //          select(v-model='options.base.shape')
      //            option(value='rectangle') {{ $t("rectangle") }}
      //            option(value='roundedRectangle') {{ $t("roundedRectangle") }}
      //          span.icon.is-small.is-left
      //            i.fa.fa-shapes
      DimensionField(v-model="options.base.width" :label="$t('form.width')" :unit="unit")
      DimensionField(v-model="options.base.height" :label="$t('form.height')" :unit="unit")
      .field.is-horizontal.base-color
        .field-label.is-small
          label.label {{ $t('form.color') }}
        .field-body
          .field
            .control
              input.gen-color-input(:aria-label="$t('form.color')" type='color' :value='options.base.color || "#ffffff"' @input='options.base.color = $event.target.value')

    .column
      .field.is-horizontal
        .field-label.is-small
          label.label {{ $t('form.depth') }}
        .field-body
          .field.has-addons
            .control
              input.input.is-small(type='number' v-model.number='options.base.depth')
            p.control
              a.button.is-static.is-small {{ unit }}
      .field.is-horizontal(v-if="options.base.shape === 'roundedRectangle'")
        .field-label.is-small
          label.label {{ $t('form.base.cornerRadius') }}
        .field-body
          .field.has-addons
            .control
              input.input.is-small(type='number' v-model.number='options.base.cornerRadius')
            p.control
              a.button.is-static.is-small {{ unit }}

  .field.is-horizontal.gen-activation
    .field-label.is-small
      label.label {{ $t('form.base.active') }}
    .field-body
      .control
        label.checkbox
          input(type="checkbox" v-model="props.options.base.active")
          span.is-size-7
            i.fa.fa-cube &nbsp;
            | {{ $t('form.base.activeLabel') }}

</template>

<style scoped>

</style>
