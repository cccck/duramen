# Duramen

An atlas of sixty commercial woods for people who buy and sell timber: for each wood an illustrated article, a technical sheet, sales arguments and claims, legal status, prices and a recording; for all of them a comparison table, a guide to telling them apart, pages on buying and selling, and a world map of sellers. Spanish by default, with English and Czech on every page.

It is a static site built with [Astro](https://astro.build). There is no server, no database, no cookie and no key.

## Put it online

1. Create an empty repository on GitHub and push this folder to its default branch. The folder holds about 380 MB, most of it recordings and photos, so the first push takes a while. On a free account the repository has to be public for GitHub Pages.
2. In the repository, open **Settings → Pages** and choose **GitHub Actions** as the source.
3. Open **Actions → Build and publish → Run workflow** (or push again).

The site appears at `https://<you>.github.io/<repository>/`. The workflow asks GitHub for that address and writes it into every link, so there is no setting to change. After renaming the repository or adding a domain of your own, run the workflow once more (step 3): until then the site has no styles, photos or working links. Until step 2 is done the workflow still runs and checks everything; it just doesn't publish.

Every push runs the tests, builds the site and checks every link inside it, every photo and every recording. Links to other websites are not checked. A pull request does the same without publishing.

## Work on it

Needs Node 24 or newer.

```bash
npm ci
npm run dev
```

`npm test` checks the texts, data, photos and recordings. `npm run build` writes the site to `dist/`, and `npm run check` looks for dead links between its pages and for missing files.

| What | Where |
|---|---|
| Articles | `src/content/<es, en, cs>/woods/<id>.md` |
| Narrations, shown under each player | `src/content/<language>/scripts/<id>.txt` |
| Guide, buying, selling, method | `src/content/<language>/pages/` |
| Texts of the interface | `src/i18n/ui.ts` |
| Order, names and addresses of the woods | `src/data/woods-index.json` |
| Figures, prices, legal status, sources | `src/data/woods/<id>.json` |
| Technical sheet: strength, shrinkage, durability, drying, customs codes | `src/data/tech/<id>.json` |
| Which wood for which job (table on the selling page) | `src/data/uses.json` |
| What producing countries let out (logs, sawn, papers) | `src/data/export.json` |
| Sellers | `src/data/sellers.json` |
| Photo credits | `src/data/photos.json`, files in `public/photos/` |
| Recordings | `src/data/audio.json`, files in `public/audio/` |
| Exchange rates used for conversions | `src/data/rates.json` |

### Writing an article

Links to other woods are `[teca](wood:teak)`, links to pages `[antes de comprar](page:market)`. A side note is

```
:::nota[Título]
Texto.
:::
```

and `::photo{kind=tree}` or `::photo{kind=object}` places a photo. A link to a wood that does not exist stops the build.

### Technical sheets

Every figure in `src/data/tech/<id>.json` is `{"v": value, "s": [1, 3]}`, where `s` points to the numbered entries under `sources` in the same file. Leave out a figure rather than guess it: the page skips what is missing. That goes for the entries under `figures`; in the other groups keep the field and write `null`, or `[]` for a list. All three customs codes are required.

### Adding a seller

Copy an entry in `src/data/sellers.json`. `weight` is the size of the circle: 1 under 300 m³ a year, 2 up to 3,000, 3 up to 20,000, 4 up to 100,000, 5 above. Houses that sell nothing but sandalwood or agarwood are sized by the value of their sales instead: under €300,000, up to 3, 20 and 100 million, and above. Set `weightBasis` to `published` only when `quantity.source` links to the figure. The map takes at most 250 entries.

### Recording again

`tools/audio/` holds the scripts that made the recordings with a free speech model on this computer, and explains how to use another voice.

## Licences

The photos carry the licences listed on the site's credits page; most ask you to keep the author's name. Prices, laws and company details were gathered in December 2026 and go out of date: check them before relying on them.
