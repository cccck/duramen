import fs from 'node:fs';
import path from 'node:path';
import { num, t, type Lang, type UiKey } from './i18n.ts';
import { tieAll } from './typography.ts';

/** A measured value and the numbers of the sources behind it. */
export interface Figure { v: number; s: number[] }
export type FigureKey =
  | 'sg_basic' | 'mor_mpa' | 'moe_gpa' | 'crushing_mpa' | 'shear_mpa' | 'janka_n' | 'brinell_nmm2'
  | 'shrink_r_pct' | 'shrink_t_pct' | 'shrink_v_pct' | 'move_r_pct' | 'move_t_pct' | 'fsp_pct';

/** The technical sheet of a wood: figures and codes only, no language in it. */
export interface Tech {
  figures: Partial<Record<FigureKey, Figure>>;
  durability: { fungi: [number, number] | null; termites: 'D' | 'M' | 'S' | null; borers: 'D' | 'S' | null; treatHeart: number | null; treatSap: number | null; useClass: number | null; s: number[] };
  strengthClass: { class: string; grade: string; s: number[] }[];
  drying: { speed: string | null; risks: string[]; schedule: string | null; s: number[] };
  machining: { blunting: string | null; silicaPct: number | null; bending: string | null; gluing: string | null; s: number[] };
  /** Six-digit HS codes; the note is the one sentence in the sheet that needs a language. euDuty: the EU's duty in % on boards that are only sawn, planed, sanded, without a preference. */
  hs: { logs: string | null; sawn: string | null; veneer: string | null; euDuty?: [number, number, number]; note: Record<Lang, string> | null; s: number[] };
  sources: { title: string; url: string }[];
}

export function getTech(id: string): Tech | null {
  const file = path.join(process.cwd(), 'src/data/tech', `${id}.json`);
  if (!fs.existsSync(file)) return null;
  const tech = JSON.parse(fs.readFileSync(file, 'utf8')) as Tech;
  return { ...tech, hs: { ...tech.hs, note: tieAll(tech.hs.note) } };
}

/** A durability class on the page without a tested class on the sheet is our estimate, and the page says so. */
export const durabilityIsEstimate = (wood: { id: string; durability: number | null }) => wood.durability !== null && !getTech(wood.id)?.durability.fungi;

/** A 40-foot high-cube box takes at most 46 m³ of dry timber in bundles and no more than the road allows: 26 t in Britain, the Netherlands and the Nordic countries, 22 t in Germany, France, Belgium and Poland, 19.8 t in the United States. Half a tonne of that is bearers and straps. */
export const CONTAINER = { m3: 46, packing: 500, cargo: [26000, 22000, 19800] };
export const containerLoads = (density: number) => CONTAINER.cargo.map((kg) => Math.min(CONTAINER.m3, Math.round((kg - CONTAINER.packing) / density)));

export interface Row { label: UiKey; value: string | string[]; s: number[]; code?: boolean }
/** Some groups rest on their sources as a whole, others figure by figure. */
export interface Group { title: UiKey; rows: Row[]; s: number[]; note?: string }

const NBSP = '\u00a0';

/** Everything the sheet prints, group by group; a row without a figure is left out. */
export function techRows(lang: Lang, tech: Tech, density: { min: number | null; max: number | null; typical: number | null }): Group[] {
  const f = tech.figures;
  const one = (label: UiKey, key: FigureKey, unit: string, digits = 0): Row[] =>
    f[key] ? [{ label, value: `${num(lang, f[key]!.v, digits, true)}${NBSP}${unit}`, s: f[key]!.s }] : [];
  /** Several figures of one kind on one line, "4,9 / 7,4 %"; a missing one is a dash. */
  const several = (label: UiKey, keys: FigureKey[], unit: string, digits: number): Row[] => {
    const known = keys.map((k) => f[k]);
    if (!known.some(Boolean)) return [];
    return [{ label, value: `${known.map((x) => (x ? num(lang, x.v, digits, true) : '–')).join(' / ')}${NBSP}${unit}`, s: [...new Set(known.flatMap((x) => x?.s ?? []))] }];
  };
  const word = (label: UiKey, key: string, value: string | number | null): Row[] =>
    value === null ? [] : [{ label, value: t(lang, `${key}.${value}` as UiKey), s: [] }];
  const { durability: d, drying, machining, hs } = tech;
  const [r, tan] = [f.shrink_r_pct?.v, f.shrink_t_pct?.v];
  const fungi = d.fungi && (d.fungi[0] === d.fungi[1] ? `${d.fungi[0]}` : d.fungi.join('–'));
  const treat = [d.treatHeart, d.treatSap].map((v) => (v === null ? '–' : t(lang, `tech.treat.${v}` as UiKey)));
  const span = density.min !== null && density.max !== null && density.min !== density.max ? `${num(lang, density.min)}–${num(lang, density.max)}` : null;
  const code = (label: UiKey, value: string | null): Row[] => (value ? [{ label, value, s: [], code: true }] : []);
  return ([
    { title: 'tech.physical', s: [], rows: [
      ...(density.typical !== null ? [{ label: 'tech.density' as UiKey, value: span ? t(lang, 'tech.density.value', { span, n: num(lang, density.typical) }) : `${num(lang, density.typical)}${NBSP}kg/m³`, s: [] }] : []),
      ...(f.sg_basic ? [{ label: 'tech.basic' as UiKey, value: `${num(lang, f.sg_basic.v * 1000)}${NBSP}kg/m³`, s: f.sg_basic.s }] : []),
      ...several('tech.shrink', ['shrink_r_pct', 'shrink_t_pct', 'shrink_v_pct'], '%', 1),
      ...(r && tan ? [{ label: 'tech.ratio' as UiKey, value: num(lang, tan / r, 1, true), s: [] }] : []),
      ...several('tech.move', ['move_r_pct', 'move_t_pct'], '%', 2),
      ...one('tech.fsp', 'fsp_pct', '%'),
    ] },
    { title: 'tech.mechanical', s: [], rows: [
      ...one('tech.mor', 'mor_mpa', 'MPa'),
      ...one('tech.moe', 'moe_gpa', 'GPa', 1),
      ...one('tech.crushing', 'crushing_mpa', 'MPa'),
      ...one('tech.shear', 'shear_mpa', 'MPa', 1),
      ...one('tech.janka', 'janka_n', 'N'),
      ...one('tech.brinell', 'brinell_nmm2', 'N/mm²'),
      ...(tech.strengthClass.length ? [{ label: 'tech.class' as UiKey, value: tech.strengthClass.map((c) => (c.grade ? `${c.class} · ${c.grade}` : c.class)), s: [...new Set(tech.strengthClass.flatMap((c) => c.s))] }] : []),
    ] },
    { title: 'tech.durability', s: d.s, rows: [
      ...(fungi ? [{ label: 'tech.fungi' as UiKey, value: t(lang, 'tech.fungi.value', { c: fungi, text: t(lang, `durability.${d.fungi![0]}` as UiKey) + (d.fungi![0] === d.fungi![1] ? '' : ` ${t(lang, 'tech.to')} ${t(lang, `durability.${d.fungi![1]}` as UiKey)}`) }), s: [] }] : []),
      ...word('tech.termites', 'tech.insects', d.termites),
      ...word('tech.borers', 'tech.insects', d.borers),
      ...(d.treatHeart !== null || d.treatSap !== null ? [{ label: 'tech.treat' as UiKey, value: treat.join(' / '), s: [] }] : []),
      ...word('tech.use', 'tech.use', d.useClass),
    ] },
    { title: 'tech.process', s: [...new Set([...drying.s, ...machining.s])].sort((a, b) => a - b), rows: [
      ...word('tech.speed', 'tech.speed', drying.speed),
      ...(drying.risks.length ? [{ label: 'tech.risks' as UiKey, value: drying.risks.map((x) => t(lang, `tech.risk.${x}` as UiKey)).join(', '), s: [] }] : []),
      ...(drying.schedule ? [{ label: 'tech.schedule' as UiKey, value: drying.schedule.replace(/(\d) (?=°C|%)/g, `$1${NBSP}`).replace(/ \/ /g, `${NBSP}/${NBSP}`).split(' · '), s: [] }] : []),
      ...word('tech.blunting', 'tech.blunting', machining.blunting),
      ...(machining.silicaPct !== null ? [{ label: 'tech.silica' as UiKey, value: `${num(lang, machining.silicaPct, 2)}${NBSP}%`, s: [] }] : []),
      ...word('tech.gluing', 'tech.gluing', machining.gluing),
      ...word('tech.bending', 'tech.bending', machining.bending),
    ] },
    { title: 'tech.trade', s: hs.s, note: hs.note?.[lang], rows: [
      ...code('tech.hs.logs', hs.logs), ...code('tech.hs.sawn', hs.sawn), ...code('tech.hs.veneer', hs.veneer),
      ...(hs.euDuty ? [{ label: 'tech.duty' as UiKey, value: [`${hs.euDuty.map((v) => num(lang, v, v % 1 ? 1 : 0, true)).join(' / ')}${NBSP}%`, ...(Math.max(...hs.euDuty) > 0 ? [t(lang, 'tech.duty.origin')] : [])], s: [] }] : []),
      ...(density.typical !== null ? [{ label: 'tech.load' as UiKey, value: t(lang, 'tech.load.value', { m3: containerLoads(density.typical).join(' / ') }), s: [] }] : []),
    ] },
  ] as Group[]).filter((g) => g.rows.length);
}
