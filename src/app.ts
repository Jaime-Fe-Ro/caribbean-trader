// Shared state that ties the simulation, the map and the interface together.
import type { Hover, MapScene } from './map/MapScene';
import type { Point } from './sim/geo';
import { Game, type World } from './sim/game';

const SAVE_KEY = 'caribbean-trader-save';

export const app = {
  game: null as Game | null,
  map: null as MapScene | null,
  /** 0 is paused. */
  speed: 0,
  lastSpeed: 1,
  /** A route to show on the chart before the player agrees to sail it. */
  preview: null as Point[] | null,
  // Filled in by the interface.
  hover: (_h: Hover, _x: number, _y: number): void => {},
  click: (_h: Hover, _at: Point): void => {},
  /** A finger tap: it shows what is there first, since a finger cannot hover. */
  tap: (_h: Hover, _at: Point): void => {},
  afterStep: (): void => {},
  onMapReady: (): void => {},
};

export function setSpeed(s: number): void {
  app.speed = s;
  if (s) app.lastSpeed = s;
}

export function save(): boolean {
  if (!app.game) return false;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(app.game.world));
    return true;
  } catch {
    return false;
  }
}

let soon = 0;
export function saveSoon(): void {
  clearTimeout(soon);
  soon = window.setTimeout(save, 2000);
}

/** Read a saved game, or null if the text is not one. */
export function parse(raw: string): Game | null {
  try {
    const world = JSON.parse(raw) as World;
    return world.version === 1 && world.player && world.towns?.length ? new Game(world) : null;
  } catch {
    return null;
  }
}

export function loadSave(): Game | null {
  try {
    return parse(localStorage.getItem(SAVE_KEY) ?? '');
  } catch {
    return null;
  }
}

/** Hand the game over as a file: the share sheet on a phone, a download elsewhere. */
export async function sendSave(): Promise<void> {
  if (!app.game) return;
  // Phones only share common file types, so this is a text file.
  const file = new File([JSON.stringify(app.game.world)], 'caribbean-trader-save.txt', { type: 'text/plain' });
  if (matchMedia('(hover: none)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // the player closed the share sheet
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
