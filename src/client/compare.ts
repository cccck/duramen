const root = document.querySelector<HTMLElement>('[data-compare]')!;
const bars = root.querySelector<HTMLElement>('[data-bars]')!;
const items = [...bars.querySelectorAll<HTMLElement>('li[data-id]')];
const marker = bars.querySelector('.sink')!;

/** Empty value = no reliable figure: always last. */
const numeric = (value: string | null) => (value ? Number(value) : -Infinity);

function show(property: string) {
  bars.dataset.show = property;
  root.querySelectorAll<HTMLElement>('[data-help]').forEach((p) => { p.hidden = p.dataset.help !== property; });
  const sorted = [...items].sort((a, b) => numeric(b.getAttribute(`data-${property}`)) - numeric(a.getAttribute(`data-${property}`)) || a.dataset.id!.localeCompare(b.dataset.id!));
  bars.append(...sorted, marker);
  for (const item of items) {
    item.querySelector<HTMLElement>('.bar')!.style.width = `${item.getAttribute(`data-${property}-size`)}%`;
    item.querySelector('.value')!.textContent = item.getAttribute(`data-${property}-text`);
  }
  history.replaceState(null, '', `#${property}`);
}

const tabs = root.querySelector<HTMLFieldSetElement>('.tabs')!;
tabs.hidden = false;
tabs.addEventListener('change', (event) => show((event.target as HTMLInputElement).value));
const wanted = tabs.querySelector<HTMLInputElement>(`input[value="${CSS.escape(location.hash.slice(1))}"]`);
if (wanted) { wanted.checked = true; show(wanted.value); }

const table = document.querySelector<HTMLTableElement>('[data-table]')!;
const body = table.tBodies[0];
const groups = document.querySelector<HTMLFieldSetElement>('.groups')!;
groups.hidden = false;
table.dataset.show = groups.querySelector<HTMLInputElement>('input:checked')!.value;
groups.addEventListener('change', (event) => { table.dataset.show = (event.target as HTMLInputElement).value; });
document.querySelector<HTMLElement>('.hint')!.hidden = false;
table.querySelectorAll<HTMLTableCellElement>('thead th').forEach((th, column) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.append(...th.querySelector('span')!.childNodes);
  th.querySelector('span')!.replaceWith(button);
  button.addEventListener('click', () => {
    const named = th.dataset.key === 'name';
    const direction = th.ariaSort === (named ? 'ascending' : 'descending') ? (named ? 'descending' : 'ascending') : (named ? 'ascending' : 'descending');
    table.querySelectorAll('thead th').forEach((other) => other.removeAttribute('aria-sort'));
    th.ariaSort = direction;
    const value = (row: HTMLTableRowElement) => row.cells[column].getAttribute('data-value') ?? '';
    const sign = direction === 'ascending' ? 1 : -1;
    body.append(...[...body.rows].sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      if (named) return sign * x.localeCompare(y, document.documentElement.lang);
      if (!x || !y) return x === y ? 0 : x ? -1 : 1;
      return sign * (Number(x) - Number(y));
    }));
  });
});
