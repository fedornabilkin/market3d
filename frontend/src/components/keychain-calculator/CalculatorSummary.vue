<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import DiscountProgress from './DiscountProgress.vue';
import { formatDiscount, formatMoney } from '@/features/keychain-calculator/money';
import type { CalculatorResult, OrderDiscountTier } from '@/features/keychain-calculator/types';

const props = defineProps<{
  result: CalculatorResult;
  currency: string;
  discountTiers: OrderDiscountTier[];
}>();

defineEmits<{
  reset: [];
  copySummary: [];
  copyLink: [];
  checkout: [];
}>();

const { locale, t } = useI18n();
const numberLocale = computed(() => locale.value === 'ru' ? 'ru-RU' : 'en-US');
const money = (value: number) => formatMoney(value, numberLocale.value, props.currency);
const nextOrderDiscountText = computed(() => (
  props.result.nextOrderTier
    ? t('keychainCalculator.nextOrderDiscount', {
      amount: money(props.result.nextOrderTier.missingSubtotalKopecks),
      discount: formatDiscount(props.result.nextOrderTier.discountBps, numberLocale.value),
    })
    : t('keychainCalculator.maxOrderDiscount')
));
const discountPoints = computed(() => props.discountTiers.map((tier) => ({
  threshold: tier.minSubtotalKopecks,
  discountLabel: formatDiscount(tier.discountBps, numberLocale.value),
  thresholdLabel: money(tier.minSubtotalKopecks),
})));
</script>

<template lang="pug">
section.calculator-summary(aria-labelledby="summary-title")
  .calculator-summary__row
    h2#summary-title {{ $t('keychainCalculator.summaryTitle') }}
    button.calculator-summary__reset(
      :disabled="!result.totalQuantity" @click="$emit('reset')"
      :aria-label="$t('keychainCalculator.reset')" :title="$t('keychainCalculator.reset')"
    )
      i.fa.fa-undo-alt(aria-hidden="true")
  .calculator-summary__row
    span {{ $t('keychainCalculator.totalQuantity') }}
    strong {{ result.totalQuantity }}
  .calculator-summary__row
    span {{ $t('keychainCalculator.subtotal') }}
    strong {{ money(result.subtotalKopecks) }}
  .calculator-summary__row.calculator-summary__discount
    span {{ $t('keychainCalculator.discount') }}
    strong {{ result.discountKopecks ? '−' : '' }}{{ money(result.discountKopecks) }}
  .calculator-summary__row.calculator-summary__total(aria-live="polite")
    span {{ $t('keychainCalculator.total') }}
    strong {{ money(result.totalKopecks) }}

  .calculator-summary__progress(v-if="discountPoints.length")
    p(v-if="result.totalQuantity") {{ nextOrderDiscountText }}
    p(v-else) {{ $t('keychainCalculator.orderTiers') }}
    DiscountProgress(:current="result.subtotalKopecks" :points="discountPoints")

  .calculator-summary__actions
    button.calculator-summary__checkout(:disabled="!result.totalQuantity" @click="$emit('checkout')")
      i.fab.fa-telegram(aria-hidden="true")
      | {{ $t('keychainCalculator.leaveRequest') }}
    button(:disabled="!result.totalQuantity" @click="$emit('copySummary')" :title="$t('keychainCalculator.copyCalculation')")
      i.far.fa-copy(aria-hidden="true")
      | {{ $t('keychainCalculator.copyCalculation') }}
    button(@click="$emit('copyLink')" :aria-label="$t('keychainCalculator.copyLink')" :title="$t('keychainCalculator.copyLink')")
      i.fa.fa-link(aria-hidden="true")
  p.calculator-summary__caption {{ $t('keychainCalculator.preliminaryNotice') }}
</template>

<style scoped>
.calculator-summary { padding: clamp(16px, 1.55vw, 22px); border: 1px solid var(--line); }
.calculator-summary h2 { font: 800 20px/1.2 var(--headline); }
.calculator-summary__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 10px;
  font-size: 14px;
}
.calculator-summary__row strong { color: inherit; font-weight: 800; }
.calculator-summary__discount { color: var(--accent); }
.calculator-summary__total {
  border-top: 1px dashed var(--line);
  padding-top: 12px;
  margin: 14px 0;
  font-size: 17px;
  font-weight: 750;
}
.calculator-summary__total strong { color: var(--accent); font-size: clamp(24px, 2.2vw, 32px); line-height: 1.2; }
.calculator-summary__progress {
  padding: 12px;
  border-radius: var(--edge);
  background: var(--soft);
  font-size: 13px;
  font-weight: 650;
}
.calculator-summary__progress p { margin: 0 0 8px; }
.calculator-summary__actions {
  display: grid;
  grid-template-columns: 1fr max(42px, var(--tap));
  gap: 8px;
  margin-top: 16px;
}
.calculator-summary button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: max(42px, var(--tap));
  padding: 0 8px;
  cursor: pointer;
  font: 750 13px var(--type);
  color: var(--accent);
  background: var(--tint);
  border: none;
  border-radius: var(--edge);
}
.calculator-summary .calculator-summary__reset { width: var(--tap); min-height: var(--tap); background: var(--soft); }
.calculator-summary .calculator-summary__checkout {
  grid-column: 1/-1;
  background: var(--accent);
  color: var(--on-accent);
  font-size: 15px;
}
.calculator-summary__checkout i { font-size: 18px; }
.calculator-summary button:disabled { opacity: .58; cursor: default; }
.calculator-summary button:enabled:hover { filter: brightness(.94); }
.calculator-summary__caption { font-size: 12px; color: var(--muted); line-height: 1.45; margin: 12px 0 0; }
</style>
