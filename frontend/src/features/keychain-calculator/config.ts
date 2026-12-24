import rawConfig from '@/data/keychain-calculator.json';
import type {
  ActiveProductPricing,
  Holiday,
  KeychainCalculatorConfig,
  KeychainPromotion,
  ResolvedCalculatorConfig,
} from './types';
import { validateKeychainCalculatorConfig } from './validation';

export async function loadKeychainCalculatorConfig(): Promise<KeychainCalculatorConfig> {
  return validateKeychainCalculatorConfig(rawConfig);
}

export function findActivePromotion(
  promotions: KeychainPromotion[],
  now: Date = new Date(),
): KeychainPromotion | null {
  const nowTime = now.getTime();
  return promotions
    .filter((promotion) => (
      promotion.state === 'active'
      && Date.parse(promotion.startsAt) <= nowTime
      && nowTime < Date.parse(promotion.endsAt)
    ))
    .sort((left, right) => (
      right.priority - left.priority
      || Date.parse(right.startsAt) - Date.parse(left.startsAt)
      || left.code.localeCompare(right.code)
    ))[0] ?? null;
}

// Calendar dates include the last day. The promotion engine uses an exclusive
// end instant. Use Moscow midnight even if the visitor is in another time zone.
function holidayPromotions(holidays: Holiday[], now: Date): KeychainPromotion[] {
  const local = new Date(now.getTime() + 3 * 3600_000);
  const day = local.toISOString().slice(5, 10);
  return holidays.flatMap(({ code, from, through, discountBps }) => {
    const wraps = through < from;
    if (wraps ? day < from && day > through : day < from || day > through) return [];
    const year = local.getUTCFullYear() - Number(wraps && day <= through);
    const startsAt = `${year}-${from}T00:00:00+03:00`;
    const lastDay = `${year + Number(wraps)}-${through}T00:00:00+03:00`;
    return [{
      code, startsAt, endsAt: new Date(Date.parse(lastDay) + 86400_000).toISOString(),
      titleKey: `keychainCalculator.promotions.${code}`,
      state: 'active', priority: 0, discountMode: 'max', holidayDiscountBps: discountBps,
    }];
  });
}

export function resolveCalculatorConfig(
  config: KeychainCalculatorConfig,
  now: Date = new Date(),
): ResolvedCalculatorConfig {
  const activePromotion = findActivePromotion([
    ...config.promotions, ...holidayPromotions(config.holidays, now),
  ], now);
  const minimum = activePromotion?.holidayDiscountBps ?? 0;
  const products: ActiveProductPricing[] = config.products
    .filter((product) => product.state === 'active')
    .map((product) => {
      const override = activePromotion?.productOverrides?.[product.slug];
      return {
        product,
        unitPriceKopecks: override?.priceKopecks ?? product.basePriceKopecks,
        discountTiers: (override?.discountTiers ?? product.discountTiers)
          .filter(tier => tier.discountBps > minimum),
        hasPromotionalPrice: override?.priceKopecks !== undefined
          && override.priceKopecks !== product.basePriceKopecks,
      };
    });

  return {
    source: config,
    activePromotion,
    discountMode: activePromotion?.discountMode ?? config.discountMode,
    priorityScope: activePromotion?.priorityScope ?? config.priorityScope,
    maxDiscountBps: activePromotion?.maxDiscountBps ?? config.maxDiscountBps,
    orderDiscountTiers: (activePromotion?.orderDiscountTiers ?? config.orderDiscountTiers)
      .filter(tier => tier.discountBps > minimum),
    products,
  };
}
