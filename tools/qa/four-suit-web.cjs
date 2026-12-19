'use strict';
// Observe the native Web Desktop game. The pilot reads diagnostic snapshots but acts only through real controls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const { decide } = require('../balance/four-suit.cjs');
const loader = require('../load-ts.cjs').createGameLoader();
const root = path.resolve(__dirname, '../..');
const { SurvivalGame } = loader(path.join(root, 'assets/game/core/SurvivalGame.ts'));
const directory = path.join(root, 'build/web-desktop');
const evidence = process.env.PLAYWRIGHT_EVIDENCE_DIR;
const output = evidence ? path.resolve(root, evidence, 'four-suit') :
    path.join(root,'output/verification/four-suit-rebuild');
if (evidence && !output.startsWith(path.join(root,'output/playwright')+path.sep))
    throw new Error('Test evidence must stay within the project output directory.');
const executablePath =
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
    [
        chromium.executablePath(),
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find((p) => fs.existsSync(p));
const report = { inputs: [], screens: [], errors: [], warnings: [], reloads: 0 };
fs.mkdirSync(output, { recursive: true });

async function verify(page, url) {
    page.on('pageerror', (e) => report.errors.push(e.stack || e.message));
    page.on('console', (m) => {
        if (m.type() === 'error') report.errors.push(m.text());
        if (m.type() === 'warning' && !/WebGL|AudioContext|GPU stall|deprecated/.test(m.text()))
            report.warnings.push(m.text().slice(0, 250));
    });
    page.on('response', (r) => {
        if (r.status() >= 400) report.errors.push(r.status() + ' ' + r.url());
    });
    const ui = () => page.evaluate(() => __emberUI.snapshot());
    const state = () => page.evaluate(() => __survivalGame.exportState());
    const ready = async () => {
        await page.waitForFunction(
            () => {
                const s = globalThis.__emberUI?.snapshot();
                return s?.ready && !s.busy && (s.phase !== 'battle' || !s.handMotion?.dealing);
            },
            null,
            { timeout: 45000 }
        );
        await page.evaluate(
            () =>
                new Promise((resolve) =>
                    requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))
                )
        );
    };
    const open = async (query) => {
        await page.goto(url + '/?' + query);
        await ready();
        assert.equal((await state()).scenarioVersion, 2);
    };
    const shot = async (name) => {
        await page.mouse.move(3, 3);
        await page.waitForTimeout(230);
        await page.screenshot({ path: path.join(output, name + '.png') });
        report.screens.push(name);
    };
    const click = async (id, idx = 0) => {
        await ready();
        const s = await ui();
        const h = s.hits.filter((item) => item.enabled && item.id === id)[idx];
        assert.ok(h, id + ' missing in ' + s.hits.filter((v) => v.enabled).map((v) => v.id));
        const frame = await page.locator('#GameCanvas').boundingBox();
        const k = Math.min(frame.width / 1440, frame.height / 900);
        const x = frame.x + frame.width / 2 + (h.x + h.width / 2 - 720) * k;
        const y = frame.y + frame.height / 2 + (h.y + h.height / 2 - 450) * k;
        assert.ok(
            x >= frame.x && x < frame.x + frame.width && y >= frame.y && y < frame.y + frame.height,
            id + ' outside game'
        );
        report.inputs.push(id);
        await page.mouse.click(x, y);
        await ready();
    };
    const reload = async () => {
        const before = await state();
        assert.equal((await ui()).saveWarning, '');
        await page.reload();
        await ready();
        assert.deepEqual(await state(), before);
        report.reloads++;
    };
    const take = async (name) => {
        for (let n = 0; n < 2 && (await state()).rewards; n++) {
            const st = await state();
            await click('reward-select-0');
            const info = await ui();
            assert.equal(info.rewardSelection, 0);
            await shot(name + '-' + n);
            await click('discover-confirm');
            assert.ok((await state()).cards.some((c) => c.kind === st.rewards.cards[0]));
        }
    };
    const play = async (id, slot) => {
        const pos = await page.evaluate((id) => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            const hand = d.hand.getCard(id);
            const title = hand.titleLabel.node.worldPosition;
            return { x: title.x, y: 900 - title.y };
        }, id);
        await page.mouse.move(pos.x, pos.y);
        await page.waitForFunction(
            (id) =>
                cc.director
                    .getScene()
                    .getComponentInChildren('GameDirector')
                    .hand.getCard(id)
                    ?.inspect().hovered,
            id,
            { timeout: 3000 }
        );
        const face = await page.evaluate((id) => {
            const card = cc.director
                .getScene()
                .getComponentInChildren('GameDirector')
                .hand.getCard(id);
            const title = card.titleLabel.node.worldPosition;
            return {
                x: title.x,
                y: 900 - title.y,
                centered: card.titleLabel.node.position.x === 0,
            };
        }, id);
        assert.ok(face.centered);
        report.inputs.push('card:' + id);
        await page.mouse.click(face.x, face.y - 20);
        await ready();
        if ((await ui()).selectedCard) await click(slot === 1 ? 'enemy-target-1' : 'enemy-target');
        await page.mouse.move(4, 4);
    };
    let restoredChoice = false;
    async function winFight() {
        for (let count = 0; count < 40; count++) {
            await ready();
            const current = await state();
            if (current.phase !== 'battle') break;
            const g = SurvivalGame.fromState(current);
            const [name, id, slot] = decide(g, 'balanced');
            if (name === 'resolveCombatChoice') {
                if (!restoredChoice) {
                    await shot('pick-suit');
                    await reload();
                    restoredChoice = true;
                }
                const index = current.battle.suit.choice.options.findIndex((o) => o.id === id);
                assert.ok(index >= 0);
                report.inputs.push('answer:' + id);
                await page.keyboard.press(String((index + 1) % 10));
            } else if (name === 'endTurn') await click('end-turn');
            else await play(id, slot);
            await ready();
            assert.ok((await state()).revision > current.revision, name + ' did not advance');
        }
        assert.equal((await state()).phase, 'rewards');
    }

    await open('seed=17&save=on');
    await shot('home');
    for (const name of ['skills', 'keeper', 'warehouse', 'journal']) {
        await click('camp-' + name);
        assert.equal((await ui()).campPage, 'camp-' + name);
        await shot('home-' + name);
        await click('camp-back');
    }
    await click('settings');
    await click('help');
    await shot('manual');
    await click('modal-close');
    await click('modal-close');
    await click('camp-gate');
    await shot('depart');
    await click('entry-confirm');
    await shot('onion');
    const g = await state();
    assert.equal(g.cards.length, 12);
    assert.equal(g.extractionMap.map.nodes.length, 60);
    await reload();
    await click('enter-b0-n7');
    await take('find');
    await click('bag');
    await shot('run-deck');
    await click('modal-close');
    await click('enter-b0-n6');
    await shot('fight');
    await reload();
    await page.mouse.click(174, 150);
    await shot('rules');
    await page.keyboard.press('Escape');
    await winFight();
    await take('reward');
    await click('enter-b0-n13');
    assert.equal((await state()).phase, 'rest');
    await shot('campfire');
    await click('rest-synthesis');
    await shot('campfire-list');
    await click('campfire-card');
    await shot('campfire-upgrade');
    await click('campfire-remove');
    await shot('campfire-remove');
    await click('campfire-cancel');
    assert.ok(!(await state()).extractionMap.restAction);
    await click('rest-synthesis');
    await click('campfire-card');
    await click('campfire-confirm');
    assert.equal((await state()).extractionMap.restAction, 'upgrade');
    await reload();
    await shot('campfire-spent');
    await click('rest-extract');
    await shot('homecoming');
    const returned = await state();
    assert.equal(returned.day, 2);
    assert.equal(returned.phase, 'shelter');
    assert.ok(returned.settlement.returnedCards > 0);
    await reload();
    await click('camp-gate');
    await click('entry-confirm');
    assert.equal((await state()).cards.length, 12);
    assert.equal((await state()).day, 2);

    await open('seed=17&save=off&preview=encounter&enemy=s01&partner=s02');
    await shot('two-enemies');
    const first = await state();
    assert.equal(first.battle.companions.length, 1);
    const c = first.battle.hand.find((c) => c.kind.startsWith('suit_b1'));
    await play(c.id, 1);
    const after = await state();
    assert.equal(after.battle.hp, first.battle.hp);
    assert.ok(after.battle.companions[0].hp < first.battle.companions[0].hp);
    await click('end-turn');
    await ready();
    assert.equal((await state()).battle.turn, 2);
    await open('seed=3&save=off&preview=encounter&enemy=b01');
    await shot('boss-door');
    await page.setViewportSize({ width: 1280, height: 720 });
    await shot('boss-16x9');
    await page.setViewportSize({ width: 1024, height: 768 });
    await shot('boss-4x3');

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await open('seed=8&save=off&preview=encounter&enemy=b12');
    // Let full native actions run through the loss transition.
    for (let round = 0; round < 10 && (await state()).phase === 'battle'; round++) {
        await click('end-turn');
    }
    await page.waitForFunction(
        () => __emberUI.snapshot().phase === 'shelter' && !__emberUI.snapshot().busy
    );
    assert.equal((await state()).day, 2);
    await shot('retry');
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // Check a real first-layer completion produced by the rule pilot, without altering the game or real storage.
    const { expedition } = require('../balance/four-suit.cjs');
    const { FourSuitSaves } = loader(
        path.join(root, 'assets/game/infrastructure/FourSuitSaves.ts')
    );
    const values = new Map();
    const store = new FourSuitSaves({
        getItem: (k) => values.get(k) ?? null,
        setItem: (k, v) => values.set(k, v),
    });
    expedition(1, 'careful', 'standard', 'boss', {
        record: (g) => {
            if (g.canDescendDeeper) store.save(g.exportState());
        },
    });
    const body = values.get(store.key);
    assert.ok(body);
    const seedSave = () =>
        page.evaluate(({ key, body }) => localStorage.setItem(key, body), { key: store.key, body });
    await seedSave();
    await open('seed=1&save=on');
    await shot('first-clear');
    const beforeDescent = await state();
    await click('map-descend');
    const afterDescent = await state();
    assert.equal(afterDescent.extractionMap.stage, 2);
    assert.equal(beforeDescent.health, afterDescent.health);
    assert.deepEqual(beforeDescent.cards, afterDescent.cards);
    await reload();
    await shot('second-layer');
    await seedSave();
    await open('seed=1&save=on');
    await click('map-extract-camp');
    assert.equal((await state()).mapClears['ashen-labyrinth'], 1);
    await shot('clear-return');

    // Observe the three authored aspect treatments, including the old portrait binding.
    for (const [width, height, label] of [
        [900, 920, 'portrait'],
        [1990, 800, 'panorama'],
    ]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(250);
        await click('camp-skills');
        const frame = await page.locator('#GameCanvas').boundingBox();
        assert.ok(Math.abs(frame.width - width) < 2 && Math.abs(frame.height - height) < 2);
        await shot('skills-' + label);
        await click('camp-back');
    }
    assert.deepEqual(report.errors, []);
}

async function main() {
    const server = servePreview({ directory, port: 0, label: 'Four-suit QA' });
    await once(server, 'listening');
    let browser;
    try {
        browser = await chromium.launch({
            headless: true,
            executablePath,
            args: ['--enable-unsafe-swiftshader'],
        });
        const page = await browser.newPage({
            viewport: { width: 1440, height: 900 },
            deviceScaleFactor: 1,
            reducedMotion: 'reduce',
        });
        try {
            await verify(page, 'http://127.0.0.1:' + server.address().port);
            report.passed = true;
        } catch (e) {
            report.passed = false;
            report.failure = e.message;
            await page.screenshot({ path: path.join(output, 'error.png') });
            throw e;
        }
    } finally {
        fs.writeFileSync(path.join(output, 'web-check.json'), JSON.stringify(report, null, 2));
        console.log(
            JSON.stringify({
                passed: report.passed,
                last: report.inputs.slice(-4),
                inputs: report.inputs.length,
                shots: report.screens.length,
                errors: report.errors.slice(0, 3),
            })
        );
        if (browser) await browser.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
