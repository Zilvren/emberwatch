// Render the four registered plates and the separate vector/CSS title assets.
// Explicit art export only. The build uses the serialized sprites and prefab.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { launchOptions } = require('./playwright.config.json').browser;
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'art-source/ashen-labyrinth/interface/行者桌案');
const output = path.join(root, 'output/designs/ui/title-desk-20270102');
const png = (file) =>
    'data:image/png;base64,' + fs.readFileSync(path.join(source, file + '.png')).toString('base64');
const plates = [
    ['行者桌案', 0, 0, 2560, 1440],
    ['窗外林海', 1360, 0, 1104, 621, 'M58 -80 H1046 V543 H58Z', 16],
    ['地图与测绘包', 731, 577, 1312, 820, 'M47 43 H1271 V772 H47Z', 13],
    // Pass between the tool case and compass, keeping each object on one plate.
    [
        '日志与罗盘',
        1830,
        512,
        730,
        850,
        'M100 124 H810 V800 H166 V559 L68 522 L63 393 L125 349 L99 271Z',
        9,
    ],
];
async function pack() {
    fs.mkdirSync(output, { recursive: true });
    const browser = await chromium.launch(launchOptions);
    try {
        const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } });
        const art = await page.evaluate(
            async (layers) => {
                const sheet = (width, height) => {
                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.imageSmoothingQuality = 'high';
                    return ctx;
                };
                const scene = sheet(2560, 1440);
                for (const [url, x, y, w, h, shape, radius] of layers) {
                    const image = new Image();
                    image.src = url;
                    await image.decode();
                    if (!shape) scene.drawImage(image, x, y, w, h);
                    else {
                        const layer = sheet(w, h);
                        layer.filter = 'blur(' + radius + 'px)';
                        layer.fill(new Path2D(shape));
                        layer.filter = 'none';
                        layer.globalCompositeOperation = 'source-in';
                        layer.drawImage(image, 0, 0, w, h);
                        scene.drawImage(layer.canvas, x, y);
                    }
                }
                return scene.canvas.toDataURL().split(',')[1];
            },
            plates.map(([name, ...rest]) => [png(name), ...rest])
        );
        fs.writeFileSync(path.join(output, '行者桌案.png'), Buffer.from(art, 'base64'));

        // Render lettering directly from the review source at triple density.
        const html = fs.readFileSync(
            path.join(root, 'docs/designs/ui/camp-redesign-v2/index.html'),
            'utf8'
        );
        const head = html.match(/<style>[\s\S]*?<\/style>/)[0];
        const title = html.match(/<h1 class="wordmark"[\s\S]*?<\/h1>/)[0];
        const ui = await browser.newPage({
            viewport: { width: 1440, height: 810 },
            deviceScaleFactor: 3,
        });
        await ui.setContent(
            head +
                '<style>body,html{background:transparent}body{container-type:inline-size}.wordmark{filter:none!important}.title-scrim{opacity:1!important}</style>' +
                '<div class="title-ui linked" data-cut="2">' +
                title +
                '</div>'
        );
        await ui.screenshot({
            path: path.join(output, '回环字标.png'),
            omitBackground: true,
            clip: { x: 0, y: 0, width: 355, height: 84 },
        });
        await page.setViewportSize({ width: 640, height: 360 });
        await page.setContent(
            head +
                '<style>body,html{background:transparent}.title-scrim{opacity:1!important}</style><div class="title-scrim"></div><div class="vignette"></div>'
        );
        await page.screenshot({ path: path.join(output, '桌案暗角.png'), omitBackground: true });
        await page.setContent(
            head +
                '<style>body,html{background:transparent}div{width:256px;height:8px;background:linear-gradient(90deg,#fff 0%,#ffffff55 46%,transparent 90%)}</style><div></div>'
        );
        await page.screenshot({
            path: path.join(output, '菜单渐隐.png'),
            omitBackground: true,
            clip: { x: 0, y: 0, width: 256, height: 8 },
        });
    } finally {
        await browser.close();
    }
}
pack().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
