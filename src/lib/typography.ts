import type { Lang } from './i18n.ts';

const NBSP = '\u00a0';
/** Units that must not start a line without their figure. */
const UNITS = 'kg/m³|kg|g|t|mm|cm|m³|m²|m|km|ha|%|€|eur|EUR|USD|usd|Kč|N/mm²|N|kN|MPa|GPa|°C';
/** A standard and a class keep their number: EN 350, BS 5756, UC 4. */
const STANDARD = /(?<![\p{L}\p{N}])(EN|ISO|BS|DIN|UNE|ČSN|DTU|GOST|NF B|UC|DC|CU|CD) (?=\d)/gu;
/** Sizes stay in one piece: 50 × 50 mm. */
const SIZE = /(\d) × (?=\d[\d.,]*(?: × \d[\d.,]*)?[ \u00a0](?:mm|cm|m)(?![\p{L}\p{N}]))/gu;
/** Czech writes the day with a full stop: 8. října. */
const DAY = /(?<!\d)(\d{1,2}\.) (?=(?:ledna|února|března|dubna|května|června|července|srpna|září|října|listopadu|prosince)(?!\p{L}))/gu;
const FIGURE = new RegExp(`(\\d) (?=(?:${UNITS})(?![\\p{L}\\p{N}]))`, 'gu');

/** Puts non-breaking spaces where a line may not end: after a figure, and in Czech after one-letter words, inside thousands and between a day and its month. */
export function tie(lang: Lang, text: string): string {
  const out = lang === 'cs' ? text.replace(/(\d) (?=\d{3}(?!\d))/g, `$1${NBSP}`).replace(/(?<![\p{L}\p{N}])([kszvouaiKSZVOUAI]) (?=\S|$)/gu, `$1${NBSP}`).replace(DAY, `$1${NBSP}`) : text;
  return out.replace(FIGURE, `$1${NBSP}`).replace(STANDARD, `$1${NBSP}`).replace(SIZE, `$1${NBSP}×${NBSP}`);
}

/** Narrations are typed with straight apostrophes because the synthesiser wants them; readers get printed ones. */
export const curl = (text: string) => text.replace(/(^|[\s(\u201c])'/g, '$1\u2018').replace(/'/g, '\u2019');

/** The same for every text of a record: the language is given, or read from the keys "es", "en" and "cs". */
export function tieAll<T>(value: T, lang?: Lang): T {
  if (typeof value === 'string') return (lang ? tie(lang, value) : value) as T;
  if (Array.isArray(value)) return value.map((v) => tieAll(v, lang)) as T;
  if (!value || typeof value !== 'object') return value;
  const localized = !lang && 'cs' in value && 'es' in value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, tieAll(v, localized ? (k as Lang) : lang)])) as T;
}
