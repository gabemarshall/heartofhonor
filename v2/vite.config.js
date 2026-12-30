import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Two people can only fight online if their machines run the same rules and
// speak the same language, so the build is named after the files that decide them.
const RULES = ['combat.js', 'trig.js', 'livery.js', 'online/rollback.js', 'online/fight.js', 'online/table.js', 'online/ring.js', 'online/halt.js', 'online/chat.js', 'online/cup.js', 'online/lobby.js', 'realms/list.js'];
const named = (files) => {
  const hash = createHash('sha256');
  for (const name of files) hash.update(readFileSync(new URL(`src/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n'));
  return JSON.stringify(hash.digest('hex').slice(0, 12));
};

// Every voice there is: src/voices.js.
const voices = readdirSync(new URL('public/assets/voices', import.meta.url)).filter((name) => name.endsWith('.mp3')).map((name) => name.slice(0, -4)).sort().join(' ');

export default defineConfig({
  define: {
    'import.meta.env.VITE_VOICES': JSON.stringify(voices),
    'import.meta.env.VITE_BUILD': named(RULES),
    'import.meta.env.VITE_RULES': named(['combat.js', 'trig.js']), // what a saved fight needs to come out the same: src/saved.js
  },
  build: { chunkSizeWarningLimit: 5000 },
  // `npm run dev` with `npm run server` beside it can play online too.
  server: { proxy: { '/api': 'http://localhost:8787', '/ws': { target: 'ws://localhost:8787', ws: true } } },
});
