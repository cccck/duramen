import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkDirective from 'remark-directive';
import remarkRehype from 'remark-rehype';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';
import type { Lang } from './i18n.ts';
import { placeNotes, type Block } from './margin.ts';
import { VIEWS, asset, href, type View } from './routes.ts';
import { tie } from './typography.ts';

export interface Photo {
  kind: string; src: string; srcset: string; width: number; height: number;
  alt: string; caption: string; credit: string; license: string; licenseUrl?: string | null; page: string;
}
export interface ArticleContext { lang: Lang; photos?: Record<string, Photo | undefined> }
export interface Article { html: string; headings: { id: string; text: string }[]; words: number }

const el = (tagName: string, properties: Record<string, unknown>, children: unknown[] = []) => ({ type: 'element', tagName, properties, children });
const text = (value: string) => ({ type: 'text', value });

/** <figure> with caption and the credit its licence asks for. */
function figure(photo: Photo) {
  return el('figure', { className: ['photo', `photo-${photo.kind}`] }, [
    el('img', { src: asset(photo.src), srcSet: photo.srcset || undefined, sizes: photo.srcset ? '(min-width: 70rem) 44rem, 94vw' : undefined, width: photo.width, height: photo.height, alt: photo.alt, loading: 'lazy', decoding: 'async' }),
    el('figcaption', {}, [
      text(`${photo.caption} `),
      el('span', { className: ['credit'] }, [
        el('a', { href: photo.page, rel: 'noopener external' }, [text(photo.credit)]),
        text(', '),
        photo.licenseUrl ? el('a', { href: photo.licenseUrl, rel: 'noopener external' }, [text(photo.license)]) : text(photo.license),
      ]),
    ]),
  ]);
}

const plainText = (node: any): string => node.value ?? (node.children ?? []).map(plainText).join('');

/** Turns :::nota and ::photo into page elements; puts back colons that were only punctuation. */
function directives(ctx: ArticleContext) {
  return (tree: any, file: any) => {
    const source = String(file);
    visit(tree, (node: any, index: number | undefined, parent: any) => {
      if (!parent || index === undefined) return;
      if (node.type === 'containerDirective' && node.name === 'nota') {
        const label = node.children[0]?.data?.directiveLabel ? node.children[0] : null;
        if (label) label.data = { ...label.data, hProperties: { className: ['note-title'] } };
        node.data = { hName: 'aside', hProperties: { className: ['note'], ...(label && { ariaLabel: plainText(label) }) } };
      } else if (node.type === 'leafDirective' && node.name === 'photo') {
        const photo = ctx.photos?.[node.attributes?.kind ?? ''];
        if (!photo) { parent.children.splice(index, 1); return index; }
        const f = figure(photo) as any;
        node.data = { hName: f.tagName, hProperties: f.properties, hChildren: f.children };
      } else if (/Directive$/.test(node.type)) {
        const raw = source.slice(node.position.start.offset, node.position.end.offset);
        parent.children.splice(index, 1, node.type === 'textDirective' ? { type: 'text', value: raw } : { type: 'paragraph', children: [{ type: 'text', value: raw }] });
        return index + 1;
      }
    });
  };
}

function links(ctx: ArticleContext) {
  return (tree: any) => {
    visit(tree, 'link', (node: any) => {
      const [, scheme, rest] = /^(wood|page):([^#]+(?:#.+)?)$/.exec(node.url) ?? [];
      if (!scheme) {
        if (!/^https:\/\//.test(node.url)) throw new Error(`Links must be https, wood: or page:, got "${node.url}"`);
        node.data = { hProperties: { rel: 'noopener external' } };
        return;
      }
      const [target, hash] = rest.split('#');
      if (scheme === 'page' && !VIEWS.includes(target as View)) throw new Error(`No page called "${target}"`);
      node.url = scheme === 'wood' ? href(ctx.lang, 'wood', target, hash) : href(ctx.lang, target as View, undefined, hash);
    });
  };
}

/** An empty corner means the first column names the rows: the corner is no heading, and the names are. */
function nameRows(table: any) {
  const cells = (row: any) => row.children.filter((c: any) => c.type === 'element');
  const rows: any[] = []; visit(table, 'element', (n: any) => { if (n.tagName === 'tr') rows.push(n); });
  const corner = cells(rows[0])[0];
  if (plainText(corner).trim()) return;
  corner.tagName = 'td';
  for (const row of rows.slice(1)) { const name = cells(row)[0]; name.tagName = 'th'; name.properties = { ...name.properties, scope: 'row' }; }
}

/** Height of a block in the wide layout, in pixels: 78 characters to a line of text, 33 to a line of a side note. */
function measure(n: any): Block {
  const chars = plainText(n).length, lines = (perLine: number) => Math.ceil(chars / perLine);
  if (n.properties?.className?.includes('note')) return { note: true, height: lines(33) * 22.5 + 75 };
  if (n.tagName === 'h2') return { height: 65 };
  if (n.tagName === 'figure') { const { width, height } = n.children[0].properties; return { height: (672 * height) / width + lines(95) * 21 + 85 }; }
  if (n.tagName === 'div') { let rows = 0; visit(n, 'element', (x: any) => { if (x.tagName === 'tr') rows++; }); return { height: Math.max(rows * 40, lines(75) * 24) + 22 }; }
  return { height: lines(78) * 31 + 22 };
}

/** Puts each chapter, from one h2 to the next, in a box of its own and tells its side notes where to stand. */
function chapters() {
  return (tree: any) => {
    const boxes: any[] = [];
    for (const n of tree.children) {
      if (n.type !== 'element') continue;
      if (n.tagName === 'h2' || !boxes.length) boxes.push(el('div', { className: ['chapter'] }));
      boxes.at(-1).children.push(n);
    }
    for (const { children } of boxes) {
      const places = placeNotes(children.map(measure));
      for (const n of children) if (n.properties?.className?.includes('note')) n.properties.className.push(places.shift());
    }
    tree.children = boxes;
  };
}

export function renderArticle(markdown: string, ctx: ArticleContext): Article {
  const headings: Article['headings'] = [];
  let words = 0;
  const html = unified()
    .use(remarkParse).use(remarkGfm).use(remarkDirective)
    .use(directives as any, ctx).use(links as any, ctx)
    .use(remarkRehype).use(rehypeSlug)
    .use(() => (tree: any) => {
      const plain = (n: any): string => n.value ?? (n.children ?? []).map(plain).join('');
      let above = '';
      visit(tree, 'element', (n: any, index: number | undefined, parent: any) => {
        if (/^h\d$/.test(n.tagName)) above = plain(n);
        if (n.tagName === 'h2') headings.push({ id: n.properties.id, text: above });
        // Wide tables scroll on their own, so a phone never scrolls the whole page sideways. The box is named after the heading above it.
        if (n.tagName === 'table') nameRows(n);
        if (n.tagName === 'table' && parent) parent.children[index!] = el('div', { className: ['table'], tabIndex: 0, ...(above && { role: 'region', ariaLabel: above }) }, [n]);
      });
      words = plain(tree).split(/\s+/).filter(Boolean).length;
      visit(tree, 'text', (n: any) => { n.value = tie(ctx.lang, n.value); });
    })
    .use(chapters as any)
    .use(rehypeStringify)
    .processSync(markdown);
  return { html: String(html), headings, words };
}
