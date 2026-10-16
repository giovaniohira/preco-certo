// Reading the NFC-e QR code. The printed QR is a URL to the state's (SEFAZ) public
// consultation page whose `p` parameter starts with the 44-digit access key ("chave de acesso"):
//   https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=<chave>|2|1|1|<hash>
//   http://www.fazenda.pr.gov.br/nfce/qrcode?p=<chave>|2|1|1|<hash>
// The first two digits of the chave are the IBGE code of the issuing state.

export type UF = 'SP' | 'PR';

export const SUPPORTED_UFS: readonly UF[] = ['SP', 'PR'];

const IBGE_UF: Record<string, string> = {
  '11': 'RO', '12': 'AC', '13': 'AM', '14': 'RR', '15': 'PA', '16': 'AP', '17': 'TO',
  '21': 'MA', '22': 'PI', '23': 'CE', '24': 'RN', '25': 'PB', '26': 'PE', '27': 'AL', '28': 'SE', '29': 'BA',
  '31': 'MG', '32': 'ES', '33': 'RJ', '35': 'SP',
  '41': 'PR', '42': 'SC', '43': 'RS',
  '50': 'MS', '51': 'MT', '52': 'GO', '53': 'DF',
};

/** Official consultation hosts per state; we only fetch from these. */
const HOSTS: Record<UF, string[]> = {
  SP: ['www.nfce.fazenda.sp.gov.br', 'nfce.fazenda.sp.gov.br'],
  PR: ['www.fazenda.pr.gov.br', 'fazenda.pr.gov.br'],
};

export interface QrInfo {
  /** 44 digits */
  chave: string;
  /** state abbreviation from the chave, e.g. "SP" */
  ufCode: string;
  /** set when the state is one we can parse */
  uf: UF | null;
  /** model 65 = NFC-e, 55 = NF-e */
  model: string;
  cnpj: string;
  /** YYYY-MM from the chave (AAMM) */
  yearMonth: string;
  /** normalized https URL to fetch, with the `p` payload percent-encoded */
  url: string;
}

export class QrError extends Error {
  constructor(
    public code: 'not-nfce' | 'bad-chave' | 'unsupported-uf' | 'untrusted-host',
    message: string,
  ) {
    super(message);
    this.name = 'QrError';
  }
}

/** Mod-11 check digit used by NF-e / NFC-e access keys. */
export function chaveCheckDigit(first43: string): number {
  let sum = 0;
  let weight = 2;
  for (let i = first43.length - 1; i >= 0; i--) {
    sum += Number(first43[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

export function isValidChave(chave: string): boolean {
  return /^\d{44}$/.test(chave) && chaveCheckDigit(chave.slice(0, 43)) === Number(chave[43]);
}

export function describeChave(chave: string) {
  return {
    ufCode: IBGE_UF[chave.slice(0, 2)] ?? '??',
    yearMonth: `20${chave.slice(2, 4)}-${chave.slice(4, 6)}`,
    cnpj: chave.slice(6, 20),
    model: chave.slice(20, 22),
    series: Number(chave.slice(22, 25)),
    number: Number(chave.slice(25, 34)),
  };
}

/**
 * Parses whatever the camera read. Throws QrError with a user-facing (pt-BR) message
 * when it isn't an NFC-e we can read.
 */
export function parseQr(raw: string): QrInfo {
  const text = raw.trim();
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    throw new QrError('not-nfce', 'Esse QR code não é de uma nota fiscal (NFC-e).');
  }
  // URLSearchParams decodes %7C back to "|"; some printers emit the payload unencoded.
  const p = url.searchParams.get('p') ?? url.searchParams.get('chNFe');
  const chave = p?.split('|')[0]?.replace(/\D/g, '') ?? '';
  if (!p || chave.length !== 44) {
    throw new QrError('not-nfce', 'Esse QR code não é de uma nota fiscal (NFC-e).');
  }
  if (!isValidChave(chave)) {
    throw new QrError('bad-chave', 'A chave de acesso dessa nota é inválida. Tente ler o QR code de novo.');
  }
  const info = describeChave(chave);
  const uf = (SUPPORTED_UFS as readonly string[]).includes(info.ufCode) ? (info.ufCode as UF) : null;
  if (!uf) {
    throw new QrError('unsupported-uf', `Notas de ${info.ufCode} ainda não são suportadas (por enquanto: SP e PR).`);
  }
  const host = url.hostname.toLowerCase();
  if (!HOSTS[uf].includes(host)) {
    throw new QrError('untrusted-host', 'Esse QR code não aponta para o site oficial da SEFAZ.');
  }
  const fetchUrl = `https://${host}${url.pathname}?p=${encodeURIComponent(p)}`;
  return { chave, uf, ufCode: info.ufCode, model: info.model, cnpj: info.cnpj, yearMonth: info.yearMonth, url: fetchUrl };
}
