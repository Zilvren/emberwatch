// Explicit art preparation. Pink imports the finished sprites and their .meta files separately.
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const settings = require('../.pink/settings.json');
const sharp = require(path.join(process.env.APPDATA, 'cocos-default',
    'cocos-' + settings['cocos.engine.version'], 'node_modules/sharp'));
const art = path.join(root, 'art-source/ashen-labyrinth');
const source = path.join(art, 'interface');
const target = path.join(root, 'assets/ashen-labyrinth/interface');
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };

async function prepare() {
    await fs.mkdir(target, { recursive: true });
    await sharp(path.join(source, 'trail-court.png')).jpeg({ quality: 93, chromaSubsampling: '4:4:4' })
        .toFile(path.join(target, 'trail-court.jpg'));
    const sheet = path.join(source, 'trail-waymarks.png');
    // Each silhouette keeps its full painted edge and a small transparent margin.
    for (const [name, file, left, top, width, height] of [
        ['blades', path.join(art, 'combat-ui/intent-attack.png'), 160, 153, 930, 952],
        ['lens', sheet, 140, 121, 605, 654],
        ['fire', sheet, 1068, 109, 525, 655],
        ['guardian', path.join(art, 'battle-bestiary/veil-idol/parts/mask.png'), 11, 8, 111, 131],
    ]) {
        await sharp(file).extract({ left, top, width, height })
            .resize(240, 240, { fit: 'contain', background: transparent })
            .png().toFile(path.join(target, 'trail-' + name + '.png'));
    }
}
prepare().catch(error => { console.error(error); process.exitCode = 1; });
