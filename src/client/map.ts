import { select } from 'd3-selection';
import { zoom, zoomIdentity, type D3ZoomEvent } from 'd3-zoom';
import { MAP_H, MAP_W, filterSellers, view } from '../lib/map.ts';
import { matches } from '../lib/search.ts';

const $ = <T extends Element>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;
const form = $<HTMLFormElement>('[data-map-filter]');
const svg = $<SVGSVGElement>('.stage [data-world]');
const stage = $<SVGGElement>('[data-stage]', svg);
const box = $<HTMLElement>('[data-stage-box]');
const tip = $<HTMLElement>('[data-tip]');
const legend = $<HTMLElement>('.legend');
const detail = $<HTMLElement>('[data-detail]');
const slot = $<HTMLElement>('[data-slot]', detail);
const close = $<HTMLButtonElement>('[data-close]', detail);
const count = $<HTMLElement>('[data-count]');
const none = $<HTMLElement>('[data-none]');
const search = $<HTMLInputElement>('[data-search] input');
const start = [...slot.children] as HTMLElement[];
const top = $<HTMLOListElement>('[data-top]', slot);

const pile = [...svg.querySelectorAll<SVGCircleElement>('circle')];
const circles = new Map(pile.map((c) => [c.dataset.id!, c]));
const sellers = [...document.querySelectorAll<HTMLDetailsElement>('.seller')].map((row) => {
  const circle = circles.get(row.id)!;
  const [x, y, dx, dy, r] = circle.dataset.at!.split(' ').map(Number);
  return { id: row.id, row, circle, x, y, dx, dy, r, woods: row.dataset.woods!.split(' '), forms: row.dataset.forms!.split(' '), type: row.dataset.type!, group: row.dataset.group!, region: row.dataset.region!, words: row.dataset.words! };
});
let visible = sellers;
let chosen: string | null = null;

/* ---------- zoom ---------- */

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let scale = 1;
/** Draws the circles for the present view and the size key to match. Circles, and the gaps between sellers of one town, grow far more slowly than the map: a closer view brings each seller nearer to the true place. */
function draw() {
  const swell = scale ** 0.28;
  const grow = swell * Math.max(1, 640 / box.clientWidth);
  legend.style.setProperty('--grow', String(grow));
  for (const { circle, x, y, dx, dy, r } of sellers) {
    circle.setAttribute('cx', String(x + dx * swell / scale));
    circle.setAttribute('cy', String(y + dy * swell / scale));
    circle.setAttribute('r', String(r * grow / scale));
  }
}
addEventListener('resize', draw);
draw();
const behaviour = zoom<SVGSVGElement, unknown>()
  .extent([[0, 0], [MAP_W, MAP_H]]).translateExtent([[0, 0], [MAP_W, MAP_H]]).scaleExtent([1, 24])
  // d3 speeds the wheel up tenfold while Ctrl is held, because a pinch on a trackpad arrives that way in tiny steps. A notch of a mouse wheel is a big step, so no step may zoom by more than 1.4.
  .wheelDelta((event) => Math.max(-0.5, Math.min(0.5, -event.deltaY * (event.deltaMode === 1 ? 0.05 : event.deltaMode ? 1 : 0.002) * (event.ctrlKey ? 10 : 1))))
  // The page keeps scrolling: the wheel zooms only with Ctrl or Cmd, and one finger pans only once zoomed in.
  .filter((event) => event.type === 'wheel' ? event.ctrlKey || event.metaKey : event.type.startsWith('touch') ? event.touches.length > 1 || scale > 1 : !event.button)
  .on('zoom', (event: D3ZoomEvent<SVGSVGElement, unknown>) => {
    const { transform } = event;
    scale = transform.k;
    stage.setAttribute('transform', transform.toString());
    svg.toggleAttribute('data-zoomed', scale > 1);
    draw();
    tip.hidden = true;
  })
  .on('start', (event) => svg.classList.toggle('panning', event.sourceEvent?.type === 'mousedown'))
  .on('end', () => svg.classList.remove('panning'));
const map = select(svg).call(behaviour).on('dblclick.zoom', null);

/** Eases from the present view to the next one. */
function glide(target: typeof zoomIdentity) {
  const from = (svg as any).__zoom as typeof zoomIdentity;
  if (calm) { map.call(behaviour.transform, target); return; }
  const began = performance.now();
  const step = (time: number) => {
    const p = Math.min(1, (time - began) / 450);
    const e = 1 - (1 - p) ** 3;
    const mix = (a: number, b: number) => a + (b - a) * e;
    map.call(behaviour.transform, zoomIdentity.translate(mix(from.x, target.x), mix(from.y, target.y)).scale(mix(from.k, target.k)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Shows a whole region: every seller in it has a place in the picture. */
function frame(region: string) {
  const { k, x, y } = view(sellers.filter((s) => s.region === region));
  glide(zoomIdentity.translate(MAP_W / 2, MAP_H / 2).scale(k).translate(-x, -y));
}

const WAYS: Record<string, [number, number]> = { left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1] };
/** Moves the enlarged map by a third of the view. */
const pan = (way: string) => map.call(behaviour.translateBy, (WAYS[way][0] * MAP_W) / 3 / scale, (WAYS[way][1] * MAP_H) / 3 / scale);

const controls = $<HTMLElement>('.zoom');
controls.hidden = false;
controls.addEventListener('click', (event) => {
  const button = (event.target as Element).closest('button');
  if (button?.dataset.pan) pan(button.dataset.pan);
  else if (button?.dataset.zoom === 'reset') glide(zoomIdentity);
  else if (button) map.call(behaviour.scaleBy, button.dataset.zoom === 'in' ? 1.8 : 1 / 1.8);
});
controls.addEventListener('keydown', (event) => {
  if (scale === 1 || !event.key.startsWith('Arrow') || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  pan(event.key.slice(5).toLowerCase());
});

/* ---------- choosing a seller ---------- */

/** The circle under the pointer or, because small ones are hard to hit, the nearest within a fingertip. */
function nearest({ target, clientX, clientY }: MouseEvent, reach: number) {
  let best = visible.find((s) => s.circle === target) ?? null;
  if (best) return best;
  for (const s of visible) {
    const r = s.circle.getBoundingClientRect();
    const d = Math.hypot(clientX - (r.left + r.right) / 2, clientY - (r.top + r.bottom) / 2) - r.width / 2;
    if (d < reach) { best = s; reach = d; }
  }
  return best;
}

/** Opens a seller's record and takes the reader to the name at its head; without a seller, closes the record. */
function choose(id: string | null, keyboard = false) {
  const old = chosen && circles.get(chosen);
  if (old) {
    old.classList.remove('on');
    old.parentElement!.insertBefore(old, pile[pile.indexOf(old) + 1] ?? null);
  }
  chosen = id;
  const seller = sellers.find((s) => s.id === id);
  close.hidden = !seller;
  history.replaceState(null, '', `${location.pathname}${location.search}${seller ? `#${id}` : ''}`);
  if (!seller) { slot.replaceChildren(...start); return; }
  seller.circle.classList.add('on');
  seller.circle.parentElement!.append(seller.circle);
  slot.replaceChildren($('.entry', seller.row).cloneNode(true));
  const name = $<HTMLElement>('h2', slot);
  name.tabIndex = -1;
  name.focus({ preventScroll: true, focusVisible: keyboard });
  name.scrollIntoView({ block: 'nearest' });
}

svg.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || event.buttons) return;
  const s = nearest(event, 10);
  tip.hidden = !s;
  svg.style.cursor = s ? 'pointer' : '';
  if (!s) return;
  const name = document.createElement('strong');
  name.textContent = $('.name', s.row).textContent;
  tip.replaceChildren(name, $('.place', s.row).textContent!);
  const [area, dot] = [box.getBoundingClientRect(), s.circle.getBoundingClientRect()];
  const left = dot.left - area.left + dot.width / 2;
  const below = dot.bottom - area.top + 8;
  tip.style.top = `${below + tip.offsetHeight > area.height ? dot.top - area.top - 8 - tip.offsetHeight : below}px`;
  tip.style.left = `${Math.max(0, Math.min(left - tip.offsetWidth / 2, area.width - tip.offsetWidth))}px`;
});
svg.addEventListener('pointerleave', () => { tip.hidden = true; });
svg.addEventListener('click', (event) => {
  const s = nearest(event, 16);
  if (s) choose(s.id);
});
/** The keyboard also clicks, but without a count. */
const byKeyboard = (event: MouseEvent) => event.detail === 0;
close.addEventListener('click', (event) => {
  const button = top.querySelectorAll('button')[visible.findIndex((s) => s.id === chosen)];
  choose(null);
  (button ?? detail).focus({ preventScroll: !byKeyboard(event), focusVisible: byKeyboard(event) });
});

/** While no seller is chosen, the panel names the largest of those the filters leave. */
function largest() {
  top.replaceChildren(...visible.slice(0, 6).map((s) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const name = document.createElement('strong');
    name.textContent = $('.name', s.row).textContent;
    const place = document.createElement('span');
    place.textContent = $('.place', s.row).textContent;
    button.type = 'button';
    button.append($('i', s.row).cloneNode(true), name, place);
    button.addEventListener('click', (event) => choose(s.id, byKeyboard(event)));
    item.dataset.group = s.group;
    item.append(button);
    return item;
  }));
  for (const part of start) part.hidden = !visible.length;
}

/* ---------- filters ---------- */

function apply(move: boolean) {
  const data = new FormData(form);
  const [wood, product, type, region] = ['wood', 'form', 'type', 'region'].map((k) => String(data.get(k) ?? ''));
  visible = filterSellers(sellers, { wood, form: product, type, region }).filter((s) => matches(s.words, search.value));
  const shown = new Set(visible.map((s) => s.id));
  for (const s of sellers) {
    s.row.hidden = !shown.has(s.id);
    s.circle.classList.toggle('off', !shown.has(s.id));
  }
  largest();
  count.textContent = count.dataset.text!.replace('#', String(visible.length));
  // No seller anywhere for this wood means its trade is closed, not that the filters are too narrow.
  const closed = Boolean(wood) && !sellers.some((s) => s.woods.includes(wood));
  none.textContent = visible.length ? '' : closed ? none.dataset.banned! : none.dataset.plain!;
  if (closed) {
    const option = $<HTMLOptionElement>(`option[value="${CSS.escape(wood)}"]`, form);
    const link = document.createElement('a');
    link.href = option.dataset.page!;
    link.textContent = option.textContent!.replace(/ \(\d+\)$/, '');
    none.append(' ', link);
  }
  $('[data-none-list]').innerHTML = none.innerHTML;
  if (chosen && !shown.has(chosen)) choose(null);
  const query = new URLSearchParams(Object.entries({ wood, form: product, type, region }).filter(([, v]) => v));
  history.replaceState(null, '', `${location.pathname}${query.size ? `?${query}` : ''}${location.hash}`);
  if (move) region ? frame(region) : glide(zoomIdentity);
}

for (const [key, value] of new URLSearchParams(location.search)) {
  const field = form.elements.namedItem(key);
  if (field instanceof HTMLSelectElement) field.value = value;
}
detail.hidden = false;
search.parentElement!.hidden = false;
form.addEventListener('input', (event) => apply((event.target as HTMLSelectElement).name === 'region'));
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('reset', () => setTimeout(() => { search.value = ''; apply(true); }));
search.addEventListener('input', () => apply(false));
apply(Boolean(new URLSearchParams(location.search).get('region')));

const linked = sellers.find((s) => `#${s.id}` === location.hash);
if (linked) {
  linked.row.removeAttribute('id'); // Otherwise the browser would still jump to the closed row in the list.
  box.scrollIntoView({ block: 'center', behavior: 'instant' });
  if (detail.getBoundingClientRect().top > innerHeight / 2) box.scrollIntoView({ block: 'start', behavior: 'instant' });
  choose(linked.id);
}
