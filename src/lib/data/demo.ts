// Demo data: six months of shopping in four made-up stores of one neighborhood, so the charts,
// alerts and ranking have something to show before the first real scan (and in screenshots).
// Product descriptions are written like real receipts (most come from the fixtures); stores and
// prices are invented.
import type { Receipt, ReceiptItem, Store } from '../nfce/types';

const round2 = (n: number) => Math.round(n * 100) / 100;

const STORES: (Store & { factor: number })[] = [
  { name: 'MERCADO BOM PRECO', cnpj: '00000000000101', factor: 0.97 },
  { name: 'SUPER VILA NOVA', cnpj: '00000000000202', factor: 1.0 },
  { name: 'EMPORIO DA ESQUINA', cnpj: '00000000000303', factor: 1.12 },
  { name: 'MERCADINHO CENTRAL', cnpj: '00000000000404', factor: 1.05 },
].map((s, i) => ({
  ...s,
  street: ['RUA DAS FLORES', 'AV. SETE DE SETEMBRO', 'RUA XV DE NOVEMBRO', 'RUA MARECHAL DEODORO'][i],
  number: String(100 + i * 37),
  complement: '',
  neighborhood: 'CENTRO',
  city: 'CURITIBA',
  uf: 'PR',
}));

// [description, unit, base price, monthly inflation]
const CATALOG: [string, string, number, number][] = [
  ['LEITE INT PIRAC 1L', 'UN', 5.49, 0.01],
  ['CAFE 3 CORAC 500 GR', 'UN', 29.65, 0.035],
  ['ARROZ BURITI PARB.1KG', 'UN', 6.99, 0.0],
  ['FEIJAO CARIOCA BROTO LEGAL', 'UN', 7.95, 0.005],
  ['OLEO SOJA LIZA 900ML PET', 'UN', 7.39, 0.02],
  ['ACUCAR CRISTAL UNIAO CRIST', 'UN', 4.59, 0.0],
  ['PD PAO FRANCES', 'KG', 15.99, 0.005],
  ['BANANA NANICA', 'KG', 3.99, 0.01],
  ['CEBOLA', 'KG', 7.79, 0.03],
  ['TOMATE ITALIANO', 'KG', 8.99, 0.04],
  ['OVO BCO MANTIQUEIRA C30 GD', 'UN', 19.9, 0.01],
  ['QJ MUCARELA AURORA kg', 'KG', 59.9, 0.01],
  ['MANTEIGA BATAVO SSAL 200G TAB.', 'UN', 9.98, 0.015],
  ['DETERG LIQ YPE 500ML COCO', 'UN', 2.85, 0.0],
  ['PAP HIG F.T PERSONAL VIP 12', 'UN', 23.55, 0.005],
  ['REFRIG JAHUBA 2 LT', 'UN', 4.98, 0.0],
  ['CERVEJA IMPERIO 600ML DESC', 'UN', 10.95, 0.01],
  ['BISC RENATA 360G LEITE', 'UN', 4.29, 0.0],
  ['FILE FGO SEARA 1K BDJ', 'UN', 24.9, 0.01],
  ['SHAMPOO SEDA 300ML COLAGENO VITAMINA C', 'UN', 12.99, 0.0],
];

/** Small deterministic PRNG so the demo looks the same every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

export function demoReceipts(today = new Date()): Receipt[] {
  const rand = rng(42);
  const receipts: Receipt[] = [];
  let seq = 1;
  for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo--) {
    const month = new Date(today.getFullYear(), today.getMonth() - monthsAgo, 1);
    // three to four trips per month
    const trips = 3 + Math.floor(rand() * 2);
    for (let t = 0; t < trips; t++) {
      const day = Math.min(1 + Math.floor((t + rand() * 0.9) * (27 / trips)), monthsAgo === 0 ? Math.max(today.getDate() - 1, 1) : 28);
      const store = STORES[Math.floor(rand() * STORES.length)];
      const items: ReceiptItem[] = [];
      for (const [description, unit, base, inflation] of CATALOG) {
        if (rand() < 0.45) continue;
        const months = 5 - monthsAgo;
        // the café jump makes for a visible alert in the latest month
        const shock = description.startsWith('CAFE') && monthsAgo === 0 ? 1.12 : 1;
        const unitPrice = round2(base * (1 + inflation) ** months * store.factor * (0.98 + rand() * 0.04) * shock);
        const quantity = unit === 'KG' ? round2(0.3 + rand() * 1.2) : 1 + Math.floor(rand() * 2);
        items.push({ line: items.length + 1, description, code: String(1000 + items.length), quantity, unit, unitPrice, total: round2(unitPrice * quantity) });
      }
      const gross = round2(items.reduce((s, it) => s + it.total, 0));
      const issued = `${month.getFullYear()}-${pad(month.getMonth() + 1)}-${pad(day)}T${pad(9 + Math.floor(rand() * 10))}:${pad(Math.floor(rand() * 60))}:00-03:00`;
      receipts.push({
        chave: `DEMO${pad(seq++, 40)}`,
        uf: 'PR',
        number: seq,
        series: 1,
        issuedAt: issued,
        store: (({ factor: _f, ...s }) => s)(store),
        items,
        grossTotal: gross,
        discount: 0,
        total: gross,
        payments: [{ method: 'Cartão de Débito', amount: gross }],
      });
    }
  }
  return receipts;
}

export const isDemo = (r: Pick<Receipt, 'chave'>) => r.chave.startsWith('DEMO');
