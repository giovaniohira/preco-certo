import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { parseReceiptHtml, type UF } from '@/lib/nfce';
import { clean, formatSize, normalizeProduct, pricePerBaseUnit, slug } from '@/lib/normalize';

describe('normalizeProduct', () => {
  it('expands the classic "LEITE INT PIRAC 1L"', () => {
    expect(normalizeProduct('LEITE INT PIRAC 1L')).toEqual({
      key: 'leite-integral|piracanjuba|1000ml',
      name: 'Leite integral Piracanjuba 1L',
      base: 'Leite integral',
      brand: 'Piracanjuba',
      size: { amount: 1000, unit: 'ml' },
      byWeight: false,
      category: 'Laticínios',
      variant: [],
    });
  });

  it('gives the same key to the same product written differently by different stores', () => {
    const same = (a: string, b: string) => expect(normalizeProduct(a).key).toBe(normalizeProduct(b).key);
    same('LEITE PARMALAT INTEG.1L UHT', 'LEITE INT PARMALAT 1 LT');
    same('CAFE 3 CORAC 500 GR', 'CAFE 3 CORACOES 500G');
    same('DETERG LIQUID YPE 500ML PL', 'DETERG.YPE LIMAO 500ML');
    same('FILE FGO SEARA 1K BDJ', 'FILEZINHO FGO SEARA 1K BDJ');
    same('LIMP M.USO VEJA 750ML ORIG', 'LIMPADOR MULTIUSO VEJA ORIGINAL 750 ML');
  });

  it('keeps different sizes and brands apart', () => {
    expect(normalizeProduct('CAFE 3 CORACOES 250GR').key).not.toBe(normalizeProduct('CAFE 3 CORACOES 500G').key);
    expect(normalizeProduct('LEITE INT PIRAC 1L').key).not.toBe(normalizeProduct('LEITE INT ITALAC 1L').key);
    expect(normalizeProduct('LEITE COND ITALAC 395G').key).toBe('leite-condensado|italac|395g');
  });

  it('finds the type when the brand sits in the middle', () => {
    expect(normalizeProduct('LEITE BAT.INT.')).toMatchObject({ base: 'Leite integral', brand: 'Batavo', size: null });
  });

  it('understands brands that are the product ("NUTELLA", "TRAKINAS")', () => {
    expect(normalizeProduct('NUTELLA 140GR')).toMatchObject({ base: 'Creme de avelã', brand: 'Nutella', size: { amount: 140, unit: 'g' } });
    expect(normalizeProduct('TRAKINAS CHOCOLATE 126 G')).toMatchObject({ base: 'Biscoito', brand: 'Trakinas', variant: ['chocolate'] });
  });

  it('prefers instant noodles over generic pasta', () => {
    expect(normalizeProduct('MAC NISSIN LAMEN MIOJO 80GR LEGUMES')).toMatchObject({
      base: 'Macarrão instantâneo',
      brand: 'Nissin',
      category: 'Mercearia',
    });
  });

  it('reads sizes: decimals, kg, "LT", "1K" and unit counts', () => {
    expect(normalizeProduct('BATATA CONG MCCAIN 1,05kg').size).toEqual({ amount: 1050, unit: 'g' });
    expect(normalizeProduct('REFRIG JAHUBA 2 LT').size).toEqual({ amount: 2000, unit: 'ml' });
    expect(normalizeProduct('DROPS MENTOS STICK 37,5GR C/14UN TUTTI FRUT').size).toEqual({ amount: 37.5, unit: 'g' });
    expect(normalizeProduct('FILE FGO SEARA 1K BDJ').size).toEqual({ amount: 1000, unit: 'g' });
    expect(normalizeProduct('FILTRO MELITA 30 UN')).toMatchObject({ brand: 'Melitta', size: { amount: 30, unit: 'un' } });
    expect(normalizeProduct('OVO BCO MANTIQUEIRA C30 GD')).toMatchObject({ base: 'Ovos', size: { amount: 30, unit: 'un' } });
    // the "C/ 06 UNIDADES" is the content of the 540g pack, not 6 × 540g
    expect(normalizeProduct('DANETTE CHOCOLATE C/ 06 UNIDADES 540G').size).toEqual({ amount: 540, unit: 'g' });
    // "C4" is a 4-blade refill, not 4 litres
    expect(normalizeProduct('CARGA BARB GILLETTE C4 L+P').size).toBeNull();
  });

  it('marks produce sold by weight', () => {
    expect(normalizeProduct('BANANA NANICA', 'KG')).toMatchObject({ key: 'banana||kg', name: 'Banana nanica (kg)', byWeight: true, category: 'Hortifrúti' });
    expect(normalizeProduct('PD PAO FRANCES', 'KG')).toMatchObject({ base: 'Pão francês', category: 'Padaria' });
  });

  it('falls back to "Outros" with a readable name', () => {
    expect(normalizeProduct('XPTO MISTERIOSO 3UN')).toMatchObject({ base: 'Xpto', category: 'Outros', name: 'Xpto misterioso 3 un' });
  });

  it('categorizes every item of the real fixture receipts', () => {
    const items = (['sp', 'pr'] as const).flatMap((uf) =>
      readdirSync(`tests/fixtures/${uf}`)
        .filter((f) => !f.startsWith('erro'))
        .flatMap((f) => parseReceiptHtml(uf.toUpperCase() as UF, readFileSync(`tests/fixtures/${uf}/${f}`, 'utf8')).items),
    );
    expect(items.length).toBeGreaterThan(130);
    const uncategorized = items.filter((it) => normalizeProduct(it.description, it.unit).category === 'Outros');
    expect(uncategorized.map((it) => it.description)).toEqual([]);
  });
});

describe('helpers', () => {
  it('cleans accents, punctuation and glued sizes', () => {
    expect(clean('Pão Francês')).toBe('PAO FRANCES');
    expect(clean('LEITE PARMALAT INTEG.1L')).toBe('LEITE PARMALAT INTEG 1L');
    expect(clean('BATATA 1,05kg')).toBe('BATATA 1,05KG');
  });

  it('slugs', () => {
    expect(slug('Açúcar cristal')).toBe('acucar-cristal');
    expect(slug('3 Corações')).toBe('3-coracoes');
  });

  it('formats sizes the Brazilian way', () => {
    expect(formatSize({ amount: 1050, unit: 'g' })).toBe('1,05kg');
    expect(formatSize({ amount: 395, unit: 'g' })).toBe('395g');
    expect(formatSize({ amount: 1500, unit: 'ml' })).toBe('1,5L');
    expect(formatSize({ amount: 30, unit: 'un' })).toBe('30 un');
  });

  it('computes comparable price per kg / L / unit', () => {
    expect(pricePerBaseUnit(normalizeProduct('CAFE 3 CORAC 500 GR'), 29.65)).toEqual({ value: 59.3, per: 'kg' });
    expect(pricePerBaseUnit(normalizeProduct('REFRIG JAHUBA 2 LT'), 4.98)).toEqual({ value: 2.49, per: 'L' });
    expect(pricePerBaseUnit(normalizeProduct('BANANA NANICA', 'KG'), 3.99)).toEqual({ value: 3.99, per: 'kg' });
    expect(pricePerBaseUnit(normalizeProduct('OVO BCO MANTIQUEIRA C30 GD'), 19.9)?.value).toBeCloseTo(0.663, 3);
    expect(pricePerBaseUnit(normalizeProduct('LEITE BAT.INT.'), 5.19)).toBeNull();
  });
});
