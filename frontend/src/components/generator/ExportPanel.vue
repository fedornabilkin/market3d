<template lang="pug">
.gen-export-panel
  .gen-export-title
    span.icon
      i.fa.fa-file-export
    span {{$t('e.title')}}
  .gen-export-actions
    .gen-export-group
      button.button.is-primary.is-small.gen-export-btn(:disabled="disabled" @click="$emit('exportSTL')" :title="$t('e.buttonStl')" :aria-label="$t('e.buttonStl')")
        span.icon
          i.fa.fa-cube
        span STL
      label.gen-export-option
        input.checkbox(type='checkbox' :checked='multiple' @change="$emit('update:multiple', $event.target.checked)")
        span {{ $t("e.multipleLabel") }}
      label.gen-export-option.is-hidden-mobile
        input.checkbox(type='checkbox' :checked='ascii' @change="$emit('update:ascii', $event.target.checked)")
        span ASCII

    .gen-export-group
      button.button.is-info.is-small.gen-export-btn(:disabled="disabled" @click="$emit('exportOBJ')" :title="$t('e.buttonObj')" :aria-label="$t('e.buttonObj')")
        span.icon
          i.fa.fa-cube
        span OBJ

      button.button.is-small.gen-export-btn.is-link(:disabled="disabled" @click="$emit('export3MF')")
        span.icon
          i.fa.fa-cubes
        span {{$t('e.button3mf')}}

      slot

    .gen-export-group.gen-png-row
      .gen-png
        button.button.is-small.gen-export-btn.is-warning(type="button" :disabled="disabled" @click="$emit('exportPNG', pngSize)" :aria-label="$t('e.pngDownload', {size: pngSize})")
          span.icon
            i.fa.fa-image(aria-hidden="true")
          span {{ $t('e.buttonPng') }}
        el-popover(
          ref="pngHelp" trigger="click" placement="top" strategy="fixed"
          :width="238" :hide-after="0" :content="$t('e.pngHint')"
        )
          template(#reference)
            button.gen-png-help(
              type="button" :aria-label="$t('e.pngHelp')"
              @keydown.esc="$refs.pngHelp.hide()" @blur="$refs.pngHelp.hide()"
            )
              i.fa.fa-info-circle(aria-hidden="true")

      .gen-png-sizes(role="group" :aria-label="$t('e.pngSize')")
        button(
          v-for="size in pngSizes" :key="size" type="button"
          :aria-pressed="size === pngSize" :title="$t('e.pngSize') + ' · ' + size + ' px'"
          @click="pngSize = size"
        )
          | {{ size }}
          span.gen-png-unit px
</template>

<script>
import { DEFAULT_PNG_SIZE, PNG_SIZES } from '@/v3d/pngSizes';

export default {
  name: 'ExportPanel',
  data: () => ({ pngSize: DEFAULT_PNG_SIZE, pngSizes: PNG_SIZES }),
  props: {
    disabled: Boolean,
    multiple: {
      type: Boolean,
      default: false,
    },
    ascii: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['exportSTL', 'exportOBJ', 'export3MF', 'exportPNG', 'update:multiple', 'update:ascii'],
}
</script>

<style scoped>
.gen-export-panel {
  margin-top: 1rem;
  padding: 1rem 1.25rem;
  border-radius: 10px;
  background: #f8f9fb;
  border: 1px solid rgba(0, 0, 0, 0.06);
}

.gen-export-title {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-weight: 600;
  font-size: 0.9rem;
  margin-bottom: 0.75rem;
  color: #363636;
}

.gen-export-actions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.gen-export-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.gen-export-btn,
:slotted(.gen-export-btn) {
  border-radius: 6px !important;
}

.gen-export-option {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.6rem;
  border-radius: 6px;
  background: #fff;
  border: 1px solid #dbdbdb;
  font-size: 0.8rem;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}

.gen-export-option:hover {
  background: #f0f0f0;
  border-color: #b5b5b5;
}
</style>
