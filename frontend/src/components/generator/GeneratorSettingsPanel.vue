<script setup>
defineProps({
  generateError: String,
  isGenerating: Boolean,
  progressGenerating: Number,
  generationSeconds: Number,
  teleportReady: Boolean,
});
defineEmits(['export', 'import']);
</script>

<template lang="pug">
.gen-settings-panel
  .gen-settings-header
    .gen-settings-header-title
      span.icon
        i.fa.fa-sliders-h
      span {{$t('form.optionsTitle')}}
    .gen-settings-header-actions
      button.gen-io-btn(
        type="button"
        @click="$emit('export')"
        :title="$t('form.exportSettings')"
        :aria-label="$t('form.exportSettings')"
      )
        i.fa.fa-download
      button.gen-io-btn(
        type="button"
        @click="$refs.importFileInput?.click()"
        :title="$t('form.importSettings')"
        :aria-label="$t('form.importSettings')"
      )
        i.fa.fa-upload
      input(ref="importFileInput" type="file" accept=".json" style="display: none" @change="$emit('import', $event)")
  .gen-settings-body
    slot

.gen-error(v-if="generateError" role="alert") {{generateError}}

Teleport(to="#gen-progress-target" v-if="teleportReady")
  .gen-progress-wrapper
    .gen-progress-bar
      .gen-progress-fill(:class="{ 'is-active': isGenerating }" :style="{width: progressGenerating + '%'}")
      .gen-progress-text {{ generationSeconds.toFixed(3) }} {{ $t('g.seconds') }}
</template>

<style scoped>
/* === Settings Panel === */
.gen-settings-panel {
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: #fff;
}

.gen-settings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem 0.5rem 1rem;
  font-weight: 600;
  font-size: 0.95rem;
  background: #f5f7fa;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
  color: #363636;
}

.gen-settings-header-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.gen-settings-header-actions {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex-shrink: 0;
}

.gen-settings-body {
  padding: 0.75rem;
  transition: border-color 0.3s ease;
  border: 2px solid transparent;
  border-top: 0;
  border-radius: 0 0 10px 10px;
}

/* === Error === */
.gen-error {
  margin-top: 0.75rem;
  padding: 0.65rem 1rem;
  border-radius: 8px;
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
  font-size: 0.875rem;
}

/* === Progress Bar === */
.gen-progress-wrapper {
  width: 100%;
}

.gen-progress-bar {
  position: relative;
  height: 22px;
  border-radius: 11px;
  background: rgba(229, 231, 235, 0.9);
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(4px);
}

.gen-progress-fill {
  position: absolute;
  inset: 0 auto 0 0;
  background-color: #16a34a;
  background-image: linear-gradient(
    45deg,
    rgba(255, 255, 255, 0.22) 25%,
    transparent 25%,
    transparent 50%,
    rgba(255, 255, 255, 0.22) 50%,
    rgba(255, 255, 255, 0.22) 75%,
    transparent 75%,
    transparent
  );
  background-size: 22px 22px;
  border-radius: 11px;
  transition: width 0.15s ease;
}

.gen-progress-fill.is-active {
  animation: gen-progress-stripes 0.8s linear infinite;
}

@keyframes gen-progress-stripes {
  0%   { background-position: 0 0; }
  100% { background-position: 22px 0; }
}

.gen-progress-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.78rem;
  font-weight: 600;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  pointer-events: none;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.6);
}

/* === Import/Export === */
.gen-io-btn {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: 6px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: #fff;
  color: #475569;
  font-size: 0.78rem;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.gen-io-btn:hover {
  background: #3273dc;
  border-color: #3273dc;
  color: #fff;
}

.gen-io-btn:focus {
  outline: none;
  box-shadow: 0 0 0 2px rgba(50, 115, 220, 0.25);
}
</style>
