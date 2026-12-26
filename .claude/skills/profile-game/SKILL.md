---
name: profile-game
description: Measure how heavy Heart of Honor (v2) is - work per frame, hitches, memory for art and sound, download size - now or against an earlier version. Use when asked about performance, memory, lag, loading time or file size, whether a change made the game slower, or before publishing anything that draws a lot (weather, crowds, new animations).
---

# Profiling Heart of Honor

Run from `v2/`:

```bash
npm run profile                              # the files as they are now, about half a minute
npm run profile -- origin/main .             # what is live, beside what you have now
npm run profile -- . --only plain,snow       # only some kinds: title plain street snow rain thunderstorm fog city throne
```

Also `--slow 6` (hold the processor back more), `--frames 1500` (steadier numbers), `--json out.json` (everything).

It builds each version the way it is published and plays the same computer fight in a separate headless Chrome. Your own browser is not touched.
To measure something new, add a line to `KINDS` in `v2/scripts/profile.js`, and new weather art to `GROUPS`.

## Reading it

| Column | Meaning | Worry when |
|---|---|---|
| `ms` | our work per frame | it doubles |
| `ms with GPU` | the same, waiting for the picture to be finished | far above `ms` |
| `slow ms`, `slow 99%` | with the processor held back 4 times | `slow 99%` is over 12 (a frame at 60 a second is 16.7) |
| `draws` | draw calls | over 100 |
| `hitch ms` | the pause as that fight begins, on this computer | over 100 |
| `art MB`, `sound MB` | unpacked in memory | art is over 50 |

`load ms` is from this computer, so it leaves out the internet, and the first page of a run is always slowest. Ignore it for the first kind.

Differences under about 15% in `ms` are noise. Run the pair again before believing one. Close heavy programs first, and do not run two profiles at once.

On 26 December 2026, on an M1 Pro: plain fight 0.45 ms (2.4 slow), snow 0.58 (2.9 slow), art 10 MB (16 with ten knights), sound 25 MB, download 1.5 MB.

## What it cannot tell you

- **Real phones.** Holding the processor back says nothing about a phone's graphics chip, its heat or its battery. For that, open the game on the
  phone with `?speed` on the address: it shows frames a second, work per frame and the longest wait.
- **Online play.** Lag makes the game replay several ticks in one frame. That is not measured here.
- **Which line is slow.** For that, use the Performance tab in Chrome on the game with `?debug`.

When reporting, give before and after in the same units, say it was this computer and not a phone, and do not suggest fixes for things that are already fast enough.
