// Set up as for play_online.js.
//
// Three people and a bot play a whole tournament in real browser windows.
import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:8787', shots = process.env.SHOTS, FAST = Number(process.env.FAST ?? 4);
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
// Random but real key presses; ready as soon as asked; time runs faster.
const drive = (fast) => {
  const key = (t, code) => dispatchEvent(new KeyboardEvent(t, { code }));
  globalThis.fights = {};
  setInterval(() => {
    const o = globalThis.HOH?.scene?.online;
    if (globalThis.hold) return;
    [...document.querySelectorAll('#lobby button')].find((b) => b.textContent === 'Ready')?.click();
    if (!o?.kind) return;
    if (!o.fast) { o.fast = true; const u = o.update; o.update = (dt) => { for (let i = 0; i < fast; i++) if (HOH.scene.online === o) u.call(o, dt); }; }
    const f = fights[o.match] ??= { kind: o.kind };
    if (o.over) { f.wins = HOH.scene.duel.fighters.map((x) => x.wins).join('-'); f.names = o.names.join(' v '); f.round = HOH.scene.duel.round; }
    if (o.kind === 'watch' || o.over) return;
    let k = ['KeyA', 'KeyD', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyC', 'KeyC', 'KeyV'][Math.floor(Math.random() * 9)];
    // Dodging hops backward, so an unarmed masher would drift to the wall. Go and get a spear.
    const me = HOH.scene.duel.fighters[o.seat], spear = HOH.scene.duel.spears.find((x) => ['stuck', 'flat'].includes(x.state));
    if (!me.armed && Math.random() < 0.8) k = spear && Math.random() < 0.8 ? (spear.at > me.x ? 'KeyD' : 'KeyA') : k === 'KeyV' ? 'KeyW' : k;
    if (Math.random() < 0.04) { const way = Math.random() < 0.5 ? 'KeyA' : 'KeyD'; for (const t of ['keydown', 'keyup', 'keydown', 'keyup']) key(t, way); return; }
    key('keydown', k); setTimeout(() => key('keyup', k), 30 + Math.random() * 60);
  }, 30);
};
const open = async (name, opts) => {
  const p = await (await browser.newContext(opts)).newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  // ?debug puts the game on window; the tests look at its one scene.
  await p.addInitScript(() => Object.defineProperty(globalThis, 'HOH', { get: () => { const scene = globalThis.game?.scene?.getScene?.('duel'); return scene ? { scene } : undefined; } }));
  await p.addInitScript(drive, FAST);
  p.who = name;
  return p;
};
const loaded = (p) => p.waitForFunction(() => globalThis.HOH?.scene?.lobby, null, { timeout: 60000 });
const shot = (p, n) => shots && p.screenshot({ path: `${shots}/${n}.png` });
const ann = await open('Ann', { viewport: { width: 960, height: 540 } });
const bob = await open('Bob', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const cy = await open('Cy', { viewport: { width: 960, height: 540 } });
await ann.goto(`${url}/?debug`); await loaded(ann);
await ann.keyboard.press('3');
await ann.getByPlaceholder('Your name').fill('Ann');
await shot(ann, 'c1-menu');
await ann.getByText(/^Weather/).click(); // snow
await ann.getByText(/^Arena/).click(); // Elderwood
await ann.getByRole('button', { name: 'Tournament' }).click();
const code = await ann.locator('.code').textContent();
for (const p of [bob, cy]) {
  await p.goto(`${url}/?debug&room=${code}`); await loaded(p);
  await p.getByPlaceholder('Your name').fill(p.who);
  if (p === bob) await shot(p, 'c2-join-phone');
  await p.getByRole('button', { name: 'Join room' }).click();
  await p.locator('.code').waitFor();
}
// The phone goes to sleep in the lobby and comes back.
await bob.reload(); await loaded(bob); await bob.locator('.code').waitFor();
await ann.getByText('Sir Cy').first().waitFor();
await cy.getByRole('button', { name: 'Pink', exact: true }).click();
await bob.getByRole('button', { name: 'Black', exact: true }).click();
await ann.getByRole('button', { name: 'Black, taken by Sir Bob' }).waitFor();
if (await ann.getByRole('button', { name: 'Start' }).isEnabled()) throw new Error('started before all were locked in');
for (const p of [ann, bob, cy]) await p.getByRole('button', { name: 'Lock in' }).click();
await shot(bob, 'c3-lobby-phone');
await shot(ann, 'c3-lobby');
for (const p of [ann, bob, cy]) await p.evaluate(() => { globalThis.hold = true; });
await ann.getByRole('button', { name: 'Start' }).click();
await bob.locator('.bracket').waitFor(); await shot(bob, 'c4-bracket-phone'); await shot(ann, 'c5-bracket');
for (const p of [ann, bob, cy]) await p.evaluate(() => { globalThis.hold = false; });

const all = [ann, bob, cy];
const see = (p) => p.evaluate(() => { const o = HOH.scene.online, s = HOH.scene.lobby.pending?.state ?? o?.state; return { phase: s?.phase, m: s?.m, kind: o?.kind, over: o?.over, tick: o?.session?.tick ?? o?.tick, note: s?.note }; });
let fighterReload = 0, watcherReload = 0, dropped = 0, pictured = {}, lastM = 0;
const t0 = Date.now();
for (;;) {
  const now = await Promise.all(all.map(see));
  if (now.every((x) => x.phase === 'done' && !x.kind)) break;
  if (Date.now() - t0 > 1200000) throw new Error('stuck: ' + JSON.stringify(now));
  for (const [i, x] of now.entries()) {
    const p = all[i];
    if (x.phase !== 'fight' || x.over || !(x.tick > 300)) continue;
    if (!pictured[x.kind + (p === bob)]) { pictured[x.kind + (p === bob)] = 1; await shot(p, `c6-${x.kind}-${p.who}`); }
    if (x.m === lastM) continue;
    const again = async () => { lastM = x.m; await p.reload(); await loaded(p); await p.waitForFunction((m) => HOH.scene.lobby.pending?.state?.m > m || HOH.scene.online?.over || (HOH.scene.online?.session?.tick ?? HOH.scene.online?.tick) > 320, x.m, { timeout: 60000 }); };
    if (x.kind === 'duel' && fighterReload < 1) { fighterReload++; await again(); console.log(p.who, 'reloaded while fighting a person', await see(p)); }
    else if (x.kind === 'bot' && fighterReload < 2) { fighterReload += 2; await again(); console.log(p.who, 'reloaded while fighting a bot', await see(p)); }
    else if (x.kind === 'watch' && !watcherReload && fighterReload) { watcherReload++; await again(); console.log(p.who, 'reloaded while watching', await see(p)); }
    else if (x.kind === 'duel' && !dropped && fighterReload) { dropped++; lastM = x.m; await p.evaluate(() => HOH.scene.online.ws.close()); console.log(p.who, 'lost connection'); }
  }
  await ann.waitForTimeout(200);
}
await ann.waitForTimeout(300);
await shot(ann, 'c7-done'); await shot(bob, 'c8-done-phone');
const seen = await Promise.all(all.map((p) => p.evaluate(() => fights)));
const state = await ann.evaluate(() => HOH.scene.lobby.pending.state);
console.log('games', state.games.map((g) => [state.slots[g.a].name, state.slots[g.b].name].join(g.w ? ' < ' : ' > ')).join(' | '));
let compared = 0;
for (const m of new Set(seen.flatMap((x) => Object.keys(x)))) {
  const got = seen.map((x) => x[m]).filter((x) => x?.wins);
  console.log(`fight ${m}:`, seen.map((x, i) => `${all[i].who} ${x[m] ? `${x[m].kind} ${x[m].wins ?? '?'} r${x[m].round ?? '?'}` : '-'}`).join(', '));
  if (new Set(got.map((x) => `${x.names} ${x.wins} ${x.round}`)).size > 1) throw new Error(`fight ${m} looked different to different people`);
  compared += got.length;
}
await bob.getByRole('button', { name: 'New tournament' }).click();
await ann.getByRole('button', { name: 'Start' }).waitFor();
await cy.getByRole('button', { name: 'Leave' }).click();
await ann.getByText('Not locked in: you, Sir Bob').waitFor();
console.log({ compared, fighterReload, watcherReload, dropped, errors, seconds: Math.round((Date.now() - t0) / 1000) });
await browser.close();
if (errors.length) process.exit(1);
