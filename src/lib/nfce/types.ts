import type { UF } from './qr';

export interface Store {
  name: string;
  /** digits only */
  cnpj: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  uf: string;
}

export interface ReceiptItem {
  line: number;
  description: string;
  code: string;
  quantity: number;
  /** "UN", "KG", "PCT"... as printed */
  unit: string;
  unitPrice: number;
  total: number;
}

export interface Payment {
  method: string;
  amount: number;
}

export interface Receipt {
  chave: string;
  uf: UF;
  number: number;
  series: number;
  /** ISO 8601 with the Brasília offset, e.g. 2026-04-11T14:41:02-03:00 */
  issuedAt: string;
  store: Store;
  items: ReceiptItem[];
  /** sum of items before discounts */
  grossTotal: number;
  discount: number;
  /** what the consumer paid */
  total: number;
  payments: Payment[];
}
