<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatMoney } from '@/features/keychain-calculator/money';
import { ElMessage } from 'element-plus';
import { useI18n } from 'vue-i18n';
import CalculatorSummary from '@/components/keychain-calculator/CalculatorSummary.vue';
import ProductCard from '@/components/keychain-calculator/ProductCard.vue';
import PromotionBanner from '@/components/keychain-calculator/PromotionBanner.vue';
import { useKeychainCalculator } from '@/composables/useKeychainCalculator';
import { useSeoHeadI18n } from '@/composables/useSeoHead';
import { buildCalculatorSummary } from '@/features/keychain-calculator/summary';

const { t, locale } = useI18n();
const calculator = useKeychainCalculator();
const paused = ref(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const motionLabel = computed(() => t(paused.value ? 'keychainCalculator.play' : 'keychainCalculator.pause'));
const summary = ref<HTMLElement | null>(null);
const total = computed(() => formatMoney(calculator.result.value?.totalKopecks ?? 0,
  locale.value === 'ru' ? 'ru-RU' : 'en-US', calculator.config.value?.currency));
const canonicalUrl = typeof window === 'undefined'
  ? 'https://vsqr.ru/calculator/keychains'
  : `${window.location.origin}/calculator/keychains`;

useSeoHeadI18n('seo.keychainCalculator', { url: canonicalUrl });

const linesBySlug = computed(() => new Map(
  calculator.result.value?.lines.map((line) => [line.productSlug, line]) ?? [],
));

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  if (!copied) throw new Error('Clipboard is unavailable');
}

function currentSummary(): string {
  if (!calculator.result.value || !calculator.resolvedConfig.value || !calculator.config.value) return '';
  return buildCalculatorSummary(calculator.result.value, calculator.resolvedConfig.value, {
    locale: locale.value === 'ru' ? 'ru-RU' : 'en-US',
    currency: calculator.config.value.currency,
    title: t('keychainCalculator.summaryShareTitle'),
    productName: (key) => t(key),
    labels: {
      subtotal: t('keychainCalculator.subtotal'),
      discount: t('keychainCalculator.discount'),
      total: t('keychainCalculator.total'),
      link: t('keychainCalculator.linkLabel'),
      preliminary: t('keychainCalculator.preliminaryNotice'),
    },
    url: calculator.shareUrl.value,
  });
}

async function copySummary(): Promise<void> {
  try {
    await copyText(currentSummary());
    ElMessage.success(t('keychainCalculator.calculationCopied'));
  } catch {
    ElMessage.error(t('keychainCalculator.copyError'));
  }
}

async function copyLink(): Promise<void> {
  try {
    await copyText(calculator.shareUrl.value);
    ElMessage.success(t('keychainCalculator.linkCopied'));
  } catch {
    ElMessage.error(t('keychainCalculator.copyError'));
  }
}

async function checkout(): Promise<void> {
  const checkoutConfig = calculator.config.value?.checkout;
  if (!checkoutConfig) return;
  if (checkoutConfig.copySummaryBeforeOpen) {
    try {
      await copyText(currentSummary());
      ElMessage.success(t('keychainCalculator.calculationCopiedBeforeRequest'));
    } catch {
      ElMessage.warning(t('keychainCalculator.copyBeforeRequestError'));
    }
  }
  const opened = window.open(checkoutConfig.url, '_blank', 'noopener,noreferrer');
  if (opened) opened.opener = null;
}
</script>

<template lang="pug">
main.keychain-calculator
  .keychain-calculator__inner
    el-skeleton(v-if="calculator.loading.value" :rows="8" animated)

    el-result(
      v-else-if="calculator.error.value"
      icon="error"
      :title="$t('keychainCalculator.unavailableTitle')"
      :sub-title="$t('keychainCalculator.unavailableDescription')"
    )

    template(v-else-if="calculator.config.value && calculator.resolvedConfig.value && calculator.result.value")
      header.calculator-heading
        div
          h1 {{ $t('keychainCalculator.title') }}
          p {{ $t('keychainCalculator.productsDescription') }}
        button.calculator-motion(type="button" :aria-label="motionLabel" :title="motionLabel" @click="paused = !paused")
          i.fa(:class="paused ? 'fa-play' : 'fa-pause'" aria-hidden="true")
          span 3D

      .keychain-calculator__layout
        PromotionBanner(
          v-if="calculator.resolvedConfig.value.activePromotion"
          :promotion="calculator.resolvedConfig.value.activePromotion"
          :now="calculator.now.value"
        )
        section.keychain-calculator__catalog(:aria-label="$t('keychainCalculator.productsTitle')")
          .keychain-calculator__grid
            ProductCard(
              v-for="(pricing, index) in calculator.resolvedConfig.value.products"
              :key="pricing.product.slug"
              :pricing="pricing" :paused="paused" :index="index"
              :holiday-discount="calculator.resolvedConfig.value.activePromotion?.holidayDiscountBps"
              :quantity="calculator.quantities.value[pricing.product.slug] || 0"
              :line="linesBySlug.get(pricing.product.slug)"
              :max-quantity="calculator.config.value.maxQuantityPerProduct"
              :currency="calculator.config.value.currency"
              @update-quantity="calculator.setQuantity(pricing.product.slug, $event)"
            )
          button.calculator-jump(
            v-if="calculator.result.value.totalQuantity" type="button"
            @click="summary?.scrollIntoView({ block: 'center' })"
          )
            i.fa.fa-shopping-bag(aria-hidden="true")
            span {{ $t('keychainCalculator.summaryTitle') }}
            strong {{ total }}
            i.fa.fa-arrow-down(aria-hidden="true")
        aside.keychain-calculator__sidebar(ref="summary")
          CalculatorSummary(
            :result="calculator.result.value"
            :currency="calculator.config.value.currency"
            :discount-tiers="calculator.resolvedConfig.value.orderDiscountTiers"
            @reset="calculator.reset"
            @copy-summary="copySummary"
            @copy-link="copyLink"
            @checkout="checkout"
          )
</template>

<style scoped>
.keychain-calculator {
  padding: 18px 20px 36px;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.calculator-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space);
  margin-bottom: 20px;
}
.calculator-heading h1 {
  margin: 0;
  font: 850 clamp(24px, 3vw, 36px)/1.15 var(--headline);
  letter-spacing: -.035em;
}
.calculator-heading p { color: var(--muted); font-size: 14px; margin: 6px 0 0; }
.calculator-motion,
.calculator-jump {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: var(--edge);
  border: 1px solid var(--line);
  padding: 0 14px;
  min-height: var(--tap);
  background: var(--paper);
  color: var(--accent);
  font: 750 14px var(--type);
  cursor: pointer;
}
.calculator-motion:hover { background: var(--tint); }
.calculator-jump { display: none; }
.keychain-calculator__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(315px, 26vw, 360px);
  grid-template-rows: auto 1fr;
  align-items: start;
  gap: var(--space) 20px;
}
.keychain-calculator__catalog { grid-column: 1; grid-row: 1/3; }
.keychain-calculator__layout > .promotion-banner,
.keychain-calculator__sidebar { grid-column: 2; }
.keychain-calculator__sidebar { position: sticky; top: 12px; }
.keychain-calculator__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space);
  align-items: start;
}
@media (max-width: 1080px) {
  .keychain-calculator { padding: 10px 12px 20px; }
  .keychain-calculator__layout { display: flex; flex-direction: column; align-items: stretch; }
  .keychain-calculator__sidebar { position: static; }
  .calculator-jump {
    display: flex;
    position: sticky;
    z-index: 3;
    bottom: max(8px, env(safe-area-inset-bottom));
    min-height: 48px;
    background: var(--accent);
    color: var(--on-accent);
    width: 100%;
    margin-top: 12px;
    box-shadow: var(--lift);
  }
  .calculator-jump strong { margin-left: auto; color: inherit; }
}
@media (max-width: 695px) {
  .keychain-calculator__grid { grid-template-columns: 1fr; }
  .calculator-heading { margin-bottom: 14px; align-items: start; }
  .calculator-heading p { font-size: 13px; }
  .calculator-motion { padding-inline: 10px; }
}
</style>
