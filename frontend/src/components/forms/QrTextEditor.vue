<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { bold, italic, strike, textSelection } from '@/features/qr/textFormatting'

const message = defineModel<string>({ required: true })
const editor = ref<HTMLTextAreaElement>()
const start = ref(0)
const end = ref(0)
const selection = computed(() => textSelection(message.value, start.value, end.value))
const tools = [
  { bit: bold, icon: 'fa-bold', label: 'form.text.boldLabel', marker: '**' },
  { bit: italic, icon: 'fa-italic', label: 'form.text.italicLabel', marker: '*' },
  { bit: strike, icon: 'fa-strikethrough', label: 'form.text.strikeLabel', marker: '~~' },
]

function readSelection() {
  const field = editor.value
  if (!field) return
  start.value = field.selectionStart
  end.value = field.selectionEnd
}

async function toggle(bit: number) {
  const field = editor.value
  if (!field) return
  readSelection()
  if (!selection.value.hasText) return
  const direction = field.selectionDirection
  const scroll = field.scrollTop
  const result = selection.value.toggle(bit)
  message.value = result.message
  await nextTick()
  field.focus({ preventScroll: true })
  field.setSelectionRange(result.start, result.end, direction)
  field.scrollTop = scroll
  readSelection()
}
</script>

<template lang="pug">
textarea.textarea.is-small(
  ref="editor" v-model="message" rows="3"
  :aria-label="$t('form.text.active')" :placeholder="$t('form.text.placeholder')"
  @select="readSelection" @selectionchange="readSelection" @input="readSelection"
  @click="readSelection" @keyup="readSelection" @focus="readSelection"
)
.qr-format
  .buttons.has-addons(role="group" :aria-label="$t('form.text.formatting')")
    button.button.is-small(
      v-for="tool in tools" :key="tool.bit" type="button"
      :aria-label="$t(tool.label)" :title="tool.marker + $t(tool.label) + tool.marker"
      :aria-pressed="Boolean(selection.active & tool.bit)"
      :class="{ 'is-selected': selection.active & tool.bit }"
      :disabled="!selection.hasText" @pointerdown.prevent @click="toggle(tool.bit)"
    )
      i.fa(:class="tool.icon" aria-hidden="true")
  span {{ $t('form.text.selectText') }}
</template>

<style scoped>
.qr-format {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--muted);
}
.qr-format span { flex: 1 1 95px; line-height: 1.35; }
.qr-format .button { width: var(--tap); }
.qr-format .button.is-selected i { color: var(--on-accent); }
.qr-format .button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
</style>
