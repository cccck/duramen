import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeNotes } from '../src/lib/margin.ts';

const text = (height: number) => ({ height }), note = (height: number) => ({ note: true, height });

test('a side note in the middle of a chapter stands beside its paragraph', () => {
  assert.deepEqual(placeNotes([text(400), note(250), text(400)]), ['side']);
});

test('a side note at the end hangs from the foot of its own chapter, not beside the next one', () => {
  assert.deepEqual(placeNotes([text(600), note(250)]), ['foot']);
  assert.deepEqual(placeNotes([text(600), note(250), text(20)]), ['foot']);
});

test('a chapter shorter than its note keeps the note in the text', () => {
  assert.deepEqual(placeNotes([text(180), note(250)]), ['text']);
});

test('two notes never fight for the same spot', () => {
  assert.deepEqual(placeNotes([text(600), note(250), note(250)]), ['foot', 'text']);
  assert.deepEqual(placeNotes([text(300), note(250), text(150), note(250)]), ['text', 'foot']);
  assert.deepEqual(placeNotes([text(300), note(250), text(700), note(250)]), ['side', 'foot']);
});
