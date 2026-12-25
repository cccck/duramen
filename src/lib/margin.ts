/**
 * Where the side notes of a chapter stand on a wide screen. A note must stay beside its own chapter and may not run into another one,
 * so its place is worked out from the length of the text: heights are estimates in pixels for the wide layout of article.css.
 */
export type Place = 'side' | 'foot' | 'text';
export interface Block { note?: boolean; height: number }

/** article.css pulls a note in the margin up by 12rem, so that it stands beside the paragraph before it. */
const LIFT = 192;
const GAP = 40;
/** A note may stand this much higher than the heading of its chapter. */
const SPILL = 10;

/** One place for each note, in order: beside its paragraph, hung from the foot of the chapter, or left in the text. */
export function placeNotes(blocks: Block[]): Place[] {
  const places: Place[] = [];
  let ceiling = Infinity;
  for (let i = blocks.length - 1; i >= 0; i--) {
    if (!blocks[i].note) continue;
    const flow = (list: Block[]) => list.reduce((sum, b) => sum + (b.note ? 0 : b.height), 0);
    const before = flow(blocks.slice(0, i)), after = flow(blocks.slice(i + 1)), { height } = blocks[i];
    const fits = (top: number) => top + height + GAP <= ceiling;
    const beside = before - LIFT, foot = before + after - height;
    // Two notes in a row would fight for the same spot: the second one stays in the text.
    if (blocks[i - 1]?.note) places.unshift('text');
    else if (beside >= -SPILL && beside + height <= before + after && fits(beside)) { places.unshift('side'); ceiling = beside; }
    else if (ceiling === Infinity && foot >= -SPILL) { places.unshift('foot'); ceiling = foot; }
    else places.unshift('text');
  }
  return places;
}
