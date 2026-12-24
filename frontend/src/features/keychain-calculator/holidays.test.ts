import { describe, expect, it } from 'vitest';
import rawConfig from '@/data/keychain-calculator.json';
import { resolveCalculatorConfig } from './config';
import { calculateKeychainOrder } from './pricing';
import { validateKeychainCalculatorConfig } from './validation';

const config = validateKeychainCalculatorConfig(rawConfig);
const resolve = (date: string | number) => resolveCalculatorConfig(config, new Date(date));

describe('annual holiday discounts', () => {
  it.each(config.holidays)('applies $code from midnight through the entire last day in Moscow', holiday => {
    for (const year of [2027, 2028, 2031]) {
      const start = Date.parse(`${year}-${holiday.from}T00:00:00+03:00`);
      const endYear = year + Number(holiday.from > holiday.through);
      const end = Date.parse(`${endYear}-${holiday.through}T23:59:59.999+03:00`) + 1;
      expect(resolve(start - 1).activePromotion).toBeNull();
      expect(resolve(start).activePromotion?.code).toBe(holiday.code);
      expect(resolve(end - 1).activePromotion?.code).toBe(holiday.code);
      expect(resolve(end - 1).activePromotion?.endsAt).toBe(new Date(end).toISOString());
      expect(resolve(end).activePromotion).toBeNull();
    }
  });

  it('gives every product the discount from one unit, without stacking or losing a better tier', () => {
    const holiday = resolve('2028-01-02T10:00:00Z');
    expect(calculateKeychainOrder([], holiday).orderDiscountBps).toBe(0);
    for (const { product } of holiday.products) {
      const order = calculateKeychainOrder([{ productSlug: product.slug, quantity: 1 }], holiday);
      expect(order.totalKopecks).toBe(product.basePriceKopecks * 0.9);
      expect(order.lines[0].nextQuantityTier).toBeNull();
      expect(order.nextOrderTier?.discountBps).toBe(1200);
    }
    const bulk = calculateKeychainOrder([{ productSlug: 'phone', quantity: 16 }], holiday);
    expect(bulk.totalKopecks).toBe(352000);
    expect(bulk.lines[0].appliedDiscountBps).toBe(1200);
    expect(bulk.nextOrderTier).toBeNull();
    expect(resolve('2028-01-09T00:00:00+03:00').products[0].discountTiers).toHaveLength(3);
  });

  it('keeps scheduled promotions with explicit higher priority intact', () => {
    const overlap = { ...config, holidays: [{ ...config.holidays[0], from: '07-01', through: '07-31' }] };
    const summer = resolveCalculatorConfig(overlap, new Date('2026-07-14T12:00:00Z'));
    expect(summer.activePromotion?.code).toBe('summer-2026');
    expect(summer.products[0].unitPriceKopecks).toBe(21000);
  });

  it.each([{ from: '02-30' }, { through: '4-7' }, { discountBps: 2500 }, { code: 'summer-2026' }])(
    'rejects invalid holiday configuration %o', changes => {
      const holidays = [{ ...rawConfig.holidays[0], ...changes }];
      expect(() => validateKeychainCalculatorConfig({ ...rawConfig, holidays })).toThrow(/holidays/);
    },
  );
});
