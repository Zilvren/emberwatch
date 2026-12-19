// Explicit export for the skill-tree ink atlas. Camp plates are authored directly as sprites.
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const version = require('../.pink/settings.json')['cocos.engine.version'];
const sdk = path.join(process.env.APPDATA, 'cocos-default', 'cocos-' + version);
const sharp = require(require.resolve('sharp', { paths: [root, sdk] }));
const source = path.join(root, 'art-source/ashen-labyrinth/interface');
const dest = path.join(root, 'assets/ashen-labyrinth/interface');

async function exportSkillInk() {
    const sheet = path.join(source, 'skill-objects.png');
    const { data, info } = await sharp(sheet).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const pigment = Buffer.from(data);
    for (let i = 0; i < pigment.length; i += 4) {
        // Ivory brushwork keeps its coverage. The soot wash lets the actual desk grain show through.
        const light = Math.max(0, Math.min(1, (data[i + 1] - 42) / 131));
        const coverage = .38 + .62 * light * light * (3 - 2 * light);
        pigment[i + 3] = Math.round(data[i + 3] * coverage);
    }
    const tiles = [];
    for (let slot = 0; slot < 3; slot++) {
        const left = Math.round(slot * info.width / 3), right = Math.round((slot + 1) * info.width / 3);
        const input = await sharp(pigment, { raw: { width: info.width, height: info.height, channels: 4 } })
            .extract({ left, top: 0, width: right - left, height: info.height })
            .resize(252, 252, { fit: 'contain', background: { r:0, g:0, b:0, alpha:0 } }).png().toBuffer();
        tiles.push({ input, left: slot * 256 + 2, top: 2 });
    }
    const width = 322, height = 35;
    const strip = await sharp(sheet).extract({ left:194, top:537, width, height }).ensureAlpha().raw().toBuffer();
    for (let i = 0; i < strip.length; i += 4) {
        const x = (i / 4) % width;
        const ink = Math.min(1, Math.max(0, (strip[i + 1] - 39) / 153));
        strip[i + 3] = Math.round(255 * ink * Math.min(1, (x + 1) / 5, (width - x) / 7));
        strip[i] = 226; strip[i + 1] = 209; strip[i + 2] = 184;
    }
    const brush = await sharp(strip, { raw: { width, height, channels:4 } }).png().toBuffer();
    tiles.push({ input:brush, left:2, top:262 });
    await sharp({ create:{ width:768, height:304, channels:4, background:{ r:0, g:0, b:0, alpha:0 } } })
        .composite(tiles).png().toFile(path.join(dest, 'skill-objects.png'));
}

exportSkillInk().catch(error => { console.error(error); process.exitCode = 1; });
