// Parsers against real SEFAZ consultation pages (tests/fixtures/{sp,pr}). The pages were saved
// as served, minus the ASP.NET viewstate and the cashier's name; all receipts have an
// unidentified consumer.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { parsePR, parseSP, ReceiptError, round2, type Receipt } from '@/lib/nfce';

const fixture = (path: string) => readFileSync(`tests/fixtures/${path}`, 'utf8');
const sum = (r: Receipt) => round2(r.items.reduce((s, it) => s + it.total, 0));

describe('SEFAZ-SP', () => {
  it('parses a supermarket receipt with weighed produce', () => {
    const r = parseSP(fixture('sp/superbom-assis.html'));
    expect(r.chave).toBe('35260905741430000269651200000378191381243199');
    expect(r.uf).toBe('SP');
    expect(r.number).toBe(37819);
    expect(r.series).toBe(120);
    expect(r.issuedAt).toBe('2026-09-18T11:25:32-03:00');
    expect(r.store).toEqual({
      name: 'Supermercado Superbom de Assis Ltda',
      cnpj: '05741430000269',
      street: 'R PROFESSOR CHARLES FRAGA MOREIRA',
      number: '714',
      complement: '',
      neighborhood: 'JARDIM EUROPA',
      city: 'ASSIS',
      uf: 'SP',
    });
    expect(r.items).toHaveLength(17);
    expect(r.items[0]).toEqual({
      line: 1,
      description: 'CENOURA',
      code: '120455',
      quantity: 0.62,
      unit: 'KG',
      unitPrice: 6.39,
      total: 3.96,
    });
    expect(r.items[16]).toMatchObject({ description: 'PD PAO FRANCES', quantity: 0.572, unit: 'KG', total: 9.15 });
    expect(r.total).toBe(172.61);
    expect(r.discount).toBe(0);
    expect(sum(r)).toBe(172.61);
    expect(r.payments).toEqual([{ method: 'Cartão de Crédito', amount: 172.61 }]);
  });

  it('parses discounts and the complement field of the address', () => {
    const bariri = parseSP(fixture('sp/michelassi-bariri.html'));
    expect(bariri.grossTotal).toBe(155.4);
    expect(bariri.discount).toBe(4.97);
    expect(bariri.total).toBe(150.43);
    expect(sum(bariri)).toBe(bariri.grossTotal);
    expect(bariri.items.filter((it) => it.description === 'BEB LAC NESCAU 180ML')).toHaveLength(5);

    const cotia = parseSP(fixture('sp/kit-comunidade-cotia.html'));
    expect(cotia.store).toMatchObject({ number: '221', complement: 'LOTE 01', neighborhood: 'JARDIM NOMURA', city: 'COTIA' });
    expect(cotia.items[2]).toMatchObject({ description: 'DANETTE CHOCOLATE C/ 06 UNIDADES 540G', quantity: 2, unitPrice: 9.9, total: 19.8 });
  });

  it('parses a 71-item receipt paid with two cards', () => {
    const r = parseSP(fixture('sp/savegnago-sao-carlos.html'));
    expect(r.items).toHaveLength(71);
    expect(r.store.name).toBe('SAVEGNAGO SUPERMERCADOS LTDA');
    expect(r.store.neighborhood).toBe('PARQUE SANT MONICA');
    expect(r.grossTotal).toBe(890.8);
    expect(r.total).toBe(889.8);
    expect(sum(r)).toBe(890.8);
    expect(r.payments).toEqual([
      { method: 'Cartão de Crédito', amount: 143.8 },
      { method: 'Cartão de Débito', amount: 746 },
    ]);
    expect(r.items.find((it) => it.description === 'QJ MUCARELA AURORA kg')).toMatchObject({ quantity: 0.354, unit: 'KG', unitPrice: 71.41, total: 25.28 });
  });

  it('turns the SEFAZ error dialog into a ReceiptError', () => {
    expect(() => parseSP(fixture('sp/erro-hash-invalido.html'))).toThrowError(
      new ReceiptError('sefaz-error', 'A SEFAZ-SP respondeu: Hash QR Code inválido'),
    );
  });

  it('reports a layout change instead of returning garbage', () => {
    expect(() => parseSP('<html><body><div id="conteudo">nada</div></body></html>')).toThrowError(/layout pode ter mudado/);
  });
});

describe('SEFAZ-PR', () => {
  it('parses a Curitiba supermarket receipt (offline-emission QR)', () => {
    const r = parsePR(fixture('pr/festval-curitiba.html'));
    expect(r.chave).toBe('41240778116670001994650110000706859008861151');
    expect(r.uf).toBe('PR');
    expect(r.issuedAt).toBe('2024-07-19T17:36:40-03:00');
    expect(r.store).toMatchObject({ name: 'FESTVAL', cnpj: '78116670001994', street: 'AVENIDA COMENDADOR FRANCO', number: '4160', neighborhood: 'UBERABA', city: 'CURITIBA', uf: 'PR' });
    expect(r.items).toHaveLength(12);
    expect(r.items[4]).toEqual({ line: 5, description: 'LEITE BAT.INT.', code: '1490550', quantity: 1, unit: 'UN', unitPrice: 5.19, total: 5.19 });
    expect(r.grossTotal).toBe(207.35);
    expect(r.discount).toBe(15.98);
    expect(r.total).toBe(191.37);
    expect(r.payments).toEqual([{ method: 'Vale Alimentação', amount: 191.37 }]);
  });

  it('parses multi-quantity lines', () => {
    const r = parsePR(fixture('pr/jj-lider-corbelia.html'));
    expect(r.items).toHaveLength(6);
    expect(r.items[0]).toMatchObject({ description: 'MAC NISSIN LAMEN MIOJO 80GR LEGUMES', quantity: 7, unitPrice: 2.75, total: 19.25 });
    expect(r.total).toBe(104.96);
    expect(sum(r)).toBe(104.96);
    expect(r.store.city).toBe('CORBELIA');
  });

  it('keeps non-grocery receipts parseable', () => {
    const r = parsePR(fixture('pr/viella-bistro.html'));
    expect(r.items.map((it) => it.unit)).toContain('FR');
    expect(r.total).toBe(52.5);
    expect(r.store.city).toBe('Lapa');
  });

  it('turns the flash message into a ReceiptError', () => {
    expect(() => parsePR(fixture('pr/erro-qrcode-invalido.html'))).toThrowError(
      new ReceiptError('sefaz-error', 'A SEFAZ-PR respondeu: 100 - QR Code Inválido.'),
    );
  });

  it('rejects an SP page (wrong dialect) instead of returning empty names', () => {
    expect(() => parsePR(fixture('sp/michelassi-bariri.html'))).toThrowError(/Não conseguimos ler/);
  });
});
