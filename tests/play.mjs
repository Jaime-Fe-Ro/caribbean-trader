// Plays the built game in a hidden Chrome, as a phone and as a computer: start, trade, sail,
// arrive, save, move the save to another device, and open with no connection.
//   npm run check            add --shots to save pictures in tests/shots/
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import assert from 'node:assert/strict';

const shots = process.argv.includes('--shots');
const live = process.argv.find((a) => a.startsWith('https://'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const BASE = '/caribbean-trader/';
const server = createServer((q, r) => {
  const path = q.url.split('?')[0].slice(BASE.length) || 'index.html';
  try {
    const body = readFileSync(join('dist', path));
    r.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch {
    r.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const url = live ?? `http://127.0.0.1:${server.address().port}${BASE}`;
if (shots) mkdirSync('tests/shots', { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
const errors = [];
async function open(name, options) {
  const context = await browser.newContext({ acceptDownloads: true, ...options });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  await page.goto(url);
  await page.waitForSelector('#start form');
  return { context, page, shot: (n) => shots && page.screenshot({ path: `tests/shots/${name}-${n}.png` }) };
}
const gold = (p) => p.innerText('.gold');

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
let sent;
{
  const { context, page, shot } = await open('phone', PHONE);
  await page.waitForTimeout(500);
  await shot('1-start');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is wider than the phone');
  await page.tap('button[type=submit]');
  await page.tap('.rooms [data-arg=market]');
  const before = await gold(page);
  await page.locator('[data-act=buy]:not([disabled])').nth(4).tap();
  assert.notEqual(await gold(page), before, 'buying costs gold');
  await shot('2-market');
  await page.tap('[data-act=leave]');
  await page.waitForTimeout(1500);
  await page.touchscreen.tap(280, 238);
  await page.waitForTimeout(300);
  await shot('3-picked');
  assert.match(await page.innerText('#tip'), /Santiago/, 'tapping Santiago shows it');
  await page.tap('[data-act=go]');
  await page.tap('[data-act=speed][data-arg="8"]');
  await page.waitForSelector('.town-name h1', { timeout: 60000 });
  assert.equal(await page.innerText('.town-name h1'), 'Santiago');
  await shot('4-arrived');

  // Move the game to another device as a file.
  await page.tap('[data-act=menu]');
  await page.waitForTimeout(200);
  await shot('5-menu');
  await page.evaluate(() => (navigator.canShare = () => false)); // no share sheet in a hidden browser
  const [download] = await Promise.all([page.waitForEvent('download'), page.tap('[data-act=send]')]);
  sent = join(tmpdir(), 'caribbean-trader-check.txt');
  await download.saveAs(sent);

  // Reload with no connection.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(live ? 3000 : 800);
  const here = await gold(page);
  await page.reload(); // a second visit while online must also work
  await page.waitForSelector('[data-act=continue]');
  if (live) await context.setOffline(true);
  else await new Promise((done) => (server.close(done), server.closeAllConnections()));
  await page.reload();
  await page.tap('[data-act=continue]');
  assert.equal(await gold(page), here, 'the offline copy continues the same game');
  await context.close();
}
if (!live) await new Promise((done) => server.listen(new URL(url).port, '127.0.0.1', done));
{
  const { context, page, shot } = await open('computer', { viewport: { width: 1440, height: 810 } });
  await page.setInputFiles('#f-file', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('not a save') });
  await page.waitForSelector('#toast.show');
  await page.setInputFiles('#f-file', sent);
  await page.waitForSelector('.town-name h1');
  assert.equal(await page.innerText('.town-name h1'), 'Santiago', 'the sent game opens in the same town');
  await shot('1-loaded');
  await page.click('[data-act=menu]');
  await page.click('[data-act=quit]');
  await page.waitForTimeout(300);
  await shot('2-start');
  await page.setInputFiles('#f-file', sent);
  await page.waitForSelector('[data-act=use-file]');
  await shot('3-replace');
  await page.click('[data-act=use-file]');
  await page.click('[data-act=leave]');
  await page.waitForTimeout(1500);
  await page.mouse.move(720, 500);
  await page.mouse.click(720, 640);
  await page.waitForTimeout(1500);
  assert.match(await page.innerText('#ship'), /Under way|At anchor/, 'clicking the sea sails there');
  await shot('4-map');
  await context.close();
}
assert.deepEqual(errors, []);
console.log(`Passed: phone, computer, save transfer and offline play at ${url}`);
await browser.close();
server.close();
process.exit(0);
