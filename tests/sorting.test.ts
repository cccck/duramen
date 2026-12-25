import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lightness, parseDocument, sortWoods } from '../src/lib/data.ts';
import { regionOf } from '../src/lib/regions.ts';

const wood = (id: string, janka: number | null) => ({ id, janka, density: { min: 1, max: 1, typical: 500 }, price: { band: 1 } }) as any;

test('a wood with no figure goes last in both directions', () => {
  const list = [wood('a', null), wood('b', 5000), wood('c', 900)];
  assert.deepEqual(sortWoods(list, 'janka', 'desc').map((w) => w.id), ['b', 'c', 'a']);
  assert.deepEqual(sortWoods(list, 'janka', 'asc').map((w) => w.id), ['c', 'b', 'a']);
});

test('front matter and body are split', () => {
  assert.deepEqual(parseDocument('---\ndeck: "Uno: dos"\n---\n\nTexto.\n', 'x'), { deck: 'Uno: dos', body: 'Texto.' });
  assert.throws(() => parseDocument('sin cabecera', 'x.md'), /x\.md/);
});

test('lightness runs from ebony to maple', () => {
  assert.ok(lightness('#1a1512') < lightness('#5b4030'));
  assert.ok(lightness('#5b4030') < lightness('#e8d5b5'));
});

test('every country code has a region', () => {
  assert.equal(regionOf('ES'), 'europe');
  assert.equal(regionOf('MX'), 'latin-america');
  assert.throws(() => regionOf('ZZ'));
});
