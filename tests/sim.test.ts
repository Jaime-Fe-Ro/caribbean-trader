import { describe, expect, it } from 'vitest';
import { priceAt, targetStock } from '../src/sim/economy';
import { dist, findRoute, HARBOURS, project, townRoute } from '../src/sim/geo';
import { Game } from '../src/sim/game';
import { G, GOODS, goodIndex } from '../src/sim/goods';
import { TOWNS, townIndex } from '../src/sim/towns';

const newGame = (seed = 7) => Game.create('Test', 'england', 'Swallow', seed);

/** Sail to a town and wait for arrival. */
function sailTo(g: Game, town: number) {
  expect(g.sail({ town })).toBeNull();
  for (let i = 0; i < 2000 && g.player.docked === null; i++) g.step(0.1);
  expect(g.player.docked).toBe(town);
}

describe('map', () => {
  it('connects every pair of towns by sea', () => {
    for (let a = 0; a < TOWNS.length; a++)
      for (let b = a + 1; b < TOWNS.length; b++) {
        const r = townRoute(a, b);
        expect(r.length, `${TOWNS[a].name} to ${TOWNS[b].name}`).toBeGreaterThan(0);
        expect(dist(r[r.length - 1], HARBOURS[b])).toBeLessThan(0.01);
      }
  });

  it('keeps harbours close to their towns', () => {
    TOWNS.forEach((t, i) => expect(dist(project(t.lon, t.lat), HARBOURS[i]), t.name).toBeLessThan(0.6));
  });

  it('does not route through Panama', () => {
    expect(findRoute(HARBOURS[townIndex.Portobelo], project(-80.5, 7.6))).toBeNull();
  });
});

describe('economy', () => {
  it('stays balanced for five years', () => {
    const g = newGame();
    const fill = new Array<number>(G).fill(0);
    let samples = 0;
    for (let d = 0; d < 365 * 5; d++) {
      g.step(1);
      if (d % 30 === 0) {
        samples++;
        g.world.towns.forEach((s, t) => GOODS.forEach((_, i) => (fill[i] += s.stock[i] / targetStock(t, s, i))));
      }
    }
    const table = GOODS.map((x, i) => `${x.name} ${(fill[i] / samples / TOWNS.length).toFixed(2)}`);
    console.log('average stock / target:', table.join(', '));
    console.log(
      'population now / start:',
      g.world.towns.map((s, i) => `${TOWNS[i].name} ${(s.pop / TOWNS[i].pop).toFixed(2)}`).join(', '),
    );
    GOODS.forEach((x, i) => {
      const f = fill[i] / samples / TOWNS.length;
      expect(f, x.name).toBeGreaterThan(0.35);
      expect(f, x.name).toBeLessThan(3);
    });
    const total = g.world.towns.reduce((s, t) => s + t.pop, 0) / TOWNS.reduce((s, t) => s + t.pop, 0);
    expect(total).toBeGreaterThan(0.8);
  });

  it('is deterministic for a given seed', () => {
    const a = newGame(3);
    const b = newGame(3);
    a.step(40);
    b.step(40);
    expect(JSON.stringify(a.world)).toBe(JSON.stringify(b.world));
  });

  it('survives a save and load', () => {
    const a = newGame(5);
    a.sail({ town: townIndex.Santiago });
    a.step(1.5);
    const b = new Game(JSON.parse(JSON.stringify(a.world)));
    a.step(20);
    b.step(20);
    expect(JSON.stringify(a.world)).toBe(JSON.stringify(b.world));
  });
});

describe('trading', () => {
  it('raises the price as you buy and lowers it as you sell', () => {
    const g = newGame();
    const rum = goodIndex.rum;
    const before = g.prices(g.player.docked!, rum).buy;
    expect(g.buy(rum, 10)).toBeNull();
    expect(g.player.cargo[rum]).toBe(10);
    expect(g.prices(g.player.docked!, rum).buy).toBeGreaterThan(before);
  });

  it('never profits from buying and selling in the same port', () => {
    const g = newGame();
    const gold = g.player.gold;
    for (let i = 0; i < G; i++) {
      g.buy(i, 15);
      g.sell(i, 999);
    }
    expect(g.player.gold).toBeLessThan(gold);
  });

  it('respects gold and hold space', () => {
    const g = newGame();
    for (let i = 0; i < G; i++) g.buy(i, 999);
    expect(g.player.gold).toBeGreaterThanOrEqual(0);
    expect(g.load()).toBeLessThanOrEqual(g.hold);
    expect(g.player.cargo.every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
  });
});

describe('orders and passengers', () => {
  it('pays for a delivered order', () => {
    const g = newGame();
    const c = g.world.contracts.find((x) => x.town === g.player.docked)!;
    expect(c).toBeTruthy();
    expect(g.acceptContract(c.id)).toBeNull();
    expect(g.deliverContract(c.id)).toMatch(/You need/);
    g.player.cargo[c.good] = c.qty;
    const gold = g.player.gold;
    expect(g.deliverContract(c.id)).toBeNull();
    expect(g.player.gold).toBe(gold + c.reward);
    expect(g.player.cargo[c.good]).toBe(0);
  });

  it('penalises a missed order once', () => {
    const g = newGame();
    const c = g.world.contracts.find((x) => x.town === g.player.docked)!;
    g.acceptContract(c.id);
    const rep = g.player.rep.england;
    g.step(60);
    expect(g.player.rep.england).toBe(rep - 6);
  });

  it('pays a passenger fare on arrival', () => {
    const g = newGame();
    const who = g.world.taverns[g.player.docked!].travellers[0];
    expect(g.board(who.id)).toBeNull();
    const news = g.world.news.length;
    sailTo(g, who.dest);
    expect(g.player.passengers).toHaveLength(0);
    expect(g.world.news.length).toBeGreaterThan(news);
  });
});

describe('balance', () => {
  // A simple bot that only uses prices the player could have seen in the ledger.
  function play(seed: number, days: number) {
    const g = newGame(seed);
    const log: string[] = [];
    let trips = 0;
    let next = 60;
    while (g.world.day < days) {
      const here = g.player.docked!;
      for (let i = 0; i < G; i++) {
        const known = g.world.known.some((k, t) => k && t !== here && !k.hearsay && k.prices[i] > g.prices(here, i).sell * 1.25);
        if (g.player.cargo[i] && !(known && g.player.paid[i] > g.prices(here, i).sell)) g.sell(i, 999);
      }
      if (g.player.hull < 60) g.repair();
      if (g.player.gold > 9000 && g.player.refits.hold < 3) g.refit('hold');
      let best = { t: -1, score: 0, goods: [] as number[] };
      TOWNS.forEach((_, t) => {
        const k = g.world.known[t];
        if (t === here) return;
        const d = dist(HARBOURS[here], HARBOURS[t]);
        if (!k || k.hearsay) {
          if (d < 7 && best.t < 0) best = { t, score: 1, goods: [0, 1, 2, 3, 8] };
          return;
        }
        const gains = GOODS.map((_, i) => ({ i, m: k.prices[i] * 0.85 - g.prices(here, i).buy * 1.15 }))
          .filter((x) => x.m > 0)
          .sort((a, b) => b.m - a.m)
          .slice(0, 3);
        const score = gains.reduce((s, x) => s + x.m * 20, 0) / (d / 2 + 1);
        if (score > best.score) best = { t, score, goods: gains.map((x) => x.i) };
      });
      if (best.t < 0) best.t = (here + 1) % TOWNS.length;
      for (const i of best.goods) g.buy(i, Math.ceil(g.hold / Math.max(2, best.goods.length)));
      sailTo(g, best.t);
      trips++;
      if (g.world.day >= next) {
        log.push(`d${Math.round(g.world.day)}:${g.netWorth()}`);
        next += 60;
      }
    }
    return { worth: g.netWorth(), log: log.join(' '), trips };
  }

  it('lets a sensible trader grow, but not overnight', () => {
    for (const seed of [1, 2, 3, 4]) {
      const r = play(seed, 365);
      console.log(`seed ${seed}: ${r.trips} trips, ${r.log}`);
      expect(r.worth).toBeGreaterThan(8000);
      expect(r.worth).toBeLessThan(400000);
    }
  });

  it('prices sit in a sensible range', () => {
    const g = newGame();
    g.step(100);
    let cheap = 0;
    let dear = 0;
    g.world.towns.forEach((s, t) =>
      GOODS.forEach((x, i) => {
        const r = priceAt(t, s, i) / x.price;
        if (r < 0.75) cheap++;
        if (r > 1.3) dear++;
      }),
    );
    console.log(`cheap ${cheap}, dear ${dear} of ${TOWNS.length * G}`);
    expect(cheap).toBeGreaterThan(40);
    expect(dear).toBeGreaterThan(40);
  });
});
