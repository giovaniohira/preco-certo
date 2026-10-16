// SEFAZ-SP: ASP.NET page (NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx).
// Item names are `span.txtTit`; errors aren't in the markup, they're injected into a jQuery
// dialog by an inline script: $('#spnAlertaProsseguirMaster').html('<ul><li>... Erro(s): </br>- Hash QR Code inválido</li></ul>')
import { parseDanfe, squash, type DanfeDialect } from './danfe';

const ERROR_SCRIPT = /\$\('#spn(?:Erro|Alerta)\w*Master'\)\.html\('([^']*)'\)/;

export const spDialect: DanfeDialect = {
  uf: 'SP',
  itemTitle: '.txtTit',
  findError(html, root) {
    if (root.querySelector('#tabResult')) return null;
    const m = html.match(ERROR_SCRIPT);
    if (!m) return null;
    const text = squash(m[1].replace(/<[^>]*>/g, ' '));
    const errors = squash(text.split(/Erro\(s\):/i)[1] ?? text);
    return errors.replace(/^-\s*/, '').replace(/\s-\s/g, '; ');
  },
};

export const parseSP = (html: string) => parseDanfe(html, spDialect);
