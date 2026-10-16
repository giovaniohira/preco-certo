import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  categoryBreakdown,
  median,
  observationsFrom,
  priceAlerts,
  rankStores,
  spendingByMonth,
  type PriceObservation,
} from '@/lib/analytics';
import { parsePR, parseSP } from '@/lib/nfce';

const sp = (f: string) => parseSP(readFileSync(`tests/fixtures/sp/${f}`, 'utf8'));
const pr = (f: string) => parsePR(readFileSync(`tests/fixtures/pr/${f}`, 'utf8'));

describe('spendingByMonth', () => {
  it('groups real receipts by month and category, spreading discounts', () => {
    const months = spendingByMonth([sp('superbom-assis.html'), sp('savegnago-sao-carlos.html'), sp('michelassi-bariri.html')]);
    expect(months.map((m) => m.month)).toEqual(['2026-04', '2026-09']);
    expect(months[1].total).toBe(round(172.61 + 889.8));
    const april = months[0];
    expect(april.total).toBe(150.43);
    // categories add up to what was paid (after the R$ 4,97 discount), give or take rounding
    const sum = Object.values(april.byCategory).reduce((s, v) => s + v, 0);
    expect(sum).toBeCloseTo(150.43, 1);
    expect(categoryBreakdown(months[1])[0].category).toBe('Mercearia');
  });
});

describe('priceAlerts', () => {
  const obs = (productKey: string, date: string, unitPrice: number, storeName = 'Mercado A'): PriceObservation => ({
    productKey, productName: productKey, storeCnpj: storeName, storeName, neighborhood: 'Centro', city: 'Curitiba', date, unitPrice,
  });

  it('flags a price that rose above the threshold versus the median of earlier purchases', () => {
    const alerts = priceAlerts([
      obs('cafe|3-coracoes|500g', '2026-06-01T10:00:00-03:00', 29.9),
      obs('cafe|3-coracoes|500g', '2026-07-01T10:00:00-03:00', 31.5),
      obs('cafe|3-coracoes|500g', '2026-08-01T10:00:00-03:00', 30.5),
      obs('cafe|3-coracoes|500g', '2026-09-01T10:00:00-03:00', 36.9, 'Mercado B'),
      obs('leite-integral|piracanjuba|1000ml', '2026-08-01T10:00:00-03:00', 5.49),
      obs('leite-integral|piracanjuba|1000ml', '2026-09-01T10:00:00-03:00', 5.79), // +5.5%: below threshold
    ]);
    expect(alerts).toEqual([
      {
        productKey: 'cafe|3-coracoes|500g',
        productName: 'cafe|3-coracoes|500g',
        before: 30.5,
        now: 36.9,
        change: 0.21,
        storeName: 'Mercado B',
        date: '2026-09-01T10:00:00-03:00',
        samples: 3,
      },
    ]);
  });

  it('ignores single purchases, drops and purchases outside the lookback', () => {
    expect(priceAlerts([obs('a', '2026-09-01T10:00:00-03:00', 10)])).toEqual([]);
    expect(priceAlerts([obs('a', '2026-08-01T10:00:00-03:00', 10), obs('a', '2026-09-01T10:00:00-03:00', 8)])).toEqual([]);
    expect(priceAlerts([obs('a', '2025-01-01T10:00:00-03:00', 5), obs('a', '2026-09-01T10:00:00-03:00', 10)])).toEqual([]);
  });

  it('does not compare a product with itself on the same receipt', () => {
    // 5 x "BEB LAC NESCAU 180ML" on one Bariri receipt
    const alerts = priceAlerts(observationsFrom([sp('michelassi-bariri.html')]), { threshold: 0 });
    expect(alerts).toEqual([]);
  });
});

describe('rankStores', () => {
  const now = Date.parse('2026-10-01T00:00:00-03:00');
  const o = (store: string, productKey: string, unitPrice: number, neighborhood = 'Centro'): PriceObservation => ({
    productKey, productName: productKey, storeCnpj: store, storeName: `Mercado ${store}`, neighborhood, city: 'Curitiba',
    date: '2026-09-20T10:00:00-03:00', unitPrice,
  });

  it('ranks by average ratio to the cheapest store on shared products', () => {
    const ranking = rankStores(
      [
        o('A', 'leite', 5.0), o('B', 'leite', 5.5), o('C', 'leite', 6.0),
        o('A', 'cafe', 32.0), o('B', 'cafe', 30.0), o('C', 'cafe', 33.0),
        o('A', 'arroz', 25.0), o('B', 'arroz', 25.0),
        o('C', 'exclusivo', 1.0), // sold by one store only: not comparable
        o('D', 'leite', 4.0, 'Batel'), // other neighborhood
      ],
      { city: 'curitiba', neighborhood: 'centro', now },
    );
    expect(ranking.map((r) => [r.storeCnpj, r.index, r.products, r.wins])).toEqual([
      ['A', 1.022, 3, 2],
      ['B', 1.033, 3, 2],
      ['C', 1.15, 2, 0],
    ]);
  });

  it('needs a minimum overlap and recent prices', () => {
    expect(rankStores([o('A', 'leite', 5), o('B', 'leite', 6)], { now })).toEqual([]);
    expect(rankStores([o('A', 'leite', 5), o('B', 'leite', 6)], { now, minProducts: 1 })).toHaveLength(2);
    expect(rankStores([o('A', 'leite', 5), o('B', 'leite', 6)], { now: now + 200 * 86_400_000, minProducts: 1 })).toEqual([]);
  });
});

describe('observationsFrom', () => {
  it('turns real receipt lines into normalized price observations', () => {
    const obs = observationsFrom([pr('festval-curitiba.html')]);
    expect(obs).toHaveLength(12);
    expect(obs[4]).toMatchObject({ productKey: 'leite-integral|batavo|', storeName: 'FESTVAL', neighborhood: 'UBERABA', city: 'CURITIBA', unitPrice: 5.19 });
  });

  it('median', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
});

function round(n: number) {
  return Math.round(n * 100) / 100;
}
