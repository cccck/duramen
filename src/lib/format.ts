import { num, type Lang } from './i18n.ts';
import type { Range } from './data.ts';
import rates from '../data/rates.json' with { type: 'json' };

/** One board foot is 144 cubic inches. */
export const BOARD_FEET_PER_M3 = 423.776;
/** U+00A0 keeps a figure and its unit on one line. */
const NBSP = '\u00a0';

export const range = (lang: Lang, [min, max]: Range, unit: string): string =>
  `${min === max ? num(lang, min, 2) : `${num(lang, min, 2)}–${num(lang, max, 2)}`}${NBSP}${unit}`;

/** Two significant figures: a converted guide price must not look more exact than it is. */
const round = (value: number): number => { const step = 10 ** (Math.floor(Math.log10(value)) - 1); return Math.round(value / step) * step; };

export const boardFeetToM3 = ([min, max]: Range): Range =>
  [round(min * BOARD_FEET_PER_M3 * rates.eurPerUsd), round(max * BOARD_FEET_PER_M3 * rates.eurPerUsd)];

export const host = (url: string): string => new URL(url).hostname.replace(/^www\./, '');
