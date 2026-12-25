import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderArticle } from '../src/lib/markdown.ts';

const photo = { kind: 'tree', alt: 'A teak tree', caption: 'Teak in Java.', credit: 'Ana <b>X</b>', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', page: 'https://example.org/p', src: '/photos/teak/tree-800.webp', srcset: '', width: 800, height: 600 };
const ctx = { lang: 'es' as const, photos: { tree: photo } };

test('side notes become asides', () => {
  const { html } = renderArticle('Texto.\n\n:::nota[Por qué flota]\nEs *ligera*.\n:::', ctx);
  assert.match(html, /<aside class="note text" aria-label="Por qué flota"><p class="note-title">Por qué flota<\/p>\s*<p>Es <em>ligera<\/em>\.<\/p>\s*<\/aside>/);
});

test('wood: links point to the page in the same language', () => {
  assert.match(renderArticle('Ver la [teca](wood:teak).', ctx).html, /<a href="[^"]*\/maderas\/teca\/">teca<\/a>/);
  assert.match(renderArticle('See the [map](page:map).', { ...ctx, lang: 'en' }).html, /href="[^"]*\/en\/map\/"/);
});

test('a link to an unknown wood stops the build', () => {
  assert.throws(() => renderArticle('[x](wood:unobtainium)', ctx), /unobtainium/);
});

test('outside links open safely', () => {
  assert.match(renderArticle('[CITES](https://cites.org)', ctx).html, /rel="noopener external"/);
});

test('photos carry alt text, caption and credit, escaped', () => {
  const { html } = renderArticle('::photo{kind=tree}', ctx);
  assert.match(html, /<figure class="photo photo-tree">/);
  assert.match(html, /alt="A teak tree"/);
  assert.match(html, /Ana &#x3C;b>X|Ana &lt;b/);
  assert.match(html, /CC BY 4\.0/);
});

test('a missing photo is left out instead of breaking the page', () => {
  assert.doesNotMatch(renderArticle('A\n\n::photo{kind=object}\n\nB', ctx).html, /figure/);
});

test('raw HTML in articles is not passed through', () => {
  assert.doesNotMatch(renderArticle('<script>alert(1)</script>', ctx).html, /<script/);
});

test('ordinary colons and times survive the directive syntax', () => {
  assert.match(renderArticle('A las 10:30, proporción 1:4 y precio :alto.', ctx).html, /10:30, proporción 1:4 y precio :alto/);
});

test('headings are listed for the contents rail', () => {
  const { headings } = renderArticle('## Uno\n\ntexto\n\n## Dos y medio\n\ntexto', ctx);
  assert.deepEqual(headings, [{ id: 'uno', text: 'Uno' }, { id: 'dos-y-medio', text: 'Dos y medio' }]);
});

test('a table gets a box of its own to scroll in, named after the heading above it', () => {
  const { html } = renderArticle('## Del bosque\n\n### Al puerto\n\n| Paso | Importe |\n|---|---|\n| Tala | 90 € |', ctx);
  assert.match(html, /<div class="table" tabindex="0" role="region" aria-label="Al puerto"><table>[\s\S]*<td>90\u00a0€<\/td>[\s\S]*<\/table><\/div>/);
});

test('a table with an empty corner names its rows in the first column', () => {
  const { html } = renderArticle('| | Sapele | Sipo |\n|---|---|---|\n| Density | 640 | 620 |', { lang: 'en' });
  assert.doesNotMatch(html, /<th[^>]*><\/th>/);
  assert.match(html, /<td><\/td>\s*<th>Sapele<\/th>/);
  assert.match(html, /<th scope="row">Density<\/th>\s*<td>640<\/td>/);
  const named = renderArticle('| Wood | Density |\n|---|---|\n| Sapele | 640 |', { lang: 'en' }).html;
  assert.match(named, /<th>Wood<\/th>/);
  assert.match(named, /<td>Sapele<\/td>/);
});
