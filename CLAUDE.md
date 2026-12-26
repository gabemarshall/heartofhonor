# Heart of Honor

The game is in `v2/` (Phaser 4, Vite). `v2/README.md` explains the rules, every file and how online play works; read the part you are about to change.
Ideas for later are in `v2/TODO.md`. The rest of the folder is the original from 2013: leave it alone.

**Before pushing**

1. `git fetch`, and rebase onto `origin/main`. More than one person pushes here.
2. `npm test` in `v2/`. A push to `main` publishes the live game a minute or two later, and only if the tests pass.

**Speed and size**

When a change is big enough that it might really weigh on the game (new weather or effects, a lot of new artwork or sound, crowds, anything done for every
frame), offer once, when it is finished: "Want me to run the profiler and see what this did?" The `profile-game` skill says how. Say what it found in one
friendly sentence, such as "All tests pass, and snow adds about 1 MB of artwork." Do not bring it up for small changes, rules, text, menus or fixes. It is for
interest, not for permission: never hold a feature back over it.

GitHub measures each push to the game as well (`.github/workflows/report.yml`): it leaves a note on the commit when something really changed, and keeps
a history on the `performance` branch.

**Easy to break**

- `v2/src/combat.js` must come out the same on every machine, or online fights fall apart: no `Math.random`, no clocks, trigonometry only from `trig.js`,
  and nothing in the state but plain data. Anything only for show belongs elsewhere.
- Do not explain hidden rules or tricks on the screen. Players are meant to find them.
