"""Normalize the original paintings or render the registered underground bestiary sheets."""
import argparse
import json
import runpy
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'art-source/ashen-labyrinth/battle-bestiary'
CREATURES = [
    ('orthros-hound', '双首冥犬'), ('gilded-hind', '金角穴鹿'), ('flint-boar', '燧牙山猪'),
    ('well-scorpion', '冥井巨蝎'), ('bag-of-winds', '风神皮囊'), ('spindle-weaver', '梭腹织蛛'),
    ('bellwing-bat', '钟翼洞蝠'), ('vault-tortoise', '穹壳岩龟'), ('bronze-tripod', '炉心三足鼎'),
    ('ember-newt', '余烬火蜥'),
]


def master(folder):
    with Image.open(folder / 'painting.png') as source:
        image = source.convert('RGBA')
    bounds = image.getchannel('A').point(lambda alpha: 255 if alpha >= 8 else 0).getbbox()
    image = image.crop(bounds)
    scale = 500 / max(image.size)
    image = image.resize(tuple(round(n * scale) for n in image.size), Image.Resampling.LANCZOS)
    padded = Image.new('RGBA', (image.width + 12, image.height + 12))
    padded.paste(image, (6, 6))
    padded.save(folder / 'master.png')


def sheets():
    previous = runpy.run_path(str(ROOT / 'tools/spine/mythic-bestiary-sheets.py'))
    picture = Image.new('RGB', (1520, 720), '#38343e')
    ink = ImageDraw.Draw(picture)
    title = previous['font'](28)
    for i, (name, label) in enumerate(CREATURES):
        folder = ART / name
        previous['parts_sheet'](folder, label)
        registry = json.loads((folder / 'parts-register.json').read_text('utf-8'))
        assert registry['setupAudit']['differentPixels'] == 0
        image = Image.open(folder / 'setup.png').convert('RGBA')
        image = image.crop(image.getchannel('A').getbbox())
        image.thumbnail((263, 265), Image.Resampling.LANCZOS)
        col, row = i % 5, i // 5
        center, top = 152 + col * 304, 20 + row * 357
        picture.paste(image, (center-image.width//2, top+264-image.height), image)
        ink.text((center, top+284), label, font=title, fill='#eadcc7', anchor='mt')
    ink.line((35, 356, 1485, 356), fill='#645864')
    (ROOT / 'output' / ART.relative_to(ROOT) / 'preview').mkdir(parents=True, exist_ok=True)
    picture.save((ROOT / 'output' / ART.relative_to(ROOT) / 'preview') / 'underground-bestiary.jpg', quality=93, subsampling=0)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--masters', action='store_true', help='rebuild padded masters from the original paintings')
    args = parser.parse_args()
    if args.masters:
        for identifier, _ in CREATURES:
            master(ART / identifier)
    else:
        sheets()
