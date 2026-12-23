// Draws the sea chart, ships and town markers onto canvases. No image files needed.
import { isLand, MAP_H, MAP_W, RINGS } from '../sim/geo';

export const PX = 120; // map pixels per map unit
export const WORLD_W = Math.round(MAP_W * PX);
export const WORLD_H = Math.round(MAP_H * PX);
export const TILE = 2048;

const GW = Math.round(MAP_W * 10);
const GH = Math.round(MAP_H * 10);

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

interface Glyph {
  x: number;
  y: number;
  s: number;
  kind: 'tree' | 'hill' | 'field';
}

let coastPath: Path2D | null = null;
let glyphs: Glyph[] = [];
let blotches: { x: number; y: number; r: number; c: string }[] = [];

function landDepth(gx: number, gy: number): number {
  for (let r = 0; r < 7; r++)
    for (let a = 0; a < 8; a++) {
      const x = Math.round(gx + Math.cos((a * Math.PI) / 4) * r);
      const y = Math.round(gy + Math.sin((a * Math.PI) / 4) * r);
      if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
      if (!isLand[y * GW + x]) return r;
    }
  return 7;
}

function prepare(): void {
  const path = new Path2D();
  for (const ring of RINGS) {
    ring.forEach((p, i) => (i ? path.lineTo(p.x * PX, p.y * PX) : path.moveTo(p.x * PX, p.y * PX)));
    path.closePath();
  }
  coastPath = path;

  const r = seeded(4711);
  // Slow noise decides where the hills and forests gather.
  const wave = (x: number, y: number) =>
    Math.sin(x * 0.9 + 1) * Math.cos(y * 1.1) + 0.6 * Math.sin(x * 2.3 + y * 1.7) + 0.4 * Math.cos(y * 3.1 - x);
  for (let i = 0; i < 60000; i++) {
    const x = r() * MAP_W;
    const y = r() * MAP_H;
    const gx = Math.floor(x * 10);
    const gy = Math.floor(y * 10);
    const roll = r();
    if (!isLand[gy * GW + gx]) continue;
    const depth = landDepth(gx, gy);
    const n = wave(x, y);
    if (depth >= 2 && n > 0.55 && roll < 0.1) glyphs.push({ x, y, s: 0.7 + r() * 0.7 + depth * 0.05, kind: 'hill' });
    else if (depth >= 1 && n > -0.5 && roll < 0.62) glyphs.push({ x, y, s: 0.7 + r() * 0.6, kind: 'tree' });
    else if (depth >= 1 && n < -0.9 && roll < 0.05) glyphs.push({ x, y, s: 0.8 + r() * 0.5, kind: 'field' });
  }
  glyphs.sort((a, b) => a.y - b.y);
  for (let i = 0; i < 900; i++)
    blotches.push({
      x: r() * WORLD_W,
      y: r() * WORLD_H,
      r: 60 + r() * 240,
      c: ['rgba(214,196,110,.20)', 'rgba(52,104,58,.22)', 'rgba(120,160,80,.22)'][Math.floor(r() * 3)],
    });
}

/** Paint one tile of the map whose top-left corner is at (ox, oy) in map pixels. */
export function paintTile(ox: number, oy: number, w: number, h: number): HTMLCanvasElement {
  if (!coastPath) prepare();
  const coast = coastPath!;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  c.translate(-ox, -oy);
  c.lineJoin = 'round';

  const sea = c.createLinearGradient(0, 0, WORLD_W * 0.4, WORLD_H);
  sea.addColorStop(0, '#1f6f8f');
  sea.addColorStop(0.5, '#1a6488');
  sea.addColorStop(1, '#17597c');
  c.fillStyle = sea;
  c.fillRect(ox, oy, w, h);

  // Shallows glow turquoise around the coasts.
  for (const [width, color] of [
    [150, 'rgba(42,140,160,.30)'],
    [96, 'rgba(56,164,174,.32)'],
    [54, 'rgba(88,192,190,.38)'],
    [26, 'rgba(140,220,206,.50)'],
  ] as const) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(coast);
  }
  c.lineWidth = 7;
  c.strokeStyle = '#efe0ae';
  c.stroke(coast);

  c.save();
  c.clip(coast);
  c.fillStyle = '#7fa556';
  c.fillRect(ox, oy, w, h);
  for (const b of blotches) {
    if (b.x + b.r < ox || b.x - b.r > ox + w || b.y + b.r < oy || b.y - b.r > oy + h) continue;
    const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, b.c.replace(/[\d.]+\)$/, '0)'));
    c.fillStyle = g;
    c.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  c.lineWidth = 16;
  c.strokeStyle = 'rgba(222,206,142,.45)';
  c.stroke(coast);
  c.lineWidth = 6;
  c.strokeStyle = 'rgba(236,220,164,.8)';
  c.stroke(coast);

  for (const g of glyphs) {
    const x = g.x * PX;
    const y = g.y * PX;
    if (x < ox - 40 || x > ox + w + 40 || y < oy - 40 || y > oy + h + 40) continue;
    if (g.kind === 'tree') {
      c.fillStyle = 'rgba(38,70,36,.35)';
      c.beginPath();
      c.ellipse(x + 1.5, y + 2, 4 * g.s, 2.2 * g.s, 0, 0, 7);
      c.fill();
      c.fillStyle = g.s > 1 ? '#4c7d42' : '#5b8d4a';
      c.beginPath();
      c.arc(x, y - 1.5, 3.3 * g.s, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(178,206,120,.45)';
      c.beginPath();
      c.arc(x - 1, y - 2.7, 1.5 * g.s, 0, 7);
      c.fill();
    } else if (g.kind === 'hill') {
      const s = g.s * 13;
      c.fillStyle = '#8d9a5a';
      c.beginPath();
      c.moveTo(x - s, y);
      c.quadraticCurveTo(x - s * 0.35, y - s * 0.5, x, y - s);
      c.quadraticCurveTo(x + s * 0.45, y - s * 0.4, x + s, y);
      c.fill();
      c.fillStyle = 'rgba(58,66,38,.42)';
      c.beginPath();
      c.moveTo(x, y - s);
      c.quadraticCurveTo(x + s * 0.45, y - s * 0.4, x + s, y);
      c.lineTo(x + s * 0.15, y);
      c.quadraticCurveTo(x + s * 0.2, y - s * 0.5, x, y - s);
      c.fill();
    } else {
      c.strokeStyle = 'rgba(178,150,66,.5)';
      c.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(x - 9, y + i * 3);
        c.lineTo(x + 7, y - 4 + i * 3);
        c.stroke();
      }
    }
  }
  c.restore();
  c.lineWidth = 1.2;
  c.strokeStyle = 'rgba(92,78,40,.65)';
  c.stroke(coast);
  return canvas;
}

function blank(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w * 2;
  canvas.height = h * 2;
  const c = canvas.getContext('2d')!;
  c.scale(2, 2);
  c.lineJoin = 'round';
  return [canvas, c];
}

/** Side view of a two-masted trader, bow to the right. 64 x 60, drawn at double size. */
export function paintShip(flag: string, sail = '#f6efdd'): HTMLCanvasElement {
  const [canvas, c] = blank(64, 60);
  // wake
  c.strokeStyle = 'rgba(235,250,250,.75)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(2, 53);
  c.quadraticCurveTo(12, 50, 20, 53);
  c.quadraticCurveTo(34, 57, 58, 52);
  c.stroke();
  // masts and bowsprit
  c.strokeStyle = '#4a321f';
  c.lineWidth = 1.8;
  c.beginPath();
  c.moveTo(22, 44);
  c.lineTo(22, 9);
  c.moveTo(39, 44);
  c.lineTo(39, 6);
  c.moveTo(52, 40);
  c.lineTo(62, 33);
  c.stroke();
  // sails
  const square = (x: number, y: number, w: number, h: number) => {
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.lineTo(x + w / 2, y);
    c.quadraticCurveTo(x + w / 2 + 6, y + h / 2, x + w / 2 + 1, y + h);
    c.lineTo(x - w / 2 + 1, y + h);
    c.quadraticCurveTo(x - w / 2 + 5, y + h / 2, x - w / 2, y);
    c.fillStyle = sail;
    c.fill();
    c.strokeStyle = 'rgba(90,70,45,.7)';
    c.lineWidth = 0.9;
    c.stroke();
  };
  square(22, 13, 11, 9);
  square(22, 24, 15, 13);
  square(39, 10, 12, 10);
  square(39, 22, 17, 15);
  c.beginPath();
  c.moveTo(48, 16);
  c.lineTo(61, 34);
  c.lineTo(49, 38);
  c.closePath();
  c.fillStyle = sail;
  c.fill();
  c.stroke();
  // hull
  c.beginPath();
  c.moveTo(8, 37);
  c.lineTo(17, 38);
  c.lineTo(18, 42);
  c.lineTo(47, 42);
  c.lineTo(55, 38);
  c.quadraticCurveTo(53, 49, 47, 53);
  c.lineTo(15, 53);
  c.quadraticCurveTo(9, 48, 8, 37);
  c.fillStyle = '#6b4427';
  c.fill();
  c.strokeStyle = '#38230f';
  c.lineWidth = 1.2;
  c.stroke();
  c.strokeStyle = '#d9b56a';
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(10.5, 44.5);
  c.lineTo(52, 45);
  c.stroke();
  // flags
  c.fillStyle = flag;
  c.beginPath();
  c.moveTo(39, 1);
  c.lineTo(27, 3.5);
  c.lineTo(39, 7);
  c.fill();
  c.fillRect(0.5, 27, 9, 6.5);
  c.strokeStyle = '#4a321f';
  c.beginPath();
  c.moveTo(9.5, 38);
  c.lineTo(9.5, 26);
  c.stroke();
  return canvas;
}

/** A cluster of houses with the nation's flag. 60 x 48, drawn at double size. */
export function paintTown(flag: string, roof: string, big: boolean): HTMLCanvasElement {
  const [canvas, c] = blank(60, 48);
  const house = (x: number, y: number, w: number, h: number, r = roof) => {
    c.fillStyle = 'rgba(40,40,20,.3)';
    c.fillRect(x + 2, y - h + 3, w + 2, h);
    c.fillStyle = '#f3e8cf';
    c.fillRect(x, y - h, w, h);
    c.fillStyle = r;
    c.beginPath();
    c.moveTo(x - 1.5, y - h);
    c.lineTo(x + w / 2, y - h - w * 0.55);
    c.lineTo(x + w + 1.5, y - h);
    c.fill();
    c.fillStyle = '#6b5136';
    c.fillRect(x + w / 2 - 1.2, y - 4, 2.4, 4);
    c.strokeStyle = 'rgba(70,45,25,.75)';
    c.lineWidth = 0.8;
    c.strokeRect(x, y - h, w, h);
  };
  if (big) {
    c.fillStyle = '#c9bda1';
    c.fillRect(20, 14, 20, 22);
    c.fillStyle = '#b3a687';
    for (let i = 0; i < 4; i++) c.fillRect(19 + i * 6, 10, 4, 5);
    c.strokeStyle = 'rgba(70,55,35,.8)';
    c.lineWidth = 0.9;
    c.strokeRect(20, 14, 20, 22);
  }
  house(6, 32, 10, 8);
  house(43, 33, 10, 8);
  house(14, 41, 12, 10);
  house(33, 42, 13, 10);
  if (!big) house(24, 31, 11, 9);
  const top = big ? -1 : 2;
  c.strokeStyle = '#4a321f';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(30, 18);
  c.lineTo(30, top + 1);
  c.stroke();
  c.fillStyle = flag;
  c.fillRect(30.7, top + 1, 12, 7.5);
  c.strokeStyle = 'rgba(40,25,10,.6)';
  c.lineWidth = 0.7;
  c.strokeRect(30.7, top + 1, 12, 7.5);
  return canvas;
}

export function paintWave(): HTMLCanvasElement {
  const [canvas, c] = blank(26, 8);
  c.strokeStyle = 'rgba(220,245,245,.9)';
  c.lineWidth = 1.4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(2, 5);
  c.quadraticCurveTo(7, 1, 12, 5);
  c.quadraticCurveTo(18, 1, 24, 5);
  c.stroke();
  return canvas;
}
