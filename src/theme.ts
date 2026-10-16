import { Appearance } from 'react-native';

const light = {
  bg: '#F5F6F2',
  card: '#FFFFFF',
  text: '#1C2421',
  muted: '#5E6B66',
  faint: '#8E9A95',
  line: '#E1E5DF',
  track: '#E9EDE7',
  primary: '#1E8A5A',
  primarySoft: '#DDF1E6',
  bar: '#1E8A5A',
  barSoft: '#A9D8C0',
  up: '#C2410C',
  upSoft: '#FDEBDD',
  white: '#FFFFFF',
  shadow: 'rgba(20,30,25,0.08)',
};

const dark: typeof light = {
  ...light,
  bg: '#0F1513',
  card: '#18211E',
  text: '#E6ECE9',
  muted: '#9DAAA4',
  faint: '#6F7C76',
  line: '#26312D',
  track: '#222C28',
  primary: '#3DBA82',
  primarySoft: '#173527',
  bar: '#3DBA82',
  barSoft: '#24433A',
  up: '#F2864A',
  upSoft: '#3A2416',
  shadow: 'rgba(0,0,0,0.4)',
};

// Resolved once at launch; styles are built at import time.
export const c = Appearance.getColorScheme() === 'dark' ? dark : light;

export const radius = { card: 18, chip: 999, sm: 10 };

export const lift = { boxShadow: `0 1px 3px ${c.shadow}` } as const;

export const brl = (n: number) =>
  `R$ ${n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

export const pct = (n: number, digits = 0) =>
  `${n >= 0 ? '+' : '−'}${Math.abs(n * 100).toFixed(digits).replace('.', ',')}%`;

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const monthLabel = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1];
export const monthLong = (ym: string) => `${monthLabel(ym)}/${ym.slice(2, 4)}`;
export const dateBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** "SUPERMERCADO MICHELASSI" -> "Supermercado Michelassi" */
export const titleCase = (s: string) =>
  s.toLowerCase().replace(/(^|\s|-)([a-zà-ú])/g, (_m, sep: string, ch: string) => sep + ch.toUpperCase())
    .replace(/\b(De|Da|Do|Dos|Das|E)\b/g, (w) => w.toLowerCase())
    .replace(/\b(Ltda|Me|Sa)\b/g, (w) => w.toUpperCase());
