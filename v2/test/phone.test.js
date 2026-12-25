import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { boxedIn, fit } from '../src/phone.js';

const SCREENS = [ // width, height and density of phones held sideways, with and without the browser's bars
  [844, 390, 3], [844, 340, 3], [932, 430, 3], [852, 332, 3], [667, 375, 2], [667, 331, 2], [915, 412, 2.625], [915, 356, 2.625], [800, 360, 3], [740, 300, 3],
];

test('on a phone held sideways the picture is larger, and nothing that matters is cut off', () => {
  for (const [w, h, d] of SCREENS) {
    const [plain, big] = [fit(w, h, d, false), fit(w, h, d, true)];
    const why = `${w}x${h}@${d}`;
    assert.ok(big.zoom >= plain.zoom, why);
    assert.ok(320 * big.zoom <= w + 0.01, `${why}: all the width shows`);
    assert.ok(-big.top / big.zoom <= 4.01, `${why}: the hearts show`);
    assert.ok((h - big.top) / big.zoom >= 155.9, `${why}: the ground and the words above it show`);
    assert.ok(Math.abs(big.zoom * d - Math.round(big.zoom * d)) < 1e-9, `${why}: whole pixels`);
  }
  const gain = SCREENS.map(([w, h, d]) => fit(w, h, d, true).zoom / fit(w, h, d, false).zoom);
  assert.ok(gain.filter((g) => g > 1.1).length >= 8, gain.map((g) => g.toFixed(2)).join());
});

test('elsewhere the whole picture shows, in the middle', () => {
  for (const [w, h, d] of [[1920, 1080, 1], [1440, 900, 2], [390, 844, 3], [1024, 768, 2]]) {
    const { zoom, top } = fit(w, h, d, false);
    assert.ok(top >= 0 && Math.abs(h - 180 * zoom - 2 * top) <= 1 && 320 * zoom <= w);
  }
});

test('the app manifest points at icons that exist', () => {
  const root = new URL('../public/', import.meta.url);
  const { icons } = JSON.parse(readFileSync(new URL('manifest.json', root)));
  for (const { src } of icons) assert.ok(existsSync(new URL(src, root)), src);
  for (const [, src] of readFileSync(new URL('../index.html', import.meta.url), 'utf8').matchAll(/href="(icons[^"]+)"/g)) assert.ok(existsSync(new URL(src, root)), src);
});

test('only an iPhone in its browser is told about the Home Screen', () => {
  const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
  const chrome = safari.replace('Version/18.5', 'CriOS/143.0.0.0');
  assert.ok(boxedIn(safari, false) && boxedIn(chrome, undefined));
  assert.ok(!boxedIn(safari, true), 'already there');
  assert.ok(!boxedIn('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36', false));
  assert.ok(!boxedIn('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15', false));
});
