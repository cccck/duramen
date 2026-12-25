import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterSellers, project, radius, spread, view, MAP_W, MAP_H } from '../src/lib/map.ts';

test('places land where they should on the map', () => {
  const [madridX, madridY] = project(-3.7, 40.4);
  const [sydneyX, sydneyY] = project(151.2, -33.9);
  assert.ok(madridX < sydneyX && madridY < sydneyY);
  for (const v of [madridX, sydneyX]) assert.ok(v > 0 && v < MAP_W);
  for (const v of [madridY, sydneyY]) assert.ok(v > 0 && v < MAP_H);
});

test('bubble area, not width, grows with weight', () => {
  const r = [1, 2, 3, 4, 5].map(radius);
  for (let i = 1; i < 5; i++) assert.ok(r[i] > r[i - 1]);
  assert.ok(r[4] ** 2 / r[0] ** 2 >= 12, 'the giants must read as giants');
});

test('sellers in one town are pulled apart, a little, and always the same way', () => {
  const pts = Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, x: 100, y: 100, r: 4 }));
  const a = spread(pts, 10), b = spread(pts, 10);
  assert.deepEqual(a, b);
  assert.equal(new Set(a.map((p) => `${p.dx.toFixed(2)},${p.dy.toFixed(2)}`)).size, 6);
  for (const p of a) assert.ok(p.x === 100 && p.y === 100 && Math.hypot(p.dx, p.dy) <= 10.001, 'the true place stays known');
});

test('two in a town share the step between them, and one alone stays put', () => {
  const dots = spread([{ id: 'west', x: 99, y: 100, r: 4 }, { id: 'east', x: 100, y: 100, r: 4 }, { id: 'alone', x: 300, y: 100, r: 4 }], 10);
  const push = Object.fromEntries(dots.map((d) => [d.id, [d.dx, d.dy].map(Math.round)]));
  assert.deepEqual(push, { west: [-5, 0], east: [5, 0], alone: [0, 0] });
});

test('a region view holds every seller in it, Hawaii included', () => {
  const places = [[-155.7, 20], [-63.6, 44.6], [-80.2, 25.8]].map(([lon, lat]) => { const [x, y] = project(lon, lat); return { x, y }; });
  const { k, x, y } = view(places);
  assert.ok(k > 2);
  for (const p of places) assert.ok(Math.abs(p.x - x) * k < MAP_W / 2 && Math.abs(p.y - y) * k < MAP_H / 2);
  assert.equal(view(places.slice(0, 1)).k, 24, 'a single seller is not enlarged without end');
});

const S = [
  { id: 'a', woods: ['teak', 'sapele'], forms: ['sawn', 'veneer'], type: 'trader', region: 'europe' },
  { id: 'b', woods: ['teak'], forms: ['blanks'], type: 'retailer', region: 'north-america' },
] as never[];

test('filters combine', () => {
  assert.deepEqual(filterSellers(S, { wood: 'teak' }).map((s: any) => s.id), ['a', 'b']);
  assert.deepEqual(filterSellers(S, { wood: 'teak', type: 'trader' }).map((s: any) => s.id), ['a']);
  assert.deepEqual(filterSellers(S, { wood: 'teak', form: 'veneer' }).map((s: any) => s.id), ['a']);
  assert.deepEqual(filterSellers(S, { wood: 'zitan' }), []);
  assert.equal(filterSellers(S, {}).length, 2);
});
