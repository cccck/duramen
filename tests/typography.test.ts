import { test } from 'node:test';
import assert from 'node:assert/strict';
import { curl, tie, tieAll } from '../src/lib/typography.ts';
import { renderArticle } from '../src/lib/markdown.ts';
import { getPage, getWoodText } from '../src/lib/data.ts';

const _ = '\u00a0';

test('Czech one-letter words stay with the word that follows', () => {
  assert.equal(tie('cs', 'Roste v Barmě a v Laosu, o teku i o dubu.'), `Roste v${_}Barmě a${_}v${_}Laosu, o${_}teku i${_}o${_}dubu.`);
  assert.equal(tie('cs', 'V Praze (s daní) „z lesa“'), `V${_}Praze (s${_}daní) „z${_}lesa“`);
});

test('longer words, other languages and web addresses are left alone', () => {
  assert.equal(tie('cs', 'dvakrát na pile'), 'dvakrát na pile');
  assert.equal(tie('es', 'Va a Laos y a Java'), 'Va a Laos y a Java');
  assert.equal(tie('cs', 'https://example.org/a-v-b'), 'https://example.org/a-v-b');
});

test('a figure is never parted from its unit, nor a Czech thousand from its hundreds', () => {
  assert.equal(tie('en', '640 kg/m³ at 12 % and 45 mm'), `640${_}kg/m³ at 12${_}% and 45${_}mm`);
  assert.equal(tie('es', 'de 2 mm a 3 m³'), `de 2${_}mm a 3${_}m³`);
  assert.equal(tie('cs', '1 200 eur a 26 000 kg'), `1${_}200${_}eur a${_}26${_}000${_}kg`);
  assert.equal(tie('en', 'in 2026 the 3 mills'), 'in 2026 the 3 mills');
  assert.equal(tie('es', 'según EN 350 y BS 5756, en CU 4'), `según EN${_}350 y BS${_}5756, en CU${_}4`);
  assert.equal(tie('en', 'stakes of 50 × 50 mm, blocks of 150 × 40 × 40 mm'), `stakes of 50${_}×${_}50${_}mm, blocks of 150${_}×${_}40${_}×${_}40${_}mm`);
  assert.equal(tie('en', '140 × 0.36 × 3 ÷ 100 = 1.5 mm'), `140 × 0.36 × 3 ÷ 100 = 1.5${_}mm`);
});

test('a Czech day stays with its month', () => {
  assert.equal(tie('cs', 'Platí od 30. prosince 2026, tedy od 1. 1. 2027.'), `Platí od 30.${_}prosince 2026, tedy od 1. 1. 2027.`);
  assert.equal(tie('cs', 'v roce 2026. Února se to netýká'), `v${_}roce 2026. Února se to netýká`);
});

test('typed apostrophes are printed as apostrophes', () => {
  assert.equal(curl("I've got two dollars' worth of 'oak'"), 'I’ve got two dollars’ worth of ‘oak’');
});

test('whole records are tied, each language by its own rule', () => {
  assert.deepEqual(tieAll({ text: { es: 'a Laos', en: 'a mill', cs: 'v Laosu' }, url: 'https://x.org', n: 3, list: [{ cs: 's dubem', es: 'a', en: 'b' }] }),
    { text: { es: 'a Laos', en: 'a mill', cs: `v${_}Laosu` }, url: 'https://x.org', n: 3, list: [{ cs: `s${_}dubem`, es: 'a', en: 'b' }] });
});

test('articles are tied without changing the address of a heading', () => {
  const { html, headings } = renderArticle('## Co se děje v lese\n\nTeak v Barmě.', { lang: 'cs' });
  assert.equal(headings[0].id, 'co-se-děje-v-lese');
  assert.match(html, /v\u00a0lese<\/h2>/);
  assert.match(html, /v\u00a0Barmě/);
});

test('headers of articles and pages arrive tied', () => {
  const loose = /(?<![\p{L}\p{N}])[ksvzouai] \p{L}/iu;
  const { body, script, ...head } = getWoodText('teak', 'cs');
  assert.doesNotMatch(JSON.stringify(head), loose);
  assert.doesNotMatch(getPage('method', 'cs').deck, loose);
});
