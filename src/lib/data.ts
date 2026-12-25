import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import index from '../data/woods-index.json' with { type: 'json' };
import { t, type Lang, type Localized } from './i18n.ts';
import type { Photo } from './markdown.ts';
import { regionOf, type Region } from './regions.ts';
import { asset } from './routes.ts';
import { tieAll } from './typography.ts';

export type Tier = 'common' | 'precious' | 'luxury';
export const TIERS: Tier[] = ['common', 'precious', 'luxury'];
export type Range = [number, number];
export type Property = 'density' | 'janka' | 'durability' | 'stability' | 'workability' | 'price';
export const PROPERTIES: Property[] = ['janka', 'density', 'durability', 'stability', 'workability', 'price'];

export interface WoodFacts {
  id: string; family: string; kind: 'hardwood' | 'softwood';
  tradeNames: string[]; countries: string[]; plantations: string[];
  /** Countries in the list are only the main ones. */
  countriesMore?: boolean;
  density: { min: number | null; max: number | null; typical: number | null };
  janka: number | null; durability: number | null; stability: number | null; workability: number | null;
  shrinkage: { radial: number | null; tangential: number | null } | null;
  uses: string[]; hex: string[]; related: string[];
  price: { band: number; tradeEurM3: Range | null; retailUsdBf: Range | null; usdKg: Range | null };
  legal: { cites: 'I' | 'II' | 'III' | null; iucn: string | null; iucnYear?: number; risk: 1 | 2 | 3 | 4 };
  sources: { title: string; url: string }[];
}

/** The part of an article that sits in its header block, one version per language. */
export interface WoodText {
  deck: string; origin: string; colour: string; smell: string; texture: string;
  health?: string; price: string; priceTrend?: string; legal: string;
  identify: string[]; anatomy: string; lookalikes: { id?: string; name: string; text: string }[];
  /** Beside the figures of the technical sheet. */
  drying: string; machining: string; finishing: string; service: string; grading: string; order: string;
  /** For the person who has to sell it. */
  sell: string[]; claims: { issue: string; text: string }[]; instead: { id?: string; name: string; text: string }[]; refuse: string;
  body: string; script: string;
}

export interface PhotoFile {
  base: string; widths: number[]; width: number; height: number;
  /** Mean colour of the strip cut from a grain photo. */
  tone?: string;
  credit: string; license: string; licenseUrl: string | null; page: string; source: string;
  alt: Localized; caption: Localized;
}
export type Wood = WoodFacts & {
  tier: Tier; featured: boolean; latin: string[]; names: Localized; slugs: Localized;
  photos: Record<string, PhotoFile | undefined>; audio: Partial<Record<Lang, number>>; regions: Region[];
};

export type SellerType = 'producer' | 'sawmill' | 'trader' | 'veneer' | 'retailer' | 'specialist';
export type SellerGroup = 'origin' | 'trade' | 'special';
export const GROUP: Record<SellerType, SellerGroup> = { producer: 'origin', sawmill: 'origin', trader: 'trade', veneer: 'trade', retailer: 'special', specialist: 'special' };
export interface Seller {
  id: string; name: string; city: string; country: string; lat: number; lon: number; url: string;
  type: SellerType; group: SellerGroup; region: Region; since: number | null; woods: string[]; forms: string[];
  weight: 1 | 2 | 3 | 4 | 5; weightBasis: 'published' | 'estimate'; weightWhy: Localized;
  quantity: { text: Localized; source: string } | null;
  quality: { certs: string[]; text: Localized | null };
  price: { examples: { wood: string; amount: number; currency: string; unit: string; note?: Localized }[]; source: string } | null;
  /** The seller prints prices on its own site, even if we quote none here. */
  priceOnline: boolean;
  summary: Localized;
}

const read = (...parts: string[]) => fs.readFileSync(path.join(process.cwd(), 'src', ...parts), 'utf8');
const readJson = <T>(...parts: string[]): T => JSON.parse(read('data', ...parts)) as T;
const once = <T>(load: () => T) => { let value: T | undefined; return () => (value ??= load()); };

export const getWoods = once((): Wood[] => {
  const photos = tieAll(readJson<Record<string, Wood['photos']>>('photos.json'));
  const audio = readJson<Record<string, Wood['audio']>>('audio.json');
  return index.map((entry) => {
    const facts = readJson<WoodFacts>('woods', `${entry.id}.json`);
    return { ...facts, ...(entry as any), photos: photos[entry.id] ?? {}, audio: audio[entry.id] ?? {}, regions: [...new Set([...facts.countries, ...facts.plantations].map(regionOf))] };
  });
});

export function getWood(id: string): Wood {
  const wood = getWoods().find((w) => w.id === id);
  if (!wood) throw new Error(`No wood with id "${id}"`);
  return wood;
}

/** Splits "---" front matter from the body. */
export function parseDocument<T>(source: string, name: string): T & { body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
  if (!match) throw new Error(`${name} has no front matter`);
  return { ...(parseYaml(match[1]) as T), body: match[2].trim() };
}

export function getWoodText(id: string, lang: Lang): WoodText {
  const name = `content/${lang}/woods/${id}.md`;
  const { body, ...head } = parseDocument<WoodText>(read(name), name);
  return { ...tieAll(head, lang), body, script: getScript(id, lang) };
}

export interface PageText { title: string; deck: string; body: string }
export type PageKey = 'guide' | 'market' | 'sell' | 'method';
export function getPage(key: PageKey, lang: Lang): PageText {
  const name = `content/${lang}/pages/${key}.md`;
  const { body, ...head } = parseDocument<PageText>(read(name), name);
  return { ...tieAll(head, lang), body };
}
export const getScript = (id: string, lang: Lang): string => tieAll(read('content', lang, 'scripts', `${id}.txt`).trim(), lang);
export const guideAudio = (): Partial<Record<Lang, number>> => readJson<Record<string, Partial<Record<Lang, number>>>>('audio.json').guide ?? {};

/** One job (decking, windows, a guitar neck) and the woods for it. */
export interface Use { id: string; name: Localized; decides: Localized; fits: string[]; avoid: { id: string; why: Localized }[] }
export const getUses = once((): Use[] => tieAll(readJson<Use[]>('uses.json')));

/** What a producing country lets out, as logs and as sawn wood. */
export type Leave = 'yes' | 'limits' | 'no';
export interface ExportRule { country: string; logs: Leave; sawn: Leave; rule: Localized; papers: Localized; watch: Localized | null; sources: { title: string; url: string }[] }
export const getExports = once((): ExportRule[] => tieAll(readJson<ExportRule[]>('export.json')));

/** The member states share one row, so a wood from any of them shows it. */
const EU = new Set('AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK'.split(' '));
export const exportRulesFor = (wood: Pick<Wood, 'countries' | 'plantations'>): string[] => {
  const from = new Set([...wood.countries, ...wood.plantations]);
  if ([...from].some((c) => EU.has(c))) from.add('EU');
  return getExports().map((r) => r.country).filter((c) => from.has(c));
};

export const getSellers = once((): Seller[] =>
  tieAll(readJson<Seller[]>('sellers.json')).map((s) => ({ ...s, group: GROUP[s.type], region: regionOf(s.country) })));

/** Sandalwood and agarwood go by the kilo, at prices a cubic metre says nothing about: a house that sells only these is sized by the value of its sales. */
const BY_WEIGHT = new Set(['sandalwood', 'agarwood']);
export const sizedByValue = (seller: Pick<Seller, 'woods'>): boolean => seller.woods.every((id) => BY_WEIGHT.has(id));

export const sellersFor = (woodId: string): Seller[] =>
  getSellers().filter((s) => s.woods.includes(woodId)).sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));

export function valueOf(wood: Pick<Wood, 'density' | 'janka' | 'durability' | 'stability' | 'workability' | 'price'>, property: Property): number | null {
  if (property === 'density') return wood.density.typical;
  if (property === 'price') return wood.price.band;
  return wood[property];
}

/** Unknown values go last whichever way the list runs; they are never treated as zero. */
export function sortWoods<T extends Wood>(woods: T[], property: Property, direction: 'asc' | 'desc'): T[] {
  return [...woods].sort((a, b) => {
    const [x, y] = [valueOf(a, property), valueOf(b, property)];
    if (x === null || y === null) return x === y ? a.id.localeCompare(b.id) : x === null ? 1 : -1;
    return (direction === 'asc' ? x - y : y - x) || a.id.localeCompare(b.id);
  });
}

/** Perceived lightness of a wood's main colour, 0 black to 100 white. */
export function lightness(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return y <= 0.008856 ? y * 903.3 : 116 * Math.cbrt(y) - 16;
}

/** Creative Commons names are the same everywhere; "public domain" is a phrase and gets translated. */
export const licenseIn = (license: string, lang: Lang): string => (license === 'Public domain' ? t(lang, 'photo.pd') : license === 'No restrictions' ? t(lang, 'photo.free') : license);
export const creditIn = (credit: string, lang: Lang): string => (credit === 'Anonymous' ? t(lang, 'photo.anon') : credit);

/** The colour a visitor sees: the photographed one, or the described one where there is no photo. */
export const toneOf = (wood: Wood): string => wood.photos.grain?.tone ?? wood.hex[0];

/** Photos of a wood with their words in one language, ready to print. */
export function photosIn(wood: Wood, lang: Lang): Record<string, Photo> {
  return Object.fromEntries(Object.entries(wood.photos).flatMap(([kind, f]) => f ? [[kind, {
    kind, width: f.width, height: f.height, credit: creditIn(f.credit, lang), license: licenseIn(f.license, lang), licenseUrl: f.licenseUrl, page: f.page, alt: f.alt[lang], caption: f.caption[lang],
    src: `${f.base}-${Math.max(...f.widths)}.webp`, srcset: f.widths.map((w) => `${asset(`${f.base}-${w}.webp`)} ${w}w`).join(', '),
  }]] : []));
}
