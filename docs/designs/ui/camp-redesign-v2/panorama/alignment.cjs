// Local edge alignment of the six landscape studies, not runtime hit regions.
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('playwright-core/lib/utilsBundle');

// Centre and half-size of each local sample in the A1 day painting.
const regions = {
    balance: [170,456,86,78], obelisk: [380,369,55,143], journal: [539,701,85,46],
    chest: [655,597,62,52], gateway: [1379,103,64,44], threshold: [1396,439,97,65],
};

function edges(filename) {
    const {width, height, data} = PNG.sync.read(fs.readFileSync(filename));
    const gray = new Float32Array(width * height);
    for (let i = 0; i < gray.length; i++) {
        gray[i] = .2126 * data[4*i] + .7152 * data[4*i+1] + .0722 * data[4*i+2];
    }
    const strength = new Float32Array(gray.length);
    for (let i = 2*width; i < gray.length - 2*width; i++) {
        strength[i] = Math.hypot(gray[i+2] - gray[i-2], gray[i+2*width] - gray[i-2*width]);
    }
    return {width, height, strength};
}

function bestOffset(master, other, [cx,cy,rx,ry]) {
    let best = -1, offsetPx;
    for (let dy = -10; dy <= 10; dy++) {
        for (let dx = -10; dx <= 10; dx++) {
            let aa = 0, ab = 0, bb = 0;
            for (let y = cy-ry; y < cy+ry; y += 2) {
                for (let x = cx-rx; x < cx+rx; x += 2) {
                    const a = master.strength[y * master.width + x];
                    const b = other.strength[(y+dy) * other.width + x+dx];
                    aa += a*a;
                    ab += a*b;
                    bb += b*b;
                }
            }
            const score = ab / Math.sqrt(aa*bb);
            if (score > best) { best = score; offsetPx = [dx,dy]; }
        }
    }
    return {offsetPx, gradientCosine: Number(best.toFixed(3))};
}

module.exports = function measure(files) {
    const master = edges(files[0]);
    const images = files.map(file => {
        const sample = file === files[0] ? master : edges(file);
        const anchors = Object.fromEntries(Object.entries(regions).map(([key, region]) =>
            [key, bestOffset(master, sample, region)]));
        return {file: path.basename(file), width: sample.width, height: sample.height, anchors};
    });
    const note = 'Local edge alignment in raw PNG pixels relative to A1 day, searching ±10 px. Not hit testing.';
    fs.writeFileSync(path.join(__dirname, 'alignment.json'), JSON.stringify({note, regions, images}, null, 2) + '\n');
};
