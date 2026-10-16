// SEFAZ-PR: "DF-e Portal" (www.fazenda.pr.gov.br/nfce/qrcode). Item names are `span.txtTit2`;
// errors come back as a small page with a #flashMessage box ("100 - QR Code Inválido.").
import { parseDanfe, squash, type DanfeDialect } from './danfe';

export const prDialect: DanfeDialect = {
  uf: 'PR',
  itemTitle: '.txtTit2',
  findError(_html, root) {
    const box = root.querySelector('#flashMessage');
    if (!box) return null;
    return squash(box.text).replace(/^Atenção\s*/i, '') || 'erro desconhecido';
  },
};

export const parsePR = (html: string) => parseDanfe(html, prDialect);
