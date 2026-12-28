"""Makes the game's lettering into a web font, for the parts of the game that are page elements and not drawn by Phaser: the online menu, the box you type in, the buttons
on a phone. Reads public/assets/font.png and font.xml, and writes src/pixelfont.js, with the font inside it.

    python3 scripts/make_webfont.py      (needs Pillow, fonttools and brotli)

Each pixel of a letter is a square, so the letters are only sharp at 8, 16, 24... pixels."""
import base64, io, pathlib, re
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent.parent
P = 100            # font units to a pixel
FOOT = 5           # rows of the picture that are above the line letters stand on
MORE = {           # some the picture has not got
    "\u00b7": ["", "", "#"], "\u25c4": ["...#", ".###", "####", ".###", "...#"], "\u25ba": ["#...", "###.", "####", "###.", "#..."],
    "\u2019": ["#", "#"],
}


def outline(dots):
    """The edges of the shape these pixels make, as closed loops, with the inside on the right."""
    edges = {}
    for x, y in dots:
        for (ax, ay), (bx, by), beside in (((x, y + 1), (x + 1, y + 1), (x, y + 1)), ((x + 1, y + 1), (x + 1, y), (x + 1, y)), ((x + 1, y), (x, y), (x, y - 1)), ((x, y), (x, y + 1), (x - 1, y))):
            if beside not in dots:
                edges.setdefault((ax, ay), []).append((bx, by))
    loops = []
    while edges:
        start = next(iter(edges))
        loop, at, way = [start], start, None
        while True:
            to = edges[at]
            # Where two pixels only touch at a corner, turn right, so that they stay apart.
            pick = to[0] if len(to) == 1 or way is None else min(to, key=lambda n: way[0] * (n[1] - at[1]) - way[1] * (n[0] - at[0]))
            to.remove(pick)
            if not to:
                del edges[at]
            way, at = (pick[0] - at[0], pick[1] - at[1]), pick
            if at == start:
                break
            loop.append(at)
        loops.append([p for i, p in enumerate(loop) if not ((loop[i - 1][0] == p[0] == loop[(i + 1) % len(loop)][0]) or (loop[i - 1][1] == p[1] == loop[(i + 1) % len(loop)][1]))])
    return loops


def glyph(dots):
    pen = TTGlyphPen(None)
    for loop in outline(dots):
        pen.moveTo((loop[0][0] * P, loop[0][1] * P))
        for x, y in loop[1:]:
            pen.lineTo((x * P, y * P))
        pen.closePath()
    return pen.glyph()


def main():
    sheet = Image.open(HERE / "public/assets/font.png").convert("RGBA")
    letters = {}
    for tag in re.findall(r"<char [^>]+>", (HERE / "public/assets/font.xml").read_text()):
        n = {k: int(v) for k, v in re.findall(r'(\w+)="(-?\d+)"', tag)}
        dots = {(x + n["xoffset"], FOOT - 1 - y - n["yoffset"]) for y in range(n["height"]) for x in range(n["width"]) if sheet.getpixel((n["x"] + x, n["y"] + y))[3] > 127}
        letters[chr(n["id"])] = (dots, n["xadvance"])
    for ch, rows in MORE.items():
        dots = {(x, FOOT - 1 - y) for y, row in enumerate(rows) for x, c in enumerate(row) if c == "#"}
        letters.setdefault(ch, (dots, max(x for x, _ in dots) + 2))
    names = {ch: f"u{ord(ch):04X}" for ch in letters}
    fb = FontBuilder(8 * P, isTTF=True)
    fb.setupGlyphOrder([".notdef", *names.values()])
    fb.setupCharacterMap({ord(ch): name for ch, name in names.items()})
    fb.setupGlyf({".notdef": glyph(set()), **{names[ch]: glyph(d) for ch, (d, _) in letters.items()}})
    fb.setupHorizontalMetrics({".notdef": (4 * P, 0), **{names[ch]: (w * P, min((x for x, _ in d), default=0) * P) for ch, (d, w) in letters.items()}})
    fb.setupHorizontalHeader(ascent=(FOOT + 1) * P, descent=-(7 - FOOT) * P)  # so that capitals sit in the middle of a button
    fb.setupNameTable(dict(familyName="Heart of Honor", styleName="Regular"))
    fb.setupOS2(sTypoAscender=(FOOT + 1) * P, sTypoDescender=-(7 - FOOT) * P, sTypoLineGap=0, usWinAscent=(FOOT + 1) * P, usWinDescent=(8 - FOOT) * P)
    fb.setupPost()
    fb.font.flavor = "woff2"
    out = io.BytesIO()
    fb.save(out)
    (HERE / "src/pixelfont.js").write_text(f"// The game's lettering as a web font. Made by scripts/make_webfont.py.\nexport default 'data:font/woff2;base64,{base64.b64encode(out.getvalue()).decode()}';\n")
    print(len(letters), "letters,", len(out.getvalue()), "bytes")


main()
