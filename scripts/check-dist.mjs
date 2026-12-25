// Walks the built site and fails on anything a visitor would notice: dead links, missing files, leftovers.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('dist');
const base = `/${(process.env.BASE_PATH || '/').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');
const problems = new Set();
const files = fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name));
const known = new Set(files.map((f) => path.relative(root, f).split(path.sep).join('/')));
const pages = files.filter((f) => f.endsWith('.html'));
const html = new Map(pages.map((f) => [path.relative(root, f).split(path.sep).join('/'), fs.readFileSync(f, 'utf8')]));
const ids = new Map([...html].map(([name, text]) => [name, new Set([...text.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
const decode = (s) => s.replace(/&#38;|&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');

let links = 0;
for (const [name, text] of html) {
  const report = (what) => problems.add(`${name}: ${what}`);
  if (/PLACEHOLDER|undefined<|>NaN|\[object Object\]/.test(text)) report('leftover text');
  if (!/<html lang="(es|en|cs)"/.test(text)) report('no language');
  if ((text.match(/<h1[\s>]/g) ?? []).length !== 1) report('needs exactly one main heading');
  for (const [tag] of text.matchAll(/<img\b[^>]*>/g)) if (!/\salt(=|\s|>)/.test(tag)) report(`picture without alt text: ${tag.slice(0, 90)}`);
  for (const [, url] of text.matchAll(/\ssrc="(http:[^"]*)"/g)) report(`file from an insecure address: ${url}`);
  const own = new Set();
  for (const [, id] of text.matchAll(/\sid="([^"]+)"/g)) { if (own.has(id)) report(`id used twice: ${id}`); own.add(id); }

  const found = [...text.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => m[1]);
  for (const [, set] of text.matchAll(/\ssrcset="([^"]*)"/g)) found.push(...set.split(',').map((part) => part.trim().split(/\s+/)[0]));
  for (const [, url] of text.matchAll(/url\(([^)]+)\)/g)) found.push(url.replace(/^['"]|['"]$/g, ''));
  for (const raw of found) {
    const url = decode(raw);
    if (/^(https?:|mailto:|data:)/.test(url)) continue;
    links += 1;
    const [address, hash] = url.split('#');
    const file = address.split('?')[0];
    let target = name;
    if (file) {
      if (!file.startsWith(base)) { report(`link outside ${base}: ${url}`); continue; }
      const inside = decodeURIComponent(file.slice(base.length));
      target = inside === '' || inside.endsWith('/') ? `${inside}index.html` : inside;
      if (!known.has(target)) { report(`nothing at ${url}`); continue; }
    }
    if (hash && ids.has(target) && !ids.get(target).has(decodeURIComponent(hash))) report(`no such place on the page: ${url}`);
  }
}

const size = files.reduce((sum, f) => sum + fs.statSync(f).size, 0);
if (size > 950e6) problems.add(`The site weighs ${Math.round(size / 1e6)} MB; GitHub Pages allows 1 GB`);
for (const f of files) if (fs.statSync(f).size > 95e6) problems.add(`${path.relative(root, f)} is too big for GitHub`);

if (problems.size) {
  console.error([...problems].slice(0, 60).join('\n'));
  console.error(`\n${problems.size} problem(s)`);
  process.exit(1);
}
console.log(`${pages.length} pages, ${links} internal links and files, ${Math.round(size / 1e6)} MB: all in order`);
