// After capture.cjs and capture.cjs --movie, run this file with Node.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const { PNG } = require(path.join(root, 'tools/spine/bestiary-assets.cjs'));
const out = name => path.join(__dirname, name);
const ffmpeg = process.env.FFMPEG || path.join(root,
    'output/designs/scavenge/review-tools/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe');
const grades = [
    { name: '双向月潮', color: '#a8dcff', center: 546, detail: [672, 328], frame: 34 },
    { name: '碎金隐纹', color: '#ffda87', center: 1280, detail: [1426, 480], frame: 6 },
    { name: '绯光开幕', color: '#ffac9e', center: 2014, detail: [2156, 344], frame: 6 },
];
const sides = ['old', 'hybrid'];

function checkPairs() {
    for (const frame of [6, 18, 34, 56, 94, 136]) {
        const [a, b] = sides.map(side => PNG.sync.read(fs.readFileSync(out(`${side}-${frame}.png`))));
        for (const image of [a, b]) assert.deepEqual([image.width, image.height], [2560, 1440]);
        function maxDiff(x, y, w, h) {
            let peak = 0;
            for (let j = y; j < y + h; j++) {
                const start = 4 * (j * a.width + x);
                for (let k = start; k < start + w * 4; k++)
                    peak = Math.max(peak, Math.abs(a.data[k] - b.data[k]));
            }
            return peak;
        }
        assert.equal(maxDiff(0, 0, 2560, 228), 0);
        for (const { center, name } of grades) {
            assert.ok(maxDiff(center - 156, 432, 312, 530) <= 1, `${name}: face mismatch at ${frame}`);
            assert.ok(maxDiff(center + 190, 360, 168, 680) > 10, `${name}: no light change at ${frame}`);
        }
    }
    console.log('Six 2K pairs: matching UI, faces within one level, three distinct edge layers.');
}

async function layouts() {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } });
        await page.setContent('<meta charset="utf-8"><style>body{margin:0}</style><canvas></canvas>');
        // The contact sheet samples lossless captures, never a decoded movie.
        for (let index = -1; index < grades.length; index++) {
            const stills = index < 0 ? sides.flatMap(side => grades.map(({ frame }) =>
                fs.readFileSync(out(`${side}-${frame}.png`)).toString('base64'))) : [];
            const size = await page.evaluate(async ({ index, grades, stills }) => {
                const canvas = document.querySelector('canvas');
                const sheet = index === -1;
                const width = canvas.width = sheet ? 1560 : 2560;
                const height = canvas.height = sheet ? 976 : 1440;
                const c = canvas.getContext('2d');
                c.fillStyle = '#10161d';
                c.fillRect(0, 0, width, height);
                c.textAlign = 'center';
                c.textBaseline = 'middle';
                function label(text, x, y, px, color = '#eee4d1', small = false) {
                    c.fillStyle = color;
                    c.font = small ? `${px}px "Microsoft YaHei"` : `bold ${px}px STZhongsong, SimSun, serif`;
                    c.fillText(text, x, y);
                }
                function rule(x, y, w, h = 1) {
                    c.fillStyle = '#695846';
                    c.fillRect(x, y, w, h);
                }
                if (sheet) {
                    grades.forEach(({ name, color }, i) => label(name, 360 + 476 * i, 50, 35, color));
                    label('旧版', 67, 300, 32);
                    label('新版', 67, 744, 32);
                    rule(32, 522, 64);
                    c.imageSmoothingQuality = 'high';
                    for (const [k, data] of stills.entries()) {
                        const img = new Image();
                        img.src = 'data:image/png;' + 'base64,' + data;
                        await img.decode();
                        const i = k % 3;
                        c.drawImage(img, ...grades[i].detail, 224, 208, 136 + i * 476,
                            92 + Math.floor(k / 3) * 444, 448, 416);
                    }
                } else {
                    const { name, color } = grades[index];
                    label(name, 1280, 105, 70, color);
                    rule(862, 104, 212, 2);
                    rule(1486, 104, 212, 2);
                    rule(1279, 212, 2, 1048);
                    label('旧版', 426, 232, 48);
                    label('新版 · 混合渲染', 2134, 232, 48);
                    label('旧版局部  ×2', 1016, 232, 34, '#cec5b4', true);
                    label('新版局部  ×2', 1544, 232, 34, '#cec5b4', true);
                    label('漫山遍野    /    2560 × 1440', 304, 1320, 34, '#b1b4b9', true);
                    for (let i = 0; i < 3; i++) {
                        c.fillStyle = i === index ? color : '#414953';
                        c.fillRect(1092 + i * 132, 1316, 112, 6);
                    }
                    label(`0${index + 1}   /   03`, 2386, 1320, 34, '#b1b4b9', true);
                }
                return { width, height };
            }, { index, grades, stills });
            await page.screenshot({ path: out(index < 0 ? 'details.png' : `plate${index}.png`),
                clip: { x: 0, y: 0, ...size } });
        }
    } finally {
        await browser.close();
    }
}

function ff(...args) {
    execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args],
        { cwd: __dirname, windowsHide: true, stdio: 'inherit' });
}

function movie() {
    for (const [i, { name, center }] of grades.entries()) {
        console.log(name);
        const start = String(i * 8);
        const frame = `crop=724:904:${center - 362}:256`;
        const detail = `crop=200:452:${center + 138}:402,scale=400:904:flags=lanczos`;
        // Keep both native crops unscaled, with the enlarged edges adjacent in the middle.
        const filter = [
            '[0:v]split[old][oz]', '[1:v]split[new][nz]',
            `[old]${frame}[a]`, `[new]${frame}[b]`, `[oz]${detail}[c]`, `[nz]${detail}[d]`,
            '[2:v]format=yuv420p[bg]', '[bg][a]overlay=64:298[l]', '[l][c]overlay=816:298[lc]',
            '[lc][d]overlay=1344:298[rc]', '[rc][b]overlay=1772:298[v]',
        ].join(';');
        ff('-ss', start, '-i', 'old.mp4', '-ss', start, '-i', 'hybrid.mp4',
            '-loop', '1', '-framerate', '24', '-i', `plate${i}.png`, '-filter_complex_threads', '4',
            '-filter_complex', filter, '-map', '[v]', '-frames:v', '192', '-an', '-c:v', 'libx264',
            '-threads', '4', '-preset', 'veryfast', '-crf', '12', '-pix_fmt', 'yuv420p', `part${i}.mp4`);
    }
    fs.writeFileSync(out('segments.txt'), grades.map((_, i) => `file 'part${i}.mp4'\n`).join(''));
    ff('-f', 'concat', '-safe', '0', '-i', 'segments.txt', '-c', 'copy', '-movflags', '+faststart', 'compare.mp4');
}

async function main() {
    checkPairs();
    await layouts();
    if (!process.argv.includes('--stills')) movie();
}
main().catch(error => { console.error(error); process.exitCode = 1; });
