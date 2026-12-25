import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGS } from '../src/lib/i18n.ts';
import { getWoods } from '../src/lib/data.ts';
import { containerLoads, durabilityIsEstimate, getTech, techRows, type Tech } from '../src/lib/tech.ts';

const sheet = (over: Partial<Tech> = {}): Tech => ({
  figures: { shrink_r_pct: { v: 2.5, s: [1] }, shrink_t_pct: { v: 5, s: [2] }, mor_mpa: { v: 97.1, s: [1] } },
  durability: { fungi: [1, 3], termites: null, borers: null, treatHeart: 4, treatSap: null, useClass: null, s: [1] },
  strengthClass: [], drying: { speed: null, risks: [], schedule: null, s: [] },
  machining: { blunting: null, silicaPct: null, bending: null, gluing: null, s: [] },
  hs: { logs: null, sawn: '4407.23', veneer: null, note: null, s: [] }, sources: [], ...over,
});
const value = (label: string) => techRows('es', sheet(), { min: 630, max: 720, typical: 655 }).flatMap((g) => g.rows).find((r) => r.label === label)?.value as string | undefined;

test('heavy wood fills a container by weight, light wood by volume', () => {
  assert.deepEqual(containerLoads(900), [28, 24, 21]);
  assert.deepEqual(containerLoads(400), [46, 46, 46]);
});

test('a sheet prints what is known, marks a missing half with a dash and leaves the rest out', () => {
  assert.equal(value('tech.density'), '630–720\u00a0kg/m³, media\u00a0655');
  assert.equal(value('tech.shrink'), '2,5 / 5,0 / –\u00a0%');
  assert.equal(value('tech.ratio'), '2,0');
  assert.equal(value('tech.mor'), '97\u00a0MPa');
  assert.equal(value('tech.load'), '≈ 39 / 33 / 29\u00a0m³ con 26 / 22 / 19,8\u00a0t de carga');
  assert.equal(value('tech.treat'), '4, casi nula / –');
  assert.match(value('tech.fungi')!, /1–3/);
  assert.equal(value('tech.termites'), undefined);
  assert.equal(value('tech.hs.logs'), undefined);
});

test('the EU duty follows the tariff: planing costs 2% only on the woods it names', () => {
  const duty = (id: string) => getTech(id)!.hs.euDuty;
  for (const id of ['teak', 'ipe', 'merbau', 'padauk', 'sapele', 'iroko', 'mahogany', 'khaya']) assert.deepEqual(duty(id), [0, 2, 2.5], id);
  for (const id of ['cumaru', 'jatoba', 'wenge', 'hard-maple']) assert.deepEqual(duty(id), [0, 0, 2.5], id);
  for (const id of ['european-oak', 'european-beech', 'scots-pine']) assert.deepEqual(duty(id), [0, 0, 0], id);
  const row = techRows('es', getTech('ipe')!, { min: 950, max: 1130, typical: 1050 }).flatMap((g) => g.rows).find((r) => r.label === 'tech.duty');
  assert.deepEqual(row?.value, ['0 / 2 / 2,5\u00a0%', '0\u00a0% con origen preferencial']);
});

test('a durability class without a test behind it is called an estimate', () => {
  assert.equal(durabilityIsEstimate({ id: 'pernambuco', durability: 1 }), true);
  assert.equal(durabilityIsEstimate({ id: 'teak', durability: 1 }), false);
  assert.equal(durabilityIsEstimate({ id: 'zitan', durability: null }), false);
});

test('every wood has a technical sheet whose numbers lead to a source', () => {
  const problems: string[] = [];
  for (const w of getWoods()) {
    const tech = getTech(w.id);
    if (!tech) { problems.push(`${w.id}: no technical sheet`); continue; }
    if (!tech.sources.length || tech.sources.some((s) => !s.title || !/^https?:\/\//.test(s.url))) problems.push(`${w.id}: sources`);
    if (tech.figures.janka_n && w.janka !== null && Math.abs(tech.figures.janka_n.v - w.janka) > 0.03 * w.janka) problems.push(`${w.id}: two hardness figures, ${w.janka} and ${tech.figures.janka_n.v}`);
    for (const lang of LANGS) for (const g of techRows(lang, tech, w.density)) for (const r of g.rows) {
      if (/undefined|NaN|null/.test(String(r.value))) problems.push(`${w.id}: ${r.label} prints ${r.value}`);
      if ([...g.s, ...r.s].some((n) => n < 1 || n > tech.sources.length)) problems.push(`${w.id}: ${r.label} points to source ${r.s}`);
    }
    const { logs, sawn, veneer, note, s: from } = tech.hs;
    if (![logs, sawn, veneer].every((c) => c && /^\d{4}\.\d\d/.test(c)) || !from.length) problems.push(`${w.id}: customs codes`);
    if (note && LANGS.some((l) => !note[l])) problems.push(`${w.id}: customs note not in every language`);
    for (const [name, f] of Object.entries(tech.figures)) if (!f!.s.length) problems.push(`${w.id}: ${name} has no source`);
  }
  assert.equal(problems.length, 0, `\n${problems.slice(0, 40).join('\n')}\n${problems.length} problem(s)`);
});
