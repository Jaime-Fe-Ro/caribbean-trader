import * as Phaser from 'phaser';
import type { Npc } from '../sim/game';
import { dist, isLand, MAP_H, MAP_W, TOWN_POS, type Point } from '../sim/geo';
import { NATION_IDS, NATIONS, TOWNS } from '../sim/towns';
import { app } from '../app';
import { paintShip, paintTile, paintTown, paintWave, PX, TILE, WORLD_H, WORLD_W } from './paint';

const SECONDS_PER_DAY = 6; // at normal speed
const ROOFS = { spain: '#c0613c', england: '#7d6a5c', france: '#5a7ba6', netherlands: '#b04a34' };

export type Hover = { kind: 'town'; town: number } | { kind: 'npc'; npc: Npc } | null;

export class MapScene extends Phaser.Scene {
  private towns: { box: Phaser.GameObjects.Container; name: Phaser.GameObjects.Text }[] = [];
  private npcs = new Map<number, Phaser.GameObjects.Image>();
  private ship!: Phaser.GameObjects.Image;
  private ring!: Phaser.GameObjects.Graphics;
  private course!: Phaser.GameObjects.Graphics;
  private waves: { img: Phaser.GameObjects.Image; phase: number }[] = [];
  private follow = true;
  private press: { x: number; y: number; lx: number; ly: number; moved: boolean } | null = null;
  private pinch = 0; // distance between two fingers, 0 when not pinching
  private targetZoom = 1;
  private dpr = 1;

  constructor() {
    super('map');
  }

  create(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    for (let y = 0; y < WORLD_H; y += TILE)
      for (let x = 0; x < WORLD_W; x += TILE) {
        const key = `sea-${x}-${y}`;
        // Tiles overlap by two pixels so no seam shows when zoomed.
        this.textures.addCanvas(key, paintTile(x, y, Math.min(TILE + 2, WORLD_W - x), Math.min(TILE + 2, WORLD_H - y)));
        this.add.image(x, y, key).setOrigin(0);
      }
    this.textures.addCanvas('wave', paintWave());
    for (const n of NATION_IDS) {
      this.textures.addCanvas(`ship-${n}`, paintShip(NATIONS[n].color));
      for (const big of [0, 1]) this.textures.addCanvas(`town-${n}-${big}`, paintTown(NATIONS[n].color, ROOFS[n], !!big));
    }
    this.textures.addCanvas('ship-player', paintShip('#1d2b33', '#fffaf0'));

    for (let i = 0; i < 260; ) {
      const x = Math.random() * MAP_W;
      const y = Math.random() * MAP_H;
      const near = [0, 0.3, -0.3].some((d) => {
        const gx = Math.floor((x + d) * 10);
        return isLand[Math.floor(y * 10) * Math.round(MAP_W * 10) + gx];
      });
      if (near) continue;
      const img = this.add.image(x * PX, y * PX, 'wave').setScale(0.5).setAlpha(0);
      this.waves.push({ img, phase: Math.random() * 6.3 });
      i++;
    }

    this.course = this.add.graphics();
    TOWNS.forEach((t, i) => {
      const p = TOWN_POS[i];
      const icon = this.add.image(0, 0, `town-${t.nation}-${t.governor ? 1 : 0}`).setScale(t.governor ? 0.56 : 0.46);
      const gap = t.governor ? 34 : 28;
      const side = t.label ?? 'right';
      const name = this.add
        .text(side === 'left' ? -gap : side === 'right' ? gap : 0, side === 'top' ? -gap : side === 'bottom' ? gap - 4 : 0, t.name, {
          fontFamily: '"Palatino Linotype", Palatino, Georgia, serif',
          fontSize: t.governor ? '19px' : '16px',
          fontStyle: 'bold',
          color: '#fffaf0',
          stroke: '#123442',
          strokeThickness: 4,
        })
        .setResolution(2)
        .setOrigin(side === 'left' ? 1 : side === 'right' ? 0 : 0.5, 0.5);
      const box = this.add.container(p.x * PX, p.y * PX, [icon, name]);
      this.towns.push({ box, name });
    });
    this.ring = this.add.graphics();
    this.ship = this.add.image(0, 0, 'ship-player').setVisible(false);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.centerOn(WORLD_W * 0.56, WORLD_H * 0.5);
    this.targetZoom = Math.max(this.minZoom(), (window.innerWidth < 720 ? 0.45 : 0.6) * this.dpr);
    cam.setZoom(this.targetZoom);
    this.bindInput();
    app.map = this;
    app.onMapReady();
  }

  private minZoom(): number {
    return Math.max(this.scale.width / WORLD_W, this.scale.height / WORLD_H);
  }

  centre(zoomIn = false): void {
    this.follow = true;
    if (zoomIn) this.targetZoom = (window.innerWidth < 720 ? 0.7 : 0.95) * this.dpr;
  }

  zoomBy(factor: number): void {
    this.targetZoom = Phaser.Math.Clamp(this.targetZoom * factor, this.minZoom(), 2 * this.dpr);
  }

  private bindInput(): void {
    const cam = this.cameras.main;
    this.input.addPointer(1); // a second finger, for pinching
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (app.game) this.press = { x: p.x, y: p.y, lx: p.x, ly: p.y, moved: this.fingers() > 1 };
      this.pinch = 0;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.fingers() > 1) return this.pinchMove();
      if (this.press && p.isDown) {
        if (Math.hypot(p.x - this.press.x, p.y - this.press.y) > 6 * this.dpr) this.press.moved = true;
        if (this.press.moved) {
          this.follow = false;
          cam.scrollX -= (p.x - this.press.lx) / cam.zoom;
          cam.scrollY -= (p.y - this.press.ly) / cam.zoom;
          this.press.lx = p.x;
          this.press.ly = p.y;
          app.hover(null, 0, 0);
          return;
        }
      }
      if (app.game && !p.wasTouch) app.hover(this.pick(p), p.x / this.dpr, p.y / this.dpr);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const press = this.press;
      this.press = null;
      if (this.pinch) {
        // One finger is still down: let it go on dragging, but never count as a tap.
        this.pinch = 0;
        const rest = [this.input.pointer1, this.input.pointer2].find((f) => f.isDown);
        if (rest) this.press = { x: rest.x, y: rest.y, lx: rest.x, ly: rest.y, moved: true };
        return;
      }
      if (!press || press.moved || !app.game) return;
      const hit = this.pick(p);
      const w = cam.getWorldPoint(p.x, p.y);
      (p.wasTouch ? app.tap : app.click)(hit, { x: w.x / PX, y: w.y / PX });
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.zoomBy(Math.exp(-dy * 0.0012)));
    this.game.canvas.addEventListener('mouseleave', () => app.hover(null, 0, 0));
  }

  private fingers(): number {
    return +this.input.pointer1.isDown + +this.input.pointer2.isDown;
  }

  /** Zoom about the point between two fingers, and move with them. */
  private pinchMove(): void {
    const cam = this.cameras.main;
    const { pointer1: a, pointer2: b } = this.input;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const mx = (a.x + b.x) / 2 - cam.width / 2;
    const my = (a.y + b.y) / 2 - cam.height / 2;
    if (this.pinch && this.press && app.game) {
      this.follow = false;
      const zoom = Phaser.Math.Clamp((cam.zoom * d) / this.pinch, this.minZoom(), 2 * this.dpr);
      cam.scrollX += this.press.lx / cam.zoom - mx / zoom;
      cam.scrollY += this.press.ly / cam.zoom - my / zoom;
      cam.setZoom(zoom);
      this.targetZoom = zoom;
    }
    this.pinch = Math.max(1, d);
    if (this.press) Object.assign(this.press, { lx: mx, ly: my, moved: true });
  }

  private pick(p: Phaser.Input.Pointer): Hover {
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const at: Point = { x: w.x / PX, y: w.y / PX };
    const px = this.dpr / this.cameras.main.zoom / PX; // one screen pixel in map units
    let best: Hover = null;
    let bestD = 30 * px;
    TOWN_POS.forEach((q, i) => {
      const d = dist(at, q);
      if (d < bestD) {
        bestD = d;
        best = { kind: 'town', town: i };
      }
    });
    if (best) return best;
    bestD = 22 * px;
    for (const n of app.game!.world.npcs) {
      const d = dist(at, n);
      if (n.docked === null && d < bestD) {
        bestD = d;
        best = { kind: 'npc', npc: n };
      }
    }
    return best;
  }

  update(time: number, delta: number): void {
    const cam = this.cameras.main;
    const dt = Math.min(delta, 100) / 1000;
    const zoom = Phaser.Math.Clamp(this.targetZoom, this.minZoom(), 2 * this.dpr);
    cam.setZoom(cam.zoom + (zoom - cam.zoom) * Math.min(1, dt * 10));
    const inv = this.dpr / cam.zoom; // keeps markers a readable size at any zoom
    const size = Math.max(0.55, Math.min(2.3, Math.pow(inv, 0.75)));
    const far = cam.zoom / this.dpr < 0.42;

    this.towns.forEach((t, i) => {
      t.box.setScale(size);
      t.name.setVisible(!far || !!TOWNS[i].governor);
    });
    for (const w of this.waves) {
      const s = Math.sin(time / 1400 + w.phase);
      w.img.setAlpha(Math.max(0, s) * 0.35);
      w.img.x += dt * 2.5 * Math.cos(app.game?.world.wind.to ?? 3);
    }

    const game = app.game;
    if (!game) return;
    if (app.speed > 0) game.step((dt * app.speed) / SECONDS_PER_DAY);
    app.afterStep();

    const seen = new Set<number>();
    for (const n of game.world.npcs) {
      seen.add(n.id);
      let img = this.npcs.get(n.id);
      if (!img) {
        img = this.add.image(0, 0, `ship-${n.nation}`);
        this.npcs.set(n.id, img);
      }
      const visible = n.docked === null;
      img.setVisible(visible);
      if (!visible) continue;
      this.place(img, n.x, n.y, n.heading, time + n.id * 700, 0.24 * size);
    }
    for (const [id, img] of this.npcs)
      if (!seen.has(id)) {
        img.destroy();
        this.npcs.delete(id);
      }

    const p = game.player;
    this.ship.setVisible(true);
    this.children.bringToTop(this.ship);
    // In port, lie beside the town instead of on top of it.
    const berth = p.docked === null ? 0 : (34 * size) / PX;
    this.place(this.ship, p.x + berth, p.y + berth * 0.35, p.heading, time, 0.36 * size);
    this.ring.clear();
    this.ring.lineStyle(2 * inv, 0xfff3c4, 0.85);
    this.ring.strokeEllipse(this.ship.x, this.ship.y + 9 * size, 40 * size, 17 * size);
    this.drawCourse(p, app.preview ?? p.path, inv);

    if (this.follow) {
      const k = Math.min(1, dt * 5);
      cam.scrollX += (p.x * PX - cam.midPoint.x) * k;
      cam.scrollY += (p.y * PX - cam.midPoint.y) * k;
    }
    // Keep the scroll inside the bounds so dragging back responds at once.
    cam.scrollX = cam.clampX(cam.scrollX);
    cam.scrollY = cam.clampY(cam.scrollY);
  }

  private place(img: Phaser.GameObjects.Image, x: number, y: number, heading: number, time: number, scale: number): void {
    img.setPosition(x * PX, y * PX);
    img.setScale(scale);
    img.setFlipX(Math.cos(heading) < -0.02);
    img.setRotation(Math.sin(time / 600) * 0.05);
  }

  private drawCourse(from: Point, path: Point[], inv: number): void {
    const g = this.course;
    g.clear();
    if (!path.length) return;
    g.lineStyle(2.5 * inv, 0xfff6d8, 0.85);
    const dash = 9 * inv;
    const cycle = 16 * inv;
    // Measure back from the destination so the dashes stay put as the ship moves.
    const pts = [...path].reverse().concat([from]);
    let offset = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const ax = pts[i].x * PX;
      const ay = pts[i].y * PX;
      const bx = pts[i + 1].x * PX;
      const by = pts[i + 1].y * PX;
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 0.01) continue;
      const ux = (bx - ax) / len;
      const uy = (by - ay) / len;
      for (let s = -offset; s < len; s += cycle) {
        const s0 = Math.max(0, s);
        const s1 = Math.min(len, s + dash);
        if (s1 > s0) g.lineBetween(ax + ux * s0, ay + uy * s0, ax + ux * s1, ay + uy * s1);
      }
      offset = (offset + len) % cycle;
    }
    const end = path[path.length - 1];
    g.strokeCircle(end.x * PX, end.y * PX, 7 * inv);
  }
}

export function startMap(parent: HTMLElement): Phaser.Game {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#1a6488',
    banner: false,
    audio: { noAudio: true },
    scale: {
      mode: Phaser.Scale.NONE,
      width: Math.round(window.innerWidth * dpr),
      height: Math.round(window.innerHeight * dpr),
      zoom: 1 / dpr,
    },
    scene: MapScene,
  });
  window.addEventListener('resize', () =>
    game.scale.resize(Math.round(window.innerWidth * dpr), Math.round(window.innerHeight * dpr)),
  );
  return game;
}
