// Native Pink/Cocos input regression. All writes go to a disposable workshop copy or a fresh browser context.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { createEditorServer } = require('./card-editor-server.cjs');
const root = path.resolve(__dirname, '..');
const base = path.join(root, 'output/playwright');
const output = path.resolve(
    root,
    process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright/production'
);
if (!output.startsWith(base + path.sep))
    throw new Error('Evidence path must be under output/playwright');
fs.mkdirSync(output, { recursive: true });
const report = {
    passed: false,
    started: new Date().toISOString(),
    errors: [],
    scenes: [],
    checks: [],
    commands: 0,
    inputs: 0,
    transitions: [],
};
const saveReport = () =>
    fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify(report, null, 2) + '\n');
const executablePath =
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
    [
        chromium.executablePath(),
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find((name) => fs.existsSync(name));

function observe(page) {
    page.on('pageerror', (error) => report.errors.push(String(error)));
    page.on('console', (message) => {
        if (message.type() === 'error') report.errors.push(message.text().slice(0, 500));
    });
    page.on('response', (response) => {
        if (response.status() >= 400)
            report.errors.push(response.status() + ' ' + new URL(response.url()).pathname);
    });
}

async function image(page, name) {
    await page.mouse.move(4, 4);
    await page.waitForTimeout(340);
    await page.screenshot({ path: path.join(output, name + '.png') });
    report.scenes.push({ name, ...page.viewportSize() });
}

function controls(page) {
    const ui = () => page.evaluate(() => globalThis.__emberUI.snapshot());
    const state = () => page.evaluate(() => globalThis.__survivalGame.exportState());
    const ready = () =>
        page.waitForFunction(
            () => {
                const s = globalThis.__emberUI?.snapshot();
                return s?.ready && !s.busy && (s.phase !== 'battle' || !s.handMotion?.dealing);
            },
            null,
            { timeout: 45000 }
        );
    async function click(id) {
        await ready();
        // Coordinates change while the camera recenters after a room. Wait for the
        // native transform to settle before reading the hit, without retrying a command.
        if (id.startsWith('enter-') || id.startsWith('gate-preview-') || id === 'challenge-boss')
            await page.waitForFunction(() => !globalThis.__emberUI.snapshot().routeMap?.cameraMoving);
        const current = await ui();
        const hit = current.hits.find((h) => h.enabled && h.id === id);
        assert.ok(
            hit,
            current.phase +
                ' · ' +
                id +
                ' not in ' +
                current.hits.filter((h) => h.enabled).map((h) => h.id)
        );
        const frame = await page.locator('#GameCanvas').boundingBox();
        const scale = Math.min(frame.width / 1440, frame.height / 900);
        const x = frame.x + frame.width / 2 + (hit.x + hit.width / 2 - 720) * scale;
        const y = frame.y + frame.height / 2 + (hit.y + hit.height / 2 - 450) * scale;
        assert.ok(
            x >= 0 && x < page.viewportSize().width && y >= 0 && y < page.viewportSize().height,
            'Hit outside canvas: ' + id + ' (' + x + ', ' + y + ')'
        );
        await page.mouse.click(x, y);
        report.inputs++;
        report.lastInput = { id, x, y };
        await page.evaluate(
            () =>
                new Promise((resolve) =>
                    requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))
                )
        );
    }
    async function reload() {
        const expected = await state();
        await page.reload();
        await ready();
        assert.deepEqual(await state(), expected, 'reload must preserve the exact save boundary');
        report.checks.push('reload ' + expected.phase);
    }
    return { ui, state, ready, click, reload };
}

async function main() {
    const snapshot = require('./qa/web-snapshot.cjs').snapshotWeb(path.join(root, 'build/web-desktop'));
    const temp = fs.mkdtempSync(path.join(output, 'workshop-'));
    const files = {
        buildDirectory: snapshot.directory,
        catalogFile: path.join(temp, 'cards.json'),
        enemyFile: path.join(temp, 'enemies.json'),
        backupDirectory: path.join(temp, 'backups'),
    };
    for (const file of [files.catalogFile, files.enemyFile])
        fs.copyFileSync(path.join(root, 'assets/resources/data', path.basename(file)), file);
    const server = createEditorServer(files);
    let browser;
    let page;
    try {
        server.listen(0, '127.0.0.1');
        await once(server, 'listening');
        const url = 'http://127.0.0.1:' + server.address().port;
        browser = await chromium.launch({
            executablePath,
            headless: true,
            args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
        });
        report.browser = browser.version();
        const run = async (name, width, height, reducedMotion, check) => {
            if (process.argv[2] && process.argv[2] !== name) return;
            report.case = name;
            const record = name === 'foley' && process.env.THE_END_RECORD_MOTION === '1';
            page = await browser.newPage({
                viewport: { width, height },
                reducedMotion,
                ...(record ? { recordVideo: { dir: output, size: { width, height } } } : {}),
            });
            observe(page);
            await check();
            const video = page.video();
            await page.close();
            if (video) {
                report.motion = 'card-motion.webm';
                await video.saveAs(path.join(output, report.motion));
                await video.delete();
            }
            page = null;
            saveReport();
        };
        await run('boot', 1440, 900, 'no-preference', async () => {
            await page.goto(url + '/play/');
            await page.waitForFunction(
                () =>
                    globalThis.cc?.director.getScene()?.getComponentInChildren('GameDirector')?.game
                        ?.phase === 'shelter',
                null,
                { timeout: 45000 }
            );
            assert.ok(
                await page.evaluate(() => !globalThis.__emberUI && !globalThis.__survivalGame)
            );
            report.checks.push('normal URL starts without QA globals');
        });
        // Old bookmarks must still enter the one current game. The full campaign and authoring
        // round trips run in qa/four-suit-web.cjs and test-workshop-web.cjs under npm run test:web.
        await run('entry',1440,900,'reduce',async()=>{
            for(const query of ['','campaign=classic&','cards=live&']) {
                await page.goto(url+'/play/?'+query+'seed=17&save=off');
                const {ready,state}=controls(page);
                await ready();
                assert.equal((await state()).scenarioVersion,5);
                assert.equal((await state()).phase,'shelter');
                assert.equal(await page.evaluate(()=>__survivalGame.content.catalog.recipes.length),0);
            }
            report.checks.push('normal URL and old bookmarks use the current scenario only');
        });
        await run('hand', 1440, 900, 'no-preference', async () => {
            await require('./qa/battle-hand.cjs')(page, url + '/play/', controls(page));
            report.checks.push('hand reveal, drag cancellation, piles, energy and reduced motion');
        });
        await run('foley', 1440, 900, 'no-preference', async () => {
            report.foley = await require('./qa/card-foley.cjs')(
                page,
                url + '/play/',
                controls(page)
            );
            report.checks.push('native draw and discard cues');
        });
        await run('music', 1440, 900, 'reduce', async () => {
            report.music = await require('./qa/labyrinth-audio.cjs')(
                page,
                url + '/play/',
                controls(page)
            );
            report.checks.push('music, mute, loop, reload, defeat and victory');
        });
        assert.ok(report.checks.length);
        assert.deepEqual(report.errors, []);
        report.passed = true;
    } catch (error) {
        report.reason = String(error.stack ?? error).slice(0, 4000);
        if (page) {
            await image(page, 'failure').catch(() => {});
            report.failureHits = await page
                .evaluate(() => globalThis.__emberUI?.snapshot()?.hits?.map((h) => h.id))
                .catch(() => []);
        }
        throw error;
    } finally {
        report.finished = new Date().toISOString();
        saveReport();
        await browser?.close();
        server.closeAllConnections();
        server.close();
        snapshot.dispose();
        if (path.dirname(temp) === output && path.basename(temp).startsWith('workshop-'))
            fs.rmSync(temp, { recursive: true, force: true });
    }
}
main()
    .then(() =>
        console.log(
            JSON.stringify({
                passed: report.passed,
                checks: report.checks,
                commands: report.commands,
                output,
            })
        )
    )
    .catch((error) => {
        console.error(String(error.stack).slice(0, 1800), report.current, report.errors);
        process.exitCode = 1;
    });
