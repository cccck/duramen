const BASIC: Record<string, string> = { đ: 'd', ß: 'ss', ł: 'l', ø: 'o', æ: 'ae' };
/** Lower case without accents, so "teca" finds "Teca", "orech" finds "Ořech" and "hojbjerg" finds "Højbjerg". */
export const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[đßłøæ]/g, (c) => BASIC[c]);

/** Every typed word must begin some word of the entry. */
export function matches(entry: string, query: string): boolean {
  const words = entry.split(/[^\p{L}\p{N}]+/u);
  return plain(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean).every((q) => words.some((w) => w.startsWith(q)));
}
