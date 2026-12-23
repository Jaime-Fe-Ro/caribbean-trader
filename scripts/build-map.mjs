// Cuts the Caribbean out of the Natural Earth 1:10m land data (public domain)
// and writes src/data/coast.json: a list of closed rings of [lon, lat].
// Run with `npm run map` after changing the bounds.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';

const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve('world-atlas/land-10m.json'), 'utf8'));

// A little wider than the playable map so clipped edges stay off screen.
const BOX = { west: -100, east: -57, south: 6, north: 32.5 };
const TOLERANCE = 0.006;
const MIN_AREA = 0.0006;

const land = feature(topo, topo.objects.land);
const polygons = (land.features ?? [land]).flatMap((f) =>
  f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates,
);

function clipEdge(ring, inside, cross) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[(i + ring.length - 1) % ring.length];
    const b = ring[i];
    if (inside(b)) {
      if (!inside(a)) out.push(cross(a, b));
      out.push(b);
    } else if (inside(a)) out.push(cross(a, b));
  }
  return out;
}
const atLon = (x) => (a, b) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
const atLat = (y) => (a, b) => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];

function clip(ring) {
  let r = ring;
  r = clipEdge(r, (p) => p[0] >= BOX.west, atLon(BOX.west));
  if (r.length) r = clipEdge(r, (p) => p[0] <= BOX.east, atLon(BOX.east));
  if (r.length) r = clipEdge(r, (p) => p[1] >= BOX.south, atLat(BOX.south));
  if (r.length) r = clipEdge(r, (p) => p[1] <= BOX.north, atLat(BOX.north));
  return r;
}

function area(r) {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i];
    const b = r[(i + 1) % r.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s / 2);
}

function simplify(points, tol) {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    let best = 0;
    let at = -1;
    for (let k = i + 1; k < j; k++) {
      const [px, py] = points[k];
      const d = len < 1e-9 ? Math.hypot(px - ax, py - ay) : Math.abs((px - ax) * dy - (py - ay) * dx) / len;
      if (d > best) {
        best = d;
        at = k;
      }
    }
    if (best > tol) {
      keep[at] = 1;
      stack.push([i, at], [at, j]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const rings = polygons
  .map((p) => clip(p[0].slice(0, -1)))
  .filter((r) => r.length > 3 && area(r) > MIN_AREA)
  .map((r) => simplify([...r, r[0]], TOLERANCE).slice(0, -1))
  .filter((r) => r.length > 2)
  .map((r) => r.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]));

writeFileSync(new URL('../src/data/coast.json', import.meta.url), JSON.stringify(rings));
console.log(`${rings.length} landmasses, ${rings.reduce((n, r) => n + r.length, 0)} points`);
