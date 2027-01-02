// Authoring only. Split the painted flowers into rigid, pivoted sprites. The
// upper part of the same sheet covers their old positions with local leaf colour.
const { PNG } = require('./spine/bestiary-assets.cjs');

const top = 488;
const pad = 4;

function heads({ width, height, data }) {
    const marked = new Uint8Array(width * height);
    const groups = new Map();
    for (let i = width * top; i < marked.length; i++) {
        const r = data[4 * i], g = data[4 * i + 1], b = data[4 * i + 2];
        // Blue petals are darker than the white and pink ones, but have a
        // distinct blue edge compared with the surrounding turquoise leaves.
        if ((r >= 137 && (r >= g - 24 || b > g - 9)) || (r > 64 && b > 179 && b - g > 18)) marked[i] = 1;
    }
    for (let i = width * top; i < marked.length; i++) {
        if (!marked[i]) continue;
        const pixels = [i];
        marked[i] = 0;
        let l = width, r = 0, t = height, b = 0, gold = 0;
        for (let j = 0; j < pixels.length; j++) {
            const p = pixels[j], x = p % width, y = Math.floor(p / width);
            l = Math.min(l, x);
            r = Math.max(r, x);
            t = Math.min(t, y);
            b = Math.max(b, y);
            const red = data[4 * p];
            if (red > 198 && data[4 * p + 1] <= red + 4 && red - data[4 * p + 2] > 8) gold++;
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const q = p + dy * width + dx;
                    if (x + dx < 0 || x + dx >= width || !marked[q]) continue;
                    marked[q] = 0;
                    pixels.push(q);
                }
            }
        }
        const w = r - l + 1, h = b - t + 1;
        if (l < pad || t < top + pad || r + pad >= width || b + pad >= height) continue;
        if (pixels.length < 45 || h < 6 || w < 7 || w > 224 || h > 93) continue;
        // A curved silver blade fills much less of its box than a broad flower.
        const density = pixels.length / (w * h);
        if (density < 0.25 || (!gold && (w > h * 1.95 || h > w * 1.65 || density < 0.34))) continue;
        // The bank covering the straps is its own sprite above the backpack.
        if (l < 2135 && r > 1403 && t < 1225 && b > 1060) continue;
        const key = Math.floor((l + r) / 144) + ':' + Math.floor((t + b) / 108);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(...pixels);
    }
    return [...groups.values()];
}

function separate(plate, groups) {
    const { width, data } = plate;
    const mask = new Uint8Array(width * plate.height);
    const owner = new Int32Array(mask.length);
    const neighbors = [-1, 1, -width, width];
    let border = [];
    groups.forEach((pixels, index) => {
        for (const i of pixels) {
            mask[i] = 255;
            owner[i] = index;
            border.push(i);
        }
    });
    // Assign neighbouring antialias pixels to one flower only, including
    // colour bleed for bilinear filtering of the transparent gutter.
    for (const a of [210, 87, 1]) {
        const next = [];
        for (const i of border) {
            for (const d of neighbors) {
                const p = i + d;
                if (mask[p]) continue;
                mask[p] = a;
                owner[p] = owner[i];
                groups[owner[p]].push(p);
                next.push(p);
            }
        }
        border = next;
    }
    // Extend the surrounding foliage inward. Only the narrow strip vacated
    // by the moving petals is ever visible.
    const leaf = Buffer.from(data);
    const filled = new Uint8Array(mask.length);
    for (const i of border) filled[i] = 1;
    for (let j = 0; j < border.length; j++) {
        const i = border[j];
        for (const d of neighbors) {
            const p = i + d;
            if (mask[p] && !filled[p]) {
                filled[p] = 1;
                leaf.writeUInt32LE(leaf.readUInt32LE(i * 4), p * 4);
                border.push(p);
            }
        }
    }
    for (let pass = 0; pass < 6; pass++) {
        for (const i of border) {
            for (let c = 0; c < 3; c++) {
                const k = 4 * i + c;
                leaf[k] = (leaf[k - 4] + leaf[k + 4] + leaf[k - 4 * width] + leaf[k + 4 * width] + 2) >> 2;
            }
        }
    }
    return { mask, leaf };
}

function pack(bytes) {
    const plate = PNG.sync.read(bytes);
    const { width, height, data } = plate;
    if (width !== 2560 || height !== 1440) throw Error('Expected the 2K meadow painting');
    const groups = heads(plate);
    const { mask, leaf } = separate(plate, groups);
    const tiles = groups.map(pixels => {
        const xs = pixels.map(i => i % width), ys = pixels.map(i => Math.floor(i / width));
        const x = Math.min(...xs) - 1, y = Math.min(...ys) - 1;
        return { pixels, x, y, w: Math.max(...xs) - x + 2, h: Math.max(...ys) - y + 2 };
    }).sort((a, b) => b.h - a.h);
    let u = 0, v = height - top + 2, row = 0;
    const clusters = tiles.map(({ x, y, w, h }) => {
        if (u + w > width) {
            u = 0;
            v += row;
            row = 0;
        }
        const cut = [u, v, w, h, x, y];
        u += w;
        row = Math.max(row, h);
        return cut;
    });
    const atlas = new PNG({ width, height: v + row });
    atlas.data.fill(0);
    tiles.forEach(({ pixels, x, y }, index) => {
        const [u, v] = clusters[index];
        for (const i of pixels) {
            const back = 4 * (i - top * width);
            const face = 4 * (i + u - x + (v - y) * width);
            const a = mask[i] === 1 ? 0 : mask[i];
            for (let c = 0; c < 3; c++) {
                const original = data[4 * i + c], ground = leaf[4 * i + c];
                atlas.data[back + c] = ground;
                // Undo the old edge blend so the two layers recompose at rest.
                const petal = original + (1 - a / 255) * (original - ground);
                atlas.data[face + c] = Math.min(255, Math.max(0, Math.round(petal)));
            }
            atlas.data[back + 3] = atlas.data[face + 3] = a;
        }
    });
    return { atlas, catalog: { width, height, top, clusters } };
}

module.exports = { pack };
