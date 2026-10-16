// Shared extraction for the "DANFE NFC-e" consultation page. SP and PR both render the national
// XSLT layout (div#conteudo > .txtTopo, table#tabResult rows, div#totalNota, div#infos), but each
// state has its own markup quirks; those live in sp.ts / pr.ts as a DanfeDialect.
import { parse, type HTMLElement } from 'node-html-parser';

import type { UF } from './qr';
import type { Payment, Receipt, ReceiptItem, Store } from './types';

export class ReceiptError extends Error {
  constructor(
    public code: 'sefaz-error' | 'layout-changed',
    message: string,
  ) {
    super(message);
    this.name = 'ReceiptError';
  }
}

export interface DanfeDialect {
  uf: UF;
  /** CSS selector for the item description span */
  itemTitle: string;
  /** Returns the SEFAZ error message when the page is an error page instead of a receipt. */
  findError(html: string, root: HTMLElement): string | null;
}

/** "1.234,56" -> 1234.56. "NaN" and blanks -> 0. */
export function parseBRNumber(text: string | undefined): number {
  const clean = (text ?? '').replace(/[^\d,.-]/g, '');
  if (!clean) return 0;
  const n = Number(clean.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

const textOf = (el: HTMLElement | null) => (el ? squash(el.text) : '');

/** Text of an element minus its <strong> label ("Qtde.:", "UN: "...). */
function valueAfterLabel(el: HTMLElement | null): string {
  if (!el) return '';
  const label = el.querySelector('strong');
  return squash(el.text.replace(label?.text ?? '', ''));
}

function parseStore(root: HTMLElement): Store {
  const header = root.querySelector('#conteudo .txtCenter');
  const name = textOf(header?.querySelector('.txtTopo') ?? null);
  const lines = header?.querySelectorAll('.text') ?? [];
  const cnpj = (lines[0]?.text ?? '').replace(/\D/g, '');
  // Address is "street, number, complement, neighborhood, city, UF"; read it from the end because
  // the street itself may contain commas.
  const parts = (lines[1]?.text ?? '').split(',').map(squash);
  const at = (fromEnd: number) => parts[parts.length - fromEnd] ?? '';
  return {
    name,
    cnpj,
    street: parts.slice(0, Math.max(parts.length - 5, 1)).join(', '),
    number: parts.length >= 6 ? at(5) : '',
    complement: parts.length >= 6 ? at(4) : '',
    neighborhood: at(3),
    city: at(2),
    uf: at(1).toUpperCase(),
  };
}

function parseItems(root: HTMLElement, dialect: DanfeDialect): ReceiptItem[] {
  return root.querySelectorAll('#tabResult tr').map((tr, i) => {
    const cells = tr.querySelectorAll('td');
    return {
      line: i + 1,
      description: textOf(tr.querySelector(dialect.itemTitle)),
      code: textOf(tr.querySelector('.RCod')).replace(/^\(\s*Código:\s*/i, '').replace(/\s*\)$/, ''),
      quantity: parseBRNumber(valueAfterLabel(tr.querySelector('.Rqtd'))),
      unit: valueAfterLabel(tr.querySelector('.RUN')).toUpperCase(),
      unitPrice: parseBRNumber(valueAfterLabel(tr.querySelector('.RvlUnit'))),
      total: parseBRNumber(textOf(cells[cells.length - 1]?.querySelector('.valor') ?? null)),
    };
  });
}

function parseTotals(root: HTMLElement) {
  const totals: Record<string, number> = {};
  const payments: Payment[] = [];
  let inPayments = false;
  for (const row of root.querySelectorAll('#totalNota > div')) {
    const label = textOf(row.querySelector('label'));
    const value = textOf(row.querySelector('.totalNumb'));
    if (row.id === 'linhaForma') {
      inPayments = true;
      continue;
    }
    if (/^Troco/i.test(label) || /Tributos/i.test(label)) {
      inPayments = false;
      continue;
    }
    if (inPayments) payments.push({ method: label, amount: parseBRNumber(value) });
    else totals[label.toLowerCase()] = parseBRNumber(value);
  }
  const pick = (prefix: string) => Object.entries(totals).find(([k]) => k.startsWith(prefix))?.[1];
  return {
    total: pick('valor a pagar') ?? 0,
    gross: pick('valor total'),
    discount: pick('descontos') ?? 0,
    payments,
  };
}

/** "Emissão: 11/04/2026 14:41:02" -> "2026-04-11T14:41:02-03:00" */
function parseIssuedAt(infoText: string): string {
  const m = infoText.match(/Emissão:\s*(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})/);
  if (!m) return '';
  const [, d, mo, y, h, mi, s] = m;
  return `${y}-${mo}-${d}T${h}:${mi}:${s}-03:00`;
}

export function parseDanfe(html: string, dialect: DanfeDialect): Receipt {
  const root = parse(html);
  const error = dialect.findError(html, root);
  if (error) throw new ReceiptError('sefaz-error', `A SEFAZ-${dialect.uf} respondeu: ${error}`);
  if (!root.querySelector('#tabResult')) {
    throw new ReceiptError('layout-changed', `Não reconhecemos a página da SEFAZ-${dialect.uf}. O layout pode ter mudado.`);
  }

  const items = parseItems(root, dialect);
  const { total, gross, discount, payments } = parseTotals(root);
  const info = squash(root.querySelector('#infos')?.text ?? '');
  const chave = (root.querySelector('.chave')?.text ?? '').replace(/\D/g, '');

  const receipt: Receipt = {
    chave,
    uf: dialect.uf,
    number: Number(info.match(/Número:\s*(\d+)/)?.[1] ?? 0),
    series: Number(info.match(/Série:\s*(\d+)/)?.[1] ?? 0),
    issuedAt: parseIssuedAt(info),
    store: parseStore(root),
    items,
    grossTotal: gross ?? round2(items.reduce((s, it) => s + it.total, 0)),
    discount,
    total,
    payments,
  };
  if (!receipt.chave || !receipt.issuedAt || items.length === 0 || items.some((it) => !it.description)) {
    throw new ReceiptError('layout-changed', `Não conseguimos ler todos os dados da nota (SEFAZ-${dialect.uf}).`);
  }
  return receipt;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
