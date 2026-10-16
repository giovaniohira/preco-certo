// Pure functions behind the three insight screens. Inputs are plain receipts / price
// observations so they work the same on device data and on aggregated Supabase rows.
import type { Receipt } from '../nfce/types';
import { normalizeProduct, type Category } from '../normalize';

const round2 = (n: number) => Math.round(n * 100) / 100;

export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** YYYY-MM of an ISO date in its own offset (receipts carry -03:00). */
export const monthOf = (iso: string) => iso.slice(0, 7);

// ---------------------------------------------------------------- spending

export interface MonthSpending {
  month: string;
  total: number;
  byCategory: Partial<Record<Category, number>>;
}

/**
 * Spending per month and category. Receipt-level discounts are spread over the items in
 * proportion to their value so that categories add up to what was actually paid.
 */
export function spendingByMonth(receipts: Receipt[]): MonthSpending[] {
  const months = new Map<string, MonthSpending>();
  for (const r of receipts) {
    const month = monthOf(r.issuedAt);
    const m = months.get(month) ?? { month, total: 0, byCategory: {} };
    const gross = r.items.reduce((s, it) => s + it.total, 0);
    const factor = gross > 0 ? r.total / gross : 1;
    for (const it of r.items) {
      const cat = normalizeProduct(it.description, it.unit).category;
      m.byCategory[cat] = round2((m.byCategory[cat] ?? 0) + it.total * factor);
    }
    m.total = round2(m.total + r.total);
    months.set(month, m);
  }
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
}

/** Categories of one month, biggest first. */
export function categoryBreakdown(month: MonthSpending): { category: Category; amount: number; share: number }[] {
  return (Object.entries(month.byCategory) as [Category, number][])
    .map(([category, amount]) => ({ category, amount, share: month.total ? amount / month.total : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

// ---------------------------------------------------------------- price observations

export interface PriceObservation {
  productKey: string;
  productName: string;
  storeCnpj: string;
  storeName: string;
  neighborhood: string;
  city: string;
  /** ISO date */
  date: string;
  unitPrice: number;
}

export function observationsFrom(receipts: Receipt[]): PriceObservation[] {
  return receipts.flatMap((r) =>
    r.items
      .filter((it) => it.unitPrice > 0)
      .map((it) => {
        const p = normalizeProduct(it.description, it.unit);
        return {
          productKey: p.key,
          productName: p.name,
          storeCnpj: r.store.cnpj,
          storeName: r.store.name,
          neighborhood: r.store.neighborhood,
          city: r.store.city,
          date: r.issuedAt,
          unitPrice: it.unitPrice,
        };
      }),
  );
}

// ---------------------------------------------------------------- price alerts

export interface PriceAlert {
  productKey: string;
  productName: string;
  /** reference: median of earlier purchases in the window */
  before: number;
  now: number;
  /** 0.12 = +12% */
  change: number;
  storeName: string;
  date: string;
  /** how many earlier purchases the reference is based on */
  samples: number;
}

/**
 * A product's latest price compared with the median of what the user paid before
 * (within `lookbackDays`). Products bought only once can't alert.
 */
export function priceAlerts(
  observations: PriceObservation[],
  { threshold = 0.1, lookbackDays = 180 }: { threshold?: number; lookbackDays?: number } = {},
): PriceAlert[] {
  const byProduct = new Map<string, PriceObservation[]>();
  for (const o of observations) {
    // products with no size and no weight ("LEITE BAT.INT.") still compare fine within one key
    byProduct.set(o.productKey, [...(byProduct.get(o.productKey) ?? []), o]);
  }
  const alerts: PriceAlert[] = [];
  for (const [key, list] of byProduct) {
    const sorted = [...list].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    const latest = sorted[sorted.length - 1];
    const since = Date.parse(latest.date) - lookbackDays * 86_400_000;
    // purchases on the same receipt/day as the latest one are not "before"
    const earlier = sorted.filter((o) => Date.parse(o.date) >= since && o.date.slice(0, 10) < latest.date.slice(0, 10));
    if (earlier.length === 0) continue;
    const before = median(earlier.map((o) => o.unitPrice));
    const change = (latest.unitPrice - before) / before;
    if (change >= threshold) {
      alerts.push({
        productKey: key,
        productName: latest.productName,
        before: round2(before),
        now: latest.unitPrice,
        change: Math.round(change * 1000) / 1000,
        storeName: latest.storeName,
        date: latest.date,
        samples: earlier.length,
      });
    }
  }
  return alerts.sort((a, b) => b.change - a.change);
}

// ---------------------------------------------------------------- store ranking

export interface StoreRank {
  storeCnpj: string;
  storeName: string;
  neighborhood: string;
  /** average of (store price / cheapest-store-median) over shared products; 1.00 = always cheapest */
  index: number;
  /** products compared */
  products: number;
  /** cheapest store for this many of them */
  wins: number;
}

/**
 * Ranks stores by how expensive they are relative to each other, on the products they have in
 * common. For every product sold by at least two stores we take each store's median price in the
 * window and divide it by the lowest of those medians. A store's index is the mean of its ratios.
 */
export function rankStores(
  observations: PriceObservation[],
  { city, neighborhood, sinceDays = 90, minProducts = 2, now = Date.now() }:
    { city?: string; neighborhood?: string; sinceDays?: number; minProducts?: number; now?: number } = {},
): StoreRank[] {
  const same = (a?: string, b?: string) => !a || (b ?? '').localeCompare(a, 'pt-BR', { sensitivity: 'base' }) === 0;
  const since = now - sinceDays * 86_400_000;
  const scoped = observations.filter((o) => same(city, o.city) && same(neighborhood, o.neighborhood) && Date.parse(o.date) >= since);

  // product -> store -> prices
  const grid = new Map<string, Map<string, number[]>>();
  const stores = new Map<string, { name: string; neighborhood: string }>();
  for (const o of scoped) {
    stores.set(o.storeCnpj, { name: o.storeName, neighborhood: o.neighborhood });
    const row = grid.get(o.productKey) ?? new Map<string, number[]>();
    row.set(o.storeCnpj, [...(row.get(o.storeCnpj) ?? []), o.unitPrice]);
    grid.set(o.productKey, row);
  }

  const ratios = new Map<string, number[]>();
  const wins = new Map<string, number>();
  for (const row of grid.values()) {
    if (row.size < 2) continue;
    const medians = [...row].map(([cnpj, prices]) => [cnpj, median(prices)] as const);
    const cheapest = Math.min(...medians.map(([, m]) => m));
    for (const [cnpj, m] of medians) {
      ratios.set(cnpj, [...(ratios.get(cnpj) ?? []), m / cheapest]);
      if (m === cheapest) wins.set(cnpj, (wins.get(cnpj) ?? 0) + 1);
    }
  }

  return [...ratios]
    .filter(([, r]) => r.length >= minProducts)
    .map(([cnpj, r]) => ({
      storeCnpj: cnpj,
      storeName: stores.get(cnpj)!.name,
      neighborhood: stores.get(cnpj)!.neighborhood,
      index: Math.round((r.reduce((s, x) => s + x, 0) / r.length) * 1000) / 1000,
      products: r.length,
      wins: wins.get(cnpj) ?? 0,
    }))
    .sort((a, b) => a.index - b.index || b.products - a.products);
}
