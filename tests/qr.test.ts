import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

import { chaveCheckDigit, fetchReceipt, isValidChave, parseQr, QrError } from '@/lib/nfce';

// QR payloads as printed on the fixture receipts.
const SP_QR =
  'https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=35260447603246000111652230000024501000357094|2|1|1|d2edae4484112693a86fd9138e6ff4155b65688f';
const PR_QR =
  'http://www.fazenda.pr.gov.br/nfce/qrcode?p=41250378119914000163650110000614801218655593%7C2%7C1%7C3%7C7B387592EDB47C7777D56760BD0F7E268B05A39A';

describe('chave de acesso', () => {
  it('validates the mod-11 check digit', () => {
    expect(isValidChave('35260447603246000111652230000024501000357094')).toBe(true);
    expect(isValidChave('35260447603246000111652230000024501000357095')).toBe(false);
    expect(isValidChave('3526')).toBe(false);
    expect(chaveCheckDigit('4125037811991400016365011000061480121865559')).toBe(3);
  });
});

describe('parseQr', () => {
  it('reads an SP QR with a raw "|" payload', () => {
    const qr = parseQr(SP_QR);
    expect(qr).toMatchObject({ chave: '35260447603246000111652230000024501000357094', uf: 'SP', model: '65', cnpj: '47603246000111', yearMonth: '2026-04' });
    expect(qr.url).toBe(
      'https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=35260447603246000111652230000024501000357094%7C2%7C1%7C1%7Cd2edae4484112693a86fd9138e6ff4155b65688f',
    );
  });

  it('reads a PR QR, upgrading http to https', () => {
    const qr = parseQr(`  ${PR_QR}\n`);
    expect(qr.uf).toBe('PR');
    expect(qr.url.startsWith('https://www.fazenda.pr.gov.br/nfce/qrcode?p=4125037811')).toBe(true);
  });

  it('rejects things that are not NFC-e', () => {
    expect(() => parseQr('https://example.com')).toThrowError(QrError);
    expect(() => parseQr('7891000100103')).toThrowError(/não é de uma nota fiscal/);
  });

  it('rejects a mistyped chave', () => {
    expect(() => parseQr(SP_QR.replace('57094|', '57095|'))).toThrowError(/chave de acesso/);
  });

  it('explains unsupported states', () => {
    // RJ receipt (chave starting with 33), check digit valid
    const rj = '3326' + '0'.repeat(39);
    const chave = rj + String(chaveCheckDigit(rj));
    expect(() => parseQr(`https://consultadfe.fazenda.rj.gov.br/consultaNFCe/QRCode?p=${chave}|2|1|1|abc`)).toThrowError(/RJ ainda não são suportadas/);
  });

  it('refuses to fetch from a host that is not the SEFAZ', () => {
    expect(() => parseQr(SP_QR.replace('www.nfce.fazenda.sp.gov.br', 'nfce.fazenda.sp.gov.br.evil.com'))).toThrowError(/site oficial/);
  });
});

describe('fetchReceipt', () => {
  const page = readFileSync('tests/fixtures/sp/michelassi-bariri.html', 'utf8');

  it('fetches the SEFAZ page and parses it', async () => {
    const fake = vi.fn(async () => new Response(page, { status: 200 }));
    const { receipt } = await fetchReceipt(SP_QR, fake as unknown as typeof fetch);
    expect(fake).toHaveBeenCalledWith(expect.stringContaining('%7C2%7C1%7C1%7C'), expect.anything());
    expect(receipt.store.name).toBe('Supermercado Michelassi');
  });

  it('wraps network failures in a friendly error', async () => {
    const fake = vi.fn(async () => new Response('', { status: 503 }));
    await expect(fetchReceipt(SP_QR, fake as unknown as typeof fetch)).rejects.toThrowError(/SEFAZ-SP agora \(HTTP 503\)/);
  });

  it('rejects a page for a different chave', async () => {
    const other = readFileSync('tests/fixtures/sp/superbom-assis.html', 'utf8');
    const fake = vi.fn(async () => new Response(other, { status: 200 }));
    await expect(fetchReceipt(SP_QR, fake as unknown as typeof fetch)).rejects.toThrowError(/outra nota/);
  });
});
