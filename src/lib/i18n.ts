import { ui } from '../i18n/ui.ts';
import { tie } from './typography.ts';

export const LANGS = ['es', 'en', 'cs'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'es';
export const LANG_NAMES: Record<Lang, string> = { es: 'Español', en: 'English', cs: 'Čeština' };
export const LOCALES: Record<Lang, string> = { es: 'es-ES', en: 'en-GB', cs: 'cs-CZ' };
export type Localized = Record<Lang, string>;
export type UiKey = keyof typeof ui;
export { ui };

export function t(lang: Lang, key: UiKey, vars: Record<string, string | number> = {}): string {
  const entry = ui[key] as Localized | undefined;
  if (!entry) throw new Error(`Unknown interface text: ${String(key)}`);
  return tie(lang, entry[lang].replace(/\{(\w+)\}/g, (_, name) => {
    if (!(name in vars)) throw new Error(`${String(key)} needs a value for {${name}}`);
    return String(vars[name]);
  }));
}

/** Thousands separators the way each language writes them, from four digits up. "fixed" keeps closing zeros. */
export function num(lang: Lang, value: number, digits = 0, fixed = false): string {
  return new Intl.NumberFormat(LOCALES[lang], {
    maximumFractionDigits: digits,
    minimumFractionDigits: fixed ? digits : 0,
    useGrouping: 'always',
  } as Intl.NumberFormatOptions).format(value);
}

/** Names the browser's own list words clumsily ("Congo - Kinshasa"). */
const COUNTRIES: Record<string, Localized> = {
  CG: { es: 'República del Congo', en: 'Republic of the Congo', cs: 'Konžská republika' },
  CD: { es: 'República Democrática del Congo', en: 'Democratic Republic of the Congo', cs: 'Demokratická republika Kongo' },
  CI: { es: 'Costa de Marfil', en: 'Ivory Coast', cs: 'Pobřeží slonoviny' },
  BA: { es: 'Bosnia y Herzegovina', en: 'Bosnia and Herzegovina', cs: 'Bosna a Hercegovina' },
  TT: { es: 'Trinidad y Tobago', en: 'Trinidad and Tobago', cs: 'Trinidad a Tobago' },
  TR: { es: 'Turquía', en: 'Turkey', cs: 'Turecko' },
};

export function countryName(lang: Lang, code: string): string {
  return COUNTRIES[code]?.[lang] ?? new Intl.DisplayNames([LOCALES[lang]], { type: 'region' }).of(code) ?? code;
}
