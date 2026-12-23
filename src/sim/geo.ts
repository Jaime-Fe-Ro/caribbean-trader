// Map geometry and sea routes. Positions are in "map units": x grows east, y grows
// south, and one unit is one degree of longitude (roughly 105 km).
import coast from '../data/coast.json';
import { TOWNS } from './towns';

export interface Point {
  x: number;
  y: number;
}

const WEST = -98.6;
const NORTH = 31;
const LAT_SCALE = 1.06; // degrees of latitude are longer than degrees of longitude here
export const MAP_W = 40.2;
export const MAP_H = 24.8;

export const project = (lon: number, lat: number): Point => ({ x: lon - WEST, y: (NORTH - lat) * LAT_SCALE });

/** Coast outlines in map units. */
export const RINGS: Point[][] = (coast as number[][][]).map((r) => r.map(([lon, lat]) => project(lon, lat)));

export const TOWN_POS: Point[] = TOWNS.map((t) => project(t.lon, t.lat));

export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function insideAny(p: Point): boolean {
  let inside = false;
  for (const r of RINGS)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i];
      const b = r[j];
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
  return inside;
}

// The coastline data leaves out the smallest islands. Give any town left at sea its own.
for (const [i, p] of TOWN_POS.entries()) {
  if (insideAny(p) || RINGS.some((r) => r.some((q) => dist(p, q) < 0.12))) continue;
  const blob: Point[] = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const r = 0.1 + 0.035 * Math.sin(a * 3 + i) + 0.02 * Math.cos(a * 5 + i * 2);
    blob.push({ x: p.x + Math.cos(a) * r * 1.25, y: p.y + Math.sin(a) * r });
  }
  RINGS.push(blob);
}

// ---------- navigation grid ----------

const CELL = 0.1;
const GW = Math.round(MAP_W / CELL);
const GH = Math.round(MAP_H / CELL);

export const isLand = new Uint8Array(GW * GH);
for (let gy = 0; gy < GH; gy++) {
  const y = (gy + 0.5) * CELL;
  const xs: number[] = [];
  for (const r of RINGS)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i];
      const b = r[j];
      if (a.y > y !== b.y > y) xs.push(((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x);
    }
  xs.sort((a, b) => a - b);
  for (let k = 0; k + 1 < xs.length; k += 2) {
    const from = Math.max(0, Math.ceil(xs[k] / CELL - 0.5));
    const to = Math.min(GW - 1, Math.floor(xs[k + 1] / CELL - 0.5));
    for (let gx = from; gx <= to; gx++) isLand[gy * GW + gx] = 1;
  }
}

const cellOf = (p: Point) => {
  const gx = Math.min(GW - 1, Math.max(0, Math.floor(p.x / CELL)));
  const gy = Math.min(GH - 1, Math.max(0, Math.floor(p.y / CELL)));
  return gy * GW + gx;
};
const centre = (c: number): Point => ({ x: ((c % GW) + 0.5) * CELL, y: (Math.floor(c / GW) + 0.5) * CELL });

// Only water connected to the open Caribbean is navigable. This rules out the Pacific.
const open = new Uint8Array(GW * GH);
{
  const start = cellOf(project(-75, 15));
  const stack = [start];
  open[start] = 1;
  while (stack.length) {
    const c = stack.pop()!;
    const x = c % GW;
    for (const n of [x > 0 ? c - 1 : -1, x < GW - 1 ? c + 1 : -1, c - GW, c + GW])
      if (n >= 0 && n < open.length && !open[n] && !isLand[n]) {
        open[n] = 1;
        stack.push(n);
      }
  }
}

const nearShore = new Uint8Array(GW * GH);
for (let c = 0; c < open.length; c++) {
  if (!open[c]) continue;
  const x = c % GW;
  const y = Math.floor(c / GW);
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < GW && ny < GH && isLand[ny * GW + nx]) nearShore[c] = 1;
    }
}

/** The closest navigable point, or null if there is none within `range` map units. */
export function nearestWater(p: Point, range = 1): Point | null {
  if (p.x < 0 || p.y < 0 || p.x > MAP_W || p.y > MAP_H) return null;
  if (open[cellOf(p)]) return { x: p.x, y: p.y };
  const gx = Math.floor(p.x / CELL);
  const gy = Math.floor(p.y / CELL);
  const reach = Math.ceil(range / CELL);
  let best: Point | null = null;
  let bestD = range;
  for (let y = Math.max(0, gy - reach); y <= Math.min(GH - 1, gy + reach); y++)
    for (let x = Math.max(0, gx - reach); x <= Math.min(GW - 1, gx + reach); x++) {
      const c = y * GW + x;
      if (!open[c]) continue;
      const q = centre(c);
      const d = dist(p, q);
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
  return best;
}

export const HARBOURS: Point[] = TOWN_POS.map((p, i) => {
  const h = nearestWater(p, 1.5);
  if (!h) throw new Error(`${TOWNS[i].name} has no access to the sea`);
  return centre(cellOf(h));
});

const gScore = new Float32Array(GW * GH);
const cameFrom = new Int32Array(GW * GH);
const closed = new Uint8Array(GW * GH);

function clearLine(a: Point, b: Point): boolean {
  const n = Math.ceil(dist(a, b) / (CELL * 0.25));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (!open[cellOf({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })]) return false;
  }
  return true;
}

/** Shortest sea route from a to b (A*), as waypoints after a. Null if unreachable. */
export function findRoute(a: Point, b: Point): Point[] | null {
  const from = nearestWater(a);
  const to = nearestWater(b);
  if (!from || !to) return null;
  if (clearLine(from, to)) return [to];
  const s = cellOf(from);
  const t = cellOf(to);
  gScore.fill(Infinity);
  closed.fill(0);
  const tx = t % GW;
  const ty = Math.floor(t / GW);
  const h = (c: number) => {
    const dx = Math.abs((c % GW) - tx);
    const dy = Math.abs(Math.floor(c / GW) - ty);
    return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy);
  };
  // Binary heap of [cell, priority]
  const heap: number[] = [s];
  const pri: number[] = [h(s)];
  gScore[s] = 0;
  cameFrom[s] = -1;
  const push = (c: number, p: number) => {
    let i = heap.length;
    heap.push(c);
    pri.push(p);
    while (i > 0) {
      const q = (i - 1) >> 1;
      if (pri[q] <= p) break;
      heap[i] = heap[q];
      pri[i] = pri[q];
      i = q;
    }
    heap[i] = c;
    pri[i] = p;
  };
  const pop = () => {
    const top = heap[0];
    const c = heap.pop()!;
    const p = pri.pop()!;
    const n = heap.length;
    if (n) {
      let i = 0;
      for (;;) {
        let k = 2 * i + 1;
        if (k >= n) break;
        if (k + 1 < n && pri[k + 1] < pri[k]) k++;
        if (pri[k] >= p) break;
        heap[i] = heap[k];
        pri[i] = pri[k];
        i = k;
      }
      heap[i] = c;
      pri[i] = p;
    }
    return top;
  };
  while (heap.length) {
    const c = pop();
    if (c === t) break;
    if (closed[c]) continue;
    closed[c] = 1;
    const x = c % GW;
    const y = Math.floor(c / GW);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const n = ny * GW + nx;
        if (!open[n] || closed[n]) continue;
        if (dx && dy && (!open[y * GW + nx] || !open[ny * GW + x])) continue;
        const g = gScore[c] + (dx && dy ? 1.4142 : 1) * (nearShore[n] ? 1.5 : 1);
        if (g < gScore[n]) {
          gScore[n] = g;
          cameFrom[n] = c;
          push(n, g + h(n));
        }
      }
  }
  if (gScore[t] === Infinity) return null;
  const cells: Point[] = [];
  for (let c = t; c !== -1; c = cameFrom[c]) cells.push(centre(c));
  cells.reverse();
  cells[0] = from;
  cells[cells.length - 1] = to;
  // Pull the staircase of cells tight into straight legs.
  const route: Point[] = [];
  let i = 0;
  while (i < cells.length - 1) {
    let j = Math.min(cells.length - 1, i + 150);
    while (j > i + 1 && !clearLine(cells[i], cells[j])) j--;
    route.push(cells[j]);
    i = j;
  }
  return route;
}

const routeCache = new Map<number, Point[]>();
/** Route between two town harbours, cached. */
export function townRoute(a: number, b: number): Point[] {
  const key = a * 1000 + b;
  let r = routeCache.get(key);
  if (!r) {
    r = findRoute(HARBOURS[a], HARBOURS[b]) ?? [];
    routeCache.set(key, r);
    routeCache.set(b * 1000 + a, [...r.slice(0, -1).reverse(), HARBOURS[a]]);
  }
  return r;
}

export function routeLength(from: Point, path: Point[]): number {
  let d = 0;
  let p = from;
  for (const q of path) {
    d += dist(p, q);
    p = q;
  }
  return d;
}
