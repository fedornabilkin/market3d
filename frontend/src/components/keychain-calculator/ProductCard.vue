<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { exampleRoute } from '@/components/example/demoModels';
import { calculatorExample } from '@/features/keychain-calculator/presets';
import DiscountProgress from './DiscountProgress.vue';
import KeychainPreview3D from './KeychainPreview3D.vue';
import { formatDiscount, formatMoney } from '@/features/keychain-calculator/money';
import type {
  ActiveProductPricing,
  CalculatedLine,
} from '@/features/keychain-calculator/types';

const props = defineProps<{
  pricing: ActiveProductPricing;
  quantity: number;
  line?: CalculatedLine;
  maxQuantity: number;
  currency: string;
  paused: boolean;
  index: number;
  holidayDiscount?: number;
}>();

const emit = defineEmits<{
  updateQuantity: [quantity: number];
}>();

const { locale, t } = useI18n();
const numberLocale = computed(() => locale.value === 'ru' ? 'ru-RU' : 'en-US');
const selected = computed(() => props.quantity > 0);
const currentPrice = computed(() => formatMoney(
  props.line
    ? Math.round(props.line.totalKopecks / props.line.quantity)
    : Math.round(props.pricing.unitPriceKopecks * (10000 - (props.holidayDiscount ?? 0)) / 10000),
  numberLocale.value,
  props.currency,
));
const basePrice = computed(() => formatMoney(
  props.pricing.product.basePriceKopecks,
  numberLocale.value,
  props.currency,
));
const lineTotal = computed(() => formatMoney(
  props.line?.totalKopecks ?? 0,
  numberLocale.value,
  props.currency,
));
const discountPoints = computed(() => props.pricing.discountTiers.map((tier) => ({
  threshold: tier.minQuantity,
  discountLabel: formatDiscount(tier.discountBps, numberLocale.value),
  thresholdLabel: t('keychainCalculator.quantityThreshold', { count: tier.minQuantity }),
})));
const appliedDiscountText = computed(() => (
  props.line && props.line.appliedDiscountBps > 0
    ? t('keychainCalculator.discountApplied', {
      discount: formatDiscount(props.line.appliedDiscountBps, numberLocale.value),
    })
    : ''
));
const nextDiscountText = computed(() => (
  props.line?.nextQuantityTier
    ? t('keychainCalculator.nextQuantityDiscount', {
      count: props.line.nextQuantityTier.missingQuantity,
      discount: formatDiscount(props.line.nextQuantityTier.discountBps, numberLocale.value),
    })
    : t('keychainCalculator.maxQuantityDiscount')
));

const router = useRouter();
const generatorRoute = computed(() => {
  const example = calculatorExample(props.pricing.product.slug);
  return example ? exampleRoute(example) : undefined;
});
const generatorLabel = computed(() => t('keychainCalculator.openGenerator', { name: t(props.pricing.product.nameKey) }));

// OrbitControls captures the pointer on the canvas. A rotation can still end in a native click.
let press: { x: number; y: number; id: number } | undefined;
let suppressClick = false;
function cancelPress() {
  press = undefined;
  suppressClick = true;
}

function startPress(event: PointerEvent) {
  if (!event.isPrimary) return cancelPress();
  suppressClick = false;
  press = { x: event.clientX, y: event.clientY, id: event.pointerId };
}

function trackPress(event: PointerEvent) {
  if (!press || press.id !== event.pointerId) return;
  if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) return cancelPress();
  if (event.type !== 'pointerup') return;
  press = undefined;
  // Some browsers omit the click on a tap immediately after a swipe.
  if (event.pointerType === 'touch' && generatorRoute.value) {
    suppressClick = true;
    void router.push(generatorRoute.value);
  }
}

function guardClick(event: MouseEvent) {
  if (suppressClick && event.detail !== 0) event.preventDefault();
}

function changeQuantity(value: number | undefined): void {
  emit('updateQuantity', value ?? 0);
}
</script>

<template lang="pug">
article.product-card(:class="{ 'product-card--selected': selected }" :data-product="pricing.product.slug")
  component.product-card__image(
    :is="generatorRoute ? RouterLink : 'div'" :to="generatorRoute"
    :aria-label="generatorRoute && generatorLabel" :title="generatorRoute && generatorLabel" draggable="false"
    @pointerdown.capture="startPress" @pointermove.capture="trackPress" @pointerup.capture="trackPress"
    @pointercancel="cancelPress" @contextmenu="cancelPress" @dragstart.prevent @click.capture="guardClick"
  )
    KeychainPreview3D(:slug="pricing.product.slug" :label="$t(pricing.product.nameKey)" :paused="paused" :index="index")
      img(v-if="pricing.product.image" :src="pricing.product.image" alt="" loading="lazy")
    i.fa.fa-arrow-right.product-card__open(v-if="generatorRoute" aria-hidden="true")
    span.product-card__chosen(v-if="selected" aria-hidden="true")
      i.fa.fa-check
  .product-card__body
    .product-card__heading
      h2 {{ $t(pricing.product.nameKey) }}
      .product-card__price
        del(v-if="currentPrice !== basePrice") {{ basePrice }}
        strong {{ currentPrice }}
        span {{ $t('keychainCalculator.perItem') }}
    p.product-card__description(v-if="pricing.product.descriptionKey") {{ $t(pricing.product.descriptionKey) }}
    .product-card__order-row
      el-input-number(
        :id="`quantity-${pricing.product.slug}`"
        :aria-label="$t('keychainCalculator.quantityFor', { name: $t(pricing.product.nameKey) })"
        :model-value="quantity" :min="0" :max="maxQuantity" :step="1"
        step-strictly
        @change="changeQuantity"
      )
      .product-card__line-total
        span(v-if="appliedDiscountText") {{ appliedDiscountText }}
        span(v-else) {{ $t('keychainCalculator.positionTotal') }}
        strong {{ lineTotal }}
    .product-card__progress(v-if="selected && line && discountPoints.length")
      p {{ nextDiscountText }}
      DiscountProgress(:current="quantity" :points="discountPoints")
</template>

<style scoped>
.product-card {
  --tone: #2187ff;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--line);
  padding: 8px;
  min-width: 0;
  transition: border-color .2s, transform .2s;
}
.product-card[data-product="address"] { --tone: #ff9426; }
.product-card[data-product="qr"] { --tone: #10c0ae; }
.product-card[data-product="child"] { --tone: #fe568e; }
.product-card[data-product="pet"] { --tone: #ff7617; }
.product-card[data-product="whistle"] { --tone: #7651ff; }
.product-card[data-product="callsign"] { --tone: #ad52f2; }
.product-card[data-product="windshield"] { --tone: #099cd4; }
.product-card[data-product="grz"] { --tone: #2764ed; }
.product-card:hover { border-color: color-mix(in srgb, var(--tone) 55%, var(--paper)); }
.product-card--selected { border-color: var(--accent); outline: 1px solid var(--accent); }
.product-card__image {
  position: relative;
  height: clamp(155px, 14vw, 198px);
  border-radius: max(4px, calc(var(--radius) - 7px));
  overflow: hidden;
  background:
    radial-gradient(color-mix(in srgb, var(--tone) 19%, transparent) 1px, transparent 1px) center / 16px 16px,
    linear-gradient(140deg, color-mix(in srgb, var(--tone) 7%, var(--paper)), color-mix(in srgb, var(--tone) 24%, var(--paper)));
}
.product-card__image:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.product-card__open {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  color: var(--accent);
  background: var(--paper);
  font-size: 12px;
  pointer-events: none;
}
.product-card__image img { max-width: 100%; max-height: 100%; object-fit: contain; }
.product-card__chosen {
  position: absolute;
  right: 10px;
  top: 10px;
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  border-radius: 50%;
  font-size: 11px;
  color: var(--on-accent);
  background: var(--accent);
  pointer-events: none;
}
.product-card__body { padding: 14px 8px 8px; }
.product-card__heading, .product-card__order-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.product-card__heading h2 { font: 800 17px/1.2 var(--headline); }
.product-card__price, .product-card__line-total {
  display: flex;
  align-items: baseline;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 2px 6px;
  color: var(--muted);
  font-size: 12px;
  text-align: right;
}
.product-card__price { flex-shrink: 0; max-width: 51%; }
.product-card__price strong, .product-card__line-total strong {
  color: var(--ink);
  font-size: 16px;
  font-weight: 800;
  white-space: nowrap;
}
.product-card__price del { text-decoration-thickness: 1.5px; }
.product-card__price del + strong, .product-card--selected .product-card__line-total strong { color: var(--accent); }
.product-card__description {
  margin: 6px 0 12px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.45;
  min-height: 2.9em;
}
.product-card__order-row { border-top: 1px solid var(--line); padding-top: 12px; }
.product-card__line-total { flex-direction: column; align-items: end; line-height: 1.25; }
.product-card__progress {
  margin-top: 12px;
  padding: 10px 12px;
  font-size: 12px;
  background: var(--soft);
  border-radius: var(--edge);
}
.product-card__progress p { margin: 0 0 8px; }
.product-card :deep(.el-input-number) {
  flex: 0 0 calc(var(--tap) * 2 + 54px);
  height: var(--tap);
  line-height: var(--tap);
  --el-input-text-color: var(--ink);
}
.product-card :deep(.el-input) { height: 100%; }
.product-card :deep(.el-input__wrapper) {
  background: var(--paper);
  padding-inline: var(--tap);
  border-radius: var(--edge);
  box-shadow: inset 0 0 0 1px var(--line);
}
.product-card :deep(.el-input__wrapper.is-focus) { box-shadow: inset 0 0 0 2px var(--accent); }
.product-card :deep(.el-input__inner) { color: var(--ink); font: 800 16px var(--type); }
.product-card :deep(:is(.el-input-number__decrease,.el-input-number__increase)) {
  top: 0;
  bottom: 0;
  border: none;
  border-radius: var(--edge);
  width: var(--tap);
  font-size: 16px;
  background: var(--tint);
  color: var(--accent);
}
.product-card :deep(.el-input-number__increase) { right: 0; background: var(--accent); color: var(--on-accent); }
.product-card :deep(.el-input-number__decrease) { left: 0; }
.product-card :deep(.is-disabled) { opacity: .58; }
@media (max-width: 767px) {
  .product-card__image { height: 150px; }
  .product-card__body { padding: 12px 5px 5px; }
  .product-card__heading h2 { font-size: 16px; }
  .product-card__description { min-height: 0; }
}
</style>
