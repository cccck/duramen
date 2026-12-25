export type Block = { kind: 'text'; value: string } | { kind: 'diagram' | 'table'; name: string };

/** Splits a long page at its "::diagram{name=…}" and "::table{name=…}" lines. */
export function splitBlocks(body: string): Block[] {
  const parts = body.split(/^::(diagram|table)\{name=([\w-]+)\}[ \t]*$/m);
  const blocks: Block[] = [];
  for (let i = 0; i < parts.length; i += 3) {
    if (parts[i].trim()) blocks.push({ kind: 'text', value: parts[i].trim() });
    if (i + 2 < parts.length) blocks.push({ kind: parts[i + 1] as 'diagram' | 'table', name: parts[i + 2] });
  }
  return blocks;
}
