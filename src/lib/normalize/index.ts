// Receipt description -> canonical product.
//   "LEITE INT PIRAC 1L"          -> Leite integral Piracanjuba 1L   key leite-integral|piracanjuba|1000ml
//   "LEITE PARMALAT INTEG.1L UHT" -> Leite integral Parmalat 1L      key leite-integral|parmalat|1000ml
// The key (type + brand + size) is what prices are compared on across receipts and stores, so
// flavours/variants ("LIMAO", "COCO") stay in the display name but not in the key.
import { ABBREVIATIONS, ACCENTS, BRANDS, FILLER, PRODUCT_TYPES, type Category, type ProductType } from './dictionary';

export { CATEGORIES, type Category } from './dictionary';

export interface Size {
  /** grams, millilitres or units */
  amount: number;
  unit: 'g' | 'ml' | 'un';
}

export interface Product {
  key: string;
  name: string;
  base: string;
  brand: string | null;
  size: Size | null;
  /** sold by weight (receipt unit KG): prices are per kg */
  byWeight: boolean;
  category: Category;
  /** leftover words, e.g. ["limão"] */
  variant: string[];
}

// U+0300..U+036F, the accents NFD splits off
const COMBINING_MARKS = new RegExp(`[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`, 'g');

export function stripAccents(s: string): string {
  return s.normalize('NFD').replace(COMBINING_MARKS, '');
}

export function slug(s: string): string {
  return stripAccents(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// The number must not be glued to letters before it ("C4 L+P" is a 4-blade razor refill, not 4 L).
const SIZE_RE = /(?:^|[^A-Z0-9,])(\d+(?:[.,]\d+)?)\s*(KGS?|K|GRS?|GRAMAS|G|MG|LITROS?|LTS?|L|ML)(?![A-Z])/;
const PACK_RE = /\bC\s*\/?\s*(\d{1,3})\s*(?:UN|UND|UNID|UNIDADES)\b|\b(\d{1,3})\s*(?:UN|UND|UNID|UNIDADES)\b/;
const EGG_PACK_RE = /\bC(\d{1,2})\b/;

function extractSize(text: string): { size: Size | null; rest: string } {
  const m = text.match(SIZE_RE);
  if (!m) return { size: null, rest: text };
  const value = Number(m[1].replace(',', '.'));
  const unit = m[2];
  let size: Size;
  if (unit.startsWith('K')) size = { amount: Math.round(value * 1000), unit: 'g' };
  else if (unit.startsWith('G')) size = { amount: value, unit: 'g' };
  else if (unit === 'MG') size = { amount: value / 1000, unit: 'g' };
  else if (unit === 'ML') size = { amount: value, unit: 'ml' };
  else size = { amount: Math.round(value * 1000), unit: 'ml' };
  return { size, rest: text.replace(m[0], ' ') };
}

function extractPack(text: string, isEggs: boolean): { pack: number | null; rest: string } {
  const m = text.match(PACK_RE) ?? (isEggs ? text.match(EGG_PACK_RE) : null);
  if (!m) return { pack: null, rest: text };
  return { pack: Number(m[1] ?? m[2]), rest: text.replace(m[0], ' ') };
}

/** Uppercase, no accents, punctuation to spaces, letters glued to numbers split ("INTEG.1L" -> "INTEG 1L"). */
export function clean(description: string): string {
  return stripAccents(description)
    .toUpperCase()
    .replace(/(\d),(\d)/g, '$1#$2') // keep decimal commas ("1,05KG")
    .replace(/[^A-Z0-9#]+/g, ' ')
    .replace(/#/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

function expand(text: string): string {
  const phrases = Object.keys(ABBREVIATIONS).filter((k) => k.includes(' '));
  let out = ` ${text} `;
  for (const p of phrases.sort((a, b) => b.length - a.length)) {
    out = out.split(` ${p} `).join(` ${ABBREVIATIONS[p]} `);
  }
  return out
    .trim()
    .split(' ')
    .map((tok) => (tok in ABBREVIATIONS && !tok.includes(' ') ? ABBREVIATIONS[tok] : tok))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findPhrase(tokens: string[], phrase: string): number {
  const p = phrase.split(' ');
  outer: for (let i = 0; i + p.length <= tokens.length; i++) {
    for (let j = 0; j < p.length; j++) if (tokens[i + j] !== p[j]) continue outer;
    return i;
  }
  return -1;
}

function matchType(tokens: string[]): { type: ProductType; at: number; len: number } | null {
  let best: { type: ProductType; at: number; len: number } | null = null;
  for (const type of PRODUCT_TYPES) {
    for (const pattern of type.patterns) {
      const at = findPhrase(tokens, pattern);
      if (at < 0) continue;
      const len = pattern.split(' ').length;
      const strong = !!type.strong;
      const bestStrong = !!best?.type.strong;
      const better =
        !best ||
        (strong && !bestStrong) ||
        (strong === bestStrong && (at < best.at || (at === best.at && len > best.len)));
      if (better) best = { type, at, len };
    }
  }
  return best;
}

function matchBrand(tokens: string[]): { brand: string; phrase: string } | null {
  let best: { brand: string; phrase: string; at: number; len: number } | null = null;
  for (const [phrase, brand] of Object.entries(BRANDS)) {
    const at = findPhrase(tokens, phrase);
    if (at < 0) continue;
    const len = phrase.split(' ').length;
    if (!best || len > best.len || (len === best.len && at < best.at)) best = { brand, phrase, at, len };
  }
  return best;
}

export function formatSize(size: Size): string {
  const n = (v: number) => String(Number(v.toFixed(3))).replace('.', ',');
  let s: string;
  if (size.unit === 'g') s = size.amount >= 1000 ? `${n(size.amount / 1000)}kg` : `${n(size.amount)}g`;
  else if (size.unit === 'ml') s = size.amount >= 1000 ? `${n(size.amount / 1000)}L` : `${n(size.amount)}ml`;
  else s = `${n(size.amount)} un`;
  return s;
}

const titleWord = (tok: string) => ACCENTS[tok] ?? tok.toLowerCase();

/**
 * @param unit the receipt's unit column ("UN", "KG"...). KG means the price is per kilo.
 */
export function normalizeProduct(description: string, unit = 'UN'): Product {
  const cleaned = clean(description);
  const isEggs = /\bOVOS?\b/.test(cleaned) && !/MACARRAO|MAC OVOS/.test(cleaned);
  const extracted = extractSize(cleaned);
  let { size } = extracted;
  let rest = extracted.rest;
  const packed = extractPack(rest, isEggs);
  rest = packed.rest;
  // "DANETTE C/ 06 UNIDADES 540G": the weight already describes the package, so a unit count only
  // becomes the size when there is no weight ("FILTRO MELITA 30 UN", eggs "C30").
  if (packed.pack && !size) size = { amount: packed.pack, unit: 'un' };
  const byWeight = unit.toUpperCase() === 'KG';

  let tokens = expand(rest).split(' ').filter(Boolean);
  const remove = (phrase: string) => {
    const at = findPhrase(tokens, phrase);
    if (at >= 0) tokens = [...tokens.slice(0, at), ...tokens.slice(at + phrase.split(' ').length)];
  };
  // The brand often sits inside the type ("LEITE PARMALAT INTEG"), so the type is matched with the
  // brand taken out, except when the brand *is* the type ("NUTELLA", "TRAKINAS").
  const all = tokens;
  const brandMatch = matchBrand(tokens);
  const withBrand = matchType(tokens);
  if (brandMatch) remove(brandMatch.phrase);
  let typeMatch = matchType(tokens);
  if (withBrand && (!typeMatch || withBrand.type.patterns.includes(brandMatch?.phrase ?? ''))) {
    tokens = all;
    typeMatch = withBrand;
  }
  if (typeMatch) tokens = [...tokens.slice(0, typeMatch.at), ...tokens.slice(typeMatch.at + typeMatch.len)];
  if (brandMatch) remove(brandMatch.phrase);

  const baseWords = new Set(stripAccents(typeMatch?.type.base ?? '').toUpperCase().split(/[\s-]+/));
  const variant = tokens
    .filter((tok) => !FILLER.has(tok) && !baseWords.has(tok) && !/^\d/.test(tok) && tok.length > 1)
    .map(titleWord);

  const base = typeMatch?.type.base ?? (variant.shift() ?? cleaned.toLowerCase()).replace(/^./, (c) => c.toUpperCase());
  const category: Category = typeMatch?.type.category ?? 'Outros';
  const brand = brandMatch?.brand ?? null;
  const sizeKey = byWeight ? 'kg' : size ? `${Number(size.amount.toFixed(3))}${size.unit}` : '';
  const key = [slug(base), slug(brand ?? ''), sizeKey].join('|');

  const name = [base, ...variant, brand, byWeight ? '(kg)' : size ? formatSize(size) : null]
    .filter(Boolean)
    .join(' ');

  return { key, name, base, brand, size, byWeight, category, variant };
}

/**
 * Price per kg / litre / unit, so different sizes of the same product can be compared.
 * Returns null when the size is unknown.
 */
export function pricePerBaseUnit(product: Product, unitPrice: number): { value: number; per: 'kg' | 'L' | 'un' } | null {
  if (product.byWeight) return { value: unitPrice, per: 'kg' };
  if (!product.size) return null;
  if (product.size.unit === 'un') return { value: unitPrice / product.size.amount, per: 'un' };
  const value = (unitPrice / product.size.amount) * 1000;
  return { value, per: product.size.unit === 'g' ? 'kg' : 'L' };
}
