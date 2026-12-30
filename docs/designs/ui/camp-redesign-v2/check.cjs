// Rebuild the offline page, capture comparable frames and exercise the actual menu.
if (require.main === module)
    require('../../../../tools/stage-art-review.cjs').runReview(__filename);
require('./bundle.cjs');
const { chromium } = require('playwright');
const { PNG } = require('playwright-core/lib/utilsBundle');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { launchOptions } = require('../../../../tools/playwright.config.json').browser;
const out = path.join(__dirname, 'desk');
const viewport = { width: 1440, height: 810 };
const cuts = ['00-original', '01-progress', '02-menu', '03-short'];
const names = ['00　原稿', 'A　留进度', 'B　仅菜单', 'C　短菜单'];
const desks = [
    ['4', 'desk-original', '原背景'],
    ['5', 'desk-spyglass', '望远镜'],
    ['6', 'desk-survey', '测绘包'],
];
const local = name => pathToFileURL(path.join(__dirname, name)).href;

// Chromium can round composited pixels by one even on a repeated capture of
// the same frame. Compare decoded colours, with the same limit on all shots.
function comparePixels(original, current, deskMayChange = false) {
    const { width, height, data } = current;
    assert.equal(width, original.width);
    assert.equal(height, original.height);
    let changed = 0, rounding = 0;
    for (let i = 0; i < data.length; i += 4) {
        const x = (i / 4) % width, y = Math.floor(i / 4 / width);
        const delta = Math.max(Math.abs(data[i] - original.data[i]),
            Math.abs(data[i + 1] - original.data[i + 1]), Math.abs(data[i + 2] - original.data[i + 2]));
        if (!delta) continue;
        if (deskMayChange && x >= 690 && x < 1220 && y >= 510) {
            if (delta > 8) changed++;
            continue;
        }
        assert.ok(delta === 1 && ++rounding <= 20, 'Unexpected change at ' + x + ',' + y);
    }
    if (deskMayChange) assert.ok(changed > 10000, 'Expected a different object on the desk');
    console.log({ changed, rounding });
}

async function compare(browser, frames) {
    const board = await browser.newPage({ viewport: { width: 1840, height: 740 } });
    await board.setContent(`<!doctype html><html lang="zh-CN"><style>
        body { margin:0; display:flex; color:#e8dac1; background:#0d0e13; font:19px "Noto Serif SC",SimSun,serif; }
        section { width:460px; overflow:hidden; }
        div { padding-left:79px; line-height:64px; height:64px; border-bottom:1px solid #6b5842; }
        img { display:block; width:1440px; margin-top:-135px; }
        figure { margin:0; height:675px; overflow:hidden; }
        </style>${frames.map((f, i) => `<section><div>${names[i]}</div><figure><img src="data:image/jpeg;base64,${f.toString('base64')}"></figure></section>`).join('')}`);
    await board.evaluate(() => document.fonts.ready);
    await board.screenshot({ path: path.join(out, 'menu-comparison.jpg'), quality: 95 });
    await board.close();
}

async function compareDesks(browser, frames) {
    const sheet = await browser.newPage({ viewport: { width: 1572, height: 846 } });
    await sheet.setContent(`<!doctype html><html lang="zh-CN"><style>
      body { margin:0; display:flex; background:#0f1118; color:#eddcbc; font:19px "Noto Serif SC",SimSun,serif; }
      section { width:524px; overflow:hidden; }
      header { text-align:center; line-height:56px; border-bottom:1px solid #65543f; }
      img { display:block; }
      figure { margin:0; height:482px; overflow:hidden; }
      figure img { width:1440px; margin:-328px 0 0 -678px; }
      footer { border-top:1px solid #65543f; padding:12px 8px 0; }
      footer img { width:508px; }
    </style>${frames.map((f,i) => {
        const src = 'data:image/jpeg;base64,' + f.toString('base64');
        return `<section><header>${desks[i][0]}　${desks[i][2]}</header><figure><img src="${src}"></figure><footer><img src="${src}"></footer></section>`;
    }).join('')}`);
    await sheet.evaluate(() => document.fonts.ready);
    await sheet.screenshot({ path: path.join(out, 'desk-comparison.jpg'), quality: 96 });
    await sheet.close();
}

async function verify(browser) {
    fs.mkdirSync(out, { recursive: true });
    const errors = [];
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce', offline: true });
    page.setDefaultTimeout(4000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (r.resourceType() !== 'document' && !r.url().startsWith('data:')) errors.push(r.url()); });
    const $ = selector => page.locator(selector);
    const press = key => page.keyboard.press(key);
    const shot = name => page.screenshot({ path: path.join(out, name + '.jpg'), quality: 96, animations: 'disabled' });
    const ready = () => page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(['scene-img', 'desk-surround'].map(id => document.getElementById(id).decode()));
    });
    await page.goto(local('standalone.html'));
    await ready();
    assert.equal(await $('#topbar').isVisible(), false);
    assert.equal(await $('#title-ui').getAttribute('data-cut'), '2');
    assert.deepEqual(await $('.title-item').allInnerTexts(), ['继续探索', '新的旅程', '设置', '退出']);
    const selectedDesk = () => $('#paintings [aria-pressed=true]').getAttribute('aria-keyshortcuts');
    const initial = await selectedDesk();
    assert.notEqual(initial, '4', 'The original cards are for comparison only');
    const menuBox = await $('.title-column').boundingBox();
    const deskFrames = [];
    const pixels = async () => PNG.sync.read(await page.screenshot({ animations: 'disabled' }));
    const deskPixels = [];
    for (const [key, name] of desks) {
        await press(key);
        await ready();
        assert.equal(await selectedDesk(), key);
        assert.deepEqual(await $('.title-column').boundingBox(), menuBox);
        const frame = await shot(name);
        assert.ok(!deskFrames.some(other => frame.equals(other)), 'Duplicate desk image ' + key);
        deskFrames.push(frame);
        const sample = await pixels();
        for (const other of deskPixels) comparePixels(other, sample, true);
        deskPixels.push(sample);
    }
    await compareDesks(browser, deskFrames);
    await page.keyboard.down('d');
    await ready();
    assert.equal(await selectedDesk(), '4');
    comparePixels(deskPixels[0], await pixels());
    await page.keyboard.up('d');
    await ready();
    assert.equal(await selectedDesk(), desks.at(-1)[0]);
    comparePixels(deskPixels.at(-1), await pixels());
    await press(']');
    assert.equal(await selectedDesk(), '4');
    await press(initial);
    await ready();
    const frames = [];
    for (const [i, name] of cuts.entries()) {
        await press(String(i));
        assert.equal(await $('.title-item-meta').isVisible(), i < 2);
        assert.equal(await $('.title-footer').isVisible(), i === 0);
        assert.equal(await $('.eyebrow').isVisible(), i === 0);
        assert.equal(await $('.tagline').isVisible(), i === 0);
        assert.equal(await $('.loop-mark').isVisible(), i !== 0);
        frames.push(await shot(name));
    }
    await compare(browser, frames);
    await press('2');
    await press('l');
    assert.equal(await $('.loop-mark').isVisible(), false);
    await shot('02-plain');
    await press('l');
    for (const [width, height] of [[1280,720], [2560,1080], [844,390], [390,844], [1080,2340], [320,568]]) {
        await page.setViewportSize({ width, height });
        let baseline;
        for (const key of ['1', '2', '3']) {
            await press(key);
            const area = await $('#viewport').boundingBox();
            const rows = await $('.title-item').evaluateAll(items => items.map(el => el.getBoundingClientRect().toJSON()));
            if (baseline) assert.deepEqual(rows, baseline, 'Menu shifted between cuts at ' + width);
            baseline = rows;
            for (const [i, row] of rows.entries()) {
                assert.ok(row.y >= area.y && row.bottom <= area.y + area.height && row.height >= 30);
                assert.ok(!i || row.top >= rows[i - 1].bottom);
                assert.ok(row.left >= area.x && row.right <= area.x + area.width);
            }
            if (key === '2' && [1280, 844, 390].includes(width)) await shot('layout-' + width);
        }
    }
    await page.setViewportSize(viewport);
    await press('r');
    await $('#paintings [data-desk="1"]').click();
    assert.equal(await selectedDesk(), '5');
    await $('#paintings [data-desk="2"]').click();
    assert.equal(await selectedDesk(), '6');
    await $('#cuts [data-cut="2"]').click();
    await $('#btn-linked').click();
    assert.equal(await $('.loop-mark').isVisible(), false);
    await $('#btn-linked').click();
    await $('#review-toggle').click();
    assert.equal(await $('#topbar').isVisible(), false);
    for (const text of ['选择存档', '游戏设置', '退出游戏']) {
        await press('ArrowDown');
        await press('Enter');
        assert.ok((await $('#toast').innerText()).includes(text));
        assert.ok(await $('#title-ui').isVisible());
    }
    await press('ArrowDown');
    await press('h');
    await press('Enter');
    assert.ok(await $('#title-ui').isVisible());
    await press('h');
    await press('Enter');
    await $('#camp-ui').waitFor();
    assert.equal(await $('.hotspot').count(), 5);
    await press('Escape');
    await press('ArrowLeft');
    assert.equal(await $('[data-scene="camp1"]').getAttribute('aria-selected'), 'true');
    await ready();
    await press('Escape');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.reload();
    await ready();
    await $('[data-title="continue"]').click();
    await $('#camp-ui').waitFor();
    assert.equal(await $('#station-card').isVisible(), false);
    assert.equal(await $('#toast').isVisible(), false);
    assert.equal(await $('#viewport').boundingBox().then(box => box.width), viewport.width);
    await $('.hotspot[data-station="gate"]').hover();
    assert.equal(await $('#card-title').innerText(), '进入迷宫');
    await $('#ui-back-title').click();
    await $('#title-ui').waitFor();
    assert.deepEqual(errors, []);
    console.log('Passed: local artwork, 3 desk settings, locked surroundings, hold / release, original + A/B/C, logo, six sizes, keys, mouse, both camps, return.');
}

(async () => {
    const browser = await chromium.launch(launchOptions);
    try { await verify(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
