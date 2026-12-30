"""Builds v2/public/assets from the original 2013 art and audio.
Usage (from anywhere): python3 v2/scripts/make_assets.py   (needs Pillow + ffmpeg)"""
import shutil, subprocess
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "v2/public/assets"
(OUT / "voices").mkdir(parents=True, exist_ok=True)

for src, dst in [("media/redknight/red.png", "red.png"), ("media/blueknight/blue.png", "blue.png"),
                 ("media/weapon/spear.png", "spear.png"), ("media/ground_tile.png", "ground.png"),
                 ("media/battlefight.mp3", "battle.mp3"), ("media/battlefight.ogg", "battle.ogg"),
                 ("media/crappydeathsong.mp3", "death.mp3"), ("media/crappydeathsong.ogg", "death.ogg"),
                 ("media/Hit1.ogg", "hit.ogg"), ("media/die.ogg", "voices/WL_DEATH_1.ogg")]:
    shutil.copyfile(ROOT / src, OUT / dst)
# The 2013 files carry a colour profile, which browsers apply: the knights would change shade between
# these frames and the ones from draw_knights.py. Drop it; the pixels stay as drawn.
for n in ("red", "blue"):
    img = Image.open(OUT / f"{n}.png")
    img.info.clear()
    img.save(OUT / f"{n}.png")
for n in ("hit", "voices/WL_DEATH_1"):  # mp3 fallback for browsers without ogg
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", OUT / f"{n}.ogg", OUT / f"{n}.mp3"], check=True)

# Impact.js fonts mark glyph widths with a line under each glyph; Phaser wants an XML file.
font = Image.open(ROOT / "media/04b03.font.png").convert("RGBA")
w, h = font.size
glyphs, start = [], None
for x in range(w + 1):
    on = x < w and font.getpixel((x, h - 1))[3] > 127
    if on and start is None: start = x
    if not on and start is not None:
        glyphs.append((start, x - start)); start = None
font.crop((0, 0, w, h - 1)).save(OUT / "font.png")
chars = "\n".join(f'    <char id="{32+i}" x="{x}" y="0" width="{cw}" height="{h-1}" xoffset="0" yoffset="0" xadvance="{cw+1}" page="0" chnl="15"/>'
                  for i, (x, cw) in enumerate(glyphs))
(OUT / "font.xml").write_text(f'''<?xml version="1.0"?>
<font>
  <info face="04b03" size="8"/>
  <common lineHeight="{h+1}" base="{h-1}" scaleW="{w}" scaleH="{h-1}" pages="1" packed="0"/>
  <pages><page id="0" file="font.png"/></pages>
  <chars count="{len(glyphs)}">
{chars}
  </chars>
</font>
''')
print(len(glyphs), "glyphs")
