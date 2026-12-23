// The whole game state and every rule that changes it. Nothing in here touches the
// screen, so it can run in tests at thousands of days per second.
import {
  CONVOY_DAYS,
  convoyCargo,
  dailyDemand,
  growthOf,
  newTown,
  priceAt,
  quote,
  targetStock,
  townDay,
  type TownState,
} from './economy';
import { dist, findRoute, HARBOURS, nearestWater, routeLength, townRoute, type Point } from './geo';
import { G, GOODS } from './goods';
import { captainName, personName, shipName } from './names';
import { NATION_IDS, TOWNS, type NationId } from './towns';

export const START_YEAR = 1672;

export interface Ship {
  x: number;
  y: number;
  heading: number;
  path: Point[];
  /** Town the ship lies in, or null at sea. */
  docked: number | null;
  dest: number | null;
  cargo: number[];
}

export interface Npc extends Ship {
  id: number;
  name: string;
  captain: string;
  nation: NationId;
  hold: number;
  speed: number;
  waitUntil: number;
}

export interface Player extends Ship {
  name: string;
  shipName: string;
  nation: NationId;
  gold: number;
  crew: number;
  hull: number;
  /** Average price paid for the cargo aboard. */
  paid: number[];
  refits: Record<RefitId, number>;
  rep: Record<NationId, number>;
  passengers: Passenger[];
  won: boolean;
}

export interface Contract {
  id: number;
  town: number;
  good: number;
  qty: number;
  reward: number;
  /** Day the offer lapses, or the delivery is due once accepted. */
  due: number;
  accepted: boolean;
}

export interface Passenger {
  id: number;
  name: string;
  reason: string;
  dest: number;
  fee: number;
  /** Travel time the passenger allows; becomes `due` once aboard. */
  days: number;
  due: number;
}

export interface Tavern {
  sailors: number;
  travellers: Passenger[];
  rumour: { text: string; day: number } | null;
}

export interface News {
  day: number;
  text: string;
  kind: 'info' | 'good' | 'bad';
}

export interface Known {
  day: number;
  prices: number[];
  /** True if the player only heard about it. */
  hearsay?: boolean;
}

export interface World {
  version: 1;
  rng: number;
  day: number;
  nextId: number;
  wind: { to: number; force: number };
  towns: TownState[];
  taverns: Tavern[];
  npcs: Npc[];
  player: Player;
  contracts: Contract[];
  known: (Known | null)[];
  news: News[];
}

export type RefitId = 'hold' | 'rigging' | 'copper';
export const REFITS: Record<RefitId, { name: string; about: string; costs: number[] }> = {
  hold: { name: 'Larger hold', about: 'Room for 25 more barrels.', costs: [4000, 9000, 18000] },
  rigging: { name: 'Better rigging', about: 'Sails 12% faster.', costs: [5000, 12000] },
  copper: { name: 'Copper sheathing', about: 'The hull wears at half the rate.', costs: [7000] },
};

export const RANKS = [
  { name: 'Skipper', worth: 0 },
  { name: 'Trader', worth: 10000 },
  { name: 'Merchant', worth: 35000 },
  { name: 'Shipowner', worth: 100000 },
  { name: 'Merchant Prince', worth: 250000 },
];

export const MIN_CREW = 3;
export const FULL_CREW = 8;
export const MAX_CREW = 14;
export const CABINS = 2;
export const HIRE_COST = 25;
export const WAGE = 2;
export const RUMOUR_COST = 15;

export type GameEvent =
  | { type: 'docked'; town: number }
  | { type: 'news'; news: News }
  | { type: 'rank'; rank: number }
  | { type: 'won' };

const NPC_COUNT = 40;
const BASE_SPEED = 2.5; // map units per day

export class Game {
  events: GameEvent[] = [];

  constructor(public world: World) {}

  static create(name: string, nation: NationId, ship: string, seed = (Math.random() * 2 ** 31) | 0): Game {
    const game = new Game({
      version: 1,
      rng: seed,
      day: 0,
      nextId: 1,
      wind: { to: Math.PI * 0.95, force: 0.7 },
      towns: [],
      taverns: [],
      npcs: [],
      player: null as unknown as Player,
      contracts: [],
      known: TOWNS.map(() => null),
      news: [],
    });
    const w = game.world;
    w.towns = TOWNS.map((_, i) => newTown(i, game.rand));
    w.taverns = TOWNS.map((_, i) => ({ sailors: 2 + game.int(5), travellers: [game.newTraveller(i)], rumour: null }));
    for (let i = 0; i < NPC_COUNT; i++) w.npcs.push(game.newNpc(i));
    // Let the merchants work for a while so the player joins a settled market.
    for (let i = 0; i < 120; i++) game.step(0.5);
    w.day = 0;
    for (const n of w.npcs) n.waitUntil = Math.min(n.waitUntil, 2);
    w.contracts = [];
    w.news = [];
    game.events = [];
    const home = TOWNS.findIndex((t) => t.governor && t.nation === nation);
    w.player = {
      name,
      shipName: ship,
      nation,
      ...HARBOURS[home],
      heading: 0,
      path: [],
      docked: home,
      dest: null,
      cargo: new Array(G).fill(0),
      paid: new Array(G).fill(0),
      gold: 3000,
      crew: FULL_CREW,
      hull: 100,
      refits: { hold: 0, rigging: 0, copper: 0 },
      rep: Object.fromEntries(NATION_IDS.map((n) => [n, n === nation ? 45 : 25])) as Record<NationId, number>,
      passengers: [],
      won: false,
    };
    for (const t of w.taverns) t.travellers.forEach((p) => (p.due = 12));
    // Gossip on the quay: week-old prices from the nearest ports, so the first voyage is a choice.
    const near = TOWNS.map((_, i) => i).sort((a, b) => dist(HARBOURS[home], HARBOURS[a]) - dist(HARBOURS[home], HARBOURS[b]));
    for (const t of near.slice(1, 5)) {
      game.learnPrices(t);
      w.known[t]!.day = -3 - game.int(6);
    }
    game.learnPrices(home);
    game.tryContract(home, 1);
    return game;
  }

  // ---------- randomness (seeded, stored in the save) ----------

  rand = (): number => {
    const w = this.world;
    w.rng = (w.rng + 0x6d2b79f5) | 0;
    let t = w.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  int(n: number): number {
    return Math.floor(this.rand() * n);
  }
  pick<T>(a: readonly T[]): T {
    return a[this.int(a.length)];
  }

  // ---------- derived values ----------

  get player(): Player {
    return this.world.player;
  }
  get hold(): number {
    return 60 + 25 * this.player.refits.hold;
  }
  load(s: Ship = this.player): number {
    return s.cargo.reduce((a, b) => a + b, 0);
  }
  netWorth(): number {
    const p = this.player;
    let v = p.gold;
    p.cargo.forEach((n, g) => (v += n * GOODS[g].price * 0.8));
    for (const [id, level] of Object.entries(p.refits))
      for (let i = 0; i < level; i++) v += REFITS[id as RefitId].costs[i];
    return Math.round(v);
  }
  rank(): number {
    const v = this.netWorth();
    let r = 0;
    while (r + 1 < RANKS.length && v >= RANKS[r + 1].worth) r++;
    return r;
  }
  /** Share the town's merchants skim off each deal; better reputation, smaller cut. */
  spread(town: number): number {
    return 0.07 - 0.0006 * this.player.rep[TOWNS[town].nation];
  }
  /** How much the wind helps a ship on this heading: about 0.5 to 1.15. */
  windFactor(heading: number): number {
    const { to, force } = this.world.wind;
    const c = Math.cos(heading - to); // 1 running before the wind, -1 dead against it
    const angle = c > 0 ? 0.95 + 0.2 * Math.sin(Math.acos(c) * 2) : 0.95 + 0.42 * c;
    return angle * (0.75 + 0.35 * force);
  }
  playerSpeed(heading = this.player.heading): number {
    const p = this.player;
    const crew = Math.min(1, 0.55 + (0.45 * (p.crew - MIN_CREW)) / (FULL_CREW - MIN_CREW));
    const hull = 0.5 + 0.5 * Math.min(1, p.hull / 60);
    return BASE_SPEED * (1 + 0.12 * p.refits.rigging) * crew * hull * this.windFactor(heading);
  }
  /** Rough days to sail a path in the current wind. */
  eta(from: Point, path: Point[]): number {
    let days = 0;
    let p = from;
    for (const q of path) {
      days += dist(p, q) / this.playerSpeed(Math.atan2(q.y - p.y, q.x - p.x));
      p = q;
    }
    return days;
  }

  // ---------- time ----------

  /** Advance the world by `days`, in small steps. */
  step(days: number): void {
    let left = days;
    while (left > 1e-9) {
      const w = this.world;
      const untilMidnight = Math.floor(w.day) + 1 - w.day;
      const dt = Math.min(left, 0.1, untilMidnight);
      w.day += dt;
      left -= dt;
      for (const n of w.npcs) this.moveNpc(n, dt);
      if (w.player) this.movePlayer(dt);
      if (untilMidnight - dt < 1e-9) {
        w.day = Math.round(w.day);
        this.midnight();
      }
    }
  }

  private advance(s: Ship, distance: number): void {
    let d = distance;
    while (s.path.length && d > 0) {
      const next = s.path[0];
      const leg = dist(s, next);
      if (leg > 1e-6) s.heading = Math.atan2(next.y - s.y, next.x - s.x);
      if (leg <= d) {
        s.x = next.x;
        s.y = next.y;
        s.path.shift();
        d -= leg;
      } else {
        s.x += ((next.x - s.x) / leg) * d;
        s.y += ((next.y - s.y) / leg) * d;
        d = 0;
      }
    }
  }

  private movePlayer(dt: number): void {
    const p = this.player;
    if (!p.path.length) return;
    const next = p.path[0];
    this.advance(p, this.playerSpeed(Math.atan2(next.y - p.y, next.x - p.x)) * dt);
    p.hull = Math.max(5, p.hull - dt * (p.refits.copper ? 0.45 : 0.9));
    if (!p.path.length && p.dest !== null) this.arrive(p.dest);
  }

  private arrive(town: number): void {
    const p = this.player;
    p.docked = town;
    p.dest = null;
    this.learnPrices(town);
    for (const pass of p.passengers.filter((x) => x.dest === town)) {
      const late = this.world.day > pass.due;
      const fee = late ? Math.round(pass.fee / 2) : pass.fee;
      p.gold += fee;
      this.report(
        late ? `${pass.name} arrived late and paid only ${fee} gold.` : `${pass.name} paid ${fee} gold for the passage.`,
        late ? 'info' : 'good',
      );
    }
    p.passengers = p.passengers.filter((x) => x.dest !== town);
    this.events.push({ type: 'docked', town });
    this.checkRank();
  }

  private midnight(): void {
    const w = this.world;
    w.towns.forEach((s, i) => {
      townDay(i, s);
      if (TOWNS[i].governor && (Math.floor(w.day) + i * 3) % CONVOY_DAYS === 0) this.convoy(i);
    });
    // Trade winds: usually from the east, slowly wandering.
    const wind = w.wind;
    const home = Math.PI * 0.95;
    wind.to += (home - wind.to) * 0.08 + (this.rand() - 0.5) * 0.5;
    wind.force = Math.min(1, Math.max(0.3, wind.force + (0.7 - wind.force) * 0.1 + (this.rand() - 0.5) * 0.2));
    if (!w.player) return;

    const p = w.player;
    const wages = p.crew * WAGE;
    if (p.gold >= wages) p.gold -= wages;
    else {
      p.gold = 0;
      if (p.crew > MIN_CREW) {
        p.crew--;
        this.report('A sailor left because you could not pay the wages.', 'bad');
      }
    }
    w.taverns.forEach((t, i) => {
      if (this.rand() < 0.3) t.sailors = Math.max(0, Math.min(9, t.sailors + (this.rand() < 0.6 ? 1 : -1)));
      t.travellers = t.travellers.filter((x) => x.due > w.day);
      if (t.travellers.length < 2 && this.rand() < 0.12) t.travellers.push(this.newTraveller(i));
    });
    for (const c of w.contracts)
      if (c.due < w.day && c.accepted) {
        const nation = TOWNS[c.town].nation;
        this.addRep(nation, -6);
        this.report(`You missed the delivery of ${GOODS[c.good].name.toLowerCase()} to ${TOWNS[c.town].name}.`, 'bad');
      }
    w.contracts = w.contracts.filter((c) => c.due >= w.day);
    TOWNS.forEach((_, i) => this.tryContract(i, 0.06));
    if (p.docked !== null) this.learnPrices(p.docked);
    this.checkRank();
  }

  private convoy(town: number): void {
    const s = this.world.towns[town];
    const growth = growthOf(this.world.towns);
    convoyCargo[town].forEach((n, g) => {
      if (n) s.stock[g] = Math.min(targetStock(town, s, g) * 4, s.stock[g] + n * growth);
    });
    if (this.world.player) this.report(`A convoy from Europe reached ${TOWNS[town].name} with tools, wine and spices.`);
  }

  // ---------- computer merchants ----------

  private newNpc(i: number): Npc {
    const nation = TOWNS[i % TOWNS.length].nation;
    const home = i % TOWNS.length;
    return {
      id: this.world.nextId++,
      name: shipName(nation, this.rand),
      captain: captainName(nation, this.rand),
      nation,
      hold: 80 + 10 * this.int(7),
      speed: BASE_SPEED * (0.8 + this.rand() * 0.25),
      waitUntil: this.rand() * 6,
      ...HARBOURS[home],
      heading: 0,
      path: [],
      docked: home,
      dest: null,
      cargo: new Array(G).fill(0),
    };
  }

  private moveNpc(n: Npc, dt: number): void {
    if (n.docked !== null) {
      if (this.world.day >= n.waitUntil) this.planVoyage(n, n.docked);
      return;
    }
    const next = n.path[0];
    if (next) this.advance(n, n.speed * this.windFactor(Math.atan2(next.y - n.y, next.x - n.x)) * dt);
    if (!n.path.length && n.dest !== null) {
      const s = this.world.towns[n.dest];
      n.cargo.forEach((q, g) => (s.stock[g] += q));
      n.cargo.fill(0);
      n.docked = n.dest;
      n.dest = null;
      n.waitUntil = this.world.day + 1 + this.rand() * 2;
    }
  }

  /** Pick the best-paying cargo and destination from here, then sail. */
  private planVoyage(n: Npc, from: number): void {
    const w = this.world;
    const here = w.towns[from];
    const inbound = TOWNS.map(() => new Array<number>(G).fill(0));
    for (const o of w.npcs) if (o.dest !== null) o.cargo.forEach((q, g) => (inbound[o.dest!][g] += q));

    const options: { to: number; cargo: number[]; score: number }[] = [];
    for (let to = 0; to < TOWNS.length; to++) {
      if (to === from) continue;
      const there = w.towns[to];
      const deals: { g: number; margin: number; qty: number }[] = [];
      for (let g = 0; g < G; g++) {
        const tHere = targetStock(from, here, g);
        const tThere = targetStock(to, there, g);
        const incoming = there.stock[g] + inbound[to][g];
        const margin = priceAt(to, there, g, incoming) - priceAt(from, here, g);
        // Merchants leave slim margins alone, which is where the player can still win.
        if (margin < GOODS[g].price * 0.22) continue;
        const qty = Math.floor(Math.min(here.stock[g] - tHere * 0.55, (tThere * 1.15 - incoming) * 0.8));
        if (qty >= 3) deals.push({ g, margin, qty });
      }
      deals.sort((a, b) => b.margin - a.margin);
      const cargo = new Array<number>(G).fill(0);
      let room = n.hold;
      let profit = 0;
      for (const d of deals) {
        const q = Math.min(room, d.qty, Math.ceil(n.hold * 0.5));
        cargo[d.g] = q;
        room -= q;
        profit += q * d.margin * 0.7;
        // Food and timber get a nudge so towns are not left hungry for want of profit.
        if (GOODS[d.g].category === 'essential') profit += q * 14;
        if (room <= 0) break;
      }
      const days = (dist(HARBOURS[from], HARBOURS[to]) * 1.2) / n.speed + 2;
      const friendly = TOWNS[to].nation === n.nation ? 1.2 : 1;
      if (profit > 0) options.push({ to, cargo, score: (profit / days) * friendly });
    }
    options.sort((a, b) => b.score - a.score);
    const choice = options.length ? options[Math.min(options.length - 1, this.int(3))] : null;
    let to: number;
    if (choice) {
      to = choice.to;
      n.cargo = choice.cargo;
      choice.cargo.forEach((q, g) => (here.stock[g] -= q));
    } else {
      const near = TOWNS.map((_, i) => i)
        .filter((i) => i !== from)
        .sort((a, b) => dist(HARBOURS[from], HARBOURS[a]) - dist(HARBOURS[from], HARBOURS[b]));
      to = this.pick(near.slice(0, 6));
    }
    n.dest = to;
    n.docked = null;
    n.path = townRoute(from, to).map((q) => ({ ...q }));
  }

  // ---------- player: sailing ----------

  /** Plot a course to a town or a point at sea. Returns a problem, or null on success. */
  sail(target: { town: number } | Point): string | null {
    const p = this.player;
    let path: Point[] | null;
    let dest: number | null = null;
    if ('town' in target) {
      dest = target.town;
      if (p.docked === dest) return null;
      path = p.docked !== null ? townRoute(p.docked, dest) : findRoute(p, HARBOURS[dest]);
    } else {
      const water = nearestWater(target, 0.35);
      if (!water) return 'Your ship cannot sail there.';
      path = findRoute(p, water);
    }
    if (!path || !path.length) return 'There is no sea route to that place.';
    p.path = path.map((q) => ({ ...q }));
    p.dest = dest;
    p.docked = null;
    return null;
  }

  dropAnchor(): void {
    if (this.player.docked !== null) return;
    this.player.path = [];
    this.player.dest = null;
  }

  // ---------- player: market ----------

  /** The most the player could buy here right now, limited by stock, gold and space. */
  maxBuy(good: number): number {
    const p = this.player;
    if (p.docked === null) return 0;
    const s = this.world.towns[p.docked];
    let hi = Math.min(Math.floor(s.stock[good]), this.hold - this.load());
    let lo = 0;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (quote(p.docked, s, good, mid, this.spread(p.docked)) <= p.gold) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  /** Price of the next barrel: what the player pays, and what the player gets. */
  prices(town: number, good: number): { buy: number; sell: number } {
    const s = this.world.towns[town];
    return { buy: quote(town, s, good, 1, this.spread(town)), sell: quote(town, s, good, -1, this.spread(town)) };
  }

  buy(good: number, qty: number): string | null {
    const p = this.player;
    if (p.docked === null) return 'You must be in port to trade.';
    const s = this.world.towns[p.docked];
    if (Math.floor(s.stock[good]) < 1) return `The market has no ${GOODS[good].name.toLowerCase()}.`;
    if (this.load() >= this.hold) return 'Your hold is full.';
    const n = Math.min(qty, this.maxBuy(good));
    if (n < 1) return 'You do not have enough gold.';
    const cost = quote(p.docked, s, good, n, this.spread(p.docked));
    p.gold -= cost;
    p.paid[good] = (p.paid[good] * p.cargo[good] + cost) / (p.cargo[good] + n);
    p.cargo[good] += n;
    s.stock[good] -= n;
    this.learnPrices(p.docked);
    return null;
  }

  sell(good: number, qty: number): string | null {
    const p = this.player;
    if (p.docked === null) return 'You must be in port to trade.';
    const n = Math.min(qty, p.cargo[good]);
    if (n < 1) return `You carry no ${GOODS[good].name.toLowerCase()}.`;
    const s = this.world.towns[p.docked];
    const target = targetStock(p.docked, s, good);
    const shortage = Math.max(0, Math.min(n, target * 0.5 - s.stock[good]));
    p.gold += quote(p.docked, s, good, -n, this.spread(p.docked));
    p.cargo[good] -= n;
    if (!p.cargo[good]) p.paid[good] = 0;
    s.stock[good] += n;
    // Relieving a shortage earns goodwill.
    this.addRep(TOWNS[p.docked].nation, (shortage / target) * 1.5);
    this.learnPrices(p.docked);
    this.checkRank();
    return null;
  }

  // ---------- player: tavern ----------

  hire(n: number): string | null {
    const p = this.player;
    if (p.docked === null) return 'You must be in port to hire.';
    const t = this.world.taverns[p.docked];
    if (p.crew >= MAX_CREW) return 'There are no free hammocks aboard.';
    if (t.sailors < 1) return 'No sailors here are looking for work.';
    const k = Math.min(n, t.sailors, MAX_CREW - p.crew, Math.floor(p.gold / HIRE_COST));
    if (k < 1) return 'You do not have enough gold.';
    p.gold -= k * HIRE_COST;
    p.crew += k;
    t.sailors -= k;
    return null;
  }

  dismiss(): string | null {
    const p = this.player;
    if (p.docked === null) return 'You must be in port to dismiss a sailor.';
    if (p.crew <= MIN_CREW) return `The ship needs at least ${MIN_CREW} sailors.`;
    p.crew--;
    this.world.taverns[p.docked].sailors++;
    return null;
  }

  private newTraveller(from: number): Passenger {
    const others = TOWNS.map((_, i) => i).filter((i) => i !== from);
    const near = others.sort((a, b) => dist(HARBOURS[from], HARBOURS[a]) - dist(HARBOURS[from], HARBOURS[b]));
    const dest = this.pick(near.slice(0, 16));
    const d = dist(HARBOURS[from], HARBOURS[dest]);
    return {
      id: this.world.nextId++,
      name: personName(TOWNS[this.rand() < 0.5 ? from : dest].nation, this.rand),
      reason: this.pick([
        'I have an inheritance to claim.',
        'My sister is getting married.',
        'I have been offered a post there.',
        'I must see a doctor who knows my illness.',
        'I would rather not say why.',
        'I am finishing a map of these waters.',
        'I have a shop to open.',
      ]),
      dest,
      fee: Math.round((70 + d * 32) * (0.85 + this.rand() * 0.4)),
      days: Math.round(8 + d * 1.1),
      due: this.world.day + 8 + this.int(14),
    };
  }

  board(id: number): string | null {
    const p = this.player;
    if (p.docked === null) return 'You must be in port.';
    if (p.passengers.length >= CABINS) return `You only have ${CABINS} cabins, and both are taken.`;
    const t = this.world.taverns[p.docked];
    const who = t.travellers.find((x) => x.id === id);
    if (!who) return 'That traveller has gone.';
    t.travellers = t.travellers.filter((x) => x !== who);
    p.passengers.push({ ...who, due: Math.ceil(this.world.day) + who.days });
    return null;
  }

  /** Buy the room a round: someone names a town that is badly short of something. */
  hearRumour(): string | null {
    const p = this.player;
    if (p.docked === null) return 'You must be in port.';
    if (p.gold < RUMOUR_COST) return 'You do not have enough gold.';
    const w = this.world;
    const tavern = w.taverns[p.docked];
    if (tavern.rumour && w.day - tavern.rumour.day < 2) return 'Nobody here has anything new to tell you yet.';
    const tips: { town: number; good: number; ratio: number }[] = [];
    TOWNS.forEach((_, i) => {
      if (i === p.docked || dist(HARBOURS[i], HARBOURS[p.docked!]) > 14) return;
      GOODS.forEach((g, k) => {
        const ratio = priceAt(i, w.towns[i], k) / g.price;
        if (ratio > 1.4 || ratio < 0.64) tips.push({ town: i, good: k, ratio });
      });
    });
    p.gold -= RUMOUR_COST;
    let text = 'Trade is steady everywhere, they say. No news worth having.';
    if (tips.length) {
      const tip = this.pick(tips);
      const good = GOODS[tip.good].name.toLowerCase();
      const price = Math.round(tip.ratio * GOODS[tip.good].price);
      text =
        tip.ratio > 1
          ? `${TOWNS[tip.town].name} is running out of ${good}. They pay about ${price} gold a barrel.`
          : `The warehouses in ${TOWNS[tip.town].name} are full of ${good}. It goes for about ${price} gold a barrel.`;
      const k = w.known[tip.town];
      if (!k) {
        const prices = new Array<number>(G).fill(0);
        prices[tip.good] = price;
        w.known[tip.town] = { day: w.day, prices, hearsay: true };
      } else k.prices[tip.good] = price;
    }
    tavern.rumour = { text, day: w.day };
    return null;
  }

  // ---------- player: shipyard ----------

  repairCost(): number {
    return Math.ceil((100 - this.player.hull) * 9);
  }

  repair(): string | null {
    const p = this.player;
    if (p.docked === null) return 'You must be in port to repair.';
    const cost = this.repairCost();
    if (cost < 1) return 'The hull is already sound.';
    if (p.gold < 9) return 'You do not have enough gold.';
    const pay = Math.min(p.gold, cost);
    p.gold -= pay;
    p.hull = pay === cost ? 100 : Math.min(100, p.hull + pay / 9);
    return null;
  }

  refit(id: RefitId): string | null {
    const p = this.player;
    if (p.docked === null) return 'You must be in port.';
    const cost = REFITS[id].costs[p.refits[id]];
    if (cost === undefined) return 'There is nothing more to improve.';
    if (p.gold < cost) return 'You do not have enough gold.';
    p.gold -= cost;
    p.refits[id]++;
    return null;
  }

  // ---------- player: governor ----------

  private tryContract(town: number, chance: number): void {
    const w = this.world;
    if (w.contracts.some((c) => c.town === town) || this.rand() > chance) return;
    const s = w.towns[town];
    const short = GOODS.map((_, g) => ({ g, x: s.stock[g] / targetStock(town, s, g) }))
      .sort((a, b) => a.x - b.x)
      .slice(0, 4)
      .filter((o) => o.x < 0.8);
    if (!short.length) return;
    const { g } = this.pick(short);
    const qty = 10 + 5 * this.int(Math.max(1, Math.floor((this.hold * 0.6 - 10) / 5) + 1));
    w.contracts.push({
      id: w.nextId++,
      town,
      good: g,
      qty,
      reward: Math.round((qty * GOODS[g].price * (1.65 + this.rand() * 0.35) + 150) / 10) * 10,
      due: Math.floor(w.day) + 10 + this.int(10),
      accepted: false,
    });
  }

  acceptContract(id: number): string | null {
    const c = this.world.contracts.find((x) => x.id === id);
    if (!c || this.player.docked !== c.town) return 'That order is no longer open.';
    c.accepted = true;
    c.due = Math.floor(this.world.day) + 35;
    return null;
  }

  deliverContract(id: number): string | null {
    const p = this.player;
    const w = this.world;
    const c = w.contracts.find((x) => x.id === id);
    if (!c || !c.accepted || p.docked !== c.town) return 'That order is no longer open.';
    if (p.cargo[c.good] < c.qty) return `You need ${c.qty} barrels of ${GOODS[c.good].name.toLowerCase()}.`;
    p.cargo[c.good] -= c.qty;
    if (!p.cargo[c.good]) p.paid[c.good] = 0;
    w.towns[c.town].stock[c.good] += c.qty;
    p.gold += c.reward;
    this.addRep(TOWNS[c.town].nation, 6);
    w.contracts = w.contracts.filter((x) => x !== c);
    this.report(`${TOWNS[c.town].name} paid ${c.reward} gold for your delivery.`, 'good');
    this.learnPrices(c.town);
    this.checkRank();
    return null;
  }

  // ---------- shared helpers ----------

  addRep(nation: NationId, d: number): void {
    const rep = this.player.rep;
    rep[nation] = Math.max(0, Math.min(100, rep[nation] + d));
  }

  learnPrices(town: number): void {
    const s = this.world.towns[town];
    this.world.known[town] = { day: this.world.day, prices: GOODS.map((_, g) => Math.round(priceAt(town, s, g))) };
  }

  /** Goods the town is shortest of, worst first. */
  shortages(town: number, limit = 3): number[] {
    const s = this.world.towns[town];
    return GOODS.map((_, g) => g)
      .filter((g) => dailyDemand(town, s, g) > 0.15 && s.stock[g] < targetStock(town, s, g) * 0.5)
      .sort((a, b) => s.stock[a] / targetStock(town, s, a) - s.stock[b] / targetStock(town, s, b))
      .slice(0, limit);
  }

  report(text: string, kind: News['kind'] = 'info'): void {
    const news = { day: this.world.day, text, kind };
    this.world.news.unshift(news);
    this.world.news.length = Math.min(this.world.news.length, 40);
    this.events.push({ type: 'news', news });
  }

  private topRank = -1;
  private checkRank(): void {
    const r = this.rank();
    if (this.topRank < 0) this.topRank = r;
    if (r > this.topRank) {
      this.topRank = r;
      this.events.push({ type: 'rank', rank: r });
    }
    if (r === RANKS.length - 1 && !this.player.won) {
      this.player.won = true;
      this.events.push({ type: 'won' });
    }
  }
}

export { routeLength };

export function formatDate(day: number): string {
  const d = new Date(Date.UTC(START_YEAR, 2, 1 + Math.floor(day)));
  return `${d.getUTCDate()} ${d.toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })} ${d.getUTCFullYear()}`;
}
