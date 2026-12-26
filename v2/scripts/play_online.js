// Needs a browser: npm i --no-save playwright && npx playwright install chromium
// Then: npm run build && npm run server, and in another window: node scripts/play_online.js
//
// Plays a whole online match between two real browser windows, with lag.
import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:8787', shots = process.env.SHOTS;
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const open = async (u, opts) => {
  const p = await (await browser.newContext(opts)).newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // ?debug puts the game on window; the tests look at its one scene.
  await p.addInitScript(() => Object.defineProperty(globalThis, 'HOH', { get: () => { const scene = globalThis.game?.scene?.getScene?.('duel'); return scene ? { scene } : undefined; } }));
  await p.goto(u);
  await p.waitForFunction(() => globalThis.HOH?.scene?.lobby, null, { timeout: 60000 });
  return p;
};
const shot = (p, n) => shots && p.screenshot({ path: `${shots}/${n}.png` });
const red = await open(`${url}/?debug`, { viewport: { width: 960, height: 540 } });
await shot(red, '1-title');
await red.keyboard.press('3');
await shot(red, '2-lobby');
await red.getByText(/^Weather/).click(); // snow
await red.getByText(/^Arena/).click(); // Elderwood
await red.getByText('Create room').click();
const code = await red.locator('.code').textContent();
await shot(red, '3-waiting');
const blue = await open(`${url}/?debug&room=${code}`, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
await shot(blue, '4-join');
await blue.getByText('Join room').tap();
await blue.waitForFunction(() => HOH.scene.online?.session.tick > 5);
await shot(blue, '5-ready');
for (const p of [red, blue]) if (await p.evaluate(() => HOH.scene.weather.kind) !== 'snow') throw new Error('it is not snowing');
for (const p of [red, blue]) if (await p.evaluate(() => HOH.scene.arena) !== 'green') throw new Error('not in Elderwood');
// Random but real button presses, through the same controls a player uses.
const mash = (p) => p.evaluate(() => {
  const c = HOH.scene.controls, key = (t, code) => dispatchEvent(new KeyboardEvent(t, { code }));
  globalThis.masher = setInterval(() => {
    const k = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyC', 'KeyC', 'KeyV', 'run'][Math.floor(Math.random() * 8)];
    if (k === 'run') { const way = Math.random() < 0.5 ? 'KeyA' : 'KeyD'; for (const t of ['keydown', 'keyup', 'keydown', 'keyup']) key(t, way); return; }
    key('keydown', k); setTimeout(() => key('keyup', k), 60 + Math.random() * 200);
  }, 90);
});
await mash(red); await mash(blue);
await red.waitForTimeout(6000);
await shot(red, '6-fight-red'); await shot(blue, '7-fight-blue');
const info = (p) => p.evaluate(() => { const o = HOH.scene.online; return o && { tick: o.session.tick, checked: o.checked, ping: o.ping, over: o.over, ...o.session.stats, wins: HOH.scene.duel.fighters.map((f) => f.wins) }; });
console.log('mid-match', await info(red), await info(blue));
// Lose one message on purpose. The client must notice the gap and ask again.
await red.evaluate(() => { const { ws } = HOH.scene.online, send = ws.send.bind(ws); ws.send = (d) => { if (d.startsWith('{"t":"i"')) ws.send = send; else send(d); }; });
await red.waitForTimeout(2000);
const [before, after] = [await info(blue), (await blue.waitForTimeout(1000), await info(blue))];
if (after && !after.over && after.tick <= before.tick) throw new Error('hung after a lost message');
console.log('recovered from a lost message');
// Cut Blue's connection. It must come back by itself.
await blue.evaluate(() => HOH.scene.online.ws.close());
await blue.waitForTimeout(3000);
const back = await info(blue);
if (!back) throw new Error('did not reconnect');
console.log('after a dropped connection', back);
for (const p of [red, blue]) await p.waitForFunction(() => !HOH.scene.online || HOH.scene.online.over, null, { timeout: 200000 });
const end = [await info(red), await info(blue)];
console.log('match over', ...end);
if (!end[0] || !end[1] || String(end[0].wins) !== String(end[1].wins)) throw new Error('results differ');
for (const p of [red, blue]) await p.evaluate(() => clearInterval(masher));
await red.waitForTimeout(1500);
await shot(red, '8-over');
await red.keyboard.press('Enter');
await blue.waitForTimeout(700);
await shot(blue, '9-rematch-asked');
await blue.locator('#touch .thrust').tap();
await red.waitForFunction(() => HOH.scene.online?.match === 2 && HOH.scene.online.session.tick > 60);
console.log('rematch started');
await blue.locator('#touch .menu').tap();
await shot(blue, '10-leave');
await blue.getByText('Leave', { exact: true }).tap();
await red.getByText('has left.').waitFor();
console.log('leaving works');
// Local play against a bot still runs.
await red.getByText('Cancel').click();
await red.getByText('Back').click();
await red.keyboard.press('ArrowDown'); // past Story Mode
await red.waitForTimeout(200);
await red.keyboard.press('Enter');
await red.waitForFunction(() => HOH.scene.page === 'setup');
await red.waitForTimeout(200);
await red.keyboard.press('Enter');
await red.waitForFunction(() => HOH.scene.mode === 'play' && HOH.scene.bot && HOH.scene.duel.t > 30);
console.log('local play works; page errors:', errors);
await browser.close();
if (errors.length) process.exit(1);
