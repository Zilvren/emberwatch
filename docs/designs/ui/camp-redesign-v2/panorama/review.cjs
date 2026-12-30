// Only the staged folder contains the paintings. No image processing or game build.
if (require.main === module) require('../../../../../tools/stage-art-review.cjs').runReview(__filename);
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { launchOptions } = require('../../../../../tools/playwright.config.json').browser;
const file = name => path.join(__dirname, name);
const layouts = process.argv.includes('--layouts');
const pageName = layouts ? 'layouts.html' : 'standalone.html';
const placements = [
    ['00', '观星阁原布局', '悬崖观星阁'],
    ['L1', '旅箱靠右', '布局-旅箱靠右'],
    ['L2', '书案靠右', '布局-书案靠右'],
    ['L3', '临窗错层', '布局-临窗错层'],
];

function sheetSource() {
    const source = fs.readFileSync(file('index.html'), 'utf8');
    if (!layouts) return source;
    const cells = placements.map(([key, label, art]) =>
        `  <button><span class="name"><b>${key}</b>${label}</span><img src="art/${art}.png" alt="${label}"></button>`);
    const gallery = '<main aria-label="点图放大，左右键或数字键切换。G 看灰度，按住 D 看行者桌案。">\n'
        + cells.join('\n') + '\n</main>';
    return source.replace('营地全景对照', '观星阁物件布局对照').replace(/<main\b[\s\S]*?<\/main>/, gallery);
}

function bundle() {
    const files = [];
    const candidates = [];
    const html = sheetSource().replace(/(src|data-night)="([^"]+\.png)"/g, (_, attr, src) => {
        const data = fs.readFileSync(file(src));
        const width = data.readUInt32BE(16), height = data.readUInt32BE(20);
        assert.equal(data.toString('ascii', 1, 4), 'PNG');
        assert.ok(width >= 1280 && Math.abs(width / height - 16 / 9) < 0.02, src);
        files.push({ file: path.basename(src), width, height });
        if (src.startsWith('art/')) candidates.push(file(src));
        return attr + '="data:image/png;base64,' + data.toString('base64') + '"';
    });
    assert.equal(files.length, layouts ? 5 : 9);
    assert.equal(candidates.length, layouts ? 4 : 6);
    assert.equal(new Set(files.map(item => item.file)).size, files.length);
    if (!layouts) require('./alignment.cjs')(candidates);
    fs.writeFileSync(file(pageName), html);
    return files;
}

async function check(browser) {
    const page = await browser.newPage({ viewport: { width: 2400, height: 1470 }, offline: true });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (r.resourceType() !== 'document' && !r.url().startsWith('data:')) errors.push(r.url()); });
    const press = key => page.keyboard.press(key);
    const shot = name => page.screenshot({
        path: file((layouts ? 'layouts-' : '') + name + '.jpg'), quality: 95,
        style: '#lighting { visibility: hidden; }'
    });
    await page.goto(pathToFileURL(file(pageName)).href);
    const ready = () => page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.querySelectorAll('main img,#desk')].map(img => img.decode()));
    });
    await ready();
    const dialog = page.locator('dialog');
    const isOpen = async index => {
        await dialog.waitFor();
        assert.equal(await dialog.innerText(), '');
        assert.equal(await page.evaluate(async i => {
            const image = document.querySelector('#painting');
            await image.decode();
            return image.currentSrc === document.querySelectorAll('main img')[i].currentSrc;
        }, index), true);
    };
    const sheet = await page.locator('main').boundingBox();
    assert.ok(sheet.y >= -1 && sheet.y + sheet.height <= 1471);
    await shot('overview');
    await press('g');
    await shot('grayscale');
    await press('g');
    if (!layouts) {
        await page.locator('#lighting').click();
        await page.mouse.move(2, 2);
        await ready();
        assert.ok(await page.evaluate(() => [...document.querySelectorAll('main img')].every(x => x.currentSrc === x.dataset.night)));
        await shot('night');
        await press('g');
        await shot('night-grayscale');
        await press('g');
        await press('n');
        await ready();
    }
    await page.locator('main img').nth(1).click();
    await isOpen(1);
    await press('ArrowRight');
    await isOpen(2);
    await press('ArrowLeft');
    await isOpen(1);
    await page.keyboard.down('d');
    assert.ok(await page.evaluate(async () => {
        const picture = document.querySelector('#painting');
        await picture.decode();
        return picture.currentSrc === document.querySelector('#desk').currentSrc;
    }));
    await page.keyboard.up('d');
    await isOpen(1);
    await press('Escape');
    assert.equal(await dialog.isVisible(), false);
    await page.setViewportSize({width: 844, height: 390});
    for (const i of [0, 1, 2, 3]) {
        await press(String(i));
        await isOpen(i);
        if (!layouts && i === 0) continue;
        const id = (layouts ? 'L' : 'A') + i;
        await shot('landscape-' + id);
        await press('g');
        await shot('gray-' + id);
        await press('g');
        if (layouts) continue;
        await press('n');
        await isOpen(i);
        await shot('night-A' + i);
        await press('g');
        await shot('night-gray-A' + i);
        await press('g');
        await press('n');
        await isOpen(i);
    }
    await page.mouse.move(170, 245);
    await page.mouse.down();
    await page.mouse.move(483, 245, {steps: 6});
    await page.mouse.up();
    await isOpen(2);
    await page.mouse.click(620, 148);
    assert.equal(await dialog.isVisible(), false);
    for (const [width, height] of [[844,390], [1280,720], [1920,1080], [2560,1080], [390,844]]) {
        await page.setViewportSize({width, height});
        const bounds = await page.locator('main').boundingBox();
        assert.ok(bounds.x >= -1 && bounds.x + bounds.width <= width + 1);
        if (width > height) assert.ok(bounds.y + bounds.height <= height + 1);
    }
    assert.deepEqual(errors, []);
    await page.close();

    const touch = await browser.newPage({viewport: {width: 844, height: 390}, offline: true, hasTouch: true, isMobile: true});
    touch.setDefaultTimeout(5000);
    await touch.goto(pathToFileURL(file(pageName)).href);
    if (!layouts) {
        await touch.locator('#lighting').tap();
        assert.equal(await touch.locator('#period').innerText(), '夜景参照');
    }
    await touch.locator('main img').nth(3).tap();
    assert.equal(await touch.locator('#painting').getAttribute('alt'), layouts ? placements[3][1] : '旅人藏书室营地全景');
    await touch.locator('#painting').tap();
    assert.equal(await touch.locator('dialog').isVisible(), false);
    await touch.close();
}

(async () => {
    const files = bundle();
    console.table(files);
    const browser = await chromium.launch(launchOptions);
    try { await check(browser); } finally { await browser.close(); }
    console.log('Verified', pageName, 'offline gallery, grayscale, keyboard, click, swipe, simulated touch, five viewport sizes.');
})().catch(error => { console.error(error); process.exitCode = 1; });
