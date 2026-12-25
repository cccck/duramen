import { matches } from '../lib/search.ts';

const form = document.querySelector<HTMLFormElement>('[data-woods-filter]')!;
const list = document.querySelector<HTMLElement>('[data-woods]')!;
const count = document.querySelector<HTMLElement>('[data-count]')!;
const none = document.querySelector<HTMLElement>('[data-none]')!;
const items = [...list.children] as HTMLElement[];
const FIELDS = ['q', 'tier', 'use', 'region', 'sort'] as const;
const has = (attribute: string | undefined, value: string) => !value || (attribute ?? '').split(' ').includes(value);

function apply() {
  const f = Object.fromEntries(FIELDS.map((k) => [k, String(new FormData(form).get(k) ?? '')])) as Record<(typeof FIELDS)[number], string>;
  let shown = 0;
  for (const item of items) {
    const d = item.dataset;
    const visible = matches(d.words!, f.q) && has(d.tierName, f.tier) && has(d.uses, f.use) && has(d.regions, f.region);
    item.hidden = !visible;
    if (visible) shown += 1;
  }
  const value = (el: HTMLElement) => (el.dataset[f.sort] ? Number(el.dataset[f.sort]) : -Infinity);
  const sorted = !f.sort ? items : [...items].sort((a, b) => f.sort === 'name' ? a.dataset.name!.localeCompare(b.dataset.name!, document.documentElement.lang) : value(b) - value(a));
  list.append(...sorted);
  count.textContent = count.dataset.text!.replace('#', String(shown));
  none.hidden = shown > 0;
  const query = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
  history.replaceState(null, '', query.size ? `?${query}` : location.pathname);
}

for (const [key, value] of new URLSearchParams(location.search)) {
  const field = form.elements.namedItem(key);
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value = value;
}
form.hidden = false;
form.addEventListener('input', apply);
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('reset', () => setTimeout(apply));
if (location.search) apply();
