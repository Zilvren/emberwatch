// Explicit art preparation. Pink imports the finished sprites and their .meta files separately.
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const settings = require('../.pink/settings.json');
const sharp = require(path.join(process.env.APPDATA, 'cocos-default',
    'cocos-' + settings['cocos.engine.version'], 'node_modules/sharp'));
const source = path.join(root, 'art-source/ashen-labyrinth/interface');
const target = path.join(root, 'assets/ashen-labyrinth/interface');
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };

async function prepare() {
    await fs.mkdir(target, { recursive: true });
    await sharp(path.join(source, 'trail-court.png')).jpeg({ quality: 93, chromaSubsampling: '4:4:4' })
        .toFile(path.join(target, 'trail-court.jpg'));
    const sheet = path.join(source, 'trail-waymarks.png');
    // Source-pixel rectangles keep the asymmetric flames and horns optically centered.
    for (const [name, left, top, width, height] of [
        ['blades', 37, 25, 564, 568], ['lens', 630, 37, 591, 568],
        ['fire', 81, 622, 446, 621], ['guardian', 621, 624, 611, 606],
    ]) {
        await sharp(sheet).extract({ left, top, width, height })
            .resize(240, 240, { fit: 'contain', background: transparent })
            .png().toFile(path.join(target, 'trail-' + name + '.png'));
    }
}
prepare().catch(error => { console.error(error); process.exitCode = 1; });
