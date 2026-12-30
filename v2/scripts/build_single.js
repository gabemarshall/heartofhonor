// Packs the whole game into one HTML file that plays when double-clicked.
//   npm run build:single        writes dist-single/heart-of-honor.html
//
// Browsers won't let a page opened from disk fetch the files beside it, so the
// script and every asset go inside the page.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.png': 'image/png', '.json': 'application/json', '.xml': 'text/xml', '.mp3': 'audio/mpeg' }; // mp3 plays everywhere, so no ogg

const files = {};
for (const name of (await readdir(`${root}public/assets`, { recursive: true })).map((name) => name.replaceAll('\\', '/')).sort()) {
  const type = TYPES[extname(name)];
  if (type) files[name] = `data:${type};base64,${await readFile(`${root}public/assets/${name}`, 'base64')}`;
}

const { output } = await build({ root, logLevel: 'warn', build: { write: false, copyPublicDir: false, modulePreload: false, chunkSizeWarningLimit: 5000 } });
const chunks = output.filter((o) => o.type === 'chunk');
if (chunks.length !== 1) throw new Error(`expected one script, got ${chunks.map((c) => c.fileName)}`);

// "</script" inside the code would end the tag early.
const safe = (js) => js.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const scripts = `<script>globalThis.HEART_OF_HONOR_FILES = ${JSON.stringify(files)};</script>\n`
  + `<script type="module">/* Includes Phaser (MIT licence, phaser.io) */\n${safe(chunks[0].code)}</script>\n`;

const page = output.find((o) => o.fileName === 'index.html').source;
const bare = page.replace(/<script[^>]*src=[^>]*><\/script>\s*/g, '').replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\s*/g, ''); // icons are for the web address
if (bare === page || /(src|href)="(?!data:)/.test(bare)) throw new Error('the page still points at outside files');
const html = bare.replace('</body>', () => `${scripts}</body>`);

await mkdir(`${root}dist-single`, { recursive: true });
await writeFile(`${root}dist-single/heart-of-honor.html`, html);
console.log(`dist-single/heart-of-honor.html  ${(Buffer.byteLength(html) / 1e6).toFixed(1)} MB`);
