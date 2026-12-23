// Supply, demand and prices. Pure functions over a town's stock.
import { G, GOODS, goodIndex } from './goods';
import { TOWNS } from './towns';

export interface TownState {
  pop: number;
  stock: number[];
  /** 0..1 rolling average of how well the town's needs are met. */
  wellbeing: number;
}

const OVERPRODUCTION = 1.15;
const COVER_DAYS = 26; // days of demand a town likes to keep in store
export const CONVOY_DAYS = 24; // days between European convoys at a governor town

const zero = () => new Array<number>(G).fill(0);
const makes = TOWNS.map((t) => t.makes.map((id) => goodIndex[id]));
const inputs = GOODS.map((g) => Object.entries(g.inputs ?? {}).map(([id, n]) => [goodIndex[id], n] as const));

const FOUNDING_POP = TOWNS.reduce((n, t) => n + t.pop, 0);
/** How much the whole Caribbean has grown since the start; Europe sends more as it does. */
export const growthOf = (towns: TownState[]) => towns.reduce((n, t) => n + t.pop, 0) / FOUNDING_POP;

/** Daily output per good at each town's founding population. */
const output = TOWNS.map(zero);
/** Barrels of each import a convoy lands per visit. */
export const convoyCargo = TOWNS.map(zero);

// Set production so that, across the whole Caribbean, supply slightly exceeds demand.
{
  const demand = zero();
  for (const t of TOWNS)
    GOODS.forEach((g, i) => (demand[i] += (g.use * t.pop) / 1000 + (t.governor ? (g.exported ?? 0) : 0)));
  // Finished goods first: their output decides how much raw material is needed.
  const order = GOODS.map((_, i) => i).sort((a, b) => inputs[b].length - inputs[a].length);
  for (const g of order) {
    const total = demand[g] * OVERPRODUCTION;
    for (const [input, n] of inputs[g]) demand[input] += total * n;
    const makers = TOWNS.map((t, i) => ({ i, w: Math.sqrt(t.pop) })).filter(({ i }) =>
      GOODS[g].category === 'import' ? TOWNS[i].governor : makes[i].includes(g),
    );
    const weight = makers.reduce((s, m) => s + m.w, 0);
    for (const m of makers) {
      const share = (total * m.w) / weight;
      if (GOODS[g].category === 'import') convoyCargo[m.i][g] = share * CONVOY_DAYS;
      else output[m.i][g] = share;
    }
  }
}

export const isMadeIn = (town: number, good: number) => makes[town].includes(good);

/** Barrels per day a town uses, workshops and exports included. */
export function dailyDemand(town: number, s: TownState, good: number): number {
  const g = GOODS[good];
  let d = (g.use * s.pop) / 1000;
  if (TOWNS[town].governor && g.exported) d += g.exported;
  for (const m of makes[town]) for (const [input, n] of inputs[m]) if (input === good) d += output[town][m] * n;
  return d;
}

/** The stock at which a good costs its base price. */
export function targetStock(town: number, s: TownState, good: number): number {
  return Math.max(
    10,
    dailyDemand(town, s, good) * COVER_DAYS + output[town][good] * 9 + convoyCargo[town][good] * 0.45,
  );
}

/** Price multiplier for a stock level relative to target: 2 when empty, 1 at target, falling to 0.5. */
export const priceCurve = (x: number) => 0.5 + 1.5 * Math.exp(-1.0986 * x);

export function priceAt(town: number, s: TownState, good: number, stock = s.stock[good]): number {
  return GOODS[good].price * priceCurve(stock / targetStock(town, s, good));
}

/** Gold to buy (n > 0) or earn from selling (n < 0) barrels, with each barrel moving the price. */
export function quote(town: number, s: TownState, good: number, n: number, spread: number): number {
  const target = targetStock(town, s, good);
  let stock = s.stock[good];
  let sum = 0;
  for (let i = 0; i < Math.abs(n); i++) {
    stock += n > 0 ? -0.5 : 0.5;
    sum += GOODS[good].price * priceCurve(Math.max(0, stock) / target);
    stock += n > 0 ? -0.5 : 0.5;
  }
  return Math.round(sum * (n > 0 ? 1 + spread : 1 - spread));
}

export function newTown(town: number, rand: () => number): TownState {
  const s: TownState = { pop: TOWNS[town].pop, stock: zero(), wellbeing: 0.7 };
  for (let g = 0; g < G; g++) {
    const t = targetStock(town, s, g);
    s.stock[g] = Math.round(t * (output[town][g] > 0 ? 1.7 + rand() * 1.3 : 0.25 + rand() * 0.9));
  }
  return s;
}

/** One day of production, consumption and growth. */
export function townDay(town: number, s: TownState): void {
  const size = s.pop / TOWNS[town].pop;
  for (const g of makes[town]) {
    // Workshops slow down when the warehouses are full.
    const fill = s.stock[g] / targetStock(town, s, g);
    let made = output[town][g] * size * Math.min(1, Math.max(0, (4.5 - fill) / 1.5));
    // Without imported materials a workshop still gets by on what the countryside supplies.
    const byCountryside = made * 0.45;
    for (const [input, n] of inputs[g]) made = Math.min(made, s.stock[input] / n);
    made = Math.max(made, byCountryside);
    for (const [input, n] of inputs[g]) s.stock[input] = Math.max(0, s.stock[input] - made * n);
    s.stock[g] += made;
  }
  let met = 0;
  let need = 0;
  GOODS.forEach((g, i) => {
    let want = (g.use * s.pop) / 1000;
    const weight = g.category === 'essential' ? 3 : 1;
    need += weight;
    met += weight * Math.min(1, s.stock[i] / (want * 6 + 0.01));
    if (TOWNS[town].governor && g.exported) want += g.exported;
    s.stock[i] = Math.max(0, s.stock[i] - want);
  });
  s.wellbeing += (met / need - s.wellbeing) * 0.05;
  const growth = (s.wellbeing - 0.74) * 0.001;
  s.pop = Math.min(TOWNS[town].pop * 2, Math.max(TOWNS[town].pop * 0.6, s.pop * (1 + growth)));
}
