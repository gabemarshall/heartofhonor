"""Draws the combat animations by posing a pixel puppet made from the original knight.

    python3 v2/scripts/draw_knights.py            writes red_moves.png, blue_moves.png, red_moves_bare.png, stains.png, heads.png, moves.json
    python3 v2/scripts/draw_knights.py --review F H  also writes an enlarged sheet to F at height H (0-2)

Coordinates are those of the original 32x32 frames: body centre x=16, soles on row 31, facing right.
Each frame also records where the spear sits, so the hands and the shaft always agree.
"""
import json, math, sys
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / "public/assets"
W, H, OX, OY = 64, 44, 16, 12          # frame size, and where the original 32x32 sits in it
ACROSS, TALLEST = 512, 4096            # how wide the packed sheets are, and the tallest picture some phones can take
ANGLE = [11, 0, -11]                   # guard angle for low / mid / high; + points the tip down

RED = dict(a="e84e48", b="ea6b67", c="262626", d="a5f788", e="f7c28c", f="434343", g="f1fcb4",
           h="e63830", i="535353", j="311f08", k="6d5529", s="c41f1f", t="a01616")
BLUE = {**RED, "a": "5f87fa", "b": "b3c6fc", "d": "b2c5fc", "g": "3b6dfa", "h": "ffffff"}

# Rows of the original sprite, columns 14-17 (the tunic) and the head.
HEAD = {8: "cccc", 9: "cded", 10: "ccec", 11: "ccec", 12: ".ff."}
PLUME = {4: ".a..", 5: "aba.", 6: "b.a.", 7: "..a."}
BARE_HEAD = {8: ".jj.", 9: "jjje", 10: "jeej", 11: ".ese", 12: ".ss."}   # helmet gone, and the worse for it
HELMET = {8: "cccc", 9: "cccc", 10: "ccff", 11: "ccff"}
GUSH = [(15, 13), (16, 13), (16, 14), (15, 14), (16, 15), (15, 15), (16, 16), (14, 14), (15, 16), (16, 17), (15, 17), (16, 18), (16, 19)]
TORSO = {13: "gggg", 14: "gghg", 15: "ghhh", 16: "gghg", 17: "gghg", 18: "gghg", 19: "gghg", 20: "jjkj"}
SKIRT = {21: "gghg", 22: "gghg", 23: ".ghg", 24: ".ghg", 25: ".ggg", 26: ".ggg", 27: ".ggg", 28: "..gg", 29: "..gg"}
# What is under each helmet: hair H, darker hair D, skin F; columns 12-18, with the face at the right. Who has which, and in what
# colours, is up to src/heads.js. The eye, and any blood, are added by `head_of`.
HEADS = dict(
    short={8: "...HH..", 9: "..HHHF.", 10: "..HFFF.", 11: "...FFF.", 12: "...FF.."},
    bald={8: "...FF..", 9: "..FFFF.", 10: "..DFFF.", 11: "...FFF.", 12: "...FF.."},
    long={7: "...HH..", 8: "..HHHH.", 9: ".HHHHF.", 10: ".HHFFF.", 11: ".HHFFF.", 12: ".DHFF..", 13: ".DH....", 14: ".DD....", 15: ".D....."},
    beard={8: "...HH..", 9: "..HHHF.", 10: "..HFFF.", 11: "..HHHHH", 12: "...HHH.", 13: "...DHH.", 14: "....D.."},
    greybeard={8: "...FF..", 9: "..FFFF.", 10: "..HFFF.", 11: "..HHHHH", 12: "...HHHH", 13: "...DHH.", 14: "....HH.", 15: "....D.."},
    tail={7: "..HH...", 8: ".HHHHH.", 9: "HHHHHF.", 10: "H.HFFF.", 11: "H..FFF.", 12: "D..FF..", 13: "D......"},
    curls={6: "..HHH..", 7: ".HHDHH.", 8: "HHHHHHH", 9: "HDHHHF.", 10: "HHHFFF.", 11: ".DHFFF.", 12: "...FF.."},
    crest={5: "...H...", 6: "..HHH..", 7: ".HHHH..", 8: ".DHHF..", 9: ".HFFFF.", 10: ".DFFFF.", 11: "...FFF.", 12: "...FF.."},
)
MARKS = dict(H="ff00ff", D="cc00cc", F="00ff00", E="2b1a1c", S="c41f1f")   # in heads.png, the first three for src/heads.js to change; then the eye, and blood
TILE, HEADS_ACROSS = 16, 16


def head_of(style, dead):
    """A head just out of its helmet, and the worse for it if they are dead."""
    rows = {row: list(text) for row, text in HEADS[style].items()}
    rows[10][5] = "E"
    for row, i in [(11, 4), (12, 3), (12, 4)] if dead else []:
        rows[row][i] = "S"
    return rows


STAIN = {
    "mid": [[(15, 16), (16, 16), (15, 17)],
            [(14, 17), (16, 17), (15, 18), (16, 18), (15, 19)],
            [(14, 16), (14, 18), (14, 19), (16, 19), (15, 21), (14, 21), (15, 22), (15, 23)]],
    "low": [[(15, 23), (15, 24), (16, 24)],
            [(15, 25), (16, 25), (16, 26), (15, 26)],
            [(16, 27), (15, 27), (16, 28), (16, 29), (17, 26), (17, 27)]],
}



def soak(x0, row0):
    """The cells of the tunic in the order that blood reaches them: down, mostly."""
    cells = [(14 + i, row) for part in (TORSO, SKIRT) for row, text in part.items() for i, ch in enumerate(text) if ch in "gh"]
    return sorted(cells, key=lambda c: (abs(c[0] - x0) * 1.5 + (c[1] - row0) * (1 if c[1] >= row0 else -3), c))


SOAK = [soak(15.4, 21), soak(15.6, 16), soak(15.6, 13)]   # by the height of the blow

REST = dict(
    hip=0, sink=0, up=0,           # hips forward, crouch, whole body off the ground
    lean=0, chest=0,               # shoulders forward of the hips; 1 = breathed out
    head=(0, 0), plume=0,          # plume > 0 streams backwards
    skirt=0,                       # hem swing
    back=(10, 31), front=(20, 31), # feet
    kb=0, kf=0,                    # how far each knee bends forward
    ub=0, uf=0,                    # and how far up, for someone sitting down
    lap=0,                         # sitting: the cloth lies along the thigh
    px=0, py=0, a=0,               # spear: slide along the shaft, lift, angle added to the guard
    flat=1.0,                      # how much of the guard angle survives
    rh=0, fh=9,                    # where each hand grips, along the shaft from its balance point
    rfree=None, ffree=None,        # or a free hand, at a point relative to the shoulders
    bare=0,                        # helmet knocked off; the number is how far the blood has run
    wet=0,                         # how far the blood of a killing blow has run
    stuck=None,                    # their killer's spear is in them: how far its shaft points above level
    at=None,                       # where the spear's balance point is, whatever the slide and lift say: see `hauling`
    lost=0,                        # the arm nearest their killer has gone
    fall=0,                        # degrees toppled over backwards, about the heel; less than 0 is onto their face
    slide=0, air=0,                # once toppled: moved forward, and off the ground
)


class Canvas(dict):
    def put(self, x, y, c):
        self[(int(round(x)), int(round(y)))] = c


def line(p, q):
    n = max(1, int(max(abs(q[0] - p[0]), abs(q[1] - p[1])) + 0.5))
    return [(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n) for i in range(n + 1)]


def elbow(s, h, l1, l2, down=1):
    dx, dy = h[0] - s[0], h[1] - s[1]
    d = math.hypot(dx, dy) or 0.01
    if d < 5:                          # hand close in: tuck the elbow instead of flinging it out
        l1 = l2 = d / 2 + 1.2
    if d >= l1 + l2:
        k = l1 / d
        return s[0] + dx * k, s[1] + dy * k
    d2 = max(d, abs(l1 - l2) + 0.01)
    along = (l1 * l1 - l2 * l2 + d2 * d2) / (2 * d2)
    off = math.sqrt(max(0, l1 * l1 - along * along))
    ux, uy = dx / d, dy / d
    nx, ny = -uy, ux
    if ny * down < 0:
        nx, ny = -nx, -ny
    return s[0] + ux * along + nx * off, s[1] + uy * along + ny * off


def leg(cv, hip, foot, bend, up=0):
    knee = ((hip[0] + foot[0]) / 2 + bend, (hip[1] + foot[1]) / 2 - up)
    seen = []
    for p in line(hip, knee) + line(knee, foot)[1:]:
        q = (round(p[0]), round(p[1]))
        if q not in seen:
            seen.append(q)
    for i, q in enumerate(seen):
        left = len(seen) - 1 - i
        cv.put(*q, "j" if left < 3 else "k" if left == 3 else "c")


def arm(cv, shoulder, hand, l1, l2):
    e = elbow(shoulder, hand, l1, l2)
    up, fore = line(shoulder, e), line(e, hand)
    for x, y in up:
        cv.put(x, y, "f"); cv.put(x, y + 1, "f")
    for i, (x, y) in enumerate(fore):
        cv.put(x, y, "i")
        if 0 < i < len(fore) - 1:
            cv.put(x, y + 1, "i")
    cv.put(*hand, "f")


def render(pose, height, stain=None, head=None):
    """Returns (pixels, spear) for one frame. `stain` is (kind, stage). `head`: one of HEADS in place of the helmet, or "none"."""
    p = {**REST, **pose}
    cv = Canvas()
    hip, sink, lean = p["hip"], p["sink"], p["lean"]
    up = p["up"]
    stained = {}
    if stain:
        for stage in STAIN[stain[0]][: stain[1] + 1]:
            for n, xy in enumerate(stage):
                stained[xy] = "t" if n % 3 == 2 else "s"

    for n, xy in enumerate(GUSH[: p["bare"]]):
        stained[xy] = "t" if n % 4 == 3 else "s"

    for n, xy in enumerate(SOAK[height][: p["wet"]]):
        stained[xy] = "t" if n % 5 == 4 else "s"

    def lean_at(row):
        return hip + round(lean * (20 - row) / 7)

    def cloth(row, text, dx, y):
        for i, ch in enumerate(text):
            if ch != ".":
                cv.put(14 + i + dx, y, stained.get((14 + i, row), ch))

    # legs, then the skirt over them
    hy = 22 + sink
    leg(cv, (15 + hip, hy), (p["back"][0], p["back"][1]), p["kb"], p["ub"])
    leg(cv, (16.6 + hip, hy), (p["front"][0], p["front"][1]), p["kf"], p["uf"])
    rows = list(SKIRT)
    for _ in range(min(sink, 6)):
        rows.pop(len(rows) // 2)       # crouching folds the cloth in the middle
    for n, row in enumerate(rows):
        k = (n + 1) / len(rows)
        cloth(row, SKIRT[row], round(hip * (1 - k * 0.5) + p["skirt"] * k), 21 + sink + n)

    if p["lap"]:                       # high enough to show over the grass
        near, knee = (16 + hip, hy), ((16.6 + hip + p["front"][0]) / 2 + p["kf"], (hy + p["front"][1]) / 2 - p["uf"])
        for i, (x, y) in enumerate(line(near, knee)[:-1]):
            for k, ch in enumerate("ghg"):
                cv.put(x, y - 1 + k, stained.get((14 + k, 22 + i), ch))

    chest = p["chest"]
    for row, text in reversed(TORSO.items()):
        cloth(row, text, lean_at(row), row + sink + (chest if row < 17 else 0))

    sx, sy = lean_at(13), 13 + sink + chest
    hx, hyy = sx + p["head"][0], sink + chest + p["head"][1]
    for row, text in (head_of(head, p["bare"]) if head in HEADS else {}).items():
        for i, ch in enumerate(text):
            if ch != ".":
                cv.put(12 + i + (sx if row == 12 and ch in "FS" else hx), row + hyy, ch)
    for row, text in ({} if head else BARE_HEAD if p["bare"] else HEAD).items():
        for i, ch in enumerate(text):
            if ch != ".":
                cv.put(14 + i + (sx if row == 12 else hx), row + hyy, ch)
    for row, text in ({} if head or p["bare"] else PLUME).items():
        for i, ch in enumerate(text):
            if ch != ".":
                cv.put(14 + i + hx - round(p["plume"] * (8 - row) / 4), row + hyy, ch)

    # spear, then the arms that hold it
    ang = ANGLE[height] * p["flat"] + p["a"]
    lowest = math.degrees(math.asin(min(1, (30 - 15 - p["py"]) / (41 + p["px"]))))
    if not p["at"]:
        ang = min(ang, lowest)         # keep the point out of the ground
    ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    gx, gy = 16 + p["px"] * ca, 15 + p["py"] + p["px"] * sa
    if p["at"]:
        gx, gy = p["at"]
    grip = lambda s: (gx + s * ca, gy + s * sa + (1 if abs(ang) < 50 else 0))

    for x in (12, 13, 18, 19):
        cv.put(x + sx, sy, "c")
    for x in (13, 18):
        cv.put(x + sx, sy + 1, "c")
    rs, fs = (12 + sx, sy + 1), (19 + sx, sy + 1)
    free = lambda s, v: (s[0] + v[0], s[1] + v[1])
    if p["lost"]:                      # a ragged end of sleeve
        for x, y, c in ((0, -1, "f"), (0, 0, "s"), (1, 0, "t"), (0, 1, "s"), (-1, 1, "t"), (0, 2, "t")):
            cv.put(fs[0] + x, fs[1] + y, c)
    else:
        arm(cv, fs, free(fs, p["ffree"]) if p["ffree"] else grip(p["fh"]), 4, 6)
    arm(cv, rs, free(rs, p["rfree"]) if p["rfree"] else grip(p["rh"]), 4, 6)

    if p["stuck"] is not None:
        if height == 2:
            return cv, dict(x=hx, y=10 + hyy - 32, a=p["stuck"])
        row = 19 if height == 0 else 16
        return cv, dict(x=lean_at(row), y=row + sink - 32, a=p["stuck"])

    if up:
        cv = {(x, y - up): c for (x, y), c in cv.items()}
        gy -= up
    return cv, dict(x=round(gx - 16, 2), y=round(gy - 32, 2), a=round(ang, 2))


# ---------------------------------------------------------------------------
# The moves: (ticks, pose). Heights share poses unless a function is given.
# ---------------------------------------------------------------------------

def P(**kw):
    return kw


def idle(h):
    return [(26, P(plume=0)), (10, P(chest=0, plume=1)), (26, P(chest=1, py=1, plume=1)), (10, P(chest=1, py=1))]


def winded(h):
    b = dict(lean=3, hip=-1, sink=2, head=(1, 1), kf=1, kb=1, front=(20, 31), back=(9, 31), a=4, py=3)
    return [(10, {**b}), (8, {**b, "chest": 1, "py": 4}), (12, {**b, "chest": 1, "py": 4, "head": (1, 2), "plume": -1}),
            (8, {**b, "head": (2, 1), "plume": -1})]


HOLD = dict(rfree=(4, 5), fh=6)        # one hand on the wound, one on the spear


def bleed(h):
    b = dict(lean=2, hip=-1, sink=1, head=(1, 0), kf=1, a=2, py=2, **HOLD)
    return [(18, {**b}), (10, {**b, "chest": 1, "py": 3}), (18, {**b, "chest": 1, "py": 3, "head": (1, 1)}), (10, {**b, "head": (1, 1)})]


def lame(h):
    b = dict(lean=1, hip=-2, sink=1, back=(11, 31), kb=-1, front=(19, 30), kf=2, py=1)
    return [(22, {**b}), (10, {**b, "chest": 1, "py": 2}), (22, {**b, "chest": 1, "py": 2, "front": (19, 31)}), (10, {**b, "front": (19, 31)})]


def bleed_walk(h):
    out = []
    for i in range(8):
        a = i / 8 * 2 * math.pi
        s, c = math.sin(a), math.cos(a)
        out.append((3, dict(lean=2, hip=0, sink=1 + (abs(c) > 0.8), head=(1, 0), plume=1, py=2, a=2, skirt=round(-s),
                            back=(16 - round(5 * c), 31 - round(2.4 * max(0, -s))), front=(16 + round(5 * c), 31 - round(2.4 * max(0, s))),
                            kb=1, kf=1, **HOLD)))
    return out


def limp(h):
    # The good (rear) leg steps; the bad one is dragged after it as the body dips.
    return [(3, dict(d, py=d["sink"], plume=1)) for d in [
        P(lean=1, sink=0, back=(11, 31), front=(20, 31), kf=1),
        P(lean=2, sink=1, back=(13, 29), front=(18, 31), kf=2, kb=1),
        P(lean=3, sink=3, back=(17, 29), front=(16, 31), kf=3, kb=2),
        P(lean=4, sink=4, back=(21, 31), front=(14, 31), kf=3, kb=2, head=(1, 1)),
        P(lean=2, sink=2, back=(19, 31), front=(12, 31), kf=1, kb=1),
        P(lean=1, sink=1, back=(17, 31), front=(12, 31), kf=1),
        P(lean=0, sink=0, back=(14, 31), front=(14, 31), kf=1),
        P(lean=0, sink=0, back=(12, 31), front=(17, 31), kf=1),
    ]]


def windup(h):
    if h == 2:
        # The killing thrust announces itself: coil right back, tip to the sky, then level off as it commits.
        return [
            (2, P(a=-10, px=-4, lean=-2, hip=-1, sink=1, py=1, rh=1, fh=9, back=(9, 31), kf=1, plume=-2)),
            (4, P(a=-21, px=-8, lean=-4, hip=-2, sink=2, py=1, rh=0, fh=10, front=(20, 29), back=(8, 31), kf=3, kb=-1, head=(-1, 0), plume=-3, skirt=2)),
            (4, P(a=-26, px=-10, lean=-5, hip=-3, sink=3, py=1, rh=0, fh=11, front=(19, 27), back=(8, 31), kf=4, kb=-1, head=(-1, 0), plume=-2, skirt=2)),
            (4, P(a=-6, px=-9, lean=-2, hip=-2, sink=3, py=1, rh=1, fh=11, front=(20, 30), back=(8, 31), kf=3, kb=-1, plume=2)),
        ]
    low = [2, 0, 0][h]
    return [
        (2, P(px=-3, lean=-1, sink=1 + low, py=1 + low, rh=1, fh=9, kf=1, plume=-1)),
        (4, P(px=-7, lean=-2, hip=-1, sink=2 + low, py=1 + low, rh=1, fh=10, front=(20, 30), back=(9, 31), kf=2, kb=-1, plume=-1)),
        (4, P(px=-9, lean=-3, hip=-2, sink=2 + low, py=1 + low, rh=1, fh=11, front=(19, 29), back=(9, 31), kf=3, kb=-1)),
        (4, P(px=-9, lean=-2, hip=-2, sink=3 + low, py=2 + low, rh=1, fh=11, front=(20, 30), back=(8, 31), kf=3, kb=-1, plume=1)),
    ]


def strike(h):
    low, high = [2, 0, 0][h], [0, 0, 1][h]
    full = P(px=14, lean=4, hip=3, sink=3 + low - high, py=1 + low, rh=-9, fh=-1, back=(6, 31), front=(25, 31), kf=2, plume=3, skirt=-2, head=(1, 0))
    return [
        (1, P(px=5, lean=2, hip=1, sink=2 + low, py=1 + low, rh=-3, fh=5, back=(7, 31), front=(23, 29), kf=2, plume=2, skirt=-1)),
        (1, P(px=10, lean=3, hip=2, sink=3 + low - high, py=1 + low, rh=-6, fh=2, back=(6, 31), front=(25, 30), kf=2, plume=3, skirt=-2)),
        (3, full),
        (9, {**full, "plume": 2, "skirt": -1, "back": (7, 31)}),
    ]


def surge(h):
    """The wind-up of a lunge: the front foot has just come down hard, and everything is behind the spear."""
    low = [2, 0, 0][h]
    return [
        (3, P(px=-4, lean=2, hip=1, sink=4 + low, py=2 + low, rh=2, fh=9, back=(7, 30), front=(23, 31), kf=4, kb=1, plume=4, skirt=-2, head=(1, 0))),
        (5, P(px=-9, lean=1, hip=1, sink=5 + low, py=3 + low, rh=2, fh=11, back=(5, 31), front=(23, 31), kf=5, kb=1, plume=4, skirt=-2, head=(1, 0))),
        (5, P(px=-10, lean=0, hip=0, sink=5 + low, py=3 + low, rh=2, fh=11, back=(5, 31), front=(23, 31), kf=5, plume=2, skirt=-1)),
    ]


def surge_strike(h):
    """Thrown full length behind the point, back leg straight out."""
    low, high = [2, 0, 0][h], [0, 0, 1][h]
    full = P(px=18, lean=6, hip=5, sink=5 + low - high, py=2 + low, rh=-12, fh=-3, back=(2, 31), front=(28, 31), kf=3, plume=5, skirt=-4, head=(1, 0))
    return [
        (1, P(px=9, lean=4, hip=3, sink=5 + low - high, py=2 + low, rh=-5, fh=3, back=(4, 31), front=(26, 30), kf=3, plume=4, skirt=-3)),
        (99, full),
    ]


def leap(h):
    """The winner of a bind springs after them, spear drawn back, both feet off the ground."""
    low = [2, 0, 0][h]
    return [
        (3, P(sink=5, py=4, lean=3, hip=0, px=-3, rh=1, back=(8, 31), front=(20, 31), kf=4, kb=1, plume=1, skirt=-1)),
        (4, P(up=6, sink=1, lean=3, hip=1, px=-6, py=low, rh=3, back=(5, 28), front=(22, 28), kf=3, kb=1, plume=-3, skirt=-2, head=(1, 0))),
        (6, P(up=9, sink=1, lean=4, hip=2, px=-7, py=low, rh=4, back=(4, 27), front=(24, 27), kf=4, kb=2, plume=-4, skirt=-3, head=(1, 0))),
        (3, P(up=5, sink=1, lean=4, hip=2, px=-5, py=1 + low, rh=2, back=(5, 28), front=(25, 29), kf=3, kb=1, plume=-5, skirt=-3, head=(1, 0))),
        (2, P(sink=3, lean=3, hip=2, px=0, py=1 + low, back=(6, 31), front=(25, 31), kf=3, plume=-2, skirt=-2, head=(1, 0))),
    ]


def recover(h):
    low = [2, 0, 0][h]
    return [
        (4, P(px=12, lean=4, hip=3, sink=3 + low, py=1 + low, rh=-8, fh=0, back=(7, 31), front=(25, 31), kf=2, plume=1, a=2)),
        (5, P(px=8, lean=3, hip=2, sink=3 + low, py=2 + low, rh=-5, fh=3, back=(8, 31), front=(24, 31), kf=2, a=7)),
        (5, P(px=4, lean=2, hip=1, sink=2, py=2, rh=-2, fh=6, back=(9, 31), front=(22, 30), kf=2, a=7)),
        (6, P(px=1, lean=1, sink=1, py=1, fh=8, back=(10, 31), front=(21, 31), kf=1, a=3)),
    ]


def recoil(h):
    return [
        (4, P(a=-26, lean=-3, hip=-1, sink=1, px=-3, back=(8, 31), front=(20, 28), kf=2, head=(-1, 0), plume=-3, fh=8)),
        (7, P(a=-20, lean=-3, hip=-2, sink=2, px=-4, back=(7, 31), front=(19, 30), kf=2, kb=-1, plume=-1, fh=8)),
        (7, P(a=-11, lean=-1, hip=-1, sink=2, px=-2, py=1, back=(8, 31), front=(19, 31), kf=1, kb=-1)),
        (6, P(a=-4, sink=1, py=1, back=(9, 31), front=(20, 31), kf=1)),
    ]


def stagger(h):
    b = dict(flat=0.3, rh=-1, fh=6)
    return [
        (3, P(a=-34, lean=-3, hip=0, px=0, back=(9, 31), front=(20, 29), kf=2, head=(-1, 0), plume=-3, **b)),
        (7, P(a=-64, lean=-5, hip=-1, py=-1, back=(8, 31), front=(20, 26), kf=3, head=(-1, 1), plume=-3, skirt=2, **b)),
        (8, P(a=-72, lean=-5, hip=-2, sink=1, back=(6, 31), front=(16, 30), kf=2, kb=-1, head=(-1, 1), plume=-1, skirt=1, **b)),
        (8, P(a=-60, lean=-2, hip=-3, sink=3, py=2, back=(6, 31), front=(15, 31), kf=3, kb=-1, head=(0, 1), plume=1, **b)),
        (8, P(a=-66, lean=-4, hip=-2, sink=2, py=1, back=(7, 31), front=(18, 30), kf=2, kb=-1, head=(-1, 0), plume=-1, **b)),
        (6, P(a=-38, lean=-1, hip=-1, sink=2, py=1, back=(8, 31), front=(19, 31), kf=1, **b)),
        (6, P(a=-14, sink=1, py=1, back=(9, 31), front=(20, 31), kf=1, flat=0.7, fh=8)),
    ]


def dodge(h):
    """A sway: the feet stay down, the weight drops onto the back leg and the chest swings out of the way."""
    return [
        (2, P(lean=-2, hip=-1, sink=1, a=-4, px=-1, back=(8, 31), front=(20, 31), kf=1, plume=1)),
        (3, P(lean=-5, hip=-2, sink=2, py=1, a=-12, px=-3, back=(6, 31), front=(20, 31), kf=1, kb=-2, head=(-1, 1), plume=-3, skirt=2)),
        (5, P(lean=-7, hip=-2, sink=3, py=2, a=-16, px=-4, back=(5, 31), front=(20, 30), kf=1, kb=-3, head=(-1, 1), plume=-4, skirt=2)),
        (3, P(lean=-5, hip=-2, sink=3, py=2, a=-10, px=-3, back=(5, 31), front=(19, 31), kf=1, kb=-2, head=(-1, 1), plume=-1, skirt=1)),
        (4, P(lean=-1, hip=-1, sink=2, py=2, a=-3, px=-1, back=(7, 31), front=(19, 31), kf=1, plume=2, skirt=-1)),
        (4, P(lean=1, sink=1, py=1, back=(9, 31), front=(20, 31), kf=1, plume=1)),
    ]


def charge(h):
    """Running in plate, spear couched: heavy, bent forward, every step sinking."""
    out = []
    for i in range(8):
        a = i / 8 * 2 * math.pi
        s, c = math.sin(a), math.cos(a)
        down = abs(c) > 0.8
        out.append((3, P(lean=4, hip=1, sink=2 + 2 * down, py=2 + 2 * down, px=-2, rh=1, fh=9, head=(1, 0), plume=3 + down, skirt=-1 - round(s),
                         back=(16 - round(7 * c), 31 - round(4 * max(0, -s))), front=(16 + round(7 * c), 31 - round(4 * max(0, s))), kb=2, kf=2)))
    return out


def retreat(h):
    """Scrambling backwards behind the spear."""
    out = []
    for i in range(8):
        a = -i / 8 * 2 * math.pi
        s, c = math.sin(a), math.cos(a)
        down = abs(c) > 0.8
        out.append((3, P(lean=-2, hip=-1, sink=2 + down, py=1 + down, px=1, plume=-3, skirt=2, head=(0, 0),
                         back=(15 - round(6 * c), 31 - round(3 * max(0, -s))), front=(15 + round(6 * c), 31 - round(3 * max(0, s))), kb=1, kf=2)))
    return out


def headshot(h):
    """Struck in the head: snapped back, helmet gone, swaying on dead legs, then flat on their back."""
    limp_arms = dict(rfree=(-1, 8), ffree=(1, 8))
    return [
        (3, P(bare=1, lean=-3, hip=0, head=(-2, 0), rfree=(-6, 1), ffree=(6, -1), back=(11, 31), front=(20, 30), kf=1, skirt=2)),
        (6, P(bare=3, lean=-5, hip=-1, head=(-2, 1), rfree=(-5, 5), ffree=(5, 3), back=(9, 31), front=(19, 30), kf=1, kb=-1, skirt=2)),
        (9, P(bare=5, lean=-1, sink=1, head=(0, 1), back=(12, 31), front=(19, 31), kf=1, kb=1, **limp_arms)),
        (9, P(bare=8, lean=2, hip=1, sink=1, head=(1, 1), back=(12, 31), front=(19, 31), kf=2, kb=1, rfree=(1, 8), ffree=(2, 8))),
        (8, P(bare=11, lean=0, hip=0, sink=3, head=(0, 1), back=(12, 31), front=(18, 31), kf=3, kb=2, **limp_arms)),
        (5, P(bare=12, lean=-3, hip=-1, sink=2, head=(-1, 1), back=(12, 31), front=(17, 31), kf=1, rfree=(-3, 6), ffree=(4, 3), fall=12)),
        (4, P(bare=13, back=(13, 31), front=(17, 31), head=(-1, 0), rfree=(-4, 3), ffree=(5, -2), fall=38)),
        (3, P(bare=13, back=(13, 31), front=(17, 31), head=(-1, 0), rfree=(-4, -1), ffree=(4, -5), fall=66)),
        (3, P(bare=13, back=(13, 31), front=(17, 31), rfree=(-2, -2), ffree=(6, -3), fall=90)),
        (4, P(bare=13, back=(13, 31), front=(18, 29), rfree=(-1, 6), ffree=(6, 1), fall=84)),
        (99, P(bare=13, back=(13, 31), front=(17, 31), rfree=(0, 8), ffree=(3, 7), fall=90)),
    ]


# Killed by a blow to the body. (The first way to go is the original 2013 one, which is not drawn here.)
LYING = dict(back=(13, 31), front=(17, 31))
HOLDING = dict(rfree=(5, 5), ffree=(-1, 6))              # both hands to the wound


def die_run(h):
    """Run through, and left with the spear: they take hold of it, look at it, and go over backwards."""
    low = [3, 0, 0][h]
    grab = dict(rfree=(7, 3 + low), ffree=(4, 3 + low))
    return [
        (6, P(wet=2, stuck=-2, lean=3, hip=-3, sink=1, back=(8, 31), front=(19, 30), kf=1, head=(1, 1), plume=-4, skirt=3, rfree=(8, -1), ffree=(7, 0))),
        (16, P(wet=5, stuck=-5, lean=1, hip=-1, sink=1, back=(9, 31), front=(19, 31), kf=1, head=(1, 1), plume=1, **grab)),
        (12, P(wet=9, stuck=-3, lean=0, hip=-1, sink=1, back=(9, 31), front=(19, 31), kf=1, head=(0, 0), rfree=(8, 2 + low), ffree=(5, 2 + low))),
        (14, P(wet=14, stuck=-7, lean=1, hip=0, sink=2, back=(10, 31), front=(19, 31), kf=2, kb=1, head=(1, 1), rfree=(-1, 8), ffree=(4, 3 + low))),
        (9, P(wet=18, stuck=-2, lean=-2, hip=-1, sink=2, back=(11, 31), front=(18, 31), kf=2, head=(-1, 0), plume=-1, rfree=(-2, 7), ffree=(4, 4))),
        (5, P(wet=20, stuck=0, lean=-2, hip=0, sink=1, head=(-1, 0), rfree=(-3, 6), ffree=(4, 3), fall=16, **LYING)),
        (4, P(wet=20, stuck=0, head=(-1, 0), rfree=(-4, 3), ffree=(5, -2), fall=42, **LYING)),
        (3, P(wet=20, stuck=0, head=(-1, 0), rfree=(-4, -1), ffree=(4, -5), fall=68, **LYING)),
        (3, P(wet=22, stuck=-2, rfree=(-2, -2), ffree=(6, -3), fall=90, **LYING)),
        (30, P(wet=26, stuck=-6, rfree=(-1, 7), ffree=(4, 6), fall=90, **LYING)),
        (99, P(wet=32, stuck=-6, rfree=(0, 8), ffree=(3, 7), fall=90, **LYING)),
    ]


def die_fold(h):
    """Folds up around it, down onto the knees, and then onto their face."""
    kneel = dict(back=(8, 31), front=(12, 31), kf=3, kb=1)
    flat = dict(fall=-90, slide=-8, plume=1, **LYING)
    return [
        (5, P(wet=3, lean=4, hip=-4, sink=1, back=(8, 31), front=(18, 30), kf=1, head=(2, 1), plume=3, skirt=3, **HOLDING)),
        (18, P(wet=7, lean=4, hip=-2, sink=3, back=(8, 31), front=(18, 31), kf=2, head=(2, 2), plume=1, **HOLDING)),
        (7, P(wet=11, lean=3, hip=-1, sink=5, back=(8, 31), front=(16, 31), kf=4, kb=2, head=(1, 1), plume=-3, **HOLDING)),
        (22, P(wet=16, lean=2, hip=-1, sink=7, head=(1, 1), plume=0, **kneel, **HOLDING)),
        (14, P(wet=20, lean=4, hip=-1, sink=7, head=(2, 2), plume=1, rfree=(1, 8), ffree=(0, 7), **kneel)),
        (5, P(wet=22, lean=6, hip=0, sink=7, head=(3, 3), plume=2, rfree=(2, 8), ffree=(1, 8), **kneel)),
        (4, P(wet=24, rfree=(3, 7), ffree=(3, 6), **{**flat, "fall": -56})),
        (3, P(wet=24, rfree=(3, 4), ffree=(4, 3), **{**flat, "fall": -78})),
        (99, P(wet=26, rfree=(0, -8), ffree=(-2, 7), **flat)),
    ]


def die_flung(h):
    """Taken clean off their feet. One arm goes up, as if there were something to add."""
    up = dict(rfree=(-2, 7))
    return [
        (3, P(wet=2, lean=-1, hip=-3, back=(10, 31), front=(20, 29), kf=1, head=(1, 0), plume=-4, skirt=3, rfree=(8, 0), ffree=(8, -1))),
        (4, P(wet=3, lean=2, hip=-3, back=(13, 30), front=(20, 28), head=(1, 1), rfree=(8, 0), ffree=(8, 1), fall=24, air=4)),
        (5, P(wet=5, lean=2, hip=-3, back=(14, 30), front=(21, 28), head=(1, 1), rfree=(7, -2), ffree=(7, 1), fall=48, air=7)),
        (4, P(wet=6, lean=1, hip=-2, back=(14, 31), front=(20, 29), rfree=(5, -5), ffree=(6, -4), fall=72, air=4)),
        (3, P(wet=7, back=(13, 31), front=(18, 30), rfree=(1, -7), ffree=(5, -6), fall=92)),
        (5, P(wet=8, back=(14, 30), front=(21, 28), rfree=(3, -5), ffree=(7, 0), head=(1, 0), fall=88, air=2)),
        (26, P(wet=12, rfree=(-2, 7), ffree=(3, 7), fall=90, **LYING)),
        (6, P(wet=14, ffree=(6, 4), head=(1, 0), fall=90, **up, **LYING)),
        (26, P(wet=18, ffree=(9, -1), head=(1, 0), fall=90, **up, **LYING)),
        (4, P(wet=20, ffree=(8, -4), fall=90, **up, **LYING)),
        (99, P(wet=24, ffree=(1, -8), fall=90, **up, **LYING)),
    ]


def die_kneel(h):
    """Plants their own spear, goes down it hand over hand, and dies on one knee with it still in their grip."""
    post = dict(flat=0, a=-90, px=0, py=0, shift=9)
    knee = dict(back=(8, 31), front=(20, 31), kf=1, kb=2, sink=7)
    return [
        (5, P(wet=3, a=-20, lean=2, hip=-3, sink=1, back=(8, 31), front=(19, 30), kf=1, head=(1, 1), plume=-4, skirt=3, fh=7)),
        (14, P(wet=6, fh=-1, rfree=(5, 5), lean=2, hip=-2, sink=1, back=(8, 31), front=(19, 31), kf=1, head=(1, 1), plume=1, **post)),
        (14, P(wet=9, fh=-3, rfree=(5, 5), lean=3, hip=-2, sink=3, back=(8, 31), front=(19, 31), kf=2, head=(2, 2), **post)),
        (7, P(wet=13, fh=-4, rfree=(5, 5), lean=3, hip=-1, sink=5, back=(8, 31), front=(19, 31), kf=2, kb=1, head=(1, 1), plume=-2, **post)),
        (24, P(wet=18, fh=-5, rfree=(4, 5), lean=2, hip=0, head=(1, 0), plume=0, **knee, **post)),
        (20, P(wet=22, fh=-5, rfree=(0, 8), lean=2, hip=0, head=(0, -1), plume=1, **knee, **post)),
        (8, P(wet=26, fh=-6, rfree=(0, 8), lean=3, hip=0, head=(1, 1), **knee, **post)),
        (99, P(wet=30, fh=-6, rfree=(0, 8), lean=3, hip=0, head=(2, 3), plume=-1, **knee, **post)),
    ]


def die_sit(h):
    """The legs simply go. They sit there, look at it, look up at whoever did it, and nod off."""
    seat = dict(sink=8, back=(28, 31), front=(26, 31), kb=0, kf=1, ub=1, uf=5, lap=1)
    return [
        (5, P(wet=2, lean=2, hip=-2, sink=2, back=(9, 31), front=(18, 30), kf=3, kb=1, head=(1, 1), plume=2, skirt=2, rfree=(5, 5), ffree=(5, 2))),
        (6, P(wet=4, lean=1, hip=-3, sink=5, back=(13, 31), front=(20, 31), kf=4, kb=3, plume=-3, rfree=(-4, -2), ffree=(6, -4))),
        (3, P(wet=5, lean=-1, hip=-2, plume=-5, rfree=(-5, -4), ffree=(6, -6), **seat)),
        (16, P(wet=8, lean=-1, hip=-2, plume=1, rfree=(-4, 8), ffree=(4, 6), **seat)),
        (24, P(wet=12, lean=1, hip=-2, head=(1, 2), rfree=(5, 5), ffree=(3, 7), **seat)),
        (26, P(wet=17, lean=0, hip=-2, head=(0, -1), plume=-1, rfree=(5, 5), ffree=(8, -1), **seat)),
        (10, P(wet=20, lean=0, hip=-2, head=(0, 0), rfree=(2, 8), ffree=(5, 6), **seat)),
        (10, P(wet=24, lean=2, hip=-2, head=(1, 1), rfree=(1, 8), ffree=(3, 8), **seat)),
        (99, P(wet=30, lean=3, hip=-2, head=(2, 3), plume=1, rfree=(0, 8), ffree=(2, 8), **seat)),
    ]


def die_arm(h):
    """The arm nearest their killer comes off at the shoulder. They look for it, take hold of where it was, and go over backwards."""
    b = dict(lost=1)
    return [
        (4, P(wet=1, lean=-3, hip=-1, sink=1, back=(9, 31), front=(20, 28), kf=2, head=(-1, 0), plume=-4, skirt=3, rfree=(-6, 0), **b)),
        (8, P(wet=2, lean=-5, hip=-2, sink=2, back=(6, 31), front=(18, 30), kf=2, kb=-1, head=(-2, 1), plume=-2, skirt=2, rfree=(-6, 3), **b)),
        (20, P(wet=4, lean=0, hip=-2, sink=2, back=(7, 31), front=(18, 31), kf=2, head=(1, 1), plume=1, rfree=(-2, 7), **b)),
        (18, P(wet=8, lean=2, hip=-1, sink=2, back=(8, 31), front=(18, 31), kf=2, head=(1, 2), rfree=(6, 1), **b)),
        (10, P(wet=12, lean=3, hip=0, sink=4, back=(9, 31), front=(19, 31), kf=3, kb=2, head=(1, 1), plume=2, rfree=(6, 1), **b)),
        (12, P(wet=16, lean=-1, hip=-1, sink=3, back=(10, 31), front=(18, 31), kf=3, kb=1, head=(-1, -1), plume=-1, rfree=(5, 2), **b)),
        (5, P(wet=18, lean=-2, sink=1, head=(-1, 0), rfree=(-3, 6), fall=16, **b, **LYING)),
        (4, P(wet=18, head=(-1, 0), rfree=(-4, 3), fall=42, **b, **LYING)),
        (3, P(wet=18, head=(-1, 0), rfree=(-4, -1), fall=68, **b, **LYING)),
        (4, P(wet=20, rfree=(-2, -2), fall=90, **b, **LYING)),
        (40, P(wet=24, rfree=(2, 7), fall=90, **b, **LYING)),
        (99, P(wet=30, rfree=(0, 8), fall=90, **b, **LYING)),
    ]


def loose_arm(h):
    """The arm on its own, a quarter turn per frame, centred on (16, 20)."""
    return [(4, P(limb=k)) for k in range(4)]


# To the head, and the spear stays there. (The angles only suit a blow to the head.)
def die_spike(h):
    """Right through the helmet. They feel for what is wrong, and end up propped on the shaft, dead on their feet."""
    hang = dict(rfree=(0, 8), ffree=(2, 8))
    return [
        (5, P(wet=1, stuck=-11, lean=-3, head=(-2, 0), rfree=(-6, 1), ffree=(6, -1), back=(10, 31), front=(20, 29), kf=1, plume=-4, skirt=2)),
        (18, P(wet=2, stuck=-7, back=(11, 31), front=(19, 31), rfree=(-1, 8), ffree=(1, 8))),
        (16, P(wet=4, stuck=-7, back=(11, 31), front=(19, 31), rfree=(-1, 8), ffree=(7, -3))),
        (12, P(wet=6, stuck=-12, lean=1, sink=1, back=(11, 31), front=(19, 31), kf=1, head=(0, 1), rfree=(-1, 8), ffree=(3, 7))),
        (6, P(wet=8, stuck=-17, lean=2, hip=1, sink=2, back=(10, 31), front=(19, 31), kf=2, kb=1, head=(1, 0), plume=2, **hang)),
        (4, P(wet=10, stuck=-22, lean=3, hip=1, sink=3, back=(9, 31), front=(18, 31), kf=2, kb=1, head=(1, 0), plume=2, **hang)),
        (6, P(wet=11, stuck=-20, lean=3, hip=0, sink=3, back=(9, 31), front=(17, 31), kf=3, kb=2, head=(1, 0), plume=-1, rfree=(2, 8), ffree=(4, 7))),
        (24, P(wet=15, stuck=-21, lean=4, hip=0, sink=4, back=(9, 31), front=(17, 31), kf=3, kb=2, head=(1, 0), **hang)),
        (99, P(wet=20, stuck=-21, lean=4, hip=0, sink=4, back=(8, 31), front=(16, 31), kf=3, kb=2, head=(1, 0), rfree=(-1, 8), ffree=(1, 8))),
    ]


def die_pole(h):
    """Down through the top of the helmet from the sky. They balance it for a while."""
    feet = dict(back=(11, 31), front=(19, 31))
    return [
        (5, P(wet=1, stuck=90, sink=4, head=(0, 1), kf=3, kb=2, rfree=(-6, 0), ffree=(6, 0), plume=-3, skirt=2, **feet)),
        (16, P(wet=2, stuck=90, rfree=(-1, 8), ffree=(1, 8), **feet)),
        (8, P(wet=3, stuck=82, lean=1, rfree=(-7, 2), ffree=(6, -4), kf=1, plume=1, **feet)),
        (9, P(wet=4, stuck=99, lean=-1, rfree=(-6, -4), ffree=(7, 2), back=(11, 31), front=(19, 29), kf=1, plume=-1)),
        (8, P(wet=5, stuck=84, lean=1, rfree=(-7, 2), ffree=(6, -3), kf=1, plume=1, **feet)),
        (18, P(wet=7, stuck=90, rfree=(-1, 8), ffree=(4, -8), **feet)),
        (7, P(wet=9, stuck=92, head=(-1, 0), rfree=(-3, 6), ffree=(4, 3), fall=12, **LYING)),
        (4, P(wet=9, stuck=90, head=(-1, 0), rfree=(-4, 3), ffree=(5, -2), fall=38, **LYING)),
        (3, P(wet=9, stuck=90, rfree=(-4, -1), ffree=(4, -5), fall=66, **LYING)),
        (4, P(wet=10, stuck=90, rfree=(-2, -2), ffree=(6, -3), fall=90, **LYING)),
        (99, P(wet=14, stuck=90, rfree=(0, 8), ffree=(3, 7), fall=90, **LYING)),
    ]


# Two where the spear will not come out, and whoever put it there has to get it back. Each is a pair of moves with the same timing: the
# one who died, and the one hauling. While it is stuck, `hauling` works out from the first where the shaft is for the second to hold.
PRY_AWAY, BOOT_AWAY = 43, -5           # how far in front of the dead the other one stands to pull


def hauling(dead, away, poses):
    """`poses`: (pose, rear hand, front hand) for each frame of `dead` that the spear is stuck for. Hands are given by how far ahead of
    the middle of them they are, or for an upright shaft by how high off the ground."""
    out = []
    for (t, d), (pose, rear, front) in zip(dead, poses):
        sp = draw(d, d["height"])[1]
        s, c = math.sin(math.radians(sp["a"])), math.cos(math.radians(sp["a"]))
        ahead, y = away - sp["x"] - 32 * c, sp["y"] - 32 * s
        grip = (lambda n: (-y - n) / s) if abs(s) > 0.7 else (lambda n: (n - ahead) / c)
        out.append((t, dict(pose, flat=0, a=sp["a"], at=(16 + ahead, 32 + y), rh=grip(rear), fh=grip(front))))
    return out


def die_pry(h):
    """Through the visor, and jammed there: dead on their feet, and held up by nothing but the shaft. The head goes wherever it does."""
    b = dict(height=2)
    hang = dict(rfree=(0, 8), ffree=(2, 8))
    feet = dict(back=(11, 31), front=(19, 31))
    return [
        (6, P(wet=1, stuck=-10, lean=-3, head=(-2, 0), rfree=(-6, 1), ffree=(6, -1), back=(10, 31), front=(20, 29), kf=1, plume=-4, skirt=2, **b)),
        (14, P(wet=2, stuck=-6, rfree=(-1, 8), ffree=(1, 8), **feet, **b)),
        (5, P(wet=3, stuck=-5, lean=3, hip=1, head=(2, 0), kf=1, plume=4, skirt=-1, rfree=(-2, 7), ffree=(0, 8), **feet, **b)),          # a tug
        (9, P(wet=4, stuck=-7, lean=1, sink=1, head=(0, 0), kf=1, kb=1, plume=-2, **hang, **feet, **b)),                                 # no
        (8, P(wet=5, stuck=6, lean=2, sink=1, head=(1, 2), kf=2, kb=1, plume=2, **hang, **feet, **b)),                                    # so they lever it: the butt up...
        (7, P(wet=6, stuck=-19, lean=-1, sink=1, head=(-1, -1), kf=1, plume=-2, rfree=(-2, 7), ffree=(3, 7), **feet, **b)),              # ...and down...
        (7, P(wet=7, stuck=6, lean=2, sink=2, head=(1, 2), kf=2, kb=2, plume=2, **hang, **feet, **b)),                                    # ...and up
        (9, P(wet=8, stuck=-8, lean=0, sink=3, head=(0, 0), kf=3, kb=3, plume=-1, **hang, **feet, **b)),                                  # it gives a little
        (5, P(wet=9, stuck=-6, lean=5, hip=2, sink=2, head=(3, 1), kf=2, kb=0, plume=5, skirt=-2, rfree=(-3, 6), ffree=(-1, 8), **feet, **b)),  # and all their weight goes back
        (6, P(wet=12, lean=4, hip=1, sink=2, head=(2, 2), rfree=(1, 8), ffree=(3, 8), kf=2, plume=3, fall=-14, **LYING, **b)),
        (5, P(wet=13, lean=2, hip=1, head=(1, 1), rfree=(2, 8), ffree=(3, 8), plume=2, fall=-40, slide=-3, **LYING, **b)),
        (4, P(wet=14, rfree=(3, 6), ffree=(3, 5), plume=1, fall=-70, slide=-6, **LYING, **b)),
        (99, P(wet=16, rfree=(0, -8), ffree=(-2, 7), plume=1, fall=-90, slide=-8, **LYING, **b)),
    ]


def pry(h):
    """Tug, lever, and then throw themselves backwards. It comes all at once, and very nearly takes them off their feet."""
    b = dict(back=(8, 31), front=(20, 31))
    return hauling(die_pry(h), PRY_AWAY, [
        (P(lean=4, hip=3, sink=3, back=(6, 31), front=(24, 31), kf=2, plume=3, skirt=-2, head=(1, 0)), 3, 12),
        (P(lean=2, hip=1, sink=1, back=(7, 31), front=(22, 31), kf=1, head=(1, 0)), 2, 11),
        (P(lean=-3, hip=-2, sink=2, kf=3, kb=-1, head=(-1, 0), plume=-4, skirt=2, **b), 1, 8),
        (P(lean=2, hip=0, sink=2, kf=2, head=(1, 1), plume=2, **b), 3, 11),
        (P(lean=1, hip=0, sink=0, kf=1, head=(0, -1), plume=1, **b), 0, 9),
        (P(lean=3, hip=-1, sink=4, kf=3, kb=1, head=(1, 1), plume=-1, **b), 2, 11),
        (P(lean=1, hip=0, sink=0, kf=1, head=(0, -1), plume=1, **b), 0, 9),
        (P(lean=3, hip=1, sink=5, kf=4, kb=2, head=(1, 1), back=(8, 31), front=(22, 31)), 3, 12),
        (P(lean=-5, hip=-3, sink=4, kf=5, kb=-1, head=(-1, 0), plume=-5, skirt=3, back=(7, 31), front=(21, 30)), 0, 7),
    ]) + [
        (6, P(a=-34, flat=0, px=-5, lean=-5, hip=-3, sink=2, back=(5, 31), front=(18, 27), kf=2, kb=-1, head=(-1, 0), plume=5, skirt=-3, fh=7)),
        (8, P(a=-46, flat=0, px=-4, lean=-3, hip=-2, sink=3, py=1, back=(5, 31), front=(16, 31), kf=3, kb=-1, head=(0, 1), plume=1, skirt=-2, fh=7)),
        (10, P(a=-16, flat=0, px=-1, lean=2, hip=-1, sink=2, py=2, back=(7, 31), front=(19, 31), kf=2, head=(1, 1), plume=-1, fh=8)),
        (99, P(a=4, flat=0, lean=2, sink=1, py=2, back=(9, 31), front=(20, 31), kf=1, head=(1, 1), fh=8)),                                # a look at what they have done
    ]


def die_boot(h):
    """Through the middle and out of the back. Over they go with it standing in them, and there it stays until somebody puts a boot on them and pulls."""
    b = dict(height=1)
    grab = dict(rfree=(7, 3), ffree=(4, 3))
    down = dict(b, fall=90, **LYING)
    return [
        (6, P(wet=2, stuck=-2, lean=3, hip=-3, sink=1, back=(8, 31), front=(19, 30), kf=1, head=(1, 1), plume=-4, skirt=3, rfree=(8, -1), ffree=(7, 0), **b)),
        (14, P(wet=6, stuck=4, lean=1, hip=-1, sink=2, back=(9, 31), front=(19, 31), kf=2, head=(1, 1), plume=1, **grab, **b)),
        (8, P(wet=10, stuck=0, lean=-2, hip=-1, sink=4, back=(10, 31), front=(19, 31), kf=4, kb=2, head=(-1, 0), plume=-1, **grab, **b)),
        (5, P(wet=12, stuck=-4, lean=-2, sink=2, head=(-1, 0), rfree=(6, 3), ffree=(4, 3), fall=18, **LYING, **b)),
        (4, P(wet=14, stuck=-8, head=(-1, 0), rfree=(6, 1), ffree=(5, 0), fall=48, **LYING, **b)),
        (3, P(wet=16, stuck=-12, head=(-1, 0), rfree=(4, -2), ffree=(5, -3), fall=74, **LYING, **b)),
        (30, P(wet=18, stuck=-16, rfree=(6, 3), ffree=(5, 4), **down)),               # still holding it
        (10, P(wet=20, stuck=-16, rfree=(1, 8), ffree=(3, 7), **down)),               # the boot goes on
        (6, P(wet=21, stuck=-14, head=(-1, 0), rfree=(1, 8), ffree=(3, 7), **{**down, "fall": 81})),   # and up they come with it
        (10, P(wet=22, stuck=-18, rfree=(0, 8), ffree=(3, 7), **down)),
        (6, P(wet=24, stuck=-12, head=(-2, 0), rfree=(-1, 8), ffree=(2, 8), **{**down, "fall": 76})),
        (4, P(wet=26, head=(-1, 0), rfree=(-1, 8), ffree=(2, 8), **{**down, "fall": 82})),
        (99, P(wet=32, rfree=(0, 8), ffree=(3, 7), **down)),
    ]


def boot(h):
    """Lets go, walks over (src/knight.js draws that, in place of the empty frames), one foot on them, and both hands to the shaft."""
    dead = die_boot(h)
    lunge = P(lean=4, hip=3, sink=3, back=(6, 31), front=(24, 31), kf=2, plume=3, skirt=-2, head=(1, 0))
    foot = dict(back=(9, 31), front=(21, 26))
    held = hauling(dead[7:], BOOT_AWAY, [
        (P(lean=3, hip=0, sink=1, kf=3, head=(1, 1), **foot), 19, 13),
        (P(lean=1, hip=-2, sink=2, kf=3, kb=-1, head=(0, 0), plume=-2, skirt=1, **foot), 20, 14),
        (P(lean=4, hip=0, sink=3, kf=4, kb=1, head=(1, 1), plume=1, **foot), 17, 11),
        (P(lean=-1, hip=-3, sink=2, kf=4, kb=-1, head=(-1, -1), plume=-4, skirt=2, **foot), 21, 15),
    ])
    return hauling(dead[:1], PRY_AWAY, [(lunge, 3, 12)]) + [(t, P(lean=1, sink=1, back=(9, 31), front=(20, 31), kf=1, rfree=(5, 3), ffree=(6, 1))) for t, _ in dead[1:7]] + held + [
        (4, P(flat=0, a=70, at=(20, -7), rh=5, fh=12, lean=-3, hip=-3, sink=1, back=(8, 31), front=(19, 28), kf=2, head=(-1, -1), plume=4, skirt=-2)),
        (9, P(flat=0, a=30, at=(18, 7), rh=0, fh=8, lean=-3, hip=-2, sink=2, back=(7, 31), front=(17, 31), kf=2, kb=-1, head=(0, 1), plume=1)),
    ]


def helmet(h):
    """The helmet on its own, a quarter turn per frame, centred on (16, 20)."""
    return [(4, P(turn=k)) for k in range(4)]


def bind(h):
    # 0-1 straining, 2 heave, 3-4 losing, 5 slipping free
    b = dict(flat=0.4, rh=-1, fh=7)
    return [
        (4, P(a=-12, lean=3, hip=1, sink=2, py=1, px=1, back=(7, 31), front=(22, 31), kf=2, **b)),
        (4, P(a=-14, lean=3, hip=1, sink=2, py=1, px=0, back=(7, 31), front=(22, 31), kf=2, head=(1, 0), plume=1, **b)),
        (5, P(a=-16, lean=5, hip=2, sink=3, py=1, px=4, back=(6, 31), front=(23, 31), kf=3, head=(1, 1), plume=2, skirt=-1, flat=0.4, rh=-4, fh=4)),
        (4, P(a=-13, lean=-2, hip=-1, sink=3, py=2, px=-2, back=(7, 31), front=(21, 31), kf=3, kb=-1, head=(-1, 0), plume=-1, **b)),
        (4, P(a=-10, lean=-3, hip=-1, sink=3, py=2, px=-3, back=(7, 31), front=(21, 31), kf=3, kb=-1, plume=-1, **b)),
        (8, P(a=6, lean=-2, hip=-1, sink=3, py=3, px=-4, back=(8, 31), front=(20, 31), kf=3, plume=-1, flat=0.6, fh=8)),
    ]


def shoved(h):
    # Driven back with the spear beaten down to the grass.
    return [
        (4, P(a=20, flat=0.8, lean=-5, hip=-1, back=(9, 31), front=(21, 27), kf=2, head=(-1, 1), plume=-4, skirt=3, fh=7)),
        (5, P(a=17, flat=0.8, lean=-4, hip=-3, sink=2, py=1, back=(5, 31), front=(18, 29), kf=2, kb=-2, head=(-1, 0), plume=-2, skirt=2, fh=7)),
        (7, P(a=13, lean=1, hip=-3, sink=4, py=3, back=(5, 31), front=(18, 31), kf=3, kb=-2, head=(1, 1), plume=1, fh=8)),
        (6, P(a=5, lean=1, hip=-1, sink=2, py=2, back=(8, 31), front=(19, 31), kf=2)),
    ]


def stumble(h):
    return [
        (3, P(a=14, lean=5, hip=1, sink=1, py=2, px=3, back=(8, 29), front=(22, 31), kf=2, head=(1, 1), plume=3, skirt=-2, rh=-3, fh=5)),
        (4, P(a=24, lean=6, hip=2, sink=3, py=4, px=3, back=(9, 28), front=(24, 31), kf=3, head=(2, 2), plume=3, skirt=-3, rh=-3, fh=5)),
        (5, P(a=10, lean=3, hip=1, sink=3, py=3, px=1, back=(11, 31), front=(22, 31), kf=3, plume=-1, head=(1, 0), fh=7)),
    ]


def slip(h):
    """Duck under the locked spears and come up inside their guard."""
    return [
        (3, P(a=6, lean=5, hip=1, sink=7, py=6, px=1, back=(7, 31), front=(22, 31), kf=4, head=(2, 3), plume=-4, skirt=2, fh=4)),
        (4, P(a=2, lean=6, hip=2, sink=8, py=7, px=2, back=(8, 30), front=(25, 31), kf=5, head=(3, 3), plume=-5, skirt=3, fh=4)),
        (3, P(a=0, lean=4, hip=1, sink=5, py=4, px=1, back=(8, 31), front=(23, 31), kf=3, head=(2, 1), plume=-3, skirt=2, fh=5)),
        (2, P(lean=2, sink=2, py=2, back=(9, 31), front=(21, 31), kf=2, head=(1, 0), plume=-1, fh=6)),
    ]


def throw(h):
    """Spear cocked over the shoulder: one frame per ten degrees, from straight up to straight down."""
    out = []
    for up in range(90, -91, -10):
        s, c = math.sin(math.radians(up)), math.cos(math.radians(up))
        hand = 9 - 2 * c + (4 * s if s > 0 else 0)                 # overhead when level or pointing down
        cy = min(hand, 29 + 41 * s) if s < 0 else hand             # pointing down, the shaft rides up through the hand
        grip = (hand - cy) / -s if s < -0.1 else -1
        out.append((1, P(flat=0, a=-up, py=round(cy - 15, 1), px=0, rh=round(grip, 1), lean=round(-1 - 3 * s) if s > 0 else round(-1 - 4 * s),
                         hip=-1 if s > 0 else 0, sink=1 + (s < -0.5) * 2, ffree=(round(3 + 4 * c), round(1 - 6 * s)),
                         back=(8, 31), front=(21, 31), kf=1 + (s < -0.5), kb=-1 if s > 0 else 0, head=(-1 if s > 0.5 else 1 if s < -0.5 else 0, 0), plume=1, skirt=1 if s > 0 else -1)))
    return out


# From here on the spear has gone, and the arms are free.
def thrown(h):
    return [
        (4, P(lean=5, hip=2, sink=2, rfree=(12, -5), ffree=(1, 7), back=(6, 31), front=(24, 31), kf=3, head=(1, 0), plume=4, skirt=-3)),
        (6, P(lean=6, hip=3, sink=3, rfree=(11, 1), ffree=(0, 7), back=(6, 30), front=(25, 31), kf=3, head=(1, 1), plume=2, skirt=-2)),
        (9, P(lean=2, hip=0, sink=1, rfree=(3, 7), ffree=(4, 7), back=(9, 31), front=(21, 31), kf=1, head=(1, -1), plume=-1)),
        (7, P(lean=0, rfree=(1, 8), ffree=(5, -4), back=(10, 31), front=(20, 31), head=(0, -1))),   # shading the eyes to watch it
    ]


def bare_idle(h):
    b = dict(lean=1, sink=1, back=(9, 31), front=(20, 31), kf=1, kb=1)
    return [(12, P(**b, rfree=(4, 5), ffree=(5, 3))), (12, P(**b, chest=1, rfree=(4, 4), ffree=(5, 2), plume=1))]


def bare_run(h):
    out = []
    for i in range(8):
        a = i / 8 * 2 * math.pi
        s, c = math.sin(a), math.cos(a)
        out.append((3, dict(lean=3, hip=1, sink=1 + (abs(c) > 0.8), head=(1, 0), plume=3, skirt=-1 - round(s),
                            back=(16 - round(7 * c), 31 - round(4 * max(0, -s))), front=(16 + round(7 * c), 31 - round(4 * max(0, s))),
                            kb=2, kf=2, rfree=(round(1 + 5 * c), 6 - round(abs(c))), ffree=(round(-5 * c), 6 - round(abs(c))))))
    return out


def beg(h):
    """Down on both knees, hands clasped and shaking."""
    knees = dict(back=(8, 31), front=(12, 31), kf=3, kb=1, sink=7)
    up, down = dict(rfree=(10, -6), ffree=(3, -6)), dict(rfree=(11, -3), ffree=(4, -3))
    return [
        (4, P(sink=3, lean=1, kf=3, kb=2, back=(9, 31), front=(18, 31), plume=-2, rfree=(6, 3), ffree=(5, 2))),
        (12, P(lean=1, head=(0, -1), plume=1, **knees, **up)),
        (7, P(lean=2, head=(1, 0), **knees, **down)),
        (7, P(lean=1, head=(0, -1), plume=1, **knees, **up)),
        (7, P(lean=2, head=(1, 0), **knees, **down)),
        (18, P(lean=1, head=(0, -1), plume=1, **knees, **up)),
        (7, P(lean=2, head=(1, 0), **knees, **down)),
        (7, P(lean=1, head=(0, -1), plume=1, **knees, **up)),
        (7, P(lean=2, head=(1, 0), **knees, **down)),
        (24, P(lean=1, head=(0, -1), plume=1, **knees, **up)),
        (99, P(sink=3, lean=1, kf=3, kb=2, back=(9, 31), front=(18, 31), rfree=(5, 5), ffree=(4, 4))),
    ]


def bare_dodge(h):
    return [(t, {**p, "rfree": (1, 5), "ffree": (5, 0)}) for t, p in dodge(h)]


def bare_win(h):
    return [
        (10, P(rfree=(1, 8), ffree=(1, 8), head=(0, -1))),
        (8, P(sink=3, lean=1, kf=2, kb=2, rfree=(-2, 6), ffree=(4, 6))),
        (8, P(up=4, rfree=(-3, -8), ffree=(4, -8), back=(11, 30), front=(20, 30), plume=-3)),
        (8, P(sink=1, rfree=(-3, -7), ffree=(4, -7), plume=2)),
        (99, P(rfree=(-3, -8), ffree=(4, -8))),
    ]


def pickup(h):
    return [
        (6, P(lean=6, hip=-1, sink=8, py=13, flat=0, a=0, rh=0, fh=8, back=(8, 31), front=(22, 31), kf=5, kb=-1, head=(2, 3), plume=2)),
        (5, P(lean=4, hip=-1, sink=5, py=8, flat=0, a=4, back=(8, 31), front=(21, 31), kf=3, head=(1, 1))),
        (5, P(lean=2, sink=2, py=3, back=(9, 31), front=(20, 31), kf=2)),
    ]


def hurt_mid(h):
    return [
        (3, P(a=-16, lean=-2, hip=-2, back=(9, 31), front=(20, 29), kf=1, head=(-1, 0), plume=-4, skirt=3, fh=7)),
        (7, P(a=14, lean=4, hip=-4, sink=2, py=3, back=(7, 31), front=(18, 31), kf=1, head=(2, 2), plume=2, skirt=3, rfree=(5, 5), fh=5)),
        (8, P(a=16, lean=4, hip=-3, sink=4, py=5, back=(7, 31), front=(18, 31), kf=3, head=(1, 2), plume=-1, rfree=(5, 5), fh=5)),
        (6, P(a=7, lean=3, hip=-2, sink=2, py=3, back=(8, 31), front=(19, 31), kf=2, head=(1, 1), rfree=(4, 5), fh=6)),
    ]


def hurt_low(h):
    return [
        (3, P(a=10, lean=2, hip=0, sink=2, py=2, back=(10, 31), front=(16, 29), kf=3, head=(1, 1), plume=2, skirt=-2)),
        (7, P(a=22, lean=5, hip=0, sink=6, py=6, back=(7, 31), front=(15, 31), kf=5, kb=2, head=(1, 1), plume=-2, fh=6)),
        (8, P(a=18, lean=3, hip=-1, sink=6, py=6, back=(7, 31), front=(15, 31), kf=5, kb=2, head=(1, 0), fh=7)),
        (6, P(a=8, lean=2, hip=-1, sink=3, py=3, back=(9, 31), front=(17, 31), kf=3, kb=1)),
    ]


def block(h):
    return [
        (3, P(a=-8, lean=-2, hip=-1, sink=1, px=-2, back=(8, 31), front=(20, 30), kf=2, plume=-2)),
        (5, P(a=-5, lean=0, hip=-1, sink=3, py=2, px=-1, back=(8, 31), front=(20, 31), kf=3, kb=-1, plume=1)),
        (5, P(a=-1, sink=1, py=1, back=(9, 31), front=(20, 31), kf=1)),
    ]


def watch(h):
    """Waiting their turn, spear planted. Not played in order: src/crowd.js picks frames by number."""
    b = dict(back=(14, 31), front=(17, 31), flat=0, a=-90, px=0, py=0, fh=-1, rfree=(-1, 7), shift=9)
    return [(1, {**b, **k}) for k in [
        dict(),                                                                       # 0 at rest
        dict(chest=1),                                                                # 1 breathing out
        dict(plume=2),                                                                # 2 wind in the plume
        dict(plume=3, chest=1),                                                       # 3 more of it
        dict(hip=1, back=(13, 31), front=(18, 31), kf=1),                             # 4 weight on one leg
        dict(hip=1, chest=1, back=(13, 31), front=(18, 31), kf=1, head=(-1, 0)),      # 5 the same, looking away
        dict(head=(-1, 0), plume=-1),                                                 # 6 a glance aside
        dict(head=(1, 1), chest=1),                                                   # 7 a nod
        dict(lean=2, hip=1, sink=1, front=(20, 31), kf=1, head=(1, 0), rfree=(1, 7)), # 8 leaning in
        dict(lean=3, hip=1, sink=2, front=(20, 31), kf=2, head=(1, 1), rfree=(4, 5)), # 9 further
        dict(lean=-2, hip=-1, back=(12, 31), head=(-1, 0), plume=-2, rfree=(5, 0)),   # 10 a flinch, arm up
        dict(lean=1, rfree=(-2, -5), head=(1, 0)),                                    # 11 a fist up
        dict(rfree=(-3, -8), plume=1),                                                # 12 fist high
        dict(front=(18, 30), kf=1),                                                   # 13 a tapping foot
        dict(py=-4),                                                                  # 14 spear lifted, to thump down
    ]]


def parry(h):
    return [
        (3, P(a=10, lean=1, sink=2, py=2, front=(21, 30), kf=2, fh=7)),
        (4, P(a=-26, lean=3, hip=1, sink=1, back=(8, 31), front=(23, 31), kf=2, plume=2, skirt=-2, fh=6)),
        (6, P(a=-30, lean=3, hip=1, sink=1, back=(8, 31), front=(23, 31), kf=2, plume=0, fh=6)),
        (5, P(a=-10, lean=1, sink=1, py=1, back=(9, 31), front=(21, 31), kf=1)),
    ]


def victory(h):
    # Raise it to the sky, then plant it: the last frame is the original title pose.
    still = dict(back=(14, 31), front=(17, 31), flat=0)
    hang = (-1, 7)
    return [
        (6, dict(still, a=-40, rh=0, fh=6, back=(12, 31), front=(18, 31))),
        (6, dict(still, a=-90, px=0, py=-6, fh=2, rfree=(0, 7), head=(0, -1), shift=5)),
        (22, dict(still, a=-90, px=0, py=-11, fh=1, rfree=(0, 7), head=(0, -1), plume=1, shift=6)),
        (6, dict(still, a=-90, px=0, py=-5, fh=0, rfree=hang, shift=7)),
        (10, dict(still, a=-90, px=0, py=0, fh=-1, rfree=hang, shift=9)),
    ]


# ---- struck on the helmet ----

def dazed(h):
    """Snapped back, then swaying: the spear drags, a hand goes to where the helmet was, and the feet will not stay put."""
    b = dict(fh=5)
    return [
        (4, P(a=-30, lean=-5, hip=0, sink=1, back=(9, 31), front=(20, 28), kf=2, head=(-2, 0), skirt=3, rfree=(-5, 2), **b)),
        (8, P(a=-8, lean=-6, hip=-2, sink=2, py=1, back=(6, 31), front=(17, 30), kf=2, kb=-1, head=(-2, 1), skirt=2, rfree=(-6, 4), **b)),
        (12, P(a=12, lean=2, hip=-2, sink=3, py=4, back=(7, 31), front=(17, 31), kf=3, head=(2, 2), rfree=(3, -3), **b)),
        (13, P(a=15, lean=5, hip=0, sink=4, py=5, back=(8, 31), front=(20, 31), kf=3, kb=1, head=(2, 3), rfree=(4, -1), **b)),
        (13, P(a=8, lean=-1, hip=-2, sink=3, py=3, back=(8, 31), front=(17, 31), kf=2, head=(-1, 1), rfree=(1, -4), **b)),
        (13, P(a=13, lean=4, hip=1, sink=3, py=4, back=(10, 31), front=(20, 31), kf=2, kb=1, head=(2, 2), rfree=(3, -2), **b)),
        (14, P(a=10, lean=1, hip=-1, sink=3, py=3, back=(8, 31), front=(18, 31), kf=2, head=(0, 2), rfree=(1, 6), **b)),
        (13, P(a=4, lean=2, sink=2, py=2, back=(9, 31), front=(20, 31), kf=1, head=(1, 0), fh=8)),
    ]


def stride(h):
    """An ordinary walk. Only for someone with no helmet: everyone else has the 2013 one."""
    out = []
    for i in range(8):
        a = i / 8 * 2 * math.pi
        s, c = math.sin(a), math.cos(a)
        out.append((3, dict(lean=1, sink=int(abs(c) > 0.8), py=int(abs(c) > 0.8), skirt=round(-s),
                            back=(16 - round(5 * c), 31 - round(3 * max(0, -s))), front=(16 + round(5 * c), 31 - round(3 * max(0, s))), kb=1, kf=1)))
    return out


# ---- on one knee ----

KNEE = dict(back=(8, 31), front=(20, 31), kf=1, kb=2, sink=7)
def doff(h):
    """No spear left, so off comes the helmet: both hands to it, up over the ears, across, and then cocked behind the head, one frame
    for every thirty degrees from level to straight up. `hat` is the middle of the helmet and its quarter turns; src/knight.js puts it there."""
    out = [
        (6, P(lean=1, sink=1, back=(9, 31), front=(20, 31), kf=1, head=(0, 1), plume=1, rfree=(1, -3), ffree=(-1, -2), hat=(15, 9, 0))),
        (6, P(lean=-1, sink=1, back=(9, 31), front=(20, 31), kf=1, head=(-1, 0), rfree=(1, -8), ffree=(-1, -8), hat=(15, 4, 0))),
        (8, P(lean=-1, hip=-1, sink=2, back=(8, 31), front=(20, 31), kf=1, head=(1, 0), rfree=(-3, -7), ffree=(3, -1), skirt=1, hat=(8, 5, 1))),
    ]
    for up in (0, 30, 60, 90):
        s, c = math.sin(math.radians(up)), math.cos(math.radians(up))
        hand = (round(-6 + 2 * s), round(-3 - 4 * s))
        lean, sink = round(-2 - 2 * s), 2
        sx = -1 + round(lean)
        out.append((1, P(lean=lean, hip=-1, sink=sink, back=(7, 31), front=(21, 30 if up < 60 else 31), kf=2, kb=-1, skirt=1, head=(0 if up < 60 else -1, 0),
                         rfree=hand, ffree=(round(4 + 3 * c), round(1 - 6 * s)), hat=(12 + sx + hand[0] - 2, 14 + sink + hand[1] - 2, 1))))
    return out


DROP = 5                               # how much lower the spear is held


def low(fn):
    """The same move from one knee: the body does what it did, and the legs stay where they are."""
    def moved(h):
        out = []
        for t, p in fn(h):
            if not p.get("fall"):
                hip = max(-1, min(2, p.get("hip", 0)))
                p = {**p, **KNEE, "hip": hip}
                if "shift" not in p:
                    p["py"] = min(p.get("py", 0), 3) + DROP
            out.append((t, p))
        return out
    return moved


def kneel(h):
    b = dict(KNEE, lean=2, py=DROP + 1, a=2, **HOLD)
    return [(12, {**b}), (7, {**b, "chest": 1, "py": DROP + 2}), (12, {**b, "chest": 1, "py": DROP + 2, "head": (1, 1)}), (7, {**b, "head": (1, 1), "plume": 1})]


def kneel_weak(h):
    """Most of it has run out of them: the head hangs, comes up, and hangs again."""
    b = dict(KNEE, lean=4, py=DROP + 3, a=5, **HOLD)
    return [(26, {**b, "head": (2, 3)}), (14, {**b, "chest": 1, "py": DROP + 4, "head": (2, 3)}), (12, {**b, "head": (1, 1), "lean": 3}), (18, {**b, "chest": 1, "py": DROP + 4, "head": (2, 2)})]


def crawl(h):
    b = dict(KNEE, py=DROP + 1, fh=6, a=2)
    return [(5, dict(b, **k)) for k in [
        dict(lean=2, front=(20, 31), back=(8, 31)),
        dict(lean=3, front=(22, 29), back=(8, 31), kf=2),
        dict(lean=4, front=(23, 31), back=(8, 31), head=(1, 1)),
        dict(lean=5, hip=1, front=(22, 31), back=(9, 31), head=(1, 2), plume=1),
        dict(lean=4, hip=1, front=(21, 31), back=(10, 31), head=(1, 1)),
        dict(lean=3, front=(20, 31), back=(9, 31)),
    ]]


def kneel_fall(h):
    """The leg goes, and the ground comes up."""
    return hurt_low(h)[:2] + [
        (5, P(a=26, lean=5, py=10, head=(2, 2), plume=-3, fh=6, **KNEE)),
        (9, P(a=20, lean=4, py=9, head=(1, 2), plume=1, **KNEE, **HOLD)),
    ]


def kneel_win(h):
    """Cannot get up, but the arm still works."""
    post = dict(KNEE, flat=0, a=-90, px=0, py=0, shift=9, fh=-5)
    return [
        (14, dict(post, lean=2, rfree=(4, 5), head=(1, 1))),
        (10, dict(post, lean=1, rfree=(2, 3))),
        (26, dict(post, rfree=(-3, -8), head=(0, -1), plume=1)),
        (99, dict(post, rfree=(-2, -5), head=(0, -1))),
    ]


def bare_kneel(h):
    b = dict(KNEE, lean=2, rfree=(4, 5), ffree=(3, 6))
    return [(14, {**b}), (14, {**b, "chest": 1, "head": (1, 1)})]


# ---- or sat on the ground, which is the same thing: only the look of it differs ----

SEAT = dict(sink=7, back=(28, 31), front=(25, 31), kb=0, kf=1, ub=1, uf=6, lap=1)   # the bad leg out in front, the other knee up


def sat(fn, already=False):
    """The same move sitting down. `already`: it was drawn for one knee, so the spear is low enough."""
    def moved(h):
        out = []
        for t, p in fn(h):
            if not p.get("fall"):
                p = {**p, **SEAT, "hip": max(-3, min(-1, p.get("hip", 0) - 2))}
                if "shift" not in p:
                    p["py"] = p.get("py", 0) if already else min(p.get("py", 0), 3) + DROP
            out.append((t, p))
        return out
    return moved


def scoot(h):
    """A hand planted behind, a heel dug in, and the seat dragged up to it. The heel and the hand stay where they are on the ground while
    the rest goes past them, 1.6 at a time; then both reach out for the next one."""
    b = dict(SEAT, hip=-2, fh=6, py=DROP + 1, a=2)
    return [(5, {**b, **k}) for k in [
        dict(lean=-2, front=(28, 31), back=(29, 31), uf=4, rfree=(-3, 9), head=(0, 0)),
        dict(lean=-1, front=(26, 31), back=(29, 31), uf=6, rfree=(-5, 9), head=(1, 0), py=DROP, skirt=-1),
        dict(lean=1, front=(25, 31), back=(28, 31), uf=7, rfree=(-7, 8), head=(1, 0), py=DROP, sink=5, skirt=-1, plume=1),   # up off the ground
        dict(lean=2, front=(23, 31), back=(27, 31), uf=8, rfree=(-8, 7), head=(1, 1), py=DROP, sink=5, skirt=-1, plume=2),
        dict(lean=1, front=(25, 29), back=(27, 31), uf=7, rfree=(-3, 6), head=(1, 1), plume=-1),                                      # and down again
        dict(lean=-1, front=(27, 29), back=(28, 31), uf=5, rfree=(-1, 7), head=(0, 0)),
    ]]


def sit_fall(h):
    """The leg goes, and down they sit."""
    b = {**SEAT, "hip": -2}
    return hurt_low(h)[:2] + [
        (5, P(**b, a=-14, lean=-3, py=DROP, head=(-1, 0), plume=-5, fh=7, rfree=(-5, 6))),
        (9, P(**b, a=4, lean=2, py=DROP + 2, head=(1, 1), plume=2, **HOLD)),
    ]


MOVES = dict(idle=idle, winded=winded, bleed=bleed, lame=lame, bleed_walk=bleed_walk, limp=limp, windup=windup, strike=strike,
             recover=recover, recoil=recoil, block=block, parry=parry, stagger=stagger, dodge=dodge, bind=bind, shoved=shoved,
             stumble=stumble, slip=slip, leap=leap, throw=throw, thrown=thrown, bare_idle=bare_idle, bare_run=bare_run,
             bare_dodge=bare_dodge, beg=beg, bare_win=bare_win, pickup=pickup, hurt_mid=hurt_mid, hurt_low=hurt_low, victory=victory, charge=charge, retreat=retreat, watch=watch, headshot=headshot, helmet=helmet,
             die_run=die_run, die_fold=die_fold, die_flung=die_flung, die_kneel=die_kneel, die_sit=die_sit, die_spike=die_spike, die_pole=die_pole, surge=surge, surge_strike=surge_strike,
             kneel=kneel, kneel_weak=kneel_weak, crawl=crawl, kneel_fall=kneel_fall, kneel_win=kneel_win, bare_kneel=bare_kneel,
             dazed=dazed, stride=stride, die_arm=die_arm, loose_arm=loose_arm,
             **{f"low_{fn.__name__}": low(fn) for fn in (windup, strike, recover, recoil, block, parry, stagger, shoved, headshot, die_run, die_spike, die_pole)},
             doff=doff, die_pry=die_pry, pry=pry, die_boot=die_boot, boot=boot, scoot=scoot, sit_fall=sit_fall,
             **{f"sit_{fn.__name__}": sat(fn) for fn in (windup, strike, recover, recoil, block, parry, stagger, shoved, headshot, die_run, die_spike, die_pole)},
             sit_kneel=sat(kneel, True), sit_weak=sat(kneel_weak, True), sit_win=sat(kneel_win, True), sit_bare=sat(bare_kneel), sit_beg=sat(beg))


BARE = ("sit_bare", "sit_beg", "sit_headshot", "sit_die_run", "sit_die_spike", "sit_die_pole", "die_pry", "die_boot", "doff", "die_arm", "loose_arm", "thrown", "beg", "bare_idle", "bare_run", "bare_dodge", "bare_win", "headshot", "helmet", "die_run", "die_fold", "die_flung", "die_sit", "die_spike", "die_pole", "bare_kneel", "low_headshot", "low_die_run", "low_die_spike", "low_die_pole")   # no spear in hand


def topple(cv, deg, low=None, heel=(12, 31)):
    """Turns the drawn knight backwards about the heel, and rests the body on the ground (a limp arm may lie under it).
    Also returns how far down it had to be moved to do that. `low`: the lowest row, if it has been worked out already."""
    s, c = math.sin(math.radians(deg)), math.cos(math.radians(deg))
    out = {}
    for X in range(-OX, W - OX):
        for up in range(-12, 40):
            dx = X - heel[0]
            q = (round(heel[0] + dx * c + up * s), round(heel[1] - (up * c - dx * s)))
            if q in cv:
                out[(X, 31 - up)] = cv[q]
    if low is None:
        low = max(y for (_, y), v in out.items() if v not in "fi")
    return {(x, y - low + 31): v for (x, y), v in out.items() if y <= low}, 31 - low


LIMB = {0: "stff......", 1: "tfffii....", 2: "..fiiiif..", 3: "......iiff"}


def loose(parts, cx, cy, turn):
    """Something that has come off, about its middle."""
    out = {}
    for rows in parts:
        for row, text in rows.items():
            for i, ch in enumerate(text):
                if ch != ".":
                    x, y = i - cx, row - cy
                    for _ in range(turn):
                        x, y = y, -x           # tumbling backwards
                    out[(int(math.floor(16 + x)), int(math.floor(20 + y)))] = ch
    return out


def draw(pose, height, stain=None, head=None):
    pose = dict(pose)
    height = pose.pop("height", height)            # some look the same whatever the height
    if "hat" in pose:
        x, y, turn = pose.pop("hat")
        return render(pose, height, stain, head)[0], dict(x=x - 16, y=y - 32, a=turn)
    if "turn" in pose:
        return loose((HELMET, PLUME), 1.5, 8.5, pose["turn"]), dict(x=0, y=0, a=0)
    if "limb" in pose:
        return loose((LIMB,), 4.5, 1.5, pose["limb"]), dict(x=0, y=0, a=0)
    if pose.get("fall"):
        cv, sp = render(pose, height, stain, head)
        low = 31 - topple(render(pose, height)[0], pose["fall"])[1] if head else None   # lying just as they do in a helmet
        cv, down = topple(cv, pose["fall"], low)
        along, up = pose.get("slide", 0), pose.get("air", 0)
        if pose.get("stuck") is not None:              # the spear goes over with them
            s, c = math.sin(math.radians(pose["fall"])), math.cos(math.radians(pose["fall"]))
            x, y = sp["x"] + 16 - 12, -1 - sp["y"]
            sp = dict(x=round(x * c - y * s + 12 - 16 + along, 2), y=round(-1 - (x * s + y * c) + down - up, 2), a=sp["a"] + pose["fall"])
        return {(x + along, y - up): v for (x, y), v in cv.items()}, sp
    shift = pose.pop("shift", None)
    if shift is None:
        return render(pose, height, stain, head)
    # Upright spear held out in front: move the shaft, and send the hand to it.
    p = {**REST, **pose}
    y = 15 + p["py"]
    pose["ffree"] = (16 + shift - 19, y - p["fh"] - 14 - p["sink"])
    cv, sp = render(pose, height, stain, head)
    sp["x"] = float(shift)
    return cv, sp


def paint(cv, pal, mirror=False):
    im = Image.new("RGBA", (W, H))
    for (x, y), c in cv.items():
        X, Y = x + OX, y + OY
        assert 0 <= X < W and 0 <= Y < H, f"pixel outside the frame: {x},{y}"
        im.putpixel((X, Y), tuple(bytes.fromhex(pal[c])) + (255,))
    return im.transpose(Image.FLIP_LEFT_RIGHT) if mirror else im


class Sheet:
    """Drawings packed tightly: no empty space round them, and never the same one twice. src/sheets.js reads what `layout` says."""

    def __init__(self):
        self.cells, self.views, self.frames = {}, {}, []

    def add(self, cv, key=None):
        """The next frame. `key`: anything else that must be the same for two drawings to be."""
        cv = cv or {(-OX, -OY): None}                     # nothing at all is one empty pixel
        xs, ys = [x for x, _ in cv], [y for _, y in cv]
        left, top = min(xs), min(ys)
        w, h = max(xs) - left + 1, max(ys) - top + 1
        assert left >= -OX and top >= -OY and left + w <= W - OX and top + h <= H - OY, "pixels outside the frame"
        cell = (w, h, tuple(sorted((x - left, y - top, c) for (x, y), c in cv.items() if c)), key and (key[0], key[1] - left, key[2] - top))
        self.cells.setdefault(cell, None)
        view = (cell, left + OX, top + OY)
        self.frames.append(self.views.setdefault(view, len(self.views)))

    def pack(self):
        """Tallest first, in rows, a clear pixel between them so that none ever shows at another's edge."""
        x, y, tall = 1, 1, 0
        for cell in sorted(self.cells, key=lambda c: (-c[1], -c[0])):
            w, h = cell[:2]
            if x + w + 1 > ACROSS:
                x, y, tall = 1, y + tall + 1, 0
            self.cells[cell] = (x, y)
            x, tall = x + w + 1, max(tall, h)
        self.size = (ACROSS, y + tall + 1)
        assert self.size[1] <= TALLEST, "too tall for some phones: make ACROSS bigger"

    def image(self, pal, mirror=False):
        im = Image.new("RGBA", self.size)
        for (w, _, pixels, _), (X, Y) in self.cells.items():
            for x, y, c in pixels:
                im.putpixel((X + (w - 1 - x if mirror else x), Y + y), tuple(bytes.fromhex(pal[c])) + (255,))
        return im

    def layout(self):
        return dict(views=[[*self.cells[cell], cell[0], cell[1], left, top] for cell, left, top in self.views], frames=self.frames)


def main():
    frames, moves, spears = [], {}, []
    for name, fn in MOVES.items():
        moves[name] = dict(start=len(frames), ticks=[t for t, _ in fn(1)])
        for h in range(3):
            for _, pose in fn(h):
                frames.append((pose, h))
    knight, bare, stains = Sheet(), Sheet(), Sheet()
    sets = {}                          # every different way a head is held, in all the styles
    for pose, h in frames:
        cv, spear = draw(pose, h)
        spears.append([spear["x"], spear["y"], spear["a"]])
        knight.add(cv)
        # Nobody's head at all, and then all the heads by themselves: put together, and dyed, in src/heads.js.
        heads = [{q: c for q, c in draw(pose, h, head=style)[0].items() if c in MARKS} for style in HEADS]
        body = draw(pose, h, head="none")[0]
        if any(heads):
            x0, y0 = [min(q[k] for cv in heads for q in cv) for k in (0, 1)]
            assert all(x - x0 < TILE and y - y0 < TILE for cv in heads for x, y in cv), "a head too big for its tile"
            held = tuple(tuple(sorted((x - x0, y - y0, c) for (x, y), c in cv.items())) for cv in heads)
            # The room it needs is part of the drawing.
            bare.add({**{q: None for cv in heads for q in cv}, **body}, (sets.setdefault(held, len(sets)), x0, y0))
        else:
            bare.add(body)
    # Every stage of every wound, one after another in the order of STAIN.
    for kind in STAIN:
        for stage in range(3):
            for pose, h in frames:
                stains.add({q: c for q, c in draw(pose, h, (kind, stage))[0].items() if c in "st"})
    for sheet in (knight, bare, stains):
        sheet.pack()
    tiles = Image.new("RGBA", (TILE * HEADS_ACROSS, TILE * -(-len(sets) * len(HEADS) // HEADS_ACROSS)))
    for held, n in sets.items():
        for i, pixels in enumerate(held):
            k = n * len(HEADS) + i
            for x, y, c in pixels:
                tiles.putpixel((k % HEADS_ACROSS * TILE + x, k // HEADS_ACROSS * TILE + y), tuple(bytes.fromhex(MARKS[c])) + (255,))
    # For each drawing with a head: where it goes on the sheet, and which way of holding it.
    places = [[X + cell[3][1], Y + cell[3][2], cell[3][0]] for cell, (X, Y) in bare.cells.items() if cell[3]]
    pictures = dict(red_moves=knight.image(RED), blue_moves=knight.image(BLUE, True), red_moves_bare=bare.image(RED), stains=stains.image(RED), heads=tiles)
    for name, im in pictures.items():
        im.save(OUT / f"{name}.png", optimize=True)
    (OUT / "moves.json").write_text(json.dumps(dict(
        width=W, height=H, moves=moves, spears=spears, sheets=dict(moves=knight.layout(), bare=bare.layout(), stains=stains.layout()),
        heads=dict(styles=list(HEADS), size=TILE, across=HEADS_ACROSS, at=places)), separators=(",", ":")))
    size = {name: im.size for name, im in pictures.items()}
    print(len(frames), "frames", size)
    if "--review" in sys.argv:
        path, height = sys.argv[sys.argv.index("--review") + 1:][:2]
        review(path, int(height))


def review(path, height=1):
    head = sys.argv[sys.argv.index("--head") + 1] if "--head" in sys.argv else None
    spear = Image.open(OUT / "spear.png").convert("RGBA")
    Z = 3
    names = list(MOVES) if "--only" not in sys.argv else sys.argv[sys.argv.index("--only") + 1].split(",")
    cw, ch = 84, 62
    img = Image.new("RGB", (cw * 8 * Z * -(-len(names) // 10), ch * 10 * Z), "#44283f")
    d = ImageDraw.Draw(img)
    for n, name in enumerate(names):
        ox, oy = (n // 10) * cw * 8 * Z, (n % 10) * ch * Z
        for i, (t, pose) in enumerate(MOVES[name](height)):
            cv, sp = draw(pose, height, head=head)
            cell = Image.new("RGBA", (cw, ch))
            cell.paste(paint(cv, {**RED, **MARKS}), (0, ch - H - 2))
            if "hat" in pose and i:
                hx, hy, turn = pose["hat"]
                hat = {(x + hx - 16, y + hy - 20): c for (x, y), c in loose((HELMET, PLUME), 1.5, 8.5, turn).items()}
                cell.alpha_composite(paint(hat, RED), (0, ch - H - 2))
            if name in BARE:
                img.paste(Image.alpha_composite(Image.new("RGBA", cell.size, "#44283f"), cell).resize((cw * Z, ch * Z), 0).convert("RGB"), (ox + i * cw * Z, oy))
                continue
            piv = (OX + 16 + sp["x"], ch - 2 + sp["y"])
            layer = Image.new("RGBA", (140, 140))
            layer.paste(spear, (70 - 16, 69))
            layer = layer.rotate(-sp["a"], center=(70.5, 70.5))
            cell.alpha_composite(layer.crop((int(70 - piv[0]), int(70 - piv[1]), int(70 - piv[0]) + cw, int(70 - piv[1]) + ch)))
            big = cell.resize((cw * Z, ch * Z), Image.NEAREST)
            img.paste(big, (ox + i * cw * Z, oy), big)
            d.line([(ox + i * cw * Z, oy + (ch - 2) * Z), (ox + (i + 1) * cw * Z, oy + (ch - 2) * Z)], fill="#7bbf7b")
        d.text((ox + 4, oy + 2), name, fill="white")
    img.save(path)


main()
