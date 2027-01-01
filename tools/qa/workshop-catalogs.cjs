// Exercise both workshop protocols with the same separate files as a real project.
// Keep the entire test dataset and all backups in an isolated temporary directory.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { createEditorServer } = require('../card-editor-server.cjs');
const { appearanceFiles, files, gameplay, suitNames } = require('../config-paths.cjs');
const { paintings } = require('../../assets/config/catalogs/card-atlases.json');

async function verify(browser, origin) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('response', r => { if (r.status() >= 400 && !(r.status()===422&&r.url().endsWith('/api/validate'))) errors.push([r.url(), r.status()]); });
    await page.goto(origin + '/four-suit');
    await page.waitForSelector('#card-list button');
    await page.click('[data-action="suit-group"][data-key="magician"]');
    const slots = await page.evaluate(() => {
        const views = [];
        for(const row of document.querySelectorAll('#card-list .card-row')) {
            const style=row.querySelector('.suit-art').style;
            views.push({
                code:row.dataset.key, image:decodeURIComponent(style.getPropertyValue('--image')),
                position:style.getPropertyValue('--pos').split(' ').map(Number.parseFloat),
                scale:Number.parseInt(style.getPropertyValue('--sheet'))
            });
        }
        return views;
    });
    assert.equal(slots.length, paintings.sheets.reduce((n, sheet) => n + sheet.codes.length, 0));
    for (const row of slots) {
        const sheet = paintings.sheets.find(s => s.codes.includes(row.code));
        assert.ok(row.image.includes('/studio-art/' + paintings.directory + '/' + sheet.name));
        const index = sheet.codes.indexOf(row.code), grid = sheet.grid;
        assert.equal(row.scale, grid * 100);
        assert.deepEqual(row.position, grid === 1 ? [0, 0] : [
            (index % grid) * 100 / (grid - 1),
            Math.floor(index / grid) * 100 / (grid - 1),
        ]);
    }
    for (const sheet of paintings.sheets) {
        const file = sheet.name + '.png';
        const response = await fetch(origin + '/art/four-suit/' + file);
        assert.ok(response.ok);
        const png = fs.readFileSync(path.resolve(__dirname, '../../assets/resources', paintings.directory, file));
        assert.ok(png.equals(Buffer.from(await response.arrayBuffer())), file);
    }
    await page.locator('#card-list button').first().click();
    const input=page.locator('[data-bind="four-suit-cards.0.damage.0"]');
    const old=Number(await input.inputValue());
    const bad=page.waitForResponse(r=>r.url().endsWith('/api/validate')&&r.status()===422);
    await input.fill('');
    await bad;
    await page.waitForSelector('#warning:not([hidden])');
    assert.equal(await page.locator('#save').isDisabled(),true);
    await input.fill(String(old+1));
    const response=page.waitForResponse(r=>r.url().endsWith('/api/studio')&&r.request().method()==='PUT');
    await page.click('#save');
    assert.equal((await response).status(),200);
    await page.waitForSelector('#save:disabled');
    await page.reload();
    await input.waitFor();
    assert.equal(Number(await input.inputValue()),old+1);
    assert.deepEqual(errors, []);
    return slots.length;
}

async function run() {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'the-end-catalogs-'));
    const copy = entries => Object.fromEntries(Object.entries(entries).map(([key, file]) => {
        const dest = path.join(folder, path.basename(file));
        fs.copyFileSync(file, dest);
        return [key, dest];
    }));
    let server, browser;
    try {
        const options = { files: copy(files), appearanceFiles: copy(appearanceFiles),
            suitDirectory: folder, backupDirectory: path.join(folder, 'backups') };
        for (const name of suitNames)
            fs.copyFileSync(path.join(gameplay, name + '.json'), path.join(folder, name + '.json'));
        server = createEditorServer(options);
        server.listen(0, '127.0.0.1');
        await once(server, 'listening');
        const origin = 'http://127.0.0.1:' + server.address().port;
        browser = await chromium.launch({
            headless: true,
            executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || [
                chromium.executablePath(), 'C:/Program Files/Google/Chrome/Application/chrome.exe',
                'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
            ].find(file => fs.existsSync(file)),
        });
        const slots = await verify(browser, origin);
        const rules = fs.readFileSync(options.files.cards);
        const snapshot = await (await fetch(origin + '/api/cards')).json();
        const knife = snapshot.catalog.cards.find(card => card.id === 'knife');
        knife.color = knife.color === '#ab1234' ? '#123456' : '#ab1234';
        const put = await fetch(origin + '/api/cards', {
            method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(snapshot),
        });
        assert.equal(put.status, 200);
        assert.deepEqual(fs.readFileSync(options.files.cards), rules);
        assert.equal(JSON.parse(fs.readFileSync(options.appearanceFiles.cards, 'utf8')).knife.color, knife.color);
        const fresh = await (await fetch(origin + '/api/cards')).json();
        assert.equal(fresh.catalog.cards.find(card => card.id === 'knife').color, knife.color);
        console.log({ passed: true, slots, images: paintings.sheets.length, saved: true, rulesUnchanged: true });
    } finally {
        await browser?.close();
        server?.close();
        if (path.dirname(folder) === path.resolve(os.tmpdir()) && path.basename(folder).startsWith('the-end-catalogs-'))
            fs.rmSync(folder, { recursive: true, force: true });
    }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
