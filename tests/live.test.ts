// Hits the real SEFAZ portals with the same code the app uses. Off by default (network,
// third-party uptime); run with `npm run test:live`.
import { describe, expect, it } from 'vitest';

import { fetchReceipt } from '@/lib/nfce';

const QRS = {
  SP: 'https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=35260447603246000111652230000024501000357094|2|1|1|d2edae4484112693a86fd9138e6ff4155b65688f',
  PR: 'http://www.fazenda.pr.gov.br/nfce/qrcode?p=41250378119914000163650110000614801218655593|2|1|3|7B387592EDB47C7777D56760BD0F7E268B05A39A',
};

describe.runIf(process.env.LIVE === '1')('live SEFAZ', () => {
  for (const [uf, qr] of Object.entries(QRS)) {
    it(`fetches and parses a ${uf} receipt`, async () => {
      const { receipt } = await fetchReceipt(qr);
      expect(receipt.uf).toBe(uf);
      expect(receipt.items.length).toBeGreaterThan(0);
      expect(receipt.total).toBeGreaterThan(0);
    }, 30_000);
  }
});
