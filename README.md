# Caribbean Trader

**Play: https://jaime-fe-ro.github.io/caribbean-trader/**

A trading game for phone and computer, inspired by Port Royale 2. You start in 1672 with
one ship and 3,000 gold. Buy where goods are plentiful, sell where they are scarce, and
reach a net worth of 250,000 gold to become a Merchant Prince.

| | Phone | Computer |
|---|---|---|
| Sail | Tap a town or the sea, then Sail here | Click a town or the sea |
| Move the map | Drag | Drag |
| Zoom | Pinch | Mouse wheel |
| Pause | Pause button | Space |

**Install it:** on Android or a computer, use Chrome and press "Install as an app" on the
start screen. On iPhone, open it in Safari, then Share, Add to Home Screen. After one visit
it works offline.

**Saves stay on each device.** To move a game, open Menu, "Send this game to another
device", then load that file from the other device's start screen.

## Work on it

```
npm install      once
npm run dev      play with live reload while you edit
npm test         check the map, economy, orders and balance
npm run build    rebuild dist/, the version that goes online
npm run check    play the built game in a hidden Chrome (run build first)
```

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/sim/goods.ts` | The 19 goods: prices, demand, recipes |
| `src/sim/towns.ts` | The 29 towns: place, nation, size, what they make |
| `src/sim/economy.ts` | Production, consumption, prices, growth |
| `src/sim/game.ts` | All rules: time, sailing, merchants, orders, tavern, shipyard, ranks |
| `src/sim/geo.ts` | Coastline and sea routes |
| `src/map/` | The sea chart, drawn in code with Phaser |
| `src/app.ts` | Speed, saving, sending a game to another device |
| `src/ui/` | Town view, windows, icons, sounds |
| `public/` | App icons, install details and the offline copy (`sw.js`) |
| `scripts/build-map.mjs` | Cuts the coastline out of Natural Earth data |

`src/sim` never touches the screen. That is why the tests can play whole years in
a second, and it is where combat and story rules should go too.

Pushing to `main` tests, builds and updates the live game a minute or two later.

## Design notes

- Total production is calculated from total demand, so adding a town or changing
  a good's demand keeps the economy balanced.
- 40 computer merchants carry real cargo. They empty and fill the same markets
  as the player, but ignore slim margins, which leaves room to profit.
- Governor towns receive European imports every 24 days and export colonial goods.
- Goods, prices and town data are this project's own numbers, not Port Royale 2's.

## Not built yet

- Combat and pirates (to be redesigned)
- Story (to be redesigned)
- More than one ship, convoys and automatic trade routes
- Warehouses and your own workshops

Coastline: Natural Earth, public domain.
