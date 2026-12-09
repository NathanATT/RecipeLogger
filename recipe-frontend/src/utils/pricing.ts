import type { AppSettings } from '../types';

export const DEFAULT_PROFIT_MARGIN = 30;
export const DEFAULT_MISC_COST_PERCENT = 30;
export const MAX_PROFIT_MARGIN = 95;

/** Fills in pricing settings for records saved before they existed. */
export const withPricingDefaults = (settings: Partial<AppSettings> | undefined | null) => ({
  defaultProfitMargin: Number.isFinite(settings?.defaultProfitMargin)
    ? Number(settings!.defaultProfitMargin)
    : DEFAULT_PROFIT_MARGIN,
  miscCostPercent: Number.isFinite(settings?.miscCostPercent)
    ? Number(settings!.miscCostPercent)
    : DEFAULT_MISC_COST_PERCENT,
});

/** Misc cost (utilities, labour...) charged as a % of ingredient cost. Packaging is not included. */
export const miscCostFor = (ingredientCost: number, miscCostPercent: number) =>
  ingredientCost * (miscCostPercent / 100);

/**
 * Selling price that leaves `marginPercent` of the price as profit
 * (margin on selling price): price = cost / (1 - margin).
 */
export const sellingPriceFor = (cost: number, marginPercent: number) => {
  const margin = Math.min(Math.max(marginPercent, 0), MAX_PROFIT_MARGIN) / 100;
  return cost / (1 - margin);
};

export const formatMoney = (value: number) =>
  `$${(Number.isFinite(value) ? value : 0).toFixed(2).replace(/\B(?<!\.\d*)(?=(\d{3})+(?!\d))/g, ',')}`;
