import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Two people can only fight online if their machines run the same rules and
// speak the same language, so the build is named after the files that decide them.
const RULES = ['combat.js', 'trig.js', 'livery.js', 'online/rollback.js', 'online/fight.js', 'online/table.js', 'online/ring.js', 'online/halt.js', 'online/chat.js', 'online/cup.js', 'online/lobby.js'];
const hash = createHash('sha256');
for (const name of RULES) hash.update(readFileSync(new URL(`src/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n'));

export default defineConfig({
  define: { 'import.meta.env.VITE_BUILD': JSON.stringify(hash.digest('hex').slice(0, 12)) },
  build: { chunkSizeWarningLimit: 5000 },
  // `npm run dev` with `npm run server` beside it can play online too.
  server: { proxy: { '/api': 'http://localhost:8787', '/ws': { target: 'ws://localhost:8787', ws: true } } },
});
