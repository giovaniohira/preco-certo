import { describe, expect, it } from 'vitest';

import { observationsFrom, priceAlerts, rankStores, spendingByMonth } from '@/lib/analytics';
import { demoReceipts, isDemo } from '@/lib/data/demo';
import { normalizeProduct } from '@/lib/normalize';

describe('demo data', () => {
  const today = new Date(2026, 9, 16);
  const receipts = demoReceipts(today);

  it('covers six months, is deterministic and marked as demo', () => {
    expect(spendingByMonth(receipts).map((m) => m.month)).toEqual(['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10']);
    expect(demoReceipts(today)).toEqual(receipts);
    expect(receipts.every(isDemo)).toBe(true);
    expect(receipts.every((r) => r.issuedAt < '2026-10-16')).toBe(true);
  });

  it('only uses products the normalizer understands', () => {
    const items = receipts.flatMap((r) => r.items);
    expect(items.filter((it) => normalizeProduct(it.description, it.unit).category === 'Outros')).toEqual([]);
  });

  it('produces a café price alert and a store ranking', () => {
    const obs = observationsFrom(receipts);
    expect(priceAlerts(obs).map((a) => a.productKey)).toContain('cafe|3-coracoes|500g');
    const ranking = rankStores(obs, { city: 'Curitiba', neighborhood: 'Centro', now: today.getTime() });
    expect(ranking).toHaveLength(4);
    expect(ranking[0].storeName).toBe('MERCADO BOM PRECO');
    expect(ranking[3].storeName).toBe('EMPORIO DA ESQUINA');
  });
});
