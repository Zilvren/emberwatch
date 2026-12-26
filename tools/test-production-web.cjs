// Native Pink/Cocos input regression. All writes go to a disposable workshop copy or a fresh browser context.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { createEditorServer } = require('./card-editor-server.cjs');
const { openEngine, recordCampaign } = require('../tests/fixtures/campaign.cjs');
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
const engine = openEngine();
const artCount = require('./load-ts.cjs').createLoader()(
    path.join(root, 'assets/game/presentation/IllustrationCatalog.ts')
).MAP_ART.length;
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

async function campaign(page, url, seed, destination) {
    const { ready, ui, state, click, reload } = controls(page);
    await page.goto(url + '/play/?campaign=classic&seed=' + seed + '&save=on');
    await ready();
    const reference = new engine.GameSession(seed);
    const { commands, outcome } = recordCampaign(engine, seed, destination);
    const regular = destination === 'boss';
    const screenshot = (name) => image(page, destination + '-' + name);
    const seen = new Set();
    const onceHere = (name) => {
        if (seen.has(name)) return false;
        seen.add(name);
        return true;
    };
    if (regular) {
        const initial = await state();
        await screenshot('camp');
        await click('camp-journal');
        assert.equal((await ui()).campPage, 'camp-journal');
        await screenshot('journal');
        await click('camp-back');
        await click('camp-gate');
        await click('entry-tier-low');
        await click('modal-close');
        assert.deepEqual(await state(), initial);
        report.checks.push('entry cancel is free');
    }
    for (let index = 0; index < commands.length; index++) {
        const command = commands[index];
        report.current = { seed, destination, index, command };
        const before = await ui();
        if (command.type === 'start') {
            await click('camp-gate');
            if (regular) await screenshot('entry');
            await click('entry-tier-standard');
            await click('entry-confirm');
        } else if (command.type === 'enter-node') {
            await click('enter-' + command.id);
        } else if (command.type === 'breach-gate') {
            await click('gate-preview-' + command.edgeId);
            assert.ok((await ui()).routeMap.previewPopup);
            if (regular) {
                const initial = await state();
                await screenshot('gate');
                await click('gate-cancel');
                assert.deepEqual(await state(), initial);
                await click('gate-preview-' + command.edgeId);
                report.checks.push('gate cancel is free');
            }
            await click('gate-breach-' + command.edgeId);
        } else if (command.type === 'discover') {
            if (command.kind === null) await click('rewards-done');
            else {
                const pick = reference.view.rewards.cards.indexOf(command.kind);
                await click('reward-select-' + pick);
                await click('discover-confirm');
            }
        } else if (command.type === 'play-card') {
            const kind = before.hand.find((card) => card.id === command.id).kind;
            const targeted = reference.view.content.cards[kind].effect.type === 'damage';
            await click('card-' + command.id);
            if (targeted) {
                assert.equal((await ui()).selectedCard, command.id);
                if (regular && onceHere('aim')) await screenshot('aim');
                await click(command.target ? 'enemy-target-' + command.target : 'enemy-target');
            }
        } else if (command.type === 'enemy-action') await click('end-turn');
        else if (command.type === 'challenge-boss') await click('map-challenge-boss');
        else if (command.type === 'choose-map-exit') await click('map-extract-camp');
        else if (command.type === 'rest' || command.type === 'finish-rest')
            await click(command.type === 'rest' ? 'rest-heal' : 'rest-done');
        else throw new Error('Unhandled command ' + command.type);
        const run = (cmd) => {
            const result = reference.execute(cmd);
            assert.ok(result.ok, result.message);
            report.commands++;
        };
        run(command);
        // Native end-turn owns every remaining enemy action. Defeat transitions also own retry.
        while (
            reference.view.battle?.pendingEnemy !== undefined ||
            reference.view.phase === 'failure'
        )
            run(commands[++index]);
        await ready();
        if (reference.view.phase === 'map') await page.waitForTimeout(200);
        const after = await ui();
        assert.equal(after.saveWarning, '', 'save failure');
        const actual = await state(),
            expected = reference.game.exportState();
        assert.deepEqual(
            actual,
            expected,
            'native command mismatch at ' + index + ' ' + command.type
        );
        if (before.phase !== after.phase)
            report.transitions.push([index, before.phase, after.phase]);
        if (after.phase === 'map' && onceHere('map')) {
            await page.waitForFunction(
                (count) => __emberUI.snapshot().routeMap?.loadedArt === count,
                artCount
            );
            const map = (await ui()).routeMap;
            assert.equal(map.mode, 'extraction-tree60-handpainted');
            (report.mapPaints ??= {})[destination] = map.paintCount;
            await screenshot('map');
            if (regular) {
                const zoom = map.zoom;
                await page.mouse.move(560, 395);
                await page.mouse.wheel(0, -120);
                await page.waitForFunction((z) => __emberUI.snapshot().routeMap.zoom !== z, zoom);
                await page.mouse.wheel(0, 120);
                await page.waitForFunction(
                    (z) => Math.abs(__emberUI.snapshot().routeMap.zoom - z) < 0.01,
                    zoom
                );
                assert.deepEqual(await state(), expected);
                report.checks.push('wheel zoom preserves game state');
                await reload();
                await page.waitForFunction(
                    (count) => __emberUI.snapshot().routeMap?.loadedArt === count,
                    artCount
                );
            }
        }
        if (after.phase === 'rewards' && onceHere('rewards')) {
            await screenshot('reward');
            if (regular) await reload();
        }
        if (after.phase === 'battle' && onceHere('battle')) {
            await screenshot('battle');
            if (regular) {
                await click('draw-pile');
                assert.equal((await ui()).overlay, 'draw-pile');
                await screenshot('draw');
                await click('modal-close');
                assert.deepEqual(await state(), expected);
            }
        }
        if (regular && after.phase === 'battle' && actual.battle.turn > 1 && onceHere('turn')) {
            await reload();
            await page.emulateMedia({ reducedMotion: 'reduce' });
            await page.waitForFunction(() => __emberUI.snapshot().reducedMotion === true);
            report.checks.push('motion preference at turn boundary');
        }
        if (actual.battle?.companions && onceHere('pair')) {
            await screenshot('pair');
            await reload();
        }
        if (regular && command.type === 'challenge-boss') await screenshot('challenge');
    }
    await screenshot('return');
    assert.equal((await state()).day, 2);
    assert.equal(outcome, destination === 'loss' ? 'failure' : 'shelter');
    await reload();
    report.checks.push(destination + ' complete');
    saveReport();
}

async function checkWorkshop(page, url, files) {
    await page.goto(url + '/?page=enemies');
    await page.waitForSelector('#enemy-editor [data-field="attack"]', { timeout: 15000 });
    await page.selectOption('#enemy-selector', 'ash-moth');
    const cardsBefore = fs.readFileSync(files.catalogFile, 'utf8');
    const enemiesBefore = JSON.parse(fs.readFileSync(files.enemyFile, 'utf8'));
    const row = enemiesBefore.plans['ash-moth'];
    const save = async () => {
        const response = page.waitForResponse(
            (r) => r.url().endsWith('/api/enemies') && r.request().method() === 'PUT'
        );
        await page.click('#save');
        assert.equal((await response).status(), 200);
        await page.waitForSelector('#save:disabled');
    };
    const attack = page.locator('#enemy-editor [data-field="attack"]');
    assert.equal(Number(await attack.inputValue()), (row.override ?? row).attack);
    await attack.fill(String(Number(await attack.inputValue()) + 1));
    await save();
    assert.equal(fs.readFileSync(files.catalogFile, 'utf8'), cardsBefore);
    assert.equal(
        JSON.parse(fs.readFileSync(files.enemyFile, 'utf8')).plans['ash-moth'].override.attack,
        (row.override ?? row).attack + 1
    );
    await page.reload();
    await page.waitForSelector('#enemy-editor [data-field="attack"]');
    await page.selectOption('#enemy-selector', 'ash-moth');
    await page.click('[data-enemy-edit="reset"]');
    assert.equal(Number(await attack.inputValue()), row.attack);
    await save();
    assert.equal(
        JSON.parse(fs.readFileSync(files.enemyFile, 'utf8')).plans['ash-moth'].override,
        undefined
    );
    // Test joint editing in an isolated copy. The browser never receives a writable production file.
    await page.goto(url + '/?page=rewards');
    await page.waitForSelector('#reward-grid input');
    await page.locator('#reward-grid label').first().click();
    await page.locator('[data-page="enemies"]').click();
    await attack.fill(String(row.attack + 1));
    const saved = page.waitForResponse(
        (r) => r.url().endsWith('/api/workshop') && r.request().method() === 'PUT',
        { timeout: 10000 }
    );
    await page.click('#save');
    assert.equal((await saved).status(), 200);
    assert.notEqual(fs.readFileSync(files.catalogFile, 'utf8'), cardsBefore);
    await page.click('#play');
    const frame = page.frames().find((f) => f.parentFrame());
    await frame.waitForFunction(() => globalThis.__emberUI?.snapshot()?.ready, null, {
        timeout: 45000,
    });
    assert.equal(
        await frame.evaluate(
            () => __survivalGame.content.enemies.plans['ash-moth'].override.attack
        ),
        row.attack + 1
    );
    await page.click('#close-game');
    report.checks.push('workshop isolated save, reset, mixed save and live native load');
}

async function main() {
    const temp = fs.mkdtempSync(path.join(output, 'workshop-'));
    const files = {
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
        await run('workshop', 1440, 900, 'reduce', () => checkWorkshop(page, url, files));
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
        await run('boss', 1440, 900, 'no-preference', () => campaign(page, url, 17, 'boss'));
        await run('rift', 1024, 768, 'reduce', () => campaign(page, url, 33, 'rift'));
        await run('loss', 1024, 768, 'reduce', () => campaign(page, url, 19, 'loss'));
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
        server.close();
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
