# Heart of Honor

The game is in `v2/` (Phaser 4, Vite). `v2/README.md` explains the rules, every file and how online play works; read the part you are about to change.
Ideas for later are in `v2/TODO.md`. The rest of the folder is the original from 2013: leave it alone.

**Before pushing**

1. `git fetch`, and rebase onto `origin/main`. More than one person pushes here.
2. `npm test` in `v2/`. A push to `main` publishes the live game a minute or two later, and only if the tests pass.
3. If you changed what is drawn or heard, run `npm run profile -- origin/main .` and tell whoever you are working with what it did, in one friendly
   sentence: "All tests pass, and snow adds about 1 MB of artwork." It is for interest, not for permission. Never hold back a feature over it.

GitHub leaves the same kind of note on each commit afterwards (`.github/workflows/report.yml`), and keeps a history on the `performance` branch.

**Easy to break**

- `v2/src/combat.js` must come out the same on every machine, or online fights fall apart: no `Math.random`, no clocks, trigonometry only from `trig.js`,
  and nothing in the state but plain data. Anything only for show belongs elsewhere.
- Do not explain hidden rules or tricks on the screen. Players are meant to find them.
