"""Register the painted card stock against the current Pink/Cocos frames."""

import json
from pathlib import Path
import plistlib

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps


PROJECT = Path(__file__).resolve().parents[1]
INTERFACE = PROJECT / "assets/ashen-labyrinth/interface"
SOURCES = PROJECT / "art-source/ashen-labyrinth/combat-ui"
GRADES = ("neutral", "common", "rare", "epic", "legendary")
TILE_WIDTH, TILE_HEIGHT = 384, 600
TILE = (TILE_WIDTH, TILE_HEIGHT)


def paint_stock(image):
    paper = ImageOps.fit(image.convert("L"), TILE, Image.Resampling.LANCZOS)
    paper = ImageOps.autocontrast(paper, cutoff=2).point(lambda value: 161 + round(value * .20))
    # Broad elliptical relief leaves quiet shadows along the edges of the stock.
    light = Image.new("L", TILE)
    light.putdata([
        round(56 * max(0, 1 - ((x / TILE_WIDTH - .49) / .58) ** 2
                           - ((y / TILE_HEIGHT - .52) / .62) ** 2) ** 1.25)
        for y in range(TILE_HEIGHT) for x in range(TILE_WIDTH)
    ])
    return ImageChops.add(paper, light).point(lambda value: min(value, 242))


def masks(atlas):
    neutral = Image.new("L", (512, 800))
    ImageDraw.Draw(neutral).polygon(
        [(48, 88), (464, 88), (480, 104), (480, 752),
         (464, 768), (48, 768), (32, 752), (32, 104)], fill=255
    )
    shapes = [neutral]
    alpha = atlas.getchannel("A")
    for column in range(4):
        shapes.append(alpha.crop((column * 512, 800, (column + 1) * 512, 1600)))
    return [mask.resize(TILE, Image.Resampling.LANCZOS) for mask in shapes]


def paint_press(paper):
    """Trace the stepped passages of the camp maze on the upper card stock."""
    outer = [(23, 222), (23, 176), (31, 176), (31, 134), (43, 134), (43, 109),
             (62, 109), (62, 91), (81, 91), (81, 76), (100, 76), (100, 65)]
    inner = [(31, 231), (48, 231), (48, 209), (67, 209), (67, 188), (49, 188),
             (49, 157), (64, 157), (64, 132), (81, 132), (81, 110), (103, 110), (103, 97)]
    lintel = [(71, 57), (91, 57), (91, 65), (113, 65), (113, 56), (143, 56),
              (143, 65), (165, 65), (165, 57), (185, 57)]
    paths = [outer, inner, lintel, [(256 - x, y) for x, y in outer],
             [(256 - x, y) for x, y in inner]]
    # Work at three raster pixels per design unit, then filter the linen-worn edges.
    scale = TILE_WIDTH * 2 / 256
    wear = paper.point(lambda value: min(255, round(202 + (value - 175) * .54)))

    def impression(dx, dy, width, opacity):
        layer = Image.new("L", (TILE_WIDTH * 2, TILE_HEIGHT * 2))
        pen = ImageDraw.Draw(layer)
        for path in paths:
            coords = [(round((x + dx) * scale), round((y + dy) * scale)) for x, y in path]
            pen.line(coords, fill=opacity, width=round(width * scale), joint="curve")
        return ImageChops.multiply(layer.resize(TILE, Image.Resampling.LANCZOS), wear)

    shade = Image.new("RGBA", TILE, (31, 23, 29))
    shade.putalpha(impression(-.45, -.5, 2.3, 91))
    bevel = Image.new("RGBA", TILE, (217, 191, 164))
    bevel.putalpha(impression(.65, .72, 1.35, 76))
    return Image.alpha_composite(shade, bevel)


def paint_vellum(image, grain, reading_pigment):
    """Register both strengths of the same painted surface to a stock tile."""
    paint = ImageOps.fit(image.convert("RGB"), TILE, Image.Resampling.LANCZOS)
    paint = paint.point(lambda value: round(28 + value * .88))
    pale = ImageOps.colorize(grain, "#776c64", reading_pigment)
    reading = Image.blend(pale, paint, .15)
    sheet = Image.new("RGB", (TILE_WIDTH * 2, TILE_HEIGHT))
    sheet.paste(paint, (0, 0))
    sheet.paste(reading, (TILE_WIDTH, 0))
    return sheet


with Image.open(SOURCES / "card-stock-source.png") as source:
    paper = paint_stock(source)
with Image.open(INTERFACE / "card-rarity.png") as frames:
    assert frames.size == (2048, 1600)
    alpha_masks = masks(frames)

atlas = Image.new("RGBA", (TILE_WIDTH * len(GRADES), TILE_HEIGHT))
sprites = {}
for column, (grade, alpha) in enumerate(zip(GRADES, alpha_masks, strict=True)):
    recess = ImageChops.subtract(alpha, alpha.filter(ImageFilter.MinFilter(11)).filter(ImageFilter.GaussianBlur(1.5)))
    recessed_paper = ImageChops.subtract(paper, recess.point(lambda value: round(value * .145)))
    visible = Image.composite(recessed_paper, Image.new("L", TILE), alpha.point(lambda value: 255 if value else 0))
    tile = visible.convert("RGBA")
    tile.putalpha(alpha)
    start = column * TILE_WIDTH
    atlas.paste(tile, (start, 0))
    sprites[grade] = {
        "frame": f"{{{{{start},0}},{{{TILE_WIDTH},{TILE_HEIGHT}}}}}",
        "offset": "{0,0}",
        "rotated": False,
        "sourceSize": f"{{{TILE_WIDTH},{TILE_HEIGHT}}}",
    }

atlas.save(INTERFACE / "card-stock.png", optimize=True)
paint_press(paper).save(INTERFACE / "card-press.png", optimize=True)
theme = json.loads((PROJECT / "assets/config/presentation/theme.json").read_text(encoding="utf-8"))
with Image.open(SOURCES / "card-vellum-source.png") as source:
    paint_vellum(source, paper, theme["card"]["rules"]["paper"]).save(INTERFACE / "card-vellum.png", optimize=True)
metadata = {
    "frames": sprites,
    "metadata": {
        "format": 2,
        "textureFileName": "card-stock.png",
        "size": f"{{{atlas.width},{atlas.height}}}",
    },
}
(INTERFACE / "card-stock.plist").write_bytes(plistlib.dumps(metadata, sort_keys=False))
