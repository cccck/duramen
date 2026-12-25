import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGS, num, t, ui } from '../src/lib/i18n.ts';
import { allRoutes, href, joinBase, sameIn } from '../src/lib/routes.ts';

test('every interface text exists in all three languages', () => {
  for (const [key, value] of Object.entries(ui)) {
    for (const lang of LANGS) assert.ok(value[lang]?.trim(), `${key} has no ${lang}`);
  }
});

test('t fills placeholders and rejects unknown keys', () => {
  assert.equal(t('en', 'woods.count', { n: 3 }), 'Woods: 3');
  assert.throws(() => t('es', 'nope' as never));
});

test('counters need no plural form', () => {
  for (const key of ['woods.count', 'wood.sellers.all', 'sellers.count'] as const) for (const lang of LANGS) assert.match(ui[key][lang], /: \{n\}$| \(\{n\}\)$/, `${key} in ${lang}`);
});

test('every language separates thousands from four digits up', () => {
  const written = (n: number, digits = 0) => LANGS.map((lang) => num(lang, n, digits));
  assert.deepEqual(written(999), ['999', '999', '999']);
  assert.deepEqual(written(4740), ['4.740', '4,740', '4\u00a0740']);
  assert.deepEqual(written(1250.5, 1), ['1.250,5', '1,250.5', '1\u00a0250,5']);
});

test('localized addresses', () => {
  assert.equal(href('es', 'home'), '/');
  assert.equal(href('en', 'home'), '/en/');
  assert.equal(href('es', 'wood', 'teak'), '/maderas/teca/');
  assert.equal(href('en', 'wood', 'teak'), '/en/woods/teak/');
  assert.ok(href('cs', 'wood', 'teak').startsWith('/cs/dreva/'));
  assert.throws(() => href('es', 'wood', 'no-such-wood'));
});

test('addresses work under any repository name', () => {
  assert.equal(joinBase('/repo/', '/maderas/'), '/repo/maderas/');
  assert.equal(joinBase('/repo', '/maderas/'), '/repo/maderas/');
  assert.equal(joinBase('/', '/maderas/'), '/maderas/');
  assert.equal(joinBase('/repo/', '/'), '/repo/');
});

test('routes are unique and complete', () => {
  const routes = allRoutes();
  const paths = routes.map((r) => r.path ?? '');
  assert.equal(new Set(paths).size, paths.length);
  assert.equal(routes.filter((r) => r.view === 'wood').length, 180);
});

test('switching language stays on the same wood', () => {
  assert.equal(sameIn('cs', { view: 'wood', id: 'teak' }), href('cs', 'wood', 'teak'));
  assert.equal(sameIn('es', { view: 'map' }), href('es', 'map'));
});
