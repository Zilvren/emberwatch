"""Export the opaque room paintings for Pink. Run explicitly after changing a source PNG."""
import json
import shutil
import uuid
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'art-source/ashen-labyrinth/battle-bestiary/backgrounds/rooms'
DEST = ROOT / 'assets/resources/art/battle-rooms'


def export_room(source, image_import_version):
    target = DEST / (source.stem + '.jpg')
    with Image.open(source) as painting:
        if 'A' in painting.getbands() and painting.getchannel('A').getextrema()[0] != 255:
            raise ValueError(f'{source.name} must cover the entire frame')
        painting.convert('RGB').save(target, quality=92, subsampling=0, optimize=True)

    # Select the SpriteFrame importer on first creation. Pink fills in its texture and frame subassets.
    meta = Path(str(target) + '.meta')
    if not meta.exists():
        meta.write_text(json.dumps({
            'ver': image_import_version, 'importer': 'image', 'imported': False,
            'uuid': str(uuid.uuid4()), 'files': [], 'subMetas': {},
            'userData': {'type': 'sprite-frame', 'hasAlpha': False, 'fixAlphaTransparencyArtifacts': False},
        }, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    DEST.mkdir(parents=True, exist_ok=True)
    original = ROOT / 'assets/ashen-labyrinth/sunken-lamp-court.png.meta'
    version = json.loads(original.read_text(encoding='utf-8'))['ver']
    paintings = {source.stem: source for source in SOURCE.glob('*.png')}
    paintings.update({source.stem: source for source in (SOURCE.parent / 'underground').glob('*.png')})
    paintings['sunken-lamp-court'] = SOURCE.parent / 'sunken-lamp-court.png'
    for source in paintings.values():
        export_room(source, version)

    # The default is serialized so the first frame of a cold battle is already underground.
    passage = json.loads((DEST / 'buried-passage.jpg.meta').read_text('utf-8'))['uuid'] + '@f9941'
    prefab = ROOT / 'assets/prefabs/screens/BattleScreen.prefab'
    graph = json.loads(prefab.read_text('utf-8'))
    backdrop = next(component['labyrinthBackdrop'] for component in graph if 'labyrinthCourt' in component)
    if backdrop['__uuid__'] != passage:
        backdrop['__uuid__'] = passage
        prefab.write_text(json.dumps(graph, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    chart = ROOT / 'art-source/ashen-labyrinth/route-map/underground-survey.png'
    with Image.open(chart) as survey:
        if survey.size != (768, 2048):
            raise ValueError('The route survey must match the native parchment registration')
    shutil.copyfile(chart, ROOT / 'assets/ashen-labyrinth/interface/route-parchment.png')
