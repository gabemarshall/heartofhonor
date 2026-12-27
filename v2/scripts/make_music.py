"""Writes the newer song, `crowned`, into v2/public/assets. The other two are from 2013: see make_assets.py.
Usage (from anywhere): python3 v2/scripts/make_music.py   (needs numpy, soundfile + ffmpeg)

It has to pass for a song from the same afternoon as the battle song, which is a bass riff of two bars, over and over, and eight plain notes on top.
So: one bass, one tune (two trumpets at the most), and nothing clever. No chords, echo, drum kit or wavering notes. A first try had all of those, and
sounded like another game. A second was plain enough, but a sunny day in the park.

A line is written as notes and how many steps they last: 'A5:2 r:6'. `|` ends a bar. The loop has no seam, and is in mono."""
import subprocess
from pathlib import Path
import numpy as np
import soundfile

OUT = Path(__file__).resolve().parents[1] / "public/assets"
RATE, OVER = 44100, 8  # drawn 8 times too finely and then thinned out, or high notes would whistle
STEPS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def pitch(name):
    """'Bb4' -> 466.2"""
    return 440 * 2 ** ((STEPS[name[0]] + name.count("#") - name[1:].count("b") + 12 * int(name[-1]) - 57) / 12)


def parse(line, bar_is):
    """[(step, length, pitch)]"""
    out, at = [], 0
    for i, bar in enumerate(line.split("|")):
        start = at
        for word in bar.split():
            name, n = word.split(":")
            if name != "r":
                out.append((at, int(n), pitch(name)))
            at += int(n)
        assert at - start == bar_is, f"bar {i + 1} is {at - start} steps long: {bar}"
    return out


def song(name, bar_is, step, lufs, bass, *tunes):
    """`bar_is`: steps in a bar. `step`: seconds in one. `lufs`: how loud it should seem. The second tune is quieter than the first."""
    bars = bass.count("|") + 1
    assert all(tune.count("|") + 1 == bars for tune in tunes)
    mix, rng = np.zeros(round(bars * bar_is * step * RATE * OVER)), np.random.default_rng(1)
    for line, loud in ((bass, 0), *zip(tunes, (0.62, 0.36))):
        for at, n, hz in parse(line, bar_is):
            secs = n * step - 0.025  # a breath between notes, or the same one twice would be one long one
            t = np.arange(round(secs * RATE * OVER)) / (RATE * OVER)
            x = hz * t % 1
            if not loud:  # a triangle in 16 stairs that dies away, with a click as it is struck
                wave = np.round((4 * np.abs(x - 0.5) - 1) * 7.5) / 7.5 * 0.85 * (1 - 0.85 * t / secs)
                hiss = rng.choice([-1.0, 1.0], int(secs * 12000) + 2)[(t * 12000).astype(int)]
                wave += hiss * 0.25 * np.clip(1 - t / 0.02, 0, 1)
            else:  # a square wave, up for a quarter of the time
                wave = np.where(x < 0.25, 0.75, -0.25) * loud
            a = round(at * step * RATE * OVER)
            mix[a:a + len(t)] += wave * np.minimum(1, t / 0.002) * np.clip((secs - t) / 0.006, 0, 1)

    # Thinned out all at once and in a circle, so that the end runs into the beginning.
    n = len(mix) // OVER
    f = np.arange(n // 2 + 1) * RATE / n
    x = np.fft.irfft(np.fft.rfft(mix)[:len(f)] * (f / np.hypot(f, 35)) / np.sqrt(1 + (f / 14000) ** 6), n)
    x *= 0.5 / np.abs(x).max()
    pipe = ["ffmpeg", "-hide_banner", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-"]
    heard = subprocess.run([*pipe, "-af", "ebur128", "-f", "null", "-"], input=x.astype("<f4").tobytes(), capture_output=True, check=True).stderr.decode()
    x *= 10 ** ((lufs - float(heard.rsplit("I:", 1)[1].split()[0])) / 20)
    assert np.abs(x).max() < 0.95, "too loud: it would crackle"
    with soundfile.SoundFile(OUT / f"{name}.ogg", "w", RATE, 1, format="OGG", subtype="VORBIS") as out:
        soundfile._snd.sf_command(out._file, 0x1301, soundfile._ffi.new("double *", 0.8), 8)  # smaller; newer versions have compression_level for this
        for i in range(0, n, 4096):  # it falls over if given a whole song at once
            out.write(x[i:i + 4096])
    subprocess.run([*pipe, "-v", "error", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "64k", OUT / f"{name}.mp3"], input=x.astype("<f4").tobytes(), check=True)
    print(name, f"{n / RATE:.2f} s")


# The King is dead: an army's trumpets calling across the field, over a slow march. Only notes an old trumpet and a drone
# agree on, so there is no F or F#, which would make it glad or sad. The second trumpet joins when the call comes again, a fourth or fifth below.
MARCH = "D3:4 D3:2 D3:2 D3:4 A2:4"
AWAY = "C3:4 C3:2 C3:2 C3:4 G2:4"
song("crowned", 16, 0.15, -22,
     " | ".join([MARCH] * 6 + [AWAY] + [MARCH] * 3 + [AWAY, MARCH]),
     """A4:2 A4:1 A4:1 D5:8 r:4 | A4:2 A4:1 A4:1 E5:8 r:4 | D5:2 D5:1 D5:1 G5:4 E5:4 D5:4 | A4:12 r:4
      | A4:2 A4:1 A4:1 D5:8 r:4 | A4:2 A4:1 A4:1 E5:8 r:4 | G5:4 E5:4 D5:4 C5:4 | D5:12 r:4
      | r:16 | D5:2 D5:1 D5:1 A5:8 r:4 | G5:4 E5:4 D5:4 C5:4 | D5:12 r:4""",
     """r:16 | r:16 | r:16 | r:16
      | D4:2 D4:1 D4:1 A4:8 r:4 | D4:2 D4:1 D4:1 A4:8 r:4 | C5:4 A4:4 G4:4 G4:4 | A4:12 r:4
      | r:16 | A4:2 A4:1 A4:1 D5:8 r:4 | C5:4 A4:4 G4:4 G4:4 | A4:12 r:4""")
