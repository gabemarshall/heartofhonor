"""Draws the King's tax cart, whole and in every state of ruin, and the bits that fly off it.

    python3 v2/scripts/draw_cart.py             writes cart.png and cart.json
    python3 v2/scripts/draw_cart.py --review F  also writes an enlarged picture of it, whole and coming apart, to F

The cart is in layers, so that breaking one shows what is behind: the frame, the load, the sides and the cover, for each of three bays.
Coordinates are the cart's own: x from its near end, y up from the grass. src/wagon.js puts it together with the same numbers.
"""
import json, math, random, sys
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "public/assets"
BAY, PAD, W, H = 34, 6, 46, 58     # a bay, the room left of it in its pictures, and their size. The bottom row is y = 0

INK = "24162b"
WOOD = ["3b2329", "5c3a2e", "7d5236", "a06e42", "c4935a", "dcb67c"]     # dark to light
IRON = ["2e323e", "4a505c", "79828f", "b4bcc6"]
CLOTH = ["7a6258", "a68f78", "cbb798", "e6d9ba", "f6eed8"]
RED = ["5e1428", "8a1e34", "b02c42", "d04a58"]
GOLD = ["8a5a1c", "c8923a", "f0c850", "fff0a8"]
SACK = ["6b563c", "967a52", "bfa272", "dcc698"]
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


class Pic:
    def __init__(self, w=W, h=H, ox=PAD, oy=0):
        self.im = Image.new("RGBA", (w, h))
        self.w, self.h, self.ox, self.oy = w, h, ox, oy

    def at(self, x, y): return int(math.floor(x)) + self.ox, self.h - 1 - int(math.floor(y)) - self.oy

    def dot(self, x, y, c):
        i, j = self.at(x, y)
        if 0 <= i < self.w and 0 <= j < self.h: self.im.putpixel((i, j), rgb(c) if c else (0, 0, 0, 0))

    def get(self, x, y):
        i, j = self.at(x, y)
        return self.im.getpixel((i, j))[3] > 0 if 0 <= i < self.w and 0 <= j < self.h else False

    def box(self, x, y, w, h, c):
        for a in range(int(w)):
            for b in range(int(h)): self.dot(x + a, y + b, c)

    def line(self, x0, y0, x1, y1, c, thick=1):
        n = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) * 2))
        for i in range(n + 1):
            x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
            for t in range(thick): self.dot(round(x), round(y) - t, c)

    def outline(self, c=INK):
        spots = [(x, y) for x in range(self.w) for y in range(self.h) if not self.im.getpixel((x, y))[3]
                 and any(0 <= x + a < self.w and 0 <= y + b < self.h and self.im.getpixel((x + a, y + b))[3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
        for s in spots: self.im.putpixel(s, rgb(c))
        return self


def plank(p, x, y, w, h, tone, rnd):
    """A board with grain, lit from above."""
    p.box(x, y, w, h, WOOD[tone])
    p.box(x, y + h - 1, w, 1, WOOD[tone + 1])
    p.box(x, y, w, 1, WOOD[tone - 1])
    for _ in range(int(w * h / 14)):
        a = rnd.randrange(int(w))
        p.box(x + a, y + rnd.randrange(1, max(2, h - 1)), min(rnd.randint(2, 6), w - a), 1, WOOD[tone - 1] if rnd.random() < 0.6 else WOOD[tone + 1])


def bite(p, x, y, r, rnd):
    """Splintered away around here, leaving pale raw wood at the edge."""
    gone = set()
    for a in range(-r * 2, r * 2 + 1):
        reach = r * (1 - abs(a) / (r * 2 + 1)) * rnd.uniform(0.5, 1.25)
        for b in range(-r, r + 1):
            if abs(b) <= reach: gone.add((x + a, y + b))
    for s in gone: p.dot(*s, None)
    for a, b in gone:
        for c, d in ((1, 0), (-1, 0)):
            if (a + c, b + d) not in gone and p.get(a + c, b + d) and rnd.random() < 0.75: p.dot(a + c, b + d, WOOD[5])


# ---- what holds it together ----

def frame(bay):
    """The far side, in shadow, the floor, and the hoops that hold the cover up."""
    p, rnd = Pic(), random.Random(40 + bay)
    p.box(0, 14, BAY, 10, WOOD[0])
    for y in (14, 18, 22): p.box(0, y, BAY, 1, INK)
    for _ in range(9): p.box(rnd.randrange(BAY - 4), rnd.choice([16, 17, 20, 21]), 3, 1, "4a2c30")
    for x in [0, 17] + ([33] if bay == 2 else []):
        p.box(x, 24, 1, 24, WOOD[2]); p.box(x + 1, 24, 1, 23, WOOD[0])
    p.box(0, 47, BAY, 1, WOOD[3]); p.box(0, 46, BAY, 1, WOOD[1])
    return p


def bed(bay):
    p, rnd = Pic(), random.Random(60 + bay)
    plank(p, 0, 10, BAY, 4, 2, rnd)
    p.box(0, 9, BAY, 1, INK)
    for x in (3, 16, 29): p.box(x, 11, 2, 2, IRON[1]); p.dot(x, 12, IRON[3])
    if bay != 1: p.box(12 if bay == 0 else 16, 7, 6, 3, WOOD[1])
    return p


def side(bay, stage):
    p, rnd = Pic(), random.Random(80 + bay)
    for i, y in enumerate((13, 17, 21)):
        plank(p, 0, y, BAY, 4, 2 + (i + bay) % 2, rnd)
        p.box(0, y, BAY, 1, WOOD[0])
    p.box(0, 25, BAY, 2, RED[2]); p.box(0, 26, BAY, 1, RED[3]); p.box(0, 25, BAY, 1, RED[1])
    for x in (0, 17):                                   # uprights, strapped with iron
        p.box(x, 12, 3, 15, WOOD[3]); p.box(x, 12, 1, 15, WOOD[4]); p.box(x + 2, 12, 1, 15, WOOD[1])
        for y in (14, 22): p.box(x, y, 3, 2, IRON[1]); p.dot(x, y + 1, IRON[3])
    p.box(0, 27, BAY, 1, INK)
    rnd = random.Random(90 + bay)
    if stage >= 1:
        bite(p, 9, 19, 2, rnd)
        for x, y, n in ((5, 15, 9), (20, 23, 7), (12, 21, 6)):
            for i in range(n): p.dot(x + i, y + round(math.sin(i * 1.7) * 0.8), INK)
    if stage >= 2:
        for x in range(3, 17): p.box(x, 17, 1, 4, None)
        for x in range(20, 30): p.box(x, 21 if x % 3 else 22, 1, 6, None)
        bite(p, 10, 15, 3, rnd); bite(p, 25, 19, 3, rnd); bite(p, 3, 24, 2, rnd)
        for i in range(9): p.dot(20 + i, 21 - i // 2, WOOD[4]); p.dot(20 + i, 20 - i // 2, WOOD[1])   # one board hanging by a nail
    return p


def gate(stage):
    """The tailboard, seen from the edge."""
    p, rnd = Pic(), random.Random(7)
    p.box(-3, 11, 4, 17, WOOD[3]); p.box(-3, 11, 1, 17, WOOD[4]); p.box(0, 11, 1, 17, WOOD[1])
    for y in (13, 24): p.box(-4, y, 5, 2, IRON[1]); p.box(-4, y + 1, 2, 1, IRON[3])
    p.box(-3, 28, 4, 1, RED[3])
    for i in range(6): p.dot(-5 if i % 2 else -4, 23 - i, IRON[2])      # its chain
    if stage: bite(p, -2, 19, 2, rnd)
    if stage > 1: bite(p, -1, 25, 2, rnd); bite(p, -2, 14, 1, rnd)
    return p.outline() if not stage else p


# ---- the cover ----

CROWN = ["..#..#..#..", "..#..#..#..", ".##.###.##.", ".#########.", ".#########.", ".ooooooooo.", ".#########."]


def cover(bay, stage, f):
    p, rnd = Pic(), random.Random(120 + bay)
    ph = f * math.pi / 2
    left, right = (-4 if bay == 0 else 0), (BAY + 4 if bay == 2 else BAY)
    jag = [rnd.uniform(0, 1) for _ in range(60)]
    ribbons = [x for x in range(left, right) if (x * 7 + bay * 3) % 11 < 3]
    top = {}
    for x in range(left, right):
        u = (x % 17) / 17
        crest = 50 - round(2.2 * math.sin(u * math.pi)) + (1 if x % 17 < 2 else 0)
        if bay == 0 and x < 0: crest -= [2, 5, 9, 15][-x - 1]
        if bay == 2 and x >= BAY: crest -= [2, 5, 9, 15][x - BAY]
        wave = math.sin(x * 0.55 + bay * 1.9 + ph)
        hem = 22 + round(0.8 * wave + (0.8 if x % 17 in (0, 1, 16) else 0))
        top[x] = crest
        for y in range(hem, crest):
            v = (y - 22) / 28 + 0.035 * math.sin(x * 0.55 + ph + y * 0.12)
            tone = 1 if v > 0.95 else 3 if v > 0.85 else 4 if v > 0.62 else 3 if v > 0.36 else 2 if v > 0.18 else 1
            if x % 17 in (15, 16) and v < 0.93: tone = max(0, tone - 1)            # it folds in against each hoop
            if x % 17 in (1, 2) and 0.3 < v < 0.93: tone = min(4, tone + 1)
            slant = (y - 24) * 0.45
            if abs((x % 17) - 4 - slant) < 0.6 and v < 0.5: tone = max(0, tone - 1)
            c = CLOTH[tone]
            if y - hem < 5: c = RED[min(3, max(0, tone))] if y - hem > 0 else RED[0]
            if y - hem == 5: c = GOLD[1 if tone < 3 else 2]
            p.dot(x, y, c)
        p.dot(x, crest, INK)
    if bay == 1:
        for j, row in enumerate(CROWN):
            for i, ch in enumerate(row):
                lift = round(0.6 * math.sin((3 + i) * 0.55 + ph))
                if ch != ".": p.dot(3 + i, 43 - j + lift, GOLD[2] if ch == "#" and i < 8 else GOLD[1] if ch == "#" else RED[2])
    if stage == 1:
        for cx, cy, r, lean in ((9, 35, 7, 0.5), (24, 30, 5, -0.7)):     # slashed, and gaping
            for y in range(cy - r, cy + r + 1):
                wide = (1 - abs(y - cy) / (r + 1)) * 2.2 + jag[y] * 2.4
                mid = cx + (y - cy) * lean + 2 * (jag[y + 1] - 0.5) + 0.5 * math.sin(ph + y * 0.5)
                for x in range(round(mid - wide), round(mid + wide) + 1): p.dot(x, y, None)
                p.dot(round(mid - wide) - 1, y, CLOTH[4]); p.dot(round(mid + wide) + 1, y, CLOTH[0])
    if stage == 2:
        for x in range(left, right):
            keep = 42 - round(jag[x + 5] * 7) + round(3 * math.sin(x * 0.4 + bay))
            hang = x in ribbons
            for y in range(20, keep):
                if not hang or y < 25 + round(jag[x + 9] * 9): p.dot(x, y, None)
            p.dot(x, keep, CLOTH[1])
        # Ribbons sway: each row of them slides a little further than the one above.
        out = p.im.copy()
        for row in range(H - 1 - 40, H - 20):
            y, shift = H - 1 - row, 0
            shift = round((40 - y) / 9 * math.sin(ph + y * 0.18))
            if shift:
                strip = p.im.crop((0, row, W, row + 1)); out.paste((0, 0, 0, 0), (0, row, W, row + 1)); out.paste(strip, (shift, row))
        p.im = out
    return p


# ---- the load ----

def barrel(p, x, y, w=12, h=15, hurt=0):
    for j in range(h):
        bulge = round(1.6 * math.sin(j / (h - 1) * math.pi))
        for i in range(-bulge, w + bulge):
            u = (i + bulge) / (w + 2 * bulge - 1)
            tone = 1 if u < 0.1 else 3 if u < 0.25 else 4 if u < 0.42 else 3 if u < 0.65 else 2 if u < 0.85 else 1
            if i % 3 == 0 and tone > 1: tone -= 1
            p.dot(x + i, y + j, WOOD[tone])
            if j in (2, 3, h - 4, h - 3): p.dot(x + i, y + j, IRON[[0, 1, 1, 2, 3][tone]])
    p.box(x + 1, y + h, w - 2, 1, WOOD[1]); p.box(x + 2, y + h, w - 5, 1, WOOD[4])
    if hurt:
        for j in range(4, h - 4): p.dot(x + 5 + round(math.sin(j)), y + j, INK)
        p.box(x + 4, y + 6, 3, 3, INK); p.dot(x + 3, y + 8, WOOD[5]); p.dot(x + 7, y + 6, WOOD[5])


def sack(p, x, y, w, h, rnd, mark=False):
    for j in range(h):
        k = j / (h - 1)
        inset = round(w * 0.5 * (1 - (1 - abs(k * 2 - 0.8) ** 2.6 * 0.42)))
        for i in range(max(0, inset), w - max(0, inset)):
            u = i / w
            p.dot(x + i, y + j, SACK[0 if j == 0 or u > 0.88 else 1 if u > 0.66 or k < 0.18 else 3 if u < 0.42 and k > 0.5 else 2])
    p.box(x + w // 2 - 1, y + h - 1, 3, 2, SACK[1]); p.box(x + w // 2 - 1, y + h - 1, 3, 1, RED[1])
    if mark: p.box(x + w // 2 - 2, y + h // 2 - 1, 4, 1, SACK[0]); p.box(x + w // 2 - 1, y + h // 2 - 2, 2, 3, SACK[0])


HEN = [
    ["....rr..", "...rww..", "...wkwy.", "w..www..", "wwwwwwr.", "wsswww..", ".wwwww..", "..ww....", "..y.y..."],       # standing
    ["........", "....rr..", "w..rww..", "w..wkwy.", "wwwwww..", "wsswwr..", ".wwww...", ".y..y...", "y....y.."],       # running
    ["....rr..", "...rww..", "w..wkwy.", "wwwwww..", "wwsswr..", ".wwww...", "..ww....", "...yy...", "...y...."],
    ["s..rr..s", "ss.rwwss", "wswwkwys", ".wwwwww.", "..wwwr..", "..www...", "...w....", "..y.y...", "........"],       # and beating her wings
    ["...rr...", "..rww...", "...wkwy.", "..wwww..", "wwwwwrww", "wswwwwsw", "s..w...s", "..y.y...", "........"],
]
HENS = dict(w="e8dcc8", s="b49a86", r="d03a3a", k="24162b", y="e8a030")


def hen(p, x, y, n):
    for j, row in enumerate(HEN[n]):
        for i, ch in enumerate(row):
            if ch != ".": p.dot(x + i, y + 8 - j, HENS[ch])


def load(bay, stage):
    p, rnd = Pic(), random.Random(160 + bay)
    if bay == 0:                                        # ale
        if stage < 2: barrel(p, 18, 14, hurt=stage)
        else:
            barrel(p, 18, 14, h=8, hurt=0)
            for i in range(12): p.box(18 + i, 21, 1, rnd.randrange(1, 4), WOOD[4] if i % 3 else None)
        barrel(p, 4, 14, hurt=stage > 1)
        if stage < 1: barrel(p, 11, 30, 11, 11)
    elif bay == 1:                                      # flour, and a hen in a cage
        sack(p, 3, 14, 15, 11, rnd, True); sack(p, 17, 14, 14, 10, rnd)
        if stage < 1: sack(p, 2, 25, 12, 9, rnd)
        else:
            for i in range(26): p.box(3 + i, 13, 1, 1 + round(2 * math.sin(i / 26 * math.pi)), "f2ead8")
            for i in range(7): p.box(8 + i // 2, 14 + i, 2, 1, "f2ead8")
        x, y = 17, 25
        if stage < 2:
            p.box(x, y, 14, 12, "33222c"); hen(p, x + 3, y + 1, 0)
            for i in range(0, 14, 3): p.box(x + i, y, 1, 12, WOOD[4])
            p.box(x, y, 14, 1, WOOD[2]); p.box(x, y + 11, 14, 2, WOOD[3])
        else: p.box(x, y, 14, 1, WOOD[2]); [p.box(x + i, y, 1, rnd.randrange(2, 8), WOOD[4]) for i in range(0, 14, 3)]
    else:                                               # greens for the King's table, and what it is all about
        for j in range(3): plank(p, 2, 14 + j * 3, 14, 3, 3, rnd); p.box(2, 14 + j * 3, 14, 1, INK)
        for x, y in ((3, 22), (8, 23), (12, 22), (6, 25), (10, 26)) if stage < 2 else ((5, 22), (10, 22)):
            p.box(x, y, 4, 4, "7f9a4a"); p.box(x, y + 2, 3, 2, "a8c468"); p.dot(x + 1, y + 1, "55682f"); p.dot(x, y + 3, None); p.dot(x + 3, y, "55682f")
        x, y = 17, 14
        p.box(x, y, 15, 9, WOOD[2]); p.box(x, y + 1, 15, 1, WOOD[1]); p.box(x, y + 7, 15, 2, WOOD[3])
        for i in (0, 6, 13): p.box(x + i, y, 2, 9, IRON[1]); p.box(x + i, y + 6, 1, 3, IRON[2])
        if stage < 1:
            p.box(x, y + 9, 15, 4, WOOD[3]); p.box(x + 1, y + 13, 13, 1, WOOD[4])
            for i in (0, 6, 13): p.box(x + i, y + 9, 2, 4, IRON[1]); p.dot(x + i, y + 12, IRON[3])
            p.box(x + 6, y + 6, 3, 4, GOLD[1]); p.dot(x + 7, y + 7, INK)
        else:                                           # sprung open
            for i in range(13): p.box(x + 1 + i, y + 9, 1, 1 + round(2.4 * math.sin(i / 12 * math.pi)), GOLD[rnd.choice([1, 2, 2, 3])])
            p.box(x + 13, y + 9, 3, 9 if stage < 2 else 5, WOOD[3]); p.box(x + 15, y + 9, 1, 9 if stage < 2 else 5, WOOD[1])
    return p.outline()


# ---- wheels ----

def wheel(stage):
    p = Pic(27, 27, 13, 13)
    n, miss = 10, {0: [], 1: [3], 2: [3, 4, 7, 9]}[stage]
    gap = {0: [], 1: [], 2: [(1.75, 2.75)]}[stage]
    for x in range(-13, 14):
        for y in range(-13, 14):
            r, a = math.hypot(x, y), math.atan2(y, x) % math.tau
            lit = (y - x) / 26
            if any(lo < a < hi for lo, hi in gap) and r > 5: continue
            if 11.4 < r <= 12.6: p.dot(x, y, IRON[2 if lit > 0.25 else 1 if lit > -0.2 else 0])
            elif 9.2 < r <= 11.4: p.dot(x, y, WOOD[1] if abs((a * 5 / math.tau) % 1 - 0.5) < 0.03 else WOOD[4 if lit > 0.2 else 3 if lit > -0.2 else 2])
    for k in range(n):
        a = k / n * math.tau + 0.16
        stop = 9.6 if k not in miss else (4.5 if stage == 1 or k % 2 else 0)
        for i in range(4, int(stop * 2) + 1):
            x, y = math.cos(a) * i / 2, math.sin(a) * i / 2
            p.dot(round(x), round(y), WOOD[4] if math.sin(a) > -0.2 else WOOD[3])
            if abs(math.cos(a)) > 0.7 and stage < 2: p.dot(round(x), round(y) - 1, WOOD[1]) if not p.get(round(x), round(y) - 1) else None
    for x in range(-3, 4):
        for y in range(-3, 4):
            r = math.hypot(x, y)
            if r <= 3.2: p.dot(x, y, WOOD[2] if r > 2.3 else IRON[1] if r > 1.2 else IRON[3])
    if stage: [p.dot(*s, INK) for s in ((-9, 6), (-8, 6), (-8, 7), (9, -5), (10, -4))]
    return p


def shaft():
    """The pole the horses were on, let down to the grass at the far end."""
    p = Pic(40, 30, 0, 0)
    for x in range(34):
        y = 12 - x * 0.33
        p.dot(x, y + 1, WOOD[4]); p.dot(x, y, WOOD[3]); p.dot(x, y - 1, WOOD[1])
    p.box(22, 2, 2, 9, WOOD[2]); p.box(29, 1, 2, 5, IRON[1])
    return p


# ---- the bits ----

def bits():
    out = {}
    for i, (n, h) in enumerate([(19, 4), (14, 4), (11, 3), (16, 3), (8, 4), (12, 4)]):
        p, rnd = Pic(24, 8, 1, 1), random.Random(200 + i)
        plank(p, 0, 0, n, h, 2 + i % 2, rnd)
        for y in range(h):
            for x in range(rnd.randrange(0, 4)): p.dot(x, y, None)
            for x in range(rnd.randrange(0, 5)): p.dot(n - 1 - x, y, None)
        for y in range(h):
            xs = [x for x in range(n) if p.get(x, y)]
            if xs: p.dot(xs[0], y, WOOD[5]); p.dot(xs[-1], y, WOOD[5])
        if i in (0, 3): p.box(5, 0, 2, h, IRON[1]); p.dot(5, h - 1, IRON[3])
        if i == 1: p.box(3, h - 2, 9, 2, RED[2]); p.box(3, h - 1, 9, 1, RED[3])
        out[f"plank{i}"] = p
    for i, n in enumerate((6, 4, 8)):
        p = Pic(10, 4, 1, 1); p.box(0, 0, n, 1, WOOD[4]); p.box(1, 1, max(1, n - 3), 1, WOOD[5]); out[f"splinter{i}"] = p
    p = Pic(14, 4, 1, 1); p.box(0, 0, 11, 2, WOOD[3]); p.box(0, 1, 11, 1, WOOD[4]); p.box(9, 0, 2, 2, WOOD[5]); out["spoke"] = p
    for i, (lo, hi) in enumerate([(0.5, 1.7), (0.7, 2.4), (0.9, 1.6)]):
        p = Pic(28, 16, 14, 0)
        for x in range(-13, 14):
            for y in range(0, 14):
                r, a = math.hypot(x, y), math.atan2(y, x)
                if lo < a < hi and 9.2 < r <= 12.6: p.dot(x, y, IRON[1] if r > 11.4 else WOOD[3 if r < 10.4 else 4])
        out[f"rim{i}"] = p
    for i, n in enumerate((13, 10)):
        p = Pic(16, 6, 1, 1)
        for x in range(n):
            y = round(1.4 * math.sin(x / (n - 1) * math.pi)); p.dot(x, y, WOOD[2]); p.dot(x, y + 1, WOOD[4]); p.dot(x, y + 2, WOOD[3])
        p.box(3, 1, 1, 3, IRON[1]); out[f"stave{i}"] = p
    p = Pic(16, 16, 8, 8)
    for x in range(-7, 8):
        for y in range(-7, 8):
            if 5.4 < math.hypot(x, y) <= 6.8: p.dot(x, y, IRON[3 if y > 2 else 2 if y > -3 else 1])
    out["hoop"] = p
    for i in range(4):
        for f in range(2):
            p, rnd = Pic(20, 14, 2, 2), random.Random(230 + i)
            n, h = (13, 9, 15, 7)[i], (8, 6, 7, 5)[i]
            for x in range(n):
                a, b = rnd.randrange(0, 3), rnd.randrange(0, 3)
                d = round(1.4 * math.sin(x * 0.6 + f * math.pi))
                for y in range(a, h - b): p.dot(x, y + d, (RED[2 if y % 3 else 1] if y < 3 and i % 2 == 0 else CLOTH[4 if (x + y) % 7 < 3 else 3 if y > 2 else 2]))
            out[f"rag{i}_{f}"] = p
    p, rnd = Pic(18, 8, 1, 1), random.Random(3)
    for x in range(15):
        h = 1 + round(3 * math.sin((x + 1) / 16 * math.pi) * rnd.uniform(0.6, 1)); p.box(x, 0, 1, h, SACK[1 + x % 2]); p.dot(x, h, SACK[3])
    out["husk"] = p
    p = Pic(16, 6, 1, 1); p.box(0, 0, 13, 3, WOOD[3]); p.box(0, 3, 13, 1, WOOD[4]); p.box(0, 0, 13, 1, WOOD[1]); [p.box(x, 0, 2, 4, IRON[1]) for x in (0, 6, 11)]; out["lid"] = p
    p = Pic(4, 4, 0, 1); p.box(0, 0, 3, 2, GOLD[2]); p.dot(0, 1, GOLD[3]); p.dot(2, 0, GOLD[1]); out["gold0"] = p
    p = Pic(4, 4, 0, 1); p.box(1, 0, 1, 2, GOLD[1]); out["gold1"] = p
    p = Pic(4, 28, 1, 1); p.box(0, 0, 1, 24, WOOD[3]); p.box(1, 0, 1, 23, WOOD[1]); out["rib"] = p
    for n in range(5):
        p = Pic(10, 11, 1, 1); hen(p, 0, 0, n); out[f"hen{n}"] = p.outline()
    return out


def pack(pics, across=512):
    """Rows of about the same height."""
    spots, x, y, tall = {}, 0, 0, 0
    for name, p in sorted(pics.items(), key=lambda kv: (-kv[1].h, kv[0])):
        if x + p.w > across: x, y, tall = 0, y + tall + 1, 0
        spots[name] = (x, y); x += p.w + 1; tall = max(tall, p.h)
    sheet = Image.new("RGBA", (across, y + tall))
    for name, (a, b) in spots.items(): sheet.paste(pics[name].im, (a, b))
    frames = {n: {"frame": {"x": a, "y": b, "w": pics[n].w, "h": pics[n].h}} for n, (a, b) in spots.items()}
    return sheet, frames


def review(pics, path):
    """Whole; knocked about; hanging on; and the bits."""
    im = Image.new("RGBA", (480, 210), rgb("3a2f4a"))
    for k, (cx, cy) in enumerate(((20, 90), (180, 90), (340, 90))):
        def put(n, x, y=0): q = pics[n]; im.alpha_composite(q.im, (cx + x - q.ox, cy - q.h + 1 + q.oy - y))
        put("shaft", 101)
        for b in range(3): put(f"frame{b}", b * BAY)
        for kind in ("load", "bed", "side"):
            for b in range(3): put(f"{kind}{b}_{k}" if kind != "bed" else f"bed{b}", b * BAY)
        put(f"gate_{k}", 0)
        for b in range(3): put(f"cover{b}_{k}_{k}", b * BAY)
        for x in (15, 87): put(f"wheel_{k}", x, 12)
    x, y = 6, 110
    for n, q in pics.items():
        if n[:4] in ("fram", "load", "side", "cove", "gate", "bed0", "bed1", "bed2", "shaf"): continue
        if x + q.w > 470: x, y = 6, y + 30
        im.alpha_composite(q.im, (x, y)); x += q.w + 4
    im.resize((im.width * 4, im.height * 4), Image.NEAREST).save(path)


pics = {"shaft": shaft()}
for b in range(3):
    pics[f"frame{b}"], pics[f"bed{b}"] = frame(b), bed(b)
    for s in range(3):
        pics[f"side{b}_{s}"], pics[f"load{b}_{s}"] = side(b, s), load(b, s)
        for f in range(4): pics[f"cover{b}_{s}_{f}"] = cover(b, s, f)
for s in range(3): pics[f"gate_{s}"], pics[f"wheel_{s}"] = gate(s), wheel(s)
pics.update(bits())
sheet, frames = pack(pics)
sheet.quantize(255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(OUT / "cart.png", optimize=True)
(OUT / "cart.json").write_text(json.dumps({"frames": frames, "meta": {"size": {"w": sheet.width, "h": sheet.height}}}, separators=(",", ":")))
print(f"cart.png {sheet.width}x{sheet.height}, {len(pics)} pictures, {(OUT / 'cart.png').stat().st_size / 1000:.0f} KB")
if "--review" in sys.argv: review(pics, sys.argv[sys.argv.index("--review") + 1])
