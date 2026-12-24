<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { formatDiscount } from '@/features/keychain-calculator/money';
import type { KeychainPromotion } from '@/features/keychain-calculator/types';

const props = defineProps<{
  promotion: KeychainPromotion;
  now: number;
}>();

const { locale } = useI18n();
const discount = computed(() => formatDiscount(props.promotion.holidayDiscountBps ?? 0,
  locale.value === 'ru' ? 'ru-RU' : 'en-US'));
const remaining = computed(() => {
  const seconds = Math.max(0, Math.ceil((Date.parse(props.promotion.endsAt) - props.now) / 1000));
  return {
    days: Math.floor(seconds / 86400),
    hours: Math.floor(seconds % 86400 / 3600),
    minutes: Math.floor(seconds % 3600 / 60),
    seconds: seconds % 60,
  };
});
</script>

<template lang="pug">
.promotion-banner
  .promotion-banner__content
    .promotion-banner__eyebrow
      i.fa.fa-gift(aria-hidden="true")
      span {{ $t('keychainCalculator.promotionEyebrow') }}
      strong(v-if="promotion.holidayDiscountBps") −{{ discount }}
    h2.promotion-banner__title {{ $t(promotion.titleKey) }}
    p.promotion-banner__description(v-if="promotion.holidayDiscountBps") {{ $t('keychainCalculator.holidayInfo') }}
    p.promotion-banner__description(v-else-if="promotion.descriptionKey") {{ $t(promotion.descriptionKey) }}
  .promotion-banner__timer(role="timer" :aria-label="$t('keychainCalculator.countdownLabel')")
    .promotion-banner__time
      strong {{ remaining.days }}
      span {{ $t('keychainCalculator.time.days') }}
    .promotion-banner__time
      strong {{ String(remaining.hours).padStart(2, '0') }}
      span {{ $t('keychainCalculator.time.hours') }}
    .promotion-banner__time
      strong {{ String(remaining.minutes).padStart(2, '0') }}
      span {{ $t('keychainCalculator.time.minutes') }}
    .promotion-banner__time
      strong {{ String(remaining.seconds).padStart(2, '0') }}
      span {{ $t('keychainCalculator.time.seconds') }}
</template>

<style scoped>
.promotion-banner {
  padding: var(--space);
  background: linear-gradient(125deg, var(--accent), color-mix(in srgb, var(--accent) 80%, var(--aura)));
  color: var(--on-accent);
  border-radius: var(--radius);
  box-shadow: var(--lift);
}
.promotion-banner__eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
}
.promotion-banner__eyebrow strong {
  margin-left: auto;
  background: var(--on-accent);
  color: var(--accent);
  border-radius: var(--edge);
  font-weight: 850;
  font-size: 16px;
  padding: 3px 10px;
}
.promotion-banner__title { font: 800 20px/1.25 var(--headline); margin: 6px 0 4px; }
.promotion-banner__description { margin: 0; font-size: 13px; line-height: 1.4; }
.promotion-banner__timer {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  margin-top: 12px;
}
.promotion-banner__time {
  border-radius: var(--edge);
  background: color-mix(in srgb, var(--on-accent) 14%, transparent);
  padding: 6px 2px;
  text-align: center;
  font-size: 11px;
}
.promotion-banner__time strong { font-size: 15px; color: inherit; margin-right: 4px; }
</style>
