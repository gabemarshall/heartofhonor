// How heavy the game is: memory, work per frame, draw calls, hitches and loading, for any version of it.
//   npm run profile                    the files as they are now
//   npm run profile -- 2c34de8 .       two versions side by side: anything git knows, and "." for the files as they are now
//   npm run profile -- --only rain,fog --slow 6 --frames 1500 --json out.json
//   npm run profile -- --passes 3    each measured three times, keeping the quietest
//
// Each version is built as it would be published, and plays the same computer-against-computer fight in a Chrome of its own, with nobody's
// tabs or extensions in it. Every kind of fight gets a fresh page, so that nothing is left over from the last.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { WebSocket } from 'ws';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2), refs = [], opts = { slow: '4', frames: '600', only: '', json: '', passes: '1' };
while (args.length) { const a = args.shift(); if (a.startsWith('--')) { if (!(a.slice(2) in opts)) throw new Error(`no such option: ${a}`); opts[a.slice(2)] = args.shift(); } else refs.push(a); }
if (!refs.length) refs.push('.');

// What is measured. `weather` and `arena` mean nothing to versions from before there were any.
const KINDS = {
  title: {},
  plain: { fight: true },
  street: { fight: true, watching: [2, 3, 4, 5, 6, 7, 8, 9] },
  snow: { fight: true, weather: 'snow' },
  rain: { fight: true, weather: 'rain' },
  thunderstorm: { fight: true, weather: 'thunderstorm' },
  fog: { fight: true, weather: 'fog' },
  city: { fight: true, arena: 'violet' },                     // more lit windows than anywhere
  throne: { fight: true, arena: 'king', fighting: [0, 11] }, // and the King in his crown
};
const only = opts.only.split(',').filter(Boolean);
for (const k of only) if (!KINDS[k]) throw new Error(`no such kind: ${k}. There are ${Object.keys(KINDS).join(', ')}`);
const kinds = Object.entries(KINDS).filter(([k]) => !only.length || only.includes(k));

const CHROMES = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'];
const chrome = CHROMES.find((p) => p && existsSync(p));
if (!chrome) throw new Error('No Chrome found. Set CHROME to where it is.');

const tmp = mkdtempSync(join(tmpdir(), 'hoh-profile-'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.xml': 'text/xml', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg' };

async function make(ref, n) {
  let from = root;
  if (ref !== '.') {
    from = join(tmp, `src${n}`, 'v2');
    execFileSync('mkdir', ['-p', join(tmp, `src${n}`)]);
    const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8' }).trim();
    execFileSync('tar', ['-x', '-C', join(tmp, `src${n}`)], { input: execFileSync('git', ['archive', ref, 'v2'], { cwd: top, maxBuffer: 1 << 30 }) });
    symlinkSync(join(root, 'node_modules'), join(from, 'node_modules'));
  }
  const outDir = join(tmp, `out${n}`);
  await build({ root: from, configFile: join(from, 'vite.config.js'), logLevel: 'error', build: { outDir, emptyOutDir: true } });
  return outDir;
}

/** Serves a build, and counts what is fetched as it would be sent: text zipped, the rest as it is. */
function serve(dir) {
  const seen = new Map();
  const server = createServer((req, res) => {
    const path = resolve(dir, `.${decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html')}`);
    if (!path.startsWith(dir + sep) || !existsSync(path) || !statSync(path).isFile()) { res.writeHead(404).end(); return; }
    const body = readFileSync(path), type = TYPES[extname(path)] ?? 'application/octet-stream';
    if (!seen.has(path)) seen.set(path, /text|json/.test(type) ? gzipSync(body).length : body.length);
    res.writeHead(200, { 'content-type': type }).end(body);
  });
  return new Promise((ok) => { server.listen(0, '127.0.0.1', () => ok({ server, seen, url: `http://127.0.0.1:${server.address().port}/?debug` })); });
}

const sleep = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

async function browser() {
  const home = join(tmp, 'chrome');
  const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--no-first-run', '--no-default-browser-check', '--mute-audio', '--disable-extensions', '--window-size=1280,720', ...(process.platform === 'linux' ? ['--enable-unsafe-swiftshader'] : []), 'about:blank'], { stdio: 'ignore' });
  const port = join(home, 'DevToolsActivePort');
  for (let i = 0; !existsSync(port) || !readFileSync(port, 'utf8').includes('\n'); i++) { if (i > 150) { proc.kill(); throw new Error('Chrome did not start'); } await sleep(100); }
  const at = readFileSync(port, 'utf8').split('\n')[0];
  const page = (await (await fetch(`http://127.0.0.1:${at}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 1 << 28 }), waiting = new Map();
  await new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); });
  let id = 0;
  ws.on('message', (m) => { const { id: i, result, error } = JSON.parse(m); waiting.get(i)?.(result, error); waiting.delete(i); });
  const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, (r, e) => (e ? no(new Error(`${method}: ${e.message}`)) : ok(r))); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (fn, ...given) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(given)})`, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  return { send, run, close: () => { ws.close(); proc.kill(); return new Promise((ok) => { proc.once('exit', ok); }); } };
}

// ---- these run in the page ----

async function arrive() {
  for (let i = 0; !(window.game?.scene?.getScene('duel')?.lobby); i++) { if (i > 1500) throw new Error('the game never started'); await new Promise((ok) => { setTimeout(ok, 20); }); }
  const ms = performance.now(), { game } = window;
  game.loop.sleep(); // from here on we turn the handle, and stay in reach of it, or the title would start showing off (src/attract.js)
  if (!game.renderer.gl) throw new Error('this Chrome has no WebGL');
  const gl = game.renderer.gl, info = gl.getExtension('WEBGL_debug_renderer_info');
  const P = window.P = { t: ms + 1e5, calls: 0, step() { game.scene.getScene('duel').attract?.touched(); game.step(P.t += 1000 / 60, 1000 / 60); } };
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const was = gl[k]; gl[k] = function count(...a) { P.calls++; return P.blind ? undefined : was.apply(this, a); }; }
  const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '?';
  // Without a graphics chip, on a server say, Chrome paints in software, and that would drown out everything we want to know. So nothing
  // is painted there, and what is timed is only our own work.
  P.blind = /swiftshader|llvmpipe|software/i.test(gpu);
  return { ms, gpu, blind: P.blind };
}

/** Starts the fight, and says how long that held everything up. */
function begin({ fight, watching = [], weather = 'none', arena, fighting }) {
  const s = window.game.scene.getScene('duel'), { P } = window;
  for (let i = 0; i < 30; i++) P.step();
  const from = performance.now();
  if (!s.setArena) fighting = undefined; // from before there was a King
  if (fight) s.startDemo(false, [{ title: '', note: '', bots: 756, styles: ['defensive', 'patient'], gap: 120, ticks: 1e9, watching, weather, arena, fighting }]);
  P.step();
  window.game.renderer.gl.finish();
  const hitch = performance.now() - from;
  return { hitch, weather: s.weather?.kind ?? null, arena: s.arena ?? null };
}

/** Goes round every place there is to fight, twice, and says how long each held everything up, and whether anything was left behind. */
function tour() {
  const { P, game } = window, s = game.scene.getScene('duel');
  if (!s.setArena) return null;
  const places = ['green', 'blue', 'orange', 'gold', 'teal', 'pink', 'red', 'violet', 'rust', 'silver', 'black', 'king', 'village'], took = {};
  const count = () => game.textures.getTextureKeys().length + s.children.list.length;
  let before;
  for (let lap = 0; lap < 2; lap++) {
    for (const k of places) { const from = performance.now(); s.setArena(k); P.step(); game.renderer.gl.finish(); took[k] = performance.now() - from; }
    before ??= count();
  }
  return { took, left: count() - before };
}

function frames(n, drawn) {
  const { P, game } = window, gl = game.renderer.gl, px = new Uint8Array(4), took = [];
  for (let i = 0; i < 90; i++) P.step(); // warm up
  P.calls = 0;
  for (let i = 0; i < n; i++) {
    const from = performance.now();
    P.step();
    if (drawn) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // waits until the picture is finished
    took.push(performance.now() - from);
  }
  const mean = took.reduce((a, b) => a + b, 0) / n;
  took.sort((a, b) => a - b);
  const most = took.slice(0, Math.ceil(n * 0.98)); // without the odd frame when the computer had something else to do
  return { mean, typical: most.reduce((a, b) => a + b, 0) / most.length, p99: took[Math.floor(n * 0.99)], worst: took[n - 1], calls: P.calls / n };
}

function pictures() {
  const { game } = window, groups = {}, each = [], seen = new Set();
  const GROUPS = [['knights', /moves|stain|_dyed$|_watching$|^(red|blue)$|^heads$/], ['weather', /rain|flake|splash|fog_|overcast|bolt_|snow|drift|trod|powder/]];
  for (const key of game.textures.getTextureKeys()) for (const s of game.textures.get(key).source) {
    const it = s.glTexture ?? s;
    if (seen.has(it)) continue;
    seen.add(it);
    const mb = s.width * s.height * 4 / 1e6, g = GROUPS.find(([, r]) => r.test(key))?.[0] ?? 'scenery';
    groups[g] = (groups[g] ?? 0) + mb;
    each.push([key, s.width, s.height, mb]);
  }
  // Sound is unpacked in full when it loads, however small the file was.
  const sound = game.cache.audio.getKeys().map((k) => [k, game.cache.audio.get(k)]).filter(([, a]) => a?.numberOfChannels).map(([k, a]) => [k, a.length * a.numberOfChannels * 4 / 1e6, a.duration]);
  return { sound, total: each.reduce((a, e) => a + e[3], 0), groups, largest: each.sort((a, b) => b[3] - a[3]).slice(0, 12) };
}

// ---- and these do not ----

async function measure(b, site, spec) {
  const { send, run } = b, n = Number(opts.frames);
  await send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await send('Page.navigate', { url: 'about:blank' });
  await sleep(50);
  await send('Page.navigate', { url: site.url });
  await sleep(200);
  const { ms: load, gpu, blind } = await run(arrive);
  const { hitch, weather, arena } = await run(begin, spec);
  const fast = await run(frames, n, false), whole = blind ? null : await run(frames, n, true);
  await send('Emulation.setCPUThrottlingRate', { rate: Number(opts.slow) });
  const slow = await run(frames, Math.min(n, 600), false), places = spec.arena === 'king' ? await run(tour) : null;
  await send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await send('HeapProfiler.collectGarbage');
  const heap = (await send('Runtime.getHeapUsage')).usedSize / 1e6;
  return { load, gpu, hitch, weather, arena, places, fast, whole, slow, heap, art: await run(pictures) };
}

const out = {};
let b;
try {
  const dirs = await Promise.all(refs.map(make)), sites = await Promise.all(dirs.map(serve));
  b = await browser();
  await b.send('Page.enable');
  for (let pass = 0; pass < Number(opts.passes); pass++) for (const [name, spec] of kinds) for (const [i, ref] of refs.entries()) { // the versions take turns, so that neither gets the quieter minute
    const known = ((out[ref] ??= { kinds: {} }).kinds), found = await measure(b, sites[i], spec);
    if (!known[name] || found.fast.typical < known[name].fast.typical) known[name] = found;
    process.stderr.write('.');
  }
  refs.forEach((ref, i) => { out[ref].download = [...sites[i].seen.values()].reduce((x, y) => x + y, 0) / 1e6; sites[i].server.close(); });
} finally {
  await b?.close();
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

const f = (x, d = 1) => x.toFixed(d);
process.stderr.write('\n');
console.log(`${Object.values(Object.values(out)[0].kinds)[0].gpu}`);
console.log(`ms are work in each frame, of the 16.7 there are at 60 a second. "slow" is with the processor held back ${opts.slow} times, roughly a middling phone.\n`);
for (const ref of refs) {
  const { kinds: ks, download } = out[ref];
  console.log(`== ${ref === '.' ? 'as it is now' : ref}   to download: ${f(download, 2)} MB`);
  console.table(Object.fromEntries(Object.entries(ks).filter(([name, k]) => !(k.weather === null && KINDS[name].weather) && !(k.arena === null && KINDS[name].arena)).map(([name, k]) => [name, {
    'ms': f(k.fast.mean, 2), 'ms with GPU': k.whole ? f(k.whole.mean, 2) : '-', 'worst': f(k.fast.worst), 'slow ms': f(k.slow.mean, 2), 'slow 99%': f(k.slow.p99), 'draws': f(k.fast.calls, 0),
    'hitch ms': f(k.hitch, 0), 'art MB': f(k.art.total), 'knights': f(k.art.groups.knights ?? 0), 'weather': f(k.art.groups.weather ?? 0), 'scenery': f(k.art.groups.scenery ?? 0), 'sound MB': f(k.art.sound.reduce((a, x) => a + x[1], 0)), 'JS MB': f(k.heap), 'load ms': f(k.load, 0),
  }])));
  const { places } = ks.throne ?? {};
  if (places) { const all = Object.entries(places.took).sort((x, y) => y[1] - x[1]); console.log(`Changing place, slow: ${f(all.reduce((a, x) => a + x[1], 0) / all.length, 0)} ms, at worst ${f(all[0][1], 0)} (${all[0][0]}). Left behind in memory: ${places.left === 0 ? 'nothing' : `${places.left} things`}.`); }
}
const last = Object.entries(out[refs.at(-1)].kinds).sort((x, y) => y[1].art.total - x[1].art.total)[0];
console.log(`Largest pictures in "${last[0]}":`, last[1].art.largest.map(([k, w, h, mb]) => `${k} ${w}x${h} ${f(mb)}`).join(', '));
console.log('Sounds:', last[1].art.sound.map(([k, mb, sec]) => `${k} ${f(mb)} MB, ${f(sec, 0)} s`).join('; '));
if (opts.json) writeFileSync(opts.json, JSON.stringify(out, null, 1));
