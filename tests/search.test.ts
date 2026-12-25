import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matches, plain } from '../src/lib/search.ts';

test('search ignores accents and case and matches word beginnings', () => {
  const entry = plain('Nogal negro Black walnut Ořešák černý Juglans nigra');
  assert.ok(matches(entry, 'nogal'));
  assert.ok(matches(entry, 'OŘEŠÁK'));
  assert.ok(matches(entry, 'oresak cern'));
  assert.ok(matches(entry, ''));
  assert.ok(!matches(entry, 'alnut'));
  assert.ok(!matches(entry, 'nogal teca'));
});

test('letters that are no accented letters are found from any keyboard too', () => {
  const entry = plain('Gỗ Phương Đông, Preußisch Oldendorf, Højbjerg, Łódź');
  for (const typed of ['phuong dong', 'preussisch', 'Preußisch', 'hojbjerg', 'Højbjerg', 'lodz']) assert.ok(matches(entry, typed), typed);
});
