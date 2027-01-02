// Run from the repo root with a current web-desktop export. No project files
// are served other than the built player and the named review inputs.
const path = require('node:path');
const fs = require('node:fs');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../../..');
require(path.join(root, 'tools/stage-art-review.cjs')).runReview(__filename);
const { chromium } = require('playwright');
const { servePreview } = require(path.join(root, 'tools/serve-preview.cjs'));
const { seed, discovery } = require(path.join(root, 'tools/qa/plateau-opening.cjs'));
const { rewardClips } = require(path.join(root, 'assets/game/presentation/effects/RewardArt.ts'));
const original = path.join(root, 'art-source/ashen-labyrinth/scavenge');
const previous = path.join(root, 'output/designs/scavenge');
const ffmpeg = process.env.FFMPEG || path.join(previous, 'review-tools/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe');
const inputs = new Map([['/review/hybrid.js', path.join(__dirname, 'hybrid.js')],
    ['/review/gate.png', path.join(previous, 'demo/门中人.png')]]);
for (const name of ['blue-light', 'gold-trails', 'gold-light', 'red-light', 'stage'])
    inputs.set(`/review/source/${name}.js`, path.join(original, name + '.js'));
const lineup = ['supply_cloudcap', 'supply_moon_marrow', 'supply_gate_witness'];
const fps = 24;
// --verify compares the shipped renderer against the approved canvas original.
const verify = process.argv.includes('--verify');
const names = verify ? ['runtime', 'reference'] : ['old', 'hybrid'];
const out = (name) => path.join(__dirname, name);

async function stage(page, address) {
    await page.addInitScript(() => localStorage.setItem('the-end.display.resolution', '2560x1440'));
    await page.goto(`http://127.0.0.1:${address}/?preview=map&seed=${seed}&save=off`);
    async function click(id) {
        const h = await page.waitForFunction(id => {
            const ui = globalThis.__emberUI?.snapshot();
            return ui?.ready && !ui.busy && ui.hits.find(h => h.enabled && h.id === id);
        }, id);
        const { x, y, width, height } = await h.jsonValue();
        await page.mouse.click(1280 + 1.6 * (x + width / 2 - 720), 720 + 1.6 * (y + height / 2 - 450));
        await page.mouse.move(4, 4);
    }
    await click('enter-' + discovery);
    await page.waitForFunction(() => __survivalGame.phase === 'rewards' &&
        cc.director.getScene().getComponentInChildren('GameDirector').scene.screens.rewards
            ?.getChildByName('Location')?.active === false);
    await click('victory-pack');
    await page.waitForFunction(() => __survivalGame.rewards?.packOpened &&
        !cc.director.getScene().getComponentInChildren('GameDirector').ui.rewardOpening);
    await page.evaluate(cards => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        d.renderer.releaseRewards();
        __survivalGame.rewards.cards = cards;
        __survivalGame.rewards.supplyFoils = [false, false, true];
        d.refresh();
    }, lineup);
    await click('victory-supply');
    if (!verify) await page.evaluate(() => {
        const v = cc.director.getScene().getComponentInChildren('GameDirector').renderer.rewards.victory;
        for (const slot of v.slots) v.sheets.requestAtlas?.(slot.light.grade);
    });
    await page.waitForFunction(() => cc.director.getScene().getComponentInChildren('GameDirector')
        .scene.screens.rewards.getComponentsInChildren(cc.Sprite)
        .filter(s => s.node.name === 'QualityLight' && s.node.activeInHierarchy && s.spriteFrame).length === 3);
    await page.waitForFunction(verify => {
        const v = cc.director.getScene().getComponentInChildren('GameDirector').renderer.rewards.victory;
        return v.slots.every(({ light }) => verify ? !!light.detail?.spriteFrame :
            !light.detail?.spriteFrame && !!v.sheets.bases.get(light.grade));
    }, verify);
    await page.waitForTimeout(850);
    const check = await page.evaluate(async clips => (await import('/review/hybrid.js')).prepare(clips), rewardClips);
    assert.deepEqual(check.size, [2560, 1440]);
    assert.deepEqual(check.cards, lineup);
    assert.deepEqual(check.stats.map(s => s.grade), ['rare', 'scarce', 'red']);
    console.log(JSON.stringify(check));
}

function encode(name) {
    const proc = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe',
        '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0', '-an', '-c:v', 'libx264',
        '-threads', '4', '-preset', 'veryfast', '-crf', '11', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart', out(name + '.mp4')], { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] });
    return { input: proc.stdin, done: once(proc, 'exit') };
}

async function main() {
    const server = servePreview({ directory: path.join(root, 'build/web-desktop'), port: 0,
        label: '2K light review', files: inputs });
    await once(server, 'listening');
    const streams = [], errors = [];
    let browser;
    try {
        browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--mute-audio'] });
        const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } });
        page.on('pageerror', e => { console.error(e.stack); errors.push(e.message); });
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 250)); });
        await stage(page, server.address().port);
        const movie = process.argv.includes('--movie');
        if (movie) streams.push(...names.map(encode));
        const stills = [6, 18, 34, 56, 94, 136];
        // The 3, 4.8, 6 and 8 second clocks all return together at 24 seconds.
        const targets = movie ? Array.from({ length: fps * 24 }, (_, i) => i) : stills;
        for (const i of targets) {
            const pair = await page.evaluate(([t, png]) => window.reviewPair(t, png), [i / fps, !movie]);
            for (const [j, str] of pair.entries()) {
                const image = Buffer.from(str, 'base64');
                assert.ok(image.length > 120000);
                if (!movie) fs.writeFileSync(out(names[j] + '-' + i + '.png'), image);
                else if (!streams[j].input.write(image)) await once(streams[j].input, 'drain');
            }
            if (!movie || i % fps === 0) console.log('2K pair', i);
            assert.deepEqual(errors, []);
        }
    } finally {
        for (const s of streams) s.input.end();
        await browser?.close();
        server.close();
        for (const s of streams) assert.equal((await s.done)[0], 0);
    }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
