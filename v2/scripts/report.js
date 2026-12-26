// Turns what profile.js measured into a short, friendly note about what a push did to the game's weight, and keeps a history of it.
// It only ever tells: nothing here can fail a push. .github/workflows/report.yml runs it.
//   node scripts/report.js <measured.json> <before> <tests.txt> <history.json> <out dir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAMES = { title: 'the title', plain: 'an ordinary fight', street: 'a full street', snow: 'snow', rain: 'rain', thunderstorm: 'a thunderstorm', fog: 'fog' };
const called = (k) => NAMES[k] ?? k;
const SLOWER = 0.2;      // how much more work a frame must take before we say so. The same game measured twice on GitHub differs by up to 0.09.
const ART = 0.1, FILES = 0.02, DRAWS = 8; // changes smaller than these, in MB and in draw calls, are not worth a word
const ROOMY = { art: 50, download: 5 };   // MB at which it is worth a thought

const mb = (x) => `${x.toFixed(x < 2 ? 2 : 1)} MB`;
const change = (a, b, least) => (Math.abs(b - a) < least ? `${mb(b)}, no change` : `${mb(a)} → ${mb(b)}`);
const sum = (ns) => ns.reduce((a, b) => a + b, 0);
const sound = (k) => sum(k.art.sound.map((s) => s[1]));

/** The kinds of fight that a version really has: one from before the weather cannot rain, nor one from before the realms go anywhere. */
const real = ({ kinds }) => Object.fromEntries(Object.entries(kinds).filter(([name, k]) => (['city', 'throne'].includes(name) ? k.arena !== null : k.weather !== null || ['title', 'plain', 'street'].includes(name))));

/** The numbers worth keeping from one version. */
export function weigh(version) {
  const kinds = real(version), all = Object.values(kinds), { plain } = kinds;
  const heavy = all.flatMap((k) => [...k.art.sound.map(([n, m]) => [`the "${n}" sound`, m]), ...k.art.largest.map(([n, , , m]) => [`the picture "${n}"`, m])]).sort((a, b) => b[1] - a[1])[0];
  return {
    art: plain.art.total, most: Math.max(...all.map((k) => k.art.total)), sound: sound(plain), download: version.download,
    draws: Math.round(Math.max(...all.map((k) => k.fast.calls))), heavy: [heavy[0], +heavy[1].toFixed(1)],
    work: Object.fromEntries(Object.entries(kinds).map(([n, k]) => [n, +k.fast.typical.toFixed(3)])),
    pictures: Object.fromEntries(Object.entries(kinds).map(([n, k]) => [n, +k.art.total.toFixed(2)])),
  };
}

/** What `node --test` printed, as a line. */
export function tested(text) {
  const n = (what) => Number(text.match(new RegExp(`^\\S+ ${what} (\\d+)$`, 'm'))?.[1] ?? NaN);
  if (!(n('pass') >= 0)) return '❔ The tests did not finish, so there is nothing to say about them';
  return n('fail') ? `✋ ${n('fail')} of ${n('fail') + n('pass')} tests need a look, so this was not published` : `✅ ${n('pass')} tests passed`;
}

/** Whether there is anything in it that somebody would want to know. If not, the note stays on the run's own page and nobody is told. */
export function notable(before, after) {
  const apart = (k, least) => Math.abs(after[k] - before[k]) >= least;
  return apart('art', 0.5) || apart('most', 0.5) || apart('sound', 0.5) || apart('download', 0.1) || after.draws - before.draws >= DRAWS
    || Object.keys(after.work).some((k) => !(k in before.work) || Math.abs(after.work[k] / before.work[k] - 1) >= SLOWER);
}

/** The note. `titles`: what was pushed, newest first. */
export function note(before, after, titles, tests) {
  const lines = [tests];
  const fresh = Object.keys(after.work).filter((k) => !(k in before.work)), known = Object.keys(after.work).filter((k) => k in before.work);
  lines.push(`🎨 Artwork in memory: ${change(before.art, after.art, ART)}`);
  const fuller = known.map((k) => [k, after.pictures[k] - before.pictures[k]]).sort((a, b) => b[1] - a[1])[0];
  if (fuller && fuller[1] - (after.art - before.art) >= ART) lines[lines.length - 1] += ` (${called(fuller[0])}: ${mb(before.pictures[fuller[0]])} → ${mb(after.pictures[fuller[0]])})`;
  if (Math.abs(after.sound - before.sound) >= ART) lines.push(`🎵 Sound in memory: ${change(before.sound, after.sound, ART)}`);
  lines.push(`📦 Download: ${change(before.download, after.download, FILES)}`);

  const ratio = known.map((k) => [k, after.work[k] / before.work[k] - 1]).sort((a, b) => b[1] - a[1]);
  const [worst] = ratio, best = ratio.at(-1), pct = (x) => `about ${Math.round(Math.abs(x) * 20) * 5}%`;
  if (worst[1] >= SLOWER) lines.push(`⚡ Speed: ${called(worst[0])} takes ${pct(worst[1])} more work to draw`);
  else if (best[1] <= -SLOWER) lines.push(`⚡ Speed: ${called(best[0])} takes ${pct(best[1])} less work to draw. Nice`);
  else lines.push('⚡ Speed: about the same');
  if (after.draws - before.draws >= DRAWS) lines.push(`🖌️ Draw calls in the busiest scene: ${before.draws} → ${after.draws}`);
  for (const k of fresh) {
    const more = after.pictures[k] - after.art, work = after.work[k] / after.work.plain - 1;
    lines.push(`✨ New, ${called(k)}: ${more >= 0.05 ? `${mb(more)} more artwork than` : 'no more artwork than'} an ordinary fight, and ${work >= 0.1 ? `${pct(work)} more work to draw` : 'about as quick to draw'}`);
  }
  lines.push(`🏋️ Biggest single thing in memory: ${after.heavy[0]}, ${mb(after.heavy[1])}`);

  const look = [];
  if (after.most >= ROOMY.art && after.most > before.most + ART) look.push(`the artwork can now reach ${mb(after.most)}, which is getting to be a lot for a phone`);
  if (after.download >= ROOMY.download && after.download > before.download + FILES) look.push('it now takes a while to load on a phone connection');
  if (worst[1] >= SLOWER) look.push('the speed is only a rough measure here, so `npm run profile` on your own computer will say whether it is real');
  if (look.length) lines.push('', `💡 Worth a look when you have a minute: ${look.join('; ')}.`);

  const safe = (t) => t.replace(/[<>[\]`]/g, '').replace(/@/g, '@\u200b');
  const more = titles.length > 1 ? `\n<sub>and ${titles.length - 1} more: ${titles.slice(1, 6).map(safe).join(' · ')}${titles.length > 6 ? ' …' : ''}</sub>\n` : '';
  return `**${safe(titles[0] ?? 'This push')}**\n${more}\n${lines.map((l) => (l ? `${l}  ` : l)).join('\n')}\n`;
}

/** The history as a page to look at, newest first. */
export function page(history) {
  const rows = [...history].reverse().map((h) => `| ${h.date} | ${h.title.replace(/[|<>[\]`]/g, '').replace(/@/g, '@\u200b')} | ${h.art.toFixed(1)} | ${h.most.toFixed(1)} | ${h.sound.toFixed(1)} | ${h.download.toFixed(2)} | ${h.draws} |`);
  return `# How the game has grown\n\nWritten by \`.github/workflows/report.yml\` after each push. All but the draw calls are in MB.\n\n`
    + `| Date | Change | Art, two knights | Art, at most | Sound | Download | Draw calls |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, before, testsFile, historyFile, dir] = process.argv.slice(2);
  const read = (f, or) => { try { return readFileSync(f, 'utf8'); } catch { return or; } };
  const measured = JSON.parse(readFileSync(file, 'utf8')), git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
  const now = weigh(measured['.']), was = weigh(measured[before]), titles = git('log', '--format=%s', `${before}..HEAD`).split('\n').filter(Boolean);
  const history = JSON.parse(read(historyFile, '[]'));
  history.push({ sha: git('rev-parse', 'HEAD'), date: git('log', '-1', '--format=%cs'), title: titles[0] ?? git('log', '-1', '--format=%s'), ...now });
  mkdirSync(join(dir, 'history'), { recursive: true });
  writeFileSync(join(dir, 'note.md'), note(was, now, titles, tested(read(testsFile, ''))));
  if (notable(was, now)) writeFileSync(join(dir, 'notable'), 'yes\n');
  writeFileSync(join(dir, 'history', 'history.json'), `${JSON.stringify(history, null, 1)}\n`);
  writeFileSync(join(dir, 'history', 'README.md'), page(history));
}
