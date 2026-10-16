import { ReceiptError } from './danfe';
import { parsePR } from './pr';
import { parseQr, type QrInfo, type UF } from './qr';
import { parseSP } from './sp';
import type { Receipt } from './types';

export * from './danfe';
export * from './qr';
export * from './types';
export { parsePR, parseSP };

const PARSERS: Record<UF, (html: string) => Receipt> = { SP: parseSP, PR: parsePR };

export function parseReceiptHtml(uf: UF, html: string): Receipt {
  return PARSERS[uf](html);
}

// A browser-like UA: both portals serve the mobile DANFE to it.
const USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Mobile Safari/537.36';

/**
 * Scanned text -> parsed receipt. Runs on the device: SEFAZ pages have no CORS headers, so this
 * works in the native app (Expo Go) but not in a web browser.
 */
export async function fetchReceipt(
  scanned: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ qr: QrInfo; receipt: Receipt }> {
  const qr = parseQr(scanned);
  let html: string;
  try {
    const res = await fetchImpl(qr.url, { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = await res.text();
  } catch (e) {
    throw new ReceiptError('sefaz-error', `Não foi possível falar com a SEFAZ-${qr.uf} agora (${(e as Error).message}). Tente de novo em instantes.`);
  }
  const receipt = parseReceiptHtml(qr.uf!, html);
  if (receipt.chave !== qr.chave) {
    throw new ReceiptError('layout-changed', 'A página da SEFAZ trouxe outra nota. Tente ler o QR code de novo.');
  }
  return { qr, receipt };
}
