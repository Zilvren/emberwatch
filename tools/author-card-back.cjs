// Offline artwork authoring. The engine and workshop consume the resulting PNGs directly.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const pattern = require('../art-source/ashen-labyrinth/interface/obelisk-card-back.json');
const target = path.resolve(__dirname, '../assets/ashen-labyrinth/interface');
const atlas = path.join(target, 'card-rarity.png');
const artSource = path.resolve(__dirname, '../art-source/ashen-labyrinth/interface');
async function render({ uri, pattern, proof = false }) {
    const rim = new Image();
    rim.src = uri;
    await rim.decode();
    const sheet = document.createElement('canvas');
    sheet.width = 912;
    sheet.height = 1376;
    const ctx = sheet.getContext('2d');
    ctx.save();
    ctx.translate(22, 29);
    ctx.scale(868 / 480, 1318 / 720);
    const paper = ctx.createRadialGradient(240, 360, 10, 240, 360, 450);
    paper.addColorStop(0, pattern.paper[0]);
    paper.addColorStop(1, pattern.paper[1]);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 480, 720);
    ctx.fillStyle = pattern.ink;
    ctx.fill(new Path2D(pattern.silhouette));
    ctx.restore();
    // Paper grain has the same half-turn symmetry as the ink. Check before drawing the frame.
    const raw = ctx.getImageData(0, 0, sheet.width, sheet.height);
    let seed = 1177;
    for (let i = 0; i < raw.data.length / 8; i++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        const fiber = (seed / 4294967296 - 0.5) * 14;
        for (let j = 0; j < 3; j++) {
            raw.data[i * 4 + j] += fiber;
            raw.data[raw.data.length - 4 - i * 4 + j] = raw.data[i * 4 + j];
        }
    }
    ctx.putImageData(raw, 0, 0);
    const area = ctx.getImageData(22, 29, 868, 1318).data;
    for (let a = 0, b = area.length - 4; a < b; a += 4, b -= 4) {
        if (area[a] !== area[b] || area[a + 1] !== area[b + 1] || area[a + 2] !== area[b + 2])
            throw Error('Asymmetric print');
    }
    ctx.drawImage(rim, 28, 84, 456, 688, 0, 0, 912, 1376);
    if (proof) {
        document.body.style =
            'margin:0;display:grid;place-items:center;height:100vh;background:#101723';
        sheet.style.width = '316px';
        document.body.append(sheet);
    }
    return sheet.toDataURL().split(',')[1];
}

// Export whole cells including the transparent margin. The shared paper is
// separate so the sword and the ground retain their own empty-pile tints.
async function renderCells({ svg, columns, width, height }) {
    const master = new Image();
    master.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await master.decode();
    const cell = master.naturalWidth / columns;
    if (cell * height !== master.naturalHeight * width)
        throw Error('Pile art aspect ratio mismatch');
    const sheet = document.createElement('canvas');
    sheet.width = width;
    sheet.height = height;
    // Use software rasterization for reproducible SVG gradients in --check.
    const ctx = sheet.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    return Array.from({ length: columns }, (_, index) => {
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(master, index * cell, 0, cell, master.naturalHeight, 0, 0, width, height);
        return sheet.toDataURL().split(',')[1];
    });
}

async function author() {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage();
        const uri = 'data:image/png;base64,' + fs.readFileSync(atlas, 'base64');
        const [draw, discard] = await page.evaluate(renderCells, {
            svg: fs.readFileSync(path.join(artSource, 'pile-swords.svg'), 'utf8'),
            columns: 2,
            width: 256,
            height: 256,
        });
        const [paper] = await page.evaluate(renderCells, {
            svg: fs.readFileSync(path.join(artSource, 'pile-bluestone.svg'), 'utf8'),
            columns: 1,
            width: 248,
            height: 364,
        });
        const files = {
            'card-back.png': await page.evaluate(render, { uri, pattern }),
            'pile-bluestone.png': paper,
            'draw-sword.png': draw,
            'discard-broken-sword.png': discard,
        };
        for (const [name, data] of Object.entries(files)) {
            const file = path.join(target, name);
            const bytes = Buffer.from(data, 'base64');
            if (fs.existsSync(file) && fs.readFileSync(file).equals(bytes)) continue;
            if (process.argv.includes('--check')) {
                throw Error('Out of date: ' + file);
            } else fs.writeFileSync(file, bytes);
        }
    } finally {
        await browser.close();
    }
}
module.exports = { render, pattern, atlas };
if (require.main === module)
    author().catch((e) => {
        console.error(e);
        process.exitCode = 1;
    });
