// Explicit art export. The original 1440 × 900 interactive painting remains a separate sprite.
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const version = require('../.pink/settings.json')['cocos.engine.version'];
const sdk = path.join(process.env.APPDATA, 'cocos-default', 'cocos-' + version);
const sharp = require(require.resolve('sharp', { paths: [root, sdk] }));
const source = path.join(root, 'art-source/ashen-labyrinth/interface');
const dest = path.join(root, 'assets/ashen-labyrinth/interface');

// Registered crops from the two outpaintings, exported at half the camp's native scale.
const margins = [
    { side: 'sky', source: 'surround', crop: [0, 0, 862, 609], size: [720, 676] },
    { side: 'court', source: 'surround', crop: [0, 1142, 862, 683], size: [720, 676] },
    { side: 'west', source: 'wings', crop: [73, 0, 441, 705], size: [281, 450] },
    { side: 'east', source: 'wings', crop: [1638, 0, 530, 705], size: [339, 450] },
];

async function exportMargin(margin, original) {
    const [left, top, width, height] = margin.crop;
    const [w, h] = margin.size;
    const pixels = await sharp(path.join(source, 'gate-camp-' + margin.source + '.png'))
        .extract({ left, top, width, height }).resize(w, h, { fit: 'fill' }).removeAlpha().raw().toBuffer();
    const horizontal = margin.side === 'sky' || margin.side === 'court';
    const reverse = margin.side === 'sky' || margin.side === 'west';
    const stripIndex = (along, distance) => {
        const across = reverse ? (horizontal ? h : w) - 1 - distance : distance;
        return 3 * (horizontal ? across * w + along : along * w + across);
    };
    for (let along = 0; along < (horizontal ? w : h); along++) {
        const edgePixel = horizontal ? (reverse ? 0 : 449 * 720) + along : along * 720 + (reverse ? 0 : 719);
        const join = stripIndex(along, 1);
        // A one-pixel underlap meets the original. Fade the local colour difference into the new brushwork.
        for (let channel = 0; channel < 3; channel++) {
            const difference = original[edgePixel * 3 + channel] - pixels[join + channel];
            for (let depth = 0; depth < 18; depth++) {
                const index = stripIndex(along, depth) + channel;
                const weight = Math.pow(1 - Math.max(0, depth - 1) / 17, 2);
                pixels[index] = Math.max(0, Math.min(255, Math.round(pixels[index] + difference * weight)));
            }
        }
    }
    await sharp(pixels, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 92, mozjpeg: true })
        .toFile(path.join(dest, 'gate-camp-' + margin.side + '.jpg'));
}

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

async function main() {
    await exportSkillInk();
    if (process.argv.includes('--ink-only')) return;
    const original = await sharp(path.join(dest, 'gate-camp.jpg')).resize(720, 450).removeAlpha().raw().toBuffer();
    for (const margin of margins) await exportMargin(margin, original);
    for (const [name, width, height] of [['skill-labyrinth-portrait', 810, 1080], ['skill-labyrinth-panorama', 1800, 600]]) {
        await sharp(path.join(source, name + '.png')).resize(width, height, { fit: 'cover' })
            .jpeg({ quality: 93, mozjpeg: true }).toFile(path.join(dest, name + '.jpg'));
    }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
