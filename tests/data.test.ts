import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { LANGS, countryName, t, type UiKey } from '../src/lib/i18n.ts';
import { getExports, getPage, getScript, getSellers, getUses, getWoods, getWoodText, guideAudio, sellersFor, sizedByValue } from '../src/lib/data.ts';
import { renderArticle } from '../src/lib/markdown.ts';
import { regionOf } from '../src/lib/regions.ts';
import { splitBlocks } from '../src/lib/blocks.ts';
import { CITIES, cityName, placeName } from '../src/lib/cities.ts';

const woods = getWoods();
const sellers = getSellers();
const ids = new Set(woods.map((w) => w.id));
const file = (name: string) => path.join('public', name);
/** Collects every problem first, so one run shows the whole list. */
function report(check: (say: (problem: string) => void) => void) {
  const problems: string[] = [];
  check((p) => problems.push(p));
  assert.equal(problems.length, 0, `\n${problems.slice(0, 40).join('\n')}\n${problems.length} problem(s)`);
}

test('sixty woods, each with sound figures', () => report((say) => {
  if (woods.length !== 60) say(`${woods.length} woods`);
  for (const w of woods) {
    const { min, max, typical } = w.density;
    if (typical !== null && (typical < 80 || typical > 1400)) say(`${w.id}: density ${typical}`);
    if (typical !== null && min !== null && max !== null && (typical < min || typical > max)) say(`${w.id}: density ${typical} outside ${min}–${max}`);
    if (w.janka !== null && (w.janka < 200 || w.janka > 21000)) say(`${w.id}: hardness ${w.janka}`);
    for (const p of ['stability', 'workability'] as const) if (w[p] !== null && ![1, 2, 3, 4, 5].includes(w[p]!)) say(`${w.id}: ${p} ${w[p]}`);
    if (![1, 2, 3, 4, 5].includes(w.price.band)) say(`${w.id}: price band ${w.price.band}`);
    if (!w.countries.length) say(`${w.id}: no countries`);
    w.countries.forEach(regionOf);
    for (const u of w.uses) for (const l of LANGS) t(l, `use.${u}` as UiKey);
    if (!w.hex.length || w.hex.some((h) => !/^#[0-9a-f]{6}$/i.test(h))) say(`${w.id}: colours`);
    if (w.related.length < 3 || w.related.some((r) => !ids.has(r) || r === w.id)) say(`${w.id}: related ${w.related}`);
    if (!w.sources.length || w.sources.some((s) => !/^https?:\/\//.test(s.url) || !s.title)) say(`${w.id}: sources`);
  }
}));

test('every wood has an article and a narration in three languages', () => report((say) => {
  for (const w of woods) for (const lang of LANGS) {
    const text = getWoodText(w.id, lang);
    const name = `${lang}/${w.id}`;
    if (/PLACEHOLDER/.test(JSON.stringify(text))) { say(`${name}: not written yet`); continue; }
    for (const field of ['deck', 'origin', 'colour', 'smell', 'texture', 'price', 'legal', 'anatomy', 'drying', 'machining', 'finishing', 'service', 'grading', 'order', 'refuse', 'body', 'script'] as const) if (!text[field]) say(`${name}: ${field} is missing`);
    if ((text.identify?.length ?? 0) < 4 || (text.lookalikes?.length ?? 0) < 2) say(`${name}: too little to recognise it by`);
    for (const l of [...(text.lookalikes ?? []), ...(text.instead ?? [])]) if (l.id && !ids.has(l.id)) say(`${name}: unknown wood ${l.id}`);
    if ((text.sell?.length ?? 0) < 3 || (text.claims?.length ?? 0) < 2 || (text.instead?.length ?? 0) < 2) say(`${name}: too little for the person who sells it`);
    const { words, headings } = renderArticle(text.body, { lang });
    if (words < (w.featured ? 1250 : 780)) say(`${name}: only ${words} words`);
    if (headings.length < 3) say(`${name}: only ${headings.length} sections`);
    if (/\d/.test(text.script)) say(`${name}: narration has digits`);
  }
}));

test('guide, buying, selling and method pages exist in three languages and use known blocks', () => report((say) => {
  for (const lang of LANGS) {
    for (const key of ['guide', 'market', 'sell', 'method'] as const) {
      const page = getPage(key, lang);
      if (/PLACEHOLDER/.test(JSON.stringify(page))) { say(`${lang}/${key}: not written yet`); continue; }
      for (const b of splitBlocks(page.body)) {
        if (b.kind === 'text') renderArticle(b.value, { lang });
        else if (!(b.kind === 'diagram' ? ['trunk', 'cuts', 'pores'] : ['risk', 'uses', 'export']).includes(b.name)) say(`${lang}/${key}: unknown ${b.kind} ${b.name}`);
      }
    }
    if (/\d|PLACEHOLDER/.test(getScript('guide', lang))) say(`${lang}: guide narration`);
  }
}));

test('every recording exists, is a real MP3 and lasts as long as the page says', () => report((say) => {
  for (const lang of LANGS) for (const [id, audio] of [['guide', guideAudio()] as const, ...woods.map((w) => [w.id, w.audio] as const)]) {
    const name = file(`audio/${lang}/${id}.mp3`);
    if (!audio[lang]) { say(`${lang}/${id}: no recording`); continue; }
    if (!fs.existsSync(name)) { say(`${name} is missing`); continue; }
    const size = fs.statSync(name).size;
    const head = fs.readFileSync(name).subarray(0, 3);
    if (!(head.toString('latin1') === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0))) say(`${name} is not an MP3`);
    const perSecond = size / audio[lang]!;
    if (audio[lang]! < 45 || perSecond < 3500 || perSecond > 17000) say(`${name}: ${audio[lang]} s, ${size} bytes`);
  }
}));

test('every photo is on disk with its credit, licence and words', () => report((say) => {
  for (const w of woods) {
    if (!Object.keys(w.photos).length) say(`${w.id}: no photo at all`);
    for (const crop of ['tile.webp', 'social.jpg', ...(w.photos.grain ? ['strip.webp', 'bar.webp'] : [])]) if (!fs.existsSync(file(`photos/${w.id}/${crop}`))) say(`${w.id}: ${crop} is missing`);
    for (const [kind, p] of Object.entries(w.photos)) {
      if (!p) continue;
      for (const width of p.widths) if (!fs.existsSync(file(`${p.base}-${width}.webp`))) say(`${p.base}-${width}.webp is missing`);
      if (!p.credit || !p.license || !/^https:\/\//.test(p.page)) say(`${w.id}/${kind}: credit`);
      if (!/^(CC0|CC BY( |-SA )|Public domain|No restrictions)/i.test(p.license)) say(`${w.id}/${kind}: licence ${p.license}`);
      if (/^CC BY/.test(p.license) && !p.licenseUrl) say(`${w.id}/${kind}: licence link`);
      for (const lang of LANGS) if (!p.alt[lang] || !p.caption[lang]) say(`${w.id}/${kind}: words in ${lang}`);
    }
  }
}));

test('sellers: at most 250, reachable data, honest figures', () => report((say) => {
  if (sellers.length > 250 || sellers.length < 200) say(`${sellers.length} sellers`);
  if (new Set(sellers.map((s) => s.id)).size !== sellers.length) say('an id is used twice');
  if (new Set(sellers.map((s) => s.url)).size !== sellers.length) say('a website is used twice');
  for (const s of sellers) {
    if (!/^https?:\/\//.test(s.url)) say(`${s.id}: website ${s.url}`);
    if (Math.abs(s.lat) > 75 || Math.abs(s.lon) > 180 || (!s.lat && !s.lon)) say(`${s.id}: place`);
    if (!s.woods.length || s.woods.some((w) => !ids.has(w))) say(`${s.id}: woods ${s.woods}`);
    if (![1, 2, 3, 4, 5].includes(s.weight)) say(`${s.id}: size ${s.weight}`);
    if (s.weightBasis === 'published' && !s.quantity?.source) say(`${s.id}: published volume without a source`);
    if (s.price && (!/^https?:\/\//.test(s.price.source) || !s.price.examples.length)) say(`${s.id}: price without a source`);
    for (const e of s.price?.examples ?? []) { if (!(e.amount > 0)) say(`${s.id}: price ${e.amount}`); if (!s.woods.includes(e.wood)) say(`${s.id}: price for ${e.wood}, which it does not list`); for (const l of LANGS) t(l, `unit.${e.unit}` as UiKey); }
    for (const f of s.forms) t('es', `form.${f}` as UiKey);
    for (const lang of LANGS) {
      if (countryName(lang, s.country) === s.country) say(`${s.id}: country ${s.country}`);
      if (!s.summary[lang] || !s.weightWhy[lang]) say(`${s.id}: words in ${lang}`);
    }
    if (s.summary.es === s.summary.en || s.summary.cs === s.summary.en) say(`${s.id}: summary not translated`);
  }
}));

test('towns with a Spanish or Czech name: only towns that have a seller', () => report((say) => {
  const towns = new Set(sellers.map((s) => s.city));
  for (const [town, [es, cs]] of Object.entries(CITIES)) {
    if (!towns.has(town)) say(`${town} has no seller`);
    if (es === town && cs === town) say(`${town} needs no entry`);
  }
  assert.deepEqual(LANGS.map((l) => cityName(l, 'Vienna')), ['Viena', 'Vienna', 'Vídeň']);
  assert.equal(cityName('es', 'Hamburg, New York'), 'Hamburg, Nueva York');
  assert.equal(placeName('cs', 'Prague', 'CZ'), 'Praha, Česko');
  assert.equal(placeName('es', 'Singapore', 'SG'), 'Singapur');
}));

// for these two a long search found no more sellers that could be verified; their pages say so
const HARD_TO_FIND: Record<string, number> = { huanghuali: 0, zitan: 1 };
test('only houses that live on sandalwood and agarwood are sized by value', () => {
  assert.equal(sizedByValue({ woods: ['agarwood', 'sandalwood'] }), true);
  assert.equal(sizedByValue({ woods: ['sandalwood', 'teak'] }), false);
  const by = (id: string) => sizedByValue(sellers.find((s) => s.id === id)!);
  assert.deepEqual(['arabian-oud', 'silvalis', 'kerala-forest-department'].map(by), [true, true, false]);
});

test('every wood that may be traded has sellers on the map', () => report((say) => {
  for (const w of woods) {
    const n = sellersFor(w.id).length;
    if (w.tier !== 'common' && w.legal.risk < 4 && n < (HARD_TO_FIND[w.id] ?? 2)) say(`${w.id}: ${n} sellers`);
    if (w.tier === 'common' && n < 3) say(`${w.id}: ${n} sellers`);
  }
}));

test('the table of uses names only woods of this site, in three languages', () => report((say) => {
  if (getUses().length < 12) say(`${getUses().length} uses`);
  for (const u of getUses()) {
    if (u.fits.length < 2) say(`${u.id}: ${u.fits.length} woods`);
    for (const id of [...u.fits, ...u.avoid.map((a) => a.id)]) if (!ids.has(id)) say(`${u.id}: unknown wood ${id}`);
    if (u.avoid.some((a) => u.fits.includes(a.id))) say(`${u.id}: a wood both fits and does not`);
    for (const lang of LANGS) if (!u.name[lang] || !u.decides[lang] || u.avoid.some((a) => !a.why[lang])) say(`${u.id}: words in ${lang}`);
  }
}));

test('export rules: one entry per producing country, in three languages, with sources', () => report((say) => {
  const rules = getExports();
  if (rules.length < 30) say(`${rules.length} countries`);
  if (new Set(rules.map((r) => r.country)).size !== rules.length) say('a country is listed twice');
  for (const r of rules) {
    if (countryName('es', r.country) === r.country) say(`country ${r.country}`);
    for (const k of ['logs', 'sawn'] as const) t('es', `export.${r[k]}` as UiKey);
    for (const lang of LANGS) if (!r.rule[lang] || !r.papers[lang] || (r.watch && !r.watch[lang])) say(`${r.country}: words in ${lang}`);
    if (!r.sources.length || r.sources.some((s) => !/^https?:\/\//.test(s.url))) say(`${r.country}: sources`);
  }
}));
