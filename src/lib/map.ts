import { geoEqualEarth, geoPath, type GeoPermissibleObjects } from 'd3-geo';

export const MAP_W = 1200;
export const MAP_H = 560;

/** Equal Earth keeps countries at their true relative size, so Africa is not shrunk next to Europe. */
const projection = geoEqualEarth().rotate([-11, 0]).scale(218).translate([MAP_W / 2, MAP_H / 2 + 28]);
const toPath = geoPath(projection).digits(1);

export const project = (lon: number, lat: number): [number, number] => projection([lon, lat])!;
export const shapePath = (shape: GeoPermissibleObjects): string => toPath(shape) ?? '';

/** Radius in map pixels for size bands 1 to 5. Area grows about 1.9 times per band. */
export const radius = (weight: number): number => 3.4 * Math.sqrt(1.9 ** (weight - 1));

export interface Dot { id: string; x: number; y: number; r: number }

/** Sets sellers of one town on a ring around it, each on its own side. x and y stay the true place; dx and dy are the push away from it. */
export function spread<T extends Dot>(dots: T[], gap = 9): (T & { dx: number; dy: number })[] {
  const towns = Map.groupBy(dots, (d) => `${Math.round(d.x / 3)},${Math.round(d.y / 3)}`);
  return [...towns.values()].flatMap((town) => {
    const n = town.length;
    const [x, y] = [town.reduce((sum, d) => sum + d.x, 0) / n, town.reduce((sum, d) => sum + d.y, 0) / n];
    const turn = (d: T) => Math.atan2(d.y - y, d.x - x);
    const ring = [...town].sort((a, b) => turn(a) - turn(b) || a.id.localeCompare(b.id));
    const push = n > 1 ? Math.min(gap, gap / 2 / Math.sin(Math.PI / n)) : 0;
    return ring.map((d, i) => {
      const angle = turn(ring[0]) + (2 * Math.PI * i) / n;
      return { ...d, dx: push * Math.cos(angle), dy: push * Math.sin(angle) };
    });
  });
}

/** The enlargement and the middle of a view that holds all these places. */
export function view(places: { x: number; y: number }[]): { k: number; x: number; y: number } {
  const [xs, ys] = [places.map((p) => p.x), places.map((p) => p.y)];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { k: Math.min(24, 0.85 / Math.max((x1 - x0) / MAP_W, (y1 - y0) / MAP_H)), x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}

export interface SellerFilter { wood?: string; type?: string; form?: string; region?: string }

export function filterSellers<T extends { woods: string[]; forms: string[]; group?: string; type: string; region: string }>(sellers: T[], f: SellerFilter): T[] {
  return sellers.filter((s) =>
    (!f.wood || s.woods.includes(f.wood)) &&
    (!f.type || s.type === f.type || s.group === f.type) &&
    (!f.form || s.forms.includes(f.form)) &&
    (!f.region || s.region === f.region));
}
