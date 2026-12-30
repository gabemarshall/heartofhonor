"""Makes any recording sound like the death cry of 2013.
Usage (from anywhere): python3 v2/scripts/crush.py scream.m4a [more.wav ...]   (needs numpy + ffmpeg)

Any sound or video will do. If there are several cries in it with half a second of quiet between them, each becomes a file of its own. They go into a folder
called `crushed` beside the recording, as loud as the death cry.

What was done to that one, as measured from it: only 2100 samples a second are kept, each held until the next, and each is rounded to one of about ten heights.
Nothing is smoothed before or after. Whatever is quieter than half a step becomes dead silence, which is where the stutter comes from.

  --rate 2100    samples a second. Lower is rougher and harder to make out; 4000 is mild
  --step 0.2     how tall a step is, out of 1. Taller is harsher, and stutters more; 0.05 is mild
  --pitch -3     deeper by 3 semitones, and longer (3: higher, and shorter). One friend can be several knights
  --length 0.3   keep only the first so many seconds of each cry
  --whole        do not look for separate cries"""
import argparse, subprocess
from pathlib import Path
import numpy as np

try: import soundfile
except ImportError: soundfile = None  # then there is only an mp3. The game wants an ogg as well

RATE = 44100
LOUD = 0.216  # the loudest twentieth of a second of the death cry
QUIET = 40    # hundredths of a second without a sound that end a cry


def read(path):
    got = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True)
    return None if got.returncode or not got.stdout else np.frombuffer(got.stdout, "<f4").astype(float)


def write(x, path):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", "128k", f"{path}.mp3"], input=x.astype("<f4").tobytes(), check=True)
    if soundfile: soundfile.write(f"{path}.ogg", x, RATE, format="OGG", subtype="VORBIS")


def between(x, low, high):
    """Only what is between two pitches, in Hz."""
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    f[0] = 1e-9
    return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (low / f) ** 6) / np.sqrt(1 + (f / high) ** 8), len(x))


def level(x, size):
    """How loud each stretch of so many samples is."""
    x = np.pad(x, (0, -len(x) % size))
    return np.sqrt((x.reshape(-1, size) ** 2).mean(1)) + 1e-9


def cries(x):
    """Each cry in it. Loud is judged against the loudest of them and against the hiss of the room."""
    step = RATE // 100
    lv = level(between(x, 120, 8000), step)
    found = []
    for i in np.flatnonzero(lv > max(lv.max() * 0.04, min(np.percentile(lv, 10) * 3, lv.max() * 0.25))):
        if found and i - found[-1][1] <= QUIET: found[-1][1] = i
        else: found.append([i, i])
    return [x[max(0, (a - 1) * step):(b + 6) * step] for a, b in found if b - a >= 8 and lv[a:b + 1].max() > lv.max() * 0.12]  # not a phone being put down


def crush(x, rate=2100, step=0.2):
    x = between(x, 120, 7000)
    x = np.tanh(x / np.abs(x).max() * 1.3)
    few = x[(np.arange(max(1, int(len(x) * rate / RATE))) * RATE / rate).astype(int)]
    few = np.round(few / step) * step
    y = few[np.minimum((np.arange(len(x)) * rate / RATE).astype(int), len(few) - 1)]
    on = np.flatnonzero(y)
    if not len(on): return None
    y = y[max(0, on[0] - 20):on[-1] + 40]
    return y * min(0.95 / np.abs(y).max(), LOUD / level(y, RATE // 20).max())


def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument("files", nargs="+", type=Path)
    ask.add_argument("--rate", type=float, default=2100)
    ask.add_argument("--step", type=float, default=0.2)
    ask.add_argument("--pitch", type=float, default=0)
    ask.add_argument("--length", type=float)
    ask.add_argument("--whole", action="store_true")
    a = ask.parse_args()
    if not 200 <= a.rate <= RATE or not 0 < a.step <= 1: ask.error("--rate goes from 200 to 44100, and --step from just over 0 to 1")
    if a.length is not None and a.length < 0.05: ask.error("--length is in seconds, and at least 0.05")
    how = "".join(f"-{name}{value:g}" for name, value, usual in (("rate", a.rate, 2100), ("step", a.step, 0.2), ("pitch", a.pitch, 0)) if value != usual)
    for path in a.files:
        x = read(path)
        if x is None or not np.abs(x).max() > 1e-4:
            print(f"{path.name}: {'there is no such file' if not path.exists() else 'no sound in it that I can read' if x is None else 'nothing but quiet'}")
            continue
        found = [x] if a.whole else cries(x)
        folder = path.parent / "crushed"
        folder.mkdir(exist_ok=True)
        print(f"{path.name}: {len(found)} {'cry' if len(found) == 1 else 'cries'}, into {folder}")
        for i, cry in enumerate(found, 1):
            if a.length and len(cry) > a.length * RATE:
                cry = cry[:int(a.length * RATE)].copy()
                fade = min(len(cry) // 5, RATE // 4)
                cry[-fade:] *= np.linspace(1, 0, fade)
            if a.pitch: cry = np.interp(np.arange(0, len(cry) - 1, 2 ** (a.pitch / 12)), np.arange(len(cry)), cry)
            y = crush(cry, a.rate, a.step)
            if y is None:
                print(f"  {i}: nothing is left of it with steps that tall")
                continue
            name = f"{path.stem}{f'-{i}' if len(found) > 1 else ''}{how}"
            write(y, folder / name)
            print(f"  {name}.mp3{' and .ogg' if soundfile else ''}: {len(y) / RATE:.2f} s")


if __name__ == "__main__":
    main()
