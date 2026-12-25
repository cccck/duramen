import index from '../data/woods-index.json' with { type: 'json' };
import { DEFAULT_LANG, LANGS, type Lang } from './i18n.ts';

export const VIEWS = ['home', 'woods', 'wood', 'compare', 'guide', 'market', 'sell', 'map', 'credits'] as const;
export type View = (typeof VIEWS)[number];
export interface Route { path: string | undefined; lang: Lang; view: View; id?: string }

const SEGMENT: Record<View, Record<Lang, string>> = {
  home: { es: '', en: '', cs: '' },
  woods: { es: 'maderas', en: 'woods', cs: 'dreva' },
  wood: { es: 'maderas', en: 'woods', cs: 'dreva' },
  compare: { es: 'comparar', en: 'compare', cs: 'porovnani' },
  guide: { es: 'guia', en: 'guide', cs: 'pruvodce' },
  market: { es: 'antes-de-comprar', en: 'before-you-buy', cs: 'nez-koupite' },
  sell: { es: 'vender', en: 'selling', cs: 'prodej' },
  map: { es: 'mapa', en: 'map', cs: 'mapa' },
  credits: { es: 'creditos', en: 'credits', cs: 'zdroje' },
};

const slugs = new Map(index.map((w) => [w.id, w.slugs as Record<Lang, string>]));

/** Base path of the published site: "/" or "/<repository>/". Astro fills it in at build time. */
export const BASE: string = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export function joinBase(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

/** For anything in public/: photos, recordings, icons. */
export const asset = (path: string): string => joinBase(BASE, path);

function segments(lang: Lang, view: View, id?: string): string[] {
  const parts = lang === DEFAULT_LANG ? [] : [lang as string];
  if (SEGMENT[view][lang]) parts.push(SEGMENT[view][lang]);
  if (view === 'wood') {
    const slug = id && slugs.get(id)?.[lang];
    if (!slug) throw new Error(`No wood with id "${id}"`);
    parts.push(slug);
  }
  return parts;
}

export function href(lang: Lang, view: View, id?: string, hash?: string): string {
  const parts = segments(lang, view, id);
  return joinBase(BASE, parts.length ? `${parts.join('/')}/` : '') + (hash ? `#${hash}` : '');
}

export const sameIn = (lang: Lang, here: { view: View; id?: string }): string => href(lang, here.view, here.id);

export function allRoutes(): Route[] {
  const routes: Route[] = [];
  for (const lang of LANGS) {
    for (const view of VIEWS) {
      const ids = view === 'wood' ? index.map((w) => w.id) : [undefined];
      for (const id of ids) routes.push({ path: segments(lang, view, id).join('/') || undefined, lang, view, id });
    }
  }
  return routes;
}

/** What each page file hands to Astro's getStaticPaths. */
export function pathsFor(view: View, param = 'path') {
  return allRoutes()
    .filter((r) => r.view === view)
    .map((r) => ({ params: { [param]: r.path }, props: { lang: r.lang, id: r.id } }));
}
