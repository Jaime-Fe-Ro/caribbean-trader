// The interface: start screen, HUD, town view and ledger. It reads the game state and
// calls Game methods; it never changes the state itself.
import { app, loadSave, parse, save, saveSoon, sendSave, setSpeed } from '../app';
import type { Hover } from '../map/MapScene';
import { isMadeIn, targetStock } from '../sim/economy';
import {
  CABINS,
  formatDate,
  FULL_CREW,
  Game,
  HIRE_COST,
  MAX_CREW,
  RANKS,
  REFITS,
  RUMOUR_COST,
  WAGE,
  type Npc,
  type RefitId,
} from '../sim/game';
import { findRoute, HARBOURS, type Point } from '../sim/geo';
import { CATEGORY_NAMES, GOODS } from '../sim/goods';
import { residentName } from '../sim/names';
import { NATION_IDS, NATIONS, TOWNS, type NationId } from '../sim/towns';
import { icon, portrait, townScene } from './art';
import { isMuted, sounds, startSound, toggleMute } from './sound';

const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n: number) => Math.round(n).toLocaleString('en-US');
const days = (n: number) => (n < 1.5 ? '1 day' : `${Math.round(n)} days`);
const TOUCH = matchMedia('(hover: none)').matches;
const lower = (g: number) => GOODS[g].name.toLowerCase();

type Room = 'market' | 'tavern' | 'shipyard' | 'governor';
let inTown = false;
let room: Room | null = null;
let overlay: 'ledger' | 'menu' | null = null;
let ledgerGood = 0;
let qty = 10;
let lastDay = -1;
let lastHud = '';
let nation: NationId = 'england';

const game = () => app.game!;

/** Replace an element's content while keeping scroll position and keyboard focus. */
function render(el: HTMLElement, html: string): void {
  const active = document.activeElement as HTMLElement | null;
  const key = active && el.contains(active) ? [active.dataset.act, active.dataset.arg] : null;
  const panes = ['.scroll', '.goods'];
  const at = panes.map((q) => el.querySelector(q)).map((s) => [s?.scrollLeft ?? 0, s?.scrollTop ?? 0]);
  el.innerHTML = html;
  panes.forEach((q, i) => el.querySelector(q)?.scrollTo(at[i][0], at[i][1]));
  if (key?.[0])
    el.querySelector<HTMLElement>(`[data-act="${key[0]}"]${key[1] !== undefined ? `[data-arg="${key[1]}"]` : ''}`)?.focus({
      preventScroll: true,
    });
}

const btn = (act: string, label: string, arg: string | number = '', cls = '', disabled = false) =>
  `<button class="${cls}" data-act="${act}" data-arg="${arg}"${disabled ? ' disabled' : ''}>${label}</button>`;

// ---------- start screen ----------

function startScreen(): void {
  const saved = loadSave();
  $('start').hidden = false;
  $('start').innerHTML = `
    <form class="paper start">
      <h1>Caribbean Trader</h1>
      <p>It is ${formatDate(0).split(' ').pop()}. You own one ship, 3,000 gold and no reputation. Buy where goods are plentiful, sell where they are scarce, and make a name for yourself.</p>
      ${saved ? `<button type="button" class="main wide" data-act="continue">Continue as ${esc(saved.player.name)}, ${formatDate(saved.world.day)}</button><h2>Or start again</h2>` : ''}
      <label>Your name <input id="f-name" maxlength="24" value="Alex Carrow" required></label>
      <label>Your ship <input id="f-ship" maxlength="24" value="Swallow" required></label>
      <fieldset><legend>You sail for</legend><div class="nations">
        ${NATION_IDS.map(
          (n) => `<label class="nation"><input type="radio" name="nation" value="${n}"${n === nation ? ' checked' : ''}>
            <span class="swatch" style="background:${NATIONS[n].color}"></span><b>${NATIONS[n].name}</b><small>from ${NATIONS[n].capital}</small></label>`,
        ).join('')}
      </div></fieldset>
      <button class="${saved ? '' : 'main'} wide" type="submit">Start a new game</button>
      ${saved ? '<p class="small">A new game replaces your saved one.</p>' : ''}
      <label class="file">Load a game sent from another device<input type="file" id="f-file" accept=".txt,text/plain"></label>
      <button type="button" class="wide" id="install" data-act="install"${installer ? '' : ' hidden'}>Install as an app</button>
      ${IPHONE ? '<p class="small">To install it as an app, tap Share, then Add to Home Screen. Do it before you start: the installed app keeps its own saved game.</p>' : ''}
    </form>`;
  $('start').querySelector('form')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = (id: string) => ($(id) as HTMLInputElement).value.trim();
    nation = (document.querySelector('input[name=nation]:checked') as HTMLInputElement).value as NationId;
    begin(Game.create(val('f-name') || 'Captain', nation, val('f-ship') || 'Swallow'));
    toast('Welcome aboard. Visit the market first, then choose a town to sail to.');
  });
}

function begin(g: Game): void {
  startSound();
  app.game = g;
  $('start').hidden = true;
  $('hud').hidden = false;
  lastDay = -1;
  lastHud = '';
  inTown = false;
  room = null;
  overlay = null;
  setSpeed(0);
  app.map?.centre(true);
  if (g.player.docked !== null) enterTown();
  else renderTown();
  renderOverlay();
  refresh();
  save();
}

// ---------- HUD ----------

function hud(): string {
  const g = game();
  const p = g.player;
  const r = g.rank();
  const next = RANKS[r + 1];
  const wind = g.world.wind;
  const from = ['west', 'northwest', 'north', 'northeast', 'east', 'southeast', 'south', 'southwest'][
    ((Math.round(wind.to / (Math.PI / 4)) % 8) + 8) % 8
  ];
  const strength = wind.force < 0.5 ? 'Light' : wind.force < 0.8 ? 'Fresh' : 'Strong';
  const speeds = [
    [0, '❚❚', 'Pause (space)'],
    [1, '▶', 'Normal speed (1)'],
    [3, '▶▶', 'Fast (2)'],
    [8, '▶▶▶', 'Very fast (3)'],
  ] as const;
  return `
    <div class="group"><b>${esc(p.name)}</b><span title="${next ? `${next.name} at ${num(next.worth)} gold net worth` : 'The highest rank'}">${RANKS[r].name}</span></div>
    <div class="group"><b class="gold">${num(p.gold)} gold</b><span>Net worth ${num(g.netWorth())}</span></div>
    <div class="group"><b>${g.load()} / ${g.hold}</b><span>Barrels aboard</span></div>
    <div class="group"><b class="${p.hull < 50 ? 'warn' : ''}">${Math.round(p.hull)}%</b><span>Hull</span></div>
    <div class="group"><b class="${p.crew < FULL_CREW ? 'warn' : ''}">${p.crew}</b><span>Crew</span></div>
    <div class="group wind"><svg viewBox="-12 -12 24 24" style="transform:rotate(${(wind.to * 180) / Math.PI}deg)" aria-hidden="true"><path d="M-9 0H6M1-6L9 0L1 6" fill="none" stroke="currentColor" stroke-width="2.500"/></svg><div><b>${strength} wind</b><span>from the ${from}</span></div></div>
    <div class="group time"><b>${formatDate(g.world.day)}</b><div class="speeds">${speeds
      .map(([s, l, t]) => `<button data-act="speed" data-arg="${s}" title="${t}" aria-label="${t}" aria-pressed="${app.speed === s}">${l}</button>`)
      .join('')}</div></div>
    <div class="group tools">${btn('ledger', 'Prices')}${btn('menu', 'Menu')}</div>`;
}

function shipCard(): string {
  const g = game();
  const p = g.player;
  let where: string;
  let action = '';
  if (p.docked !== null) {
    where = `In port at ${TOWNS[p.docked].name}`;
    action = btn('enter', 'Enter town', '', 'main');
  } else if (p.path.length) {
    const eta = g.eta(p, p.path);
    where = `${p.dest !== null ? `Bound for ${TOWNS[p.dest].name}` : 'Under way'}, about ${days(eta)}`;
    action = btn('anchor', 'Drop anchor');
  } else where = `At anchor. ${TOUCH ? 'Tap' : 'Click'} the map to sail.`;
  const cargo = p.cargo
    .map((n, i) => (n ? `<li>${icon(GOODS[i].id)}<span>${GOODS[i].name}</span><b>${n}</b></li>` : ''))
    .join('');
  const duties = [
    ...g.world.contracts
      .filter((c) => c.accepted)
      .map((c) => `${c.qty} ${lower(c.good)} to ${TOWNS[c.town].name}, ${days(c.due - g.world.day)} left`),
    ...p.passengers.map((x) =>
      x.due >= g.world.day
        ? `${esc(x.name)} to ${TOWNS[x.dest].name}, ${days(x.due - g.world.day)} left`
        : `${esc(x.name)} to ${TOWNS[x.dest].name}, late`,
    ),
  ];
  return `<header><div><h2>${esc(p.shipName)}</h2><p>${where}</p></div>${action}</header>
    ${cargo ? `<ul class="cargo">${cargo}</ul>` : '<p class="small">The hold is empty.</p>'}
    ${duties.length ? `<h3>Promises</h3><ul class="duties">${duties.map((d) => `<li>${d}</li>`).join('')}</ul>` : ''}`;
}

function newsLog(): string {
  return game()
    .world.news.slice(0, 4)
    .map((n) => `<li class="${n.kind}"><time>${formatDate(n.day).replace(/ \d+$/, '')}</time> ${esc(n.text)}</li>`)
    .join('');
}

/** Redraw whatever depends on the game state. */
function refresh(): void {
  const html = hud();
  if (html !== lastHud) {
    render($('bar'), html);
    lastHud = html;
  }
  render($('ship'), shipCard());
  $('news').innerHTML = newsLog();
  $('news').hidden = inTown || !game().world.news.length;
  $('ship').hidden = inTown;
  $('zoom').hidden = inTown;
}

let toastTimer = 0;
function toast(text: string): void {
  const t = $('toast');
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), 4200);
}

// ---------- map interaction ----------

let hovered = '';
let picked: { h: Hover; at: Point } | null = null; // what a finger tapped, waiting for a decision

function tradeTip(t: (typeof TOWNS)[number], id: number): string {
  const k = game().world.known[id];
  return `<b>${t.name}</b><p><span class="swatch" style="background:${NATIONS[t.nation].color}"></span>${NATIONS[t.nation].adjective}${t.governor ? ' governor town' : ''}, ${num(game().world.towns[id].pop)} people</p>
    <p>${k && !k.hearsay ? `Makes ${t.makes.map((m) => GOODS.find((x) => x.id === m)!.name.toLowerCase()).join(', ')}` : 'You have not traded here yet.'}</p>`;
}

function shipTip(n: Npc): string {
  const cargo = n.cargo
    .map((q, i) => ({ q, i }))
    .filter((c) => c.q)
    .sort((a, b) => b.q - a.q)
    .slice(0, 3)
    .map((c) => `${Math.round(c.q)} ${lower(c.i)}`)
    .join(', ');
  return `<b>${n.name}</b><p><span class="swatch" style="background:${NATIONS[n.nation].color}"></span>${NATIONS[n.nation].adjective} merchant, Captain ${n.captain}</p><p>${cargo || 'No cargo'}, bound for ${n.dest !== null ? TOWNS[n.dest].name : 'nowhere'}</p>`;
}

function unpick(): void {
  picked = null;
  app.preview = null;
  $('tip').hidden = true;
  $('tip').classList.remove('picked');
}

app.tap = (h: Hover, at: Point) => {
  const g = game();
  if (inTown || overlay) return;
  unpick();
  let html: string;
  if (h?.kind === 'npc') html = shipTip(h.npc);
  else {
    const here = h?.kind === 'town' && g.player.docked === h.town;
    const path = here ? null : findRoute(g.player, h ? HARBOURS[h.town] : at);
    if (!here && !path) {
      if (h) toast('There is no sea route there.');
      return;
    }
    app.preview = path;
    const trip = path ? `<p>About ${days(g.eta(g.player, path))} away.</p>` : '';
    html = `${h ? tradeTip(TOWNS[h.town], h.town) : '<b>Open sea</b>'}${trip}${btn('go', here ? 'Enter town' : 'Sail here', '', 'main wide')}`;
  }
  picked = { h, at };
  const tip = $('tip');
  tip.innerHTML = `<button class="x" data-act="unpick" aria-label="Close">✕</button>${html}`;
  tip.removeAttribute('style');
  tip.classList.add('picked');
  tip.hidden = false;
};

app.hover = (h: Hover, x: number, y: number) => {
  if (picked) {
    if (!h) return;
    unpick();
  }
  const tip = $('tip');
  const g = app.game;
  const key = !h ? '' : h.kind === 'town' ? `t${h.town}` : `n${h.npc.id}`;
  document.body.classList.toggle('pointing', !!h);
  if (!h || !g || inTown) {
    tip.hidden = true;
    hovered = '';
    return;
  }
  if (key !== hovered) {
    hovered = key;
    if (h.kind === 'town') {
      const p = g.player;
      let trip = 'You are here. Click to enter.';
      if (p.docked !== h.town) {
        const path = findRoute(p, HARBOURS[h.town]);
        trip = path ? `About ${days(g.eta(p, path))} away. Click to sail there.` : 'No sea route.';
      }
      tip.innerHTML = `${tradeTip(TOWNS[h.town], h.town)}<p class="small">${trip}</p>`;
    } else tip.innerHTML = shipTip(h.npc);
  }
  tip.hidden = false;
  tip.style.left = `${Math.min(x + 18, innerWidth - tip.offsetWidth - 12)}px`;
  tip.style.top = `${Math.min(y + 18, innerHeight - tip.offsetHeight - 12)}px`;
};

app.click = (h: Hover, at: Point) => {
  if (inTown || overlay) return;
  const g = game();
  if (h?.kind === 'town' && g.player.docked === h.town) return enterTown();
  const problem = g.sail(h?.kind === 'town' ? { town: h.town } : at);
  if (problem) {
    sounds.no();
    return toast(problem);
  }
  sounds.click();
  app.map?.centre();
  if (!app.speed) setSpeed(app.lastSpeed || 1);
  hovered = '';
  refresh();
};

let lastSaved = 0;
let sailing = false;
app.afterStep = () => {
  const g = game();
  for (const e of g.events.splice(0)) {
    if (e.type === 'docked') {
      sounds.bell();
      setSpeed(0);
      enterTown();
      save();
    } else if (e.type === 'news') {
      if (e.news.kind !== 'info') toast(e.news.text);
    } else if (e.type === 'rank') {
      sounds.fanfare();
      toast(`People now call you a ${RANKS[e.rank].name}.`);
    } else if (e.type === 'won') {
      setSpeed(0);
      $('dialog').hidden = false;
      $('dialog').innerHTML = `<div class="paper notice"><h1>Merchant Prince</h1><p>You are worth ${num(g.netWorth())} gold after ${num(g.world.day)} days, and there is no greater trader in the Caribbean. You have won, and you can keep sailing for as long as you like.</p>${btn('close-dialog', 'Keep sailing', '', 'main')}</div>`;
    }
  }
  // Reaching a place at sea stops the clock, as reaching a port does: waiting costs wages.
  if (sailing && !g.player.path.length && g.player.docked === null && app.speed) {
    setSpeed(0);
    refresh();
  }
  sailing = g.player.path.length > 0;
  const tick = Math.floor(g.world.day * 4);
  if (tick !== lastDay) {
    const newDay = Math.floor(tick / 4) !== Math.floor(lastDay / 4);
    lastDay = tick;
    refresh();
    if (newDay && inTown) renderRoom();
    if (newDay && overlay === 'ledger') renderOverlay();
    if (g.world.day - lastSaved > 10 || g.world.day < lastSaved) {
      lastSaved = g.world.day;
      save();
    }
  }
};

// ---------- town ----------

function enterTown(): void {
  if (game().player.docked === null) return;
  inTown = true;
  room = null;
  unpick();
  setSpeed(0);
  renderTown();
  refresh();
}

function leaveTown(): void {
  inTown = false;
  room = null;
  renderTown();
  refresh();
  save();
}

const ROOMS: [Room, string][] = [
  ['market', 'Market'],
  ['tavern', 'Tavern'],
  ['shipyard', 'Shipyard'],
  ['governor', 'Governor'],
];

function mood(w: number): string {
  return w > 0.82 ? 'thriving' : w > 0.7 ? 'content' : w > 0.5 ? 'going short' : 'suffering';
}

function renderTown(): void {
  const el = $('town');
  el.hidden = !inTown;
  if (!inTown) {
    el.innerHTML = '';
    return;
  }
  const id = game().player.docked!;
  const t = TOWNS[id];
  const s = game().world.towns[id];
  el.innerHTML = `${townScene(id, s.pop)}
    <header class="town-name"><h1>${t.name}</h1><p>${NATIONS[t.nation].adjective} ${t.governor ? 'governor town' : 'colony'}, ${num(s.pop)} people, ${mood(s.wellbeing)}</p></header>
    <div id="speech" hidden></div>
    <section id="room" class="paper" hidden></section>
    <nav class="rooms">${ROOMS.map(([r, n]) => btn('open', n, r)).join('')}${btn('leave', 'To the map', '', 'main')}</nav>`;
  // On a narrow screen the harbour is wider than the view: start at the market.
  const pan = el.querySelector('.pan')!;
  pan.scrollLeft = pan.scrollWidth * 0.53 - pan.clientWidth / 2;
  renderRoom();
}

function renderRoom(): void {
  const el = document.getElementById('room');
  if (!el) return;
  el.hidden = !room;
  document.querySelectorAll<HTMLElement>('.rooms [data-act=open]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.arg === room)));
  if (!room) {
    el.innerHTML = '';
    return;
  }
  el.className = `paper ${room}`;
  render(el, { market, tavern, shipyard, governor }[room]());
}

const head = (title: string, sub: string) =>
  `<header class="room-head"><div><h2>${title}</h2><p>${sub}</p></div><button class="x" data-act="close-room" aria-label="Close">✕</button></header>`;

/** The highest price the player knows of for a good, away from this town. */
function bestSale(good: number, here: number): { town: number; price: number } | null {
  let best: { town: number; price: number } | null = null;
  game().world.known.forEach((k, t) => {
    if (k && t !== here && k.prices[good] > (best?.price ?? 0)) best = { town: t, price: k.prices[good] };
  });
  return best;
}

function market(): string {
  const g = game();
  const p = g.player;
  const id = p.docked!;
  const s = g.world.towns[id];
  let rows = '';
  let cat = '';
  const room = g.hold - g.load();
  GOODS.forEach((good, i) => {
    if (good.category !== cat) {
      cat = good.category;
      rows += `<tr class="cat"><th colspan="7" scope="colgroup">${CATEGORY_NAMES[good.category]}</th></tr>`;
    }
    const price = g.prices(id, i);
    const tone = (v: number) => (v < good.price * 0.8 ? 'low' : v > good.price * 1.25 ? 'high' : '');
    const best = bestSale(i, id);
    const stock = Math.floor(s.stock[i]);
    rows += `<tr>
      <th scope="row">${icon(good.id)}${good.name}${isMadeIn(id, i) ? '<i class="made" title="Made in this town">local</i>' : ''}<small class="phone">${stock} in town${best ? `<br>best ${num(best.price)}, ${TOWNS[best.town].name}` : ''}</small></th>
      <td class="n desk">${stock}</td>
      <td>${btn('buy', String(price.buy), i, `price ${tone(price.buy)}`, stock < 1 || room < 1 || p.gold < price.buy)}</td>
      <td>${btn('sell', String(price.sell), i, `price ${tone(price.sell)}`, !p.cargo[i])}</td>
      <td class="n">${p.cargo[i] ? `<b>${p.cargo[i]}</b><small class="phone">paid ${num(p.paid[i])}</small>` : ''}</td>
      <td class="n desk">${p.cargo[i] ? num(p.paid[i]) : ''}</td>
      <td class="best desk">${best ? `<b>${num(best.price)}</b> ${TOWNS[best.town].name}` : ''}</td></tr>`;
  });
  return `${head('Market', `${num(p.gold)} gold, room for ${room} more barrels`)}
    <div class="qty"><span>Barrels per ${TOUCH ? 'tap' : 'click'}</span>${[1, 5, 10, 25, 999].map((q) => `<button data-act="qty" data-arg="${q}" aria-pressed="${qty === q}">${q === 999 ? 'Max' : q}</button>`).join('')}</div>
    <div class="scroll"><table><thead><tr><th>Goods</th><th class="n desk">In town</th><th>Buy</th><th>Sell</th><th class="n">Aboard</th><th class="n desk">You paid</th><th class="desk">Best price you know</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="small">Prices are for the next barrel and move as you trade. <span class="low">Green</span> is cheap for these waters, <span class="high">red</span> is dear.</p>`;
}

function tavern(): string {
  const g = game();
  const p = g.player;
  const id = p.docked!;
  const t = TOWNS[id];
  const v = g.world.taverns[id];
  const keeper = residentName(t.nation, id * 3 + 1);
  return `${head('Tavern', `${num(p.gold)} gold`)}<div class="scroll">
    <article class="person">${portrait(keeper, t.nation, 'cap')}<div><h3>${keeper}, innkeeper</h3>
      <p>${v.rumour && g.world.day - v.rumour.day < 2 ? `“${v.rumour.text}”` : '“Captains talk when they drink. Buy them a round and I will tell you what I hear.”'}</p>
      ${btn('rumour', `Buy a round (${RUMOUR_COST} gold)`, '', '', !!v.rumour && g.world.day - v.rumour.day < 2)}</div></article>
    <article><h3>Sailors</h3><p>You have ${p.crew} of ${MAX_CREW} sailors and need ${FULL_CREW} for full speed. Each costs ${WAGE} gold a day. ${v.sailors ? `${v.sailors} here ${v.sailors === 1 ? 'is' : 'are'} looking for work.` : 'Nobody here is looking for work.'}</p>
      ${btn('hire', `Hire one (${HIRE_COST} gold)`, 1, '', !v.sailors || p.crew >= MAX_CREW)} ${btn('dismiss', 'Dismiss one')}</article>
    <h3>Travellers</h3><p class="small">You have ${CABINS - p.passengers.length} of ${CABINS} cabins free. Late arrivals pay half.</p>
    ${
      v.travellers
        .map(
          (x) => `<article class="person">${portrait(x.name, t.nation, 'none')}<div><h3>${esc(x.name)}</h3><p>“Take me to ${TOWNS[x.dest].name} within ${x.days} days. ${x.reason}”</p>${btn('board', `Take aboard for ${x.fee} gold`, x.id, '', p.passengers.length >= CABINS)}</div></article>`,
        )
        .join('') || '<p>No one is looking for passage today.</p>'
    }</div>`;
}

function shipyard(): string {
  const g = game();
  const p = g.player;
  const t = TOWNS[p.docked!];
  const wright = residentName(t.nation, p.docked! * 3 + 2);
  const cost = g.repairCost();
  return `${head('Shipyard', `${num(p.gold)} gold`)}<div class="scroll">
    <article class="person">${portrait(wright, t.nation, 'none')}<div><h3>${wright}, shipwright</h3>
      <p>“${p.hull > 90 ? `The ${esc(p.shipName)} is in fine shape.` : p.hull > 60 ? 'Some worn planks. Nothing serious yet.' : 'She is taking on water. You will lose speed until we fix her.'}”</p>
      ${btn('repair', cost ? `Repair the hull (${num(cost)} gold)` : 'No repairs needed', '', '', !cost)}</div></article>
    <h3>Improve your ship</h3>
    ${(Object.keys(REFITS) as RefitId[])
      .map((r) => {
        const f = REFITS[r];
        const level = p.refits[r];
        const price = f.costs[level];
        return `<article class="refit"><div><h3>${f.name} <small>${level} of ${f.costs.length}</small></h3><p>${f.about}</p></div>${
          price === undefined ? '<span>Finished</span>' : btn('refit', `${num(price)} gold`, r, '', p.gold < price)
        }</article>`;
      })
      .join('')}</div>`;
}

function standing(rep: number): string {
  return rep >= 80 ? 'an honoured friend' : rep >= 60 ? 'well regarded' : rep >= 40 ? 'known and trusted' : rep >= 20 ? 'little known' : 'not trusted';
}

function governor(): string {
  const g = game();
  const p = g.player;
  const id = p.docked!;
  const t = TOWNS[id];
  const who = residentName(t.nation, id * 3);
  const c = g.world.contracts.find((x) => x.town === id);
  const rep = p.rep[t.nation];
  let order = '<p>The town has no urgent needs. Come back another time.</p>';
  if (c && !c.accepted)
    order = `<p>“We need ${c.qty} barrels of ${lower(c.good)}. Bring them within 35 days and I will pay ${num(c.reward)} gold.”</p>
      <p class="small">If you accept and fail, your standing suffers. The offer stands for ${days(c.due - g.world.day)}.</p>${btn('accept', 'Accept the order', c.id, 'main')}`;
  else if (c)
    order = `<p>“I am waiting for ${c.qty} barrels of ${lower(c.good)}. You have ${days(c.due - g.world.day)} left.”</p><p class="small">You carry ${p.cargo[c.good]}. Payment is ${num(c.reward)} gold.</p>${btn('deliver', 'Deliver', c.id, 'main', p.cargo[c.good] < c.qty)}`;
  return `${head(t.governor ? 'Governor' : 'Town hall', NATIONS[t.nation].name)}<div class="scroll">
    <article class="person">${portrait(who, t.nation, t.governor ? 'wig' : 'tricorn')}<div><h3>${who}, ${t.governor ? 'governor' : 'mayor'}</h3>${order}</div></article>
    <h3>Your standing</h3><p class="small">A better standing gets you better prices. Raise it by filling orders and selling goods a town is short of.</p>
    <ul class="rep">${NATION_IDS.map((n) => `<li><span>${NATIONS[n].name}</span><div class="bar" title="${Math.round(p.rep[n])} of 100"><i style="width:${p.rep[n]}%;background:${NATIONS[n].color}"></i></div><span>${standing(p.rep[n])}</span></li>`).join('')}</ul>
    <p class="small">In ${t.name} the merchants keep ${(g.spread(id) * 100).toFixed(1)}% of each deal${rep < 60 ? ', less if they knew you better' : ''}.</p></div>`;
}

/** What a passer-by says: always something true about this town. */
function gossip(i: number): string {
  const g = game();
  const id = g.player.docked!;
  const t = TOWNS[id];
  const s = g.world.towns[id];
  const lines: string[] = [];
  const short = g.shortages(id);
  if (short[0] !== undefined) lines.push(`You cannot find ${lower(short[0])} anywhere in town.`);
  if (short[1] !== undefined) lines.push(`I would pay double for some ${lower(short[1])}.`);
  const full = GOODS.map((_, k) => k).filter((k) => isMadeIn(id, k) && s.stock[k] > targetStock(id, s, k) * 1.4);
  if (full.length) lines.push(`The warehouses are full of ${lower(full[0])}. It is hardly worth carrying to market.`);
  lines.push(
    s.wellbeing > 0.8 ? `Life is good in ${t.name}. New families arrive every month.` : s.wellbeing < 0.6 ? 'Half the street has moved away. There is never enough of anything.' : `${t.name} gets by, as it always has.`,
  );
  lines.push(`My cousin makes ${lower(GOODS.findIndex((x) => x.id === t.makes[i % t.makes.length]))}. Honest work, badly paid.`);
  if (t.governor) lines.push('The European convoys land here. Tools, wine and spices come nowhere else.');
  lines.push(g.world.wind.force > 0.8 ? 'Strong wind today. Good for you, if you are going the right way.' : 'Mostly the wind blows from the east here. Sailing home always takes longer.');
  return lines[i % lines.length];
}

// ---------- ledger and menu ----------

function ledger(): string {
  const g = game();
  const rows = g.world.known
    .map((k, t) => ({ k, t }))
    .filter((x) => x.k && x.k.prices[ledgerGood])
    .sort((a, b) => b.k!.prices[ledgerGood] - a.k!.prices[ledgerGood]);
  const good = GOODS[ledgerGood];
  return `<div class="paper ledger">${`<header class="room-head"><div><h2>Prices you know</h2><p>What each town paid when you last heard from it.</p></div><button class="x" data-act="close-overlay" aria-label="Close">✕</button></header>`}
    <div class="ledger-body"><div class="goods">${GOODS.map((x, i) => `<button data-act="ledger-good" data-arg="${i}" aria-pressed="${i === ledgerGood}">${icon(x.id)}${x.name}</button>`).join('')}</div>
    <div class="scroll"><table><thead><tr><th>Town</th><th class="n">${good.name}</th><th>Seen</th></tr></thead><tbody>${rows
      .map(({ k, t }) => {
        const v = k!.prices[ledgerGood];
        const age = g.world.day - k!.day;
        return `<tr><th scope="row"><span class="swatch" style="background:${NATIONS[TOWNS[t].nation].color}"></span>${TOWNS[t].name}${isMadeIn(t, ledgerGood) ? '<i class="made">makes it</i>' : ''}</th><td class="n ${v < good.price * 0.8 ? 'low' : v > good.price * 1.25 ? 'high' : ''}"><b>${v}</b></td><td>${k!.hearsay ? 'hearsay' : age < 1 ? 'today' : `${days(age)} ago`}</td></tr>`;
      })
      .join('')}</tbody></table><p class="small">Usual price ${good.price}. Visit more towns to fill this in.</p></div></div></div>`;
}

function menu(): string {
  const g = game();
  const next = RANKS[g.rank() + 1];
  const news = newsLog();
  return `<div class="paper notice"><header class="room-head"><div><h2>${esc(g.player.name)}, ${RANKS[g.rank()].name}</h2><p>${next ? `You become a ${next.name} at a net worth of ${num(next.worth)}.` : 'You hold the highest rank.'}</p></div><button class="x" data-act="close-overlay" aria-label="Close">✕</button></header>
    ${btn('save', 'Save game', '', 'wide')}${btn('send', 'Send this game to another device', '', 'wide')}${btn('mute', isMuted() ? 'Turn sound on' : 'Turn sound off', '', 'wide')}${btn('quit', 'Save and return to the start screen', '', 'wide')}
    ${news ? `<div class="phone"><h3>Latest news</h3><ul class="log">${news}</ul></div>` : ''}
    <h3>Controls</h3>${TOUCH ? '<dl><dt>Tap</dt><dd>See a town, ship or place at sea, then choose to sail there</dd><dt>Drag</dt><dd>Move the map</dd><dt>Pinch</dt><dd>Zoom the map</dd></dl>' : `<dl><dt>Click</dt><dd>Sail to a town or a place at sea</dd><dt>Drag, wheel</dt><dd>Move and zoom the map</dd><dt>Space</dt><dd>Pause or resume</dd><dt>1, 2, 3</dt><dd>Change speed</dd><dt>C</dt><dd>Find your ship</dd><dt>L</dt><dd>Open the price list</dd><dt>Esc</dt><dd>Close a window</dd></dl>`}
    <p class="small">The game also saves by itself as you play.</p></div>`;
}

function renderOverlay(): void {
  const el = $('overlay');
  el.hidden = !overlay;
  if (overlay) render(el, overlay === 'ledger' ? ledger() : menu());
  else el.innerHTML = '';
}

function openOverlay(o: 'ledger' | 'menu'): void {
  overlay = overlay === o ? null : o;
  unpick();
  if (overlay) setSpeed(0);
  renderOverlay();
  refresh();
}

// ---------- actions ----------

/** Run a game action, then report the problem or play a sound. */
function attempt(problem: string | null, sound: () => void = sounds.coin): void {
  if (problem) {
    sounds.no();
    toast(problem);
  } else {
    sound();
    saveSoon();
  }
  // Events such as rank changes are raised while the clock may be paused.
  app.afterStep();
  renderRoom();
  refresh();
}

const actions: Record<string, (arg: string) => void> = {
  continue() {
    const g = loadSave();
    if (g) begin(g);
  },
  speed(a) {
    setSpeed(+a);
    refresh();
  },
  ledger: () => openOverlay('ledger'),
  menu: () => openOverlay('menu'),
  'close-overlay'() {
    overlay = null;
    renderOverlay();
  },
  'close-dialog': () => void ($('dialog').hidden = true),
  'ledger-good'(a) {
    ledgerGood = +a;
    renderOverlay();
  },
  unpick: () => unpick(),
  go() {
    const p = picked;
    unpick();
    if (p) app.click(p.h, p.at);
  },
  send: () => void sendSave(),
  'use-file'() {
    $('dialog').hidden = true;
    if (loaded) begin(loaded);
    loaded = null;
  },
  install() {
    void installer?.prompt();
    installer = null;
    document.getElementById('install')!.hidden = true;
  },
  enter: () => enterTown(),
  leave: () => leaveTown(),
  anchor() {
    game().dropAnchor();
    refresh();
  },
  open(a) {
    room = room === a ? null : (a as Room);
    document.getElementById('speech')!.hidden = true;
    $('toast').classList.remove('show');
    sounds.click();
    renderRoom();
  },
  'close-room'() {
    room = null;
    renderRoom();
  },
  chat(a) {
    const s = document.getElementById('speech')!;
    s.textContent = `“${gossip(+a)}”`;
    s.hidden = false;
    sounds.click();
  },
  qty(a) {
    qty = +a;
    renderRoom();
  },
  buy: (a) => attempt(game().buy(+a, qty)),
  sell: (a) => attempt(game().sell(+a, qty)),
  rumour: () => attempt(game().hearRumour()),
  hire: () => attempt(game().hire(1)),
  dismiss: () => attempt(game().dismiss(), sounds.click),
  board: (a) => attempt(game().board(+a), sounds.click),
  repair: () => attempt(game().repair()),
  refit: (a) => attempt(game().refit(a as RefitId)),
  accept: (a) => attempt(game().acceptContract(+a), sounds.click),
  deliver: (a) => attempt(game().deliverContract(+a)),
  save: () => toast(save() ? 'Game saved.' : 'Your browser would not let the game save.'),
  mute() {
    toggleMute();
    renderOverlay();
  },
  quit() {
    save();
    unpick();
    app.game = null;
    overlay = null;
    inTown = false;
    setSpeed(0);
    renderOverlay();
    $('town').hidden = true;
    $('town').innerHTML = '';
    $('hud').hidden = true;
    startScreen();
  },
  'zoom-in': () => app.map?.zoomBy(1.35),
  'zoom-out': () => app.map?.zoomBy(1 / 1.35),
  centre: () => app.map?.centre(),
};

// Where the browser can install the game as an app, it says so with this event.
let installer: { prompt(): Promise<unknown> } | null = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installer = e as unknown as typeof installer;
  const b = document.getElementById('install');
  if (b) b.hidden = false;
});

/** iPhones offer no install button, only the Share menu. */
const IPHONE = /iPhone|iPad/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone;

async function loadFile(input: HTMLInputElement): Promise<void> {
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const g = parse(await file.text());
  if (!g) return toast('That file is not a saved game.');
  const old = loadSave();
  if (!old) return begin(g);
  const line = (x: Game) => `${esc(x.player.name)}, ${formatDate(x.world.day)}, net worth ${num(x.netWorth())}`;
  loaded = g;
  $('dialog').hidden = false;
  $('dialog').innerHTML = `<div class="paper notice"><h2>Replace the game on this device?</h2><p>The file holds ${line(g)}. This device has ${line(old)}, which would be lost.</p>${btn('use-file', 'Load the file', '', 'main wide')}${btn('close-dialog', 'Cancel', '', 'wide')}</div>`;
}
let loaded: Game | null = null;

export function startUi(): void {
  document.addEventListener('change', (e) => {
    if ((e.target as HTMLElement).id === 'f-file') void loadFile(e.target as HTMLInputElement);
  });
  document.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement | SVGElement>('[data-act]');
    if (!el || (el as HTMLButtonElement).disabled) return;
    actions[el.dataset.act!]?.(el.dataset.arg ?? '');
  });
  document.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    if ((e.key === 'Enter' || e.key === ' ') && target instanceof SVGElement && target.dataset.act) {
      e.preventDefault();
      actions[target.dataset.act]?.(target.dataset.arg ?? '');
      return;
    }
    if (!app.game || target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === ' ') {
      if (target.tagName === 'BUTTON') return;
      e.preventDefault();
      setSpeed(app.speed ? 0 : app.lastSpeed);
    } else if (k === '1') setSpeed(1);
    else if (k === '2') setSpeed(3);
    else if (k === '3') setSpeed(8);
    else if (k === 'c') app.map?.centre();
    else if (k === 'l') return openOverlay('ledger');
    else if (k === 'escape') {
      if (!$('dialog').hidden) $('dialog').hidden = true;
      else if (picked) unpick();
      else if (overlay) actions['close-overlay']('');
      else if (room) actions['close-room']('');
      else if (inTown) leaveTown();
      return;
    } else return;
    refresh();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
  window.addEventListener('pagehide', () => save());
  app.onMapReady = () => {
    $('loading').hidden = true;
    startScreen();
  };
}
