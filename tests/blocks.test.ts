import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitBlocks } from '../src/lib/blocks.ts';

test('long pages split at diagrams and tables, in order', () => {
  assert.deepEqual(splitBlocks('Uno.\n\n::diagram{name=trunk}\n\nDos.\n\n::table{name=risk}\n'), [
    { kind: 'text', value: 'Uno.' }, { kind: 'diagram', name: 'trunk' },
    { kind: 'text', value: 'Dos.' }, { kind: 'table', name: 'risk' },
  ]);
  assert.deepEqual(splitBlocks('Solo texto.'), [{ kind: 'text', value: 'Solo texto.' }]);
});
