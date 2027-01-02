// Exercise the real M3 map and combat stage in an isolated browser profile.
const openRewardOffer = require('./reward-offer.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium, devices } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const { useHandCard } = require('./hand-gesture.cjs');
const root = path.resolve(__dirname, '../..');
const output = path.resolve(root, process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright', 'highland');
assert.ok(output.startsWith(path.join(root, 'output/playwright') + path.sep));
const load = require('../load-ts.cjs').createGameLoader();
const moduleAt = (file) => load(path.join(root, 'assets/game', file + '.ts'));
const { GameSession } = moduleAt('application/GameSession');
const { FourSuitSaves } = moduleAt('infrastructure/FourSuitSaves');
const { FOUR_SUIT_SCENARIO } = moduleAt('core/content/GameScenario');
const { expeditionPainting, surfaceBattleTitle } = moduleAt('presentation/IllustrationCatalog');
const { scenes } = require('../../assets/config/presentation/battle-breeze.json');
const { decide } = require('../balance/four-suit.cjs');
const { SurvivalGame } = moduleAt('core/SurvivalGame');
const cases = [
    ['field', '风过花坡', 'b0-n6'],
    ['pass', '夹岩隘口', 'b2-n4'],
    ['north', '雾松北湖', 'b3-n13'],
    ['beach', '月白石滩', 'b1-n12'],
    ['steps', '环台石阶', 'b0-n0'],
    ['summit', '星辉台顶', 'core-boss'],
    ['pine', 'surface', 'b0-n7'],
    ['bluff', 'slate-shelf', 'b1-n9'],
    ['bank', 'reed-bank', 'b1-n11'],
];
fs.mkdirSync(output, { recursive: true });
const write = (name, data) =>
    fs.writeFileSync(path.join(output, name + '.json'), JSON.stringify(data, null, 2));

// All routes are revealed in this fixture. The game decides if the selected edge is legal.
function fixture(id) {
    const session = new GameSession(2, undefined, FOUR_SUIT_SCENARIO);
    assert.ok(session.execute({ type: 'start', tier: 'standard' }).ok);
    const state = session.game.exportState(),
        ext = state.extractionMap;
    const { map } = ext;
    const node = map.nodes.find((n) => n.id === id);
    assert.ok(['monster', 'elite', 'boss'].includes(node.role));
    const edge = map.edges.find((e) => e.from === id || e.to === id);
    const from = edge.from === id ? edge.to : edge.from;
    ext.currentNodeId = from;
    ext.revealedSectors = map.sectors.map((s) => s.id);
    ext.exploredNodeIds = [...new Set([map.startNodeId, from])];
    const store = new Map();
    const save = new FourSuitSaves({
        getItem: (key) => store.get(key) ?? null,
        setItem: (k, v) => store.set(k, v),
    });
    save.save(state);
    assert.equal(save.warning, '');
    assert.ok(save.load().state);
    return { key: save.key, text: store.get(save.key), from };
}
const ready = async (page, phase) => {
    await page.waitForFunction(
        (expected) => {
            const s = window.__emberUI?.snapshot();
            return (
                s?.ready &&
                !s.busy &&
                (!expected || s.phase === expected) &&
                (s.phase !== 'battle' || !s.handMotion?.dealing)
            );
        },
        phase,
        { timeout: 35000 }
    );
    await page.evaluate(
        () =>
            new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))
    );
};
async function click(page, id, touch) {
    const h = await page.evaluate(
        (k) => __emberUI.snapshot().hits.find((a) => a.enabled && a.id === k),
        id
    );
    assert.ok(h, 'missing ' + id);
    const f = await page.locator('#GameCanvas').boundingBox();
    const k = Math.min(f.width / 1440, f.height / 900);
    const x = f.x + f.width / 2 + (h.x + h.width / 2 - 720) * k,
        y = f.y + f.height / 2 + (h.y + h.height / 2 - 450) * k;
    assert.ok(x >= 0 && x < f.width && y >= 0 && y < f.height, id + ' outside map');
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
}
const state = (page) => page.evaluate(() => __survivalGame.exportState());
const reload = async (page, phase, key) => {
    const before = await state(page);
    await page.reload();
    await ready(page, phase);
    assert.deepEqual(await state(page), before);
    await scene(page, key);
};
async function finishFight(page, key, shot) {
    // Use the game's existing policy only to choose cards. All actions go through the HUD.
    const clock = await page.evaluate(() => {
        window.originalWind = cc.director
            .getScene()
            .getComponentInChildren('GameDirector').renderer.breeze.current.scene;
        return originalWind.elapsed;
    });
    let actions = 0;
    while (++actions < 110) {
        const s = await state(page);
        if (s.phase !== 'battle') break;
        const [command, id, slot] = decide(SurvivalGame.fromState(s), 'balanced');
        if (command === 'endTurn') {
            await click(page, 'end-turn');
        } else if (command === 'play') {
            const point = async () =>
                page.evaluate((key) => {
                    const d = cc.director.getScene().getComponentInChildren('GameDirector');
                    const p = d.hand.getCard(key).titleLabel.node.worldPosition;
                    const box = cc.game.canvas.getBoundingClientRect();
                    const k = Math.min(box.width / 1440, box.height / 900);
                    return [box.left + box.width / 2 + (p.x - d.node.worldPosition.x) * k,
                        box.top + box.height / 2 - (p.y - d.node.worldPosition.y) * k];
                }, id);
            await page.mouse.move(...(await point()));
            await page.waitForFunction(
                (key) =>
                    cc.director
                        .getScene()
                        .getComponentInChildren('GameDirector')
                        .hand.getCard(key)
                        ?.inspect().hovered,
                id,
                { timeout: 3500 }
            );
            const [x, y] = await point();
            await useHandCard(page, id, x, y - 18);
            await ready(page);
            if (await page.evaluate(() => !!__emberUI.snapshot().selectedCard))
                await click(page, slot === 1 ? 'enemy-target-1' : 'enemy-target');
            await page.mouse.move(2, 2);
        } else {
            assert.equal(command, 'resolveCombatChoice');
            if (id === 'skip' || id === 'cancel') await page.keyboard.press('Escape');
            else {
                const idx = s.battle.suit.choice.options.findIndex((o) => o.id === id);
                assert.ok(idx >= 0 && idx < 10);
                await page.keyboard.press(String((idx + 1) % 10));
            }
        }
        await ready(page);
        assert.ok((await state(page)).revision > s.revision, 'stalled ' + command);
    }
    assert.equal((await state(page)).phase, 'rewards');
    const after = await scene(page, key);
    assert.ok(after.t > clock);
    const rewardState = await state(page);
    const title = surfaceBattleTitle(rewardState, rewardState.extractionMap.currentNodeId);
    const caption = await page.evaluate(
        () =>
            cc.director
                .getScene()
                .getComponentInChildren('GameDirector')
                .renderer.activeScreen.getComponentsInChildren('UIValue')
                .find((v) => v.key === 'rewards/text0')
                .getComponent(cc.Label).string
    );
    assert.ok(caption.includes(title), caption + ' / ' + title);
    assert.ok(
        await page.evaluate(
            () =>
                originalWind ===
                cc.director.getScene().getComponentInChildren('GameDirector').renderer.breeze
                    .current.scene
        )
    );
    await shot('-rewards');
    await reload(page, 'rewards', key);
    for (let pick = 0; pick < 2 && (await state(page)).rewards?.cards.length; pick++) {
        await openRewardOffer(page, (id) => click(page, id));
        await click(page, 'reward-select-0');
        await ready(page);
    }
    await click(page, 'victory-continue');
    await ready(page, 'map');
    assert.ok(
        await page.evaluate(
            () =>
                !cc.director.getScene().getComponentInChildren('GameDirector').renderer.breeze
                    .current
        )
    );
    return {
        caption,
        actions: actions - 1,
        clock: [clock, after.t],
        rewardsSameInstance: true,
        rewardsRestored: true,
        released: true,
    };
}

async function reduce(page, key) {
    const before = await scene(page, key);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(
        () => {
            const r = cc.director.getScene().getComponentInChildren('GameDirector').renderer;
            return (
                __emberUI.snapshot().reducedMotion &&
                !r.breeze.current &&
                r.shoulder.backdrop.enabled
            );
        },
        null,
        { timeout: 4500 }
    );
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const after = await scene(page, key);
    assert.ok(after.t > before.t);
    return { staticFallback: true, resume: [before.t, after.t] };
}
async function scene(page, expected) {
    await page.waitForFunction(
        () => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            const w = d.renderer.breeze.current?.scene;
            return (
                w?.source &&
                w.opacity.opacity === 255 &&
                !w.source.enabled &&
                w.root.activeInHierarchy
            );
        },
        null,
        { timeout: 8000 }
    );
    const stats = await page.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const b = d.renderer.breeze.current.scene;
        const plate =
            d.game.phase === 'battle' ? d.renderer.shoulder.backdrop : d.renderer.rewards.backdrop;
        return {
            name: plate.spriteFrame.name,
            animated: b.spec.planes,
            t: b.elapsed,
            anchorCount: b.branches.length,
            attached: b.root.parent === plate.node && b.source === plate,
            angles: b.branches.map((p) => p.node.angle),
            scaledSize: [b.size.width, b.size.height],
            shared: b.sprites[0].sprite.spriteFrame === plate.spriteFrame,
        };
    });
    const current = await state(page);
    assert.equal(expeditionPainting(current), expected);
    assert.deepEqual(stats.animated, scenes[expected].planes);
    assert.equal(stats.anchorCount, scenes[expected].branches.length);
    assert.ok(stats.attached);
    if (scenes[expected].terrain?.sky) assert.ok(stats.shared);
    return stats;
}
async function verify(browser, url, [slug, key, id], phone) {
    const mobile = phone
        ? { ...devices['Pixel 5'], viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 }
        : { viewport: { width: 1440, height: 900 } };
    const page = await browser.newPage({ ...mobile, reducedMotion: 'no-preference' });
    const label = slug + (phone ? '-phone' : '');
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
        if (m.type() === 'error' || /\[battle\]|failed to compile|invalid shader/i.test(m.text()))
            errors.push(m.text().slice(0, 450));
    });
    page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    const shot = (suffix) => page.screenshot({ path: path.join(output, label + suffix + '.png') });
    const save = fixture(id);
    try {
        await page.addInitScript(({ key, text }) => {
            if (!localStorage.getItem(key)) localStorage.setItem(key, text);
        }, save);
        // Load the isolated fixture directly instead of entering the title's slot picker.
        await page.goto(url + '?qa=1&save=on');
        await ready(page, 'map');
        const initial = await state(page);
        assert.equal(initial.extractionMap.currentNodeId, save.from);
        await click(page, 'enter-' + id, phone);
        if (id === 'core-boss') {
            await page.waitForFunction(
                () => __survivalGame.exportState().extractionMap.currentNodeId === 'core-boss'
            );
            await ready(page, 'map');
            await click(page, 'map-challenge-boss', phone);
        }
        await ready(page, 'battle');
        if (!phone) await page.mouse.move(2, 2);
        const a = await scene(page, key);
        await page.waitForTimeout(500);
        const b = await scene(page, key);
        assert.ok(b.t > a.t);
        assert.ok(b.angles.some((angle, i) => Math.abs(angle - a.angles[i]) > 0.04));
        await shot('');
        const report = {
            label,
            key,
            id,
            from: save.from,
            elapsed: [a.t, b.t],
            anchors: a.anchorCount,
            errors,
        };
        if (process.argv.includes('--record')) {
            const frameState = await state(page);
            const movie = await require('./record-highland.cjs').record(page, output, label);
            assert.deepEqual(await state(page), frameState);
            write(label + '-movie', movie);
            console.log('recorded', label, movie.frames, movie.elapsed);
        }
        if (process.argv.includes('--resume')) {
            await reload(page, 'battle', key);
            report.battleRestored = true;
            report.motion = await reduce(page, key);
        }
        if (process.argv.includes('--win')) report.reward = await finishFight(page, key, shot);
        assert.deepEqual(errors, []);
        if (!process.argv.includes('--record')) write(label, report);
        console.log(label, id, key, report.anchors, 'OK');
        return report;
    } catch (e) {
        console.error(
            label,
            errors.slice(0, 4),
            await page.evaluate(() => window.__emberUI?.snapshot()?.phase).catch(() => null)
        );
        await shot('-error').catch(() => {});
        throw e;
    } finally {
        await page.close();
    }
}
async function main() {
    const server = servePreview({
        directory: path.join(root, 'build/web-desktop'),
        port: 0,
        label: 'Highland',
    });
    await once(server, 'listening');
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        const filter = process.argv.slice(2).filter((s) => !s.startsWith('--'));
        const chosen = filter.length ? cases.filter(([slug]) => filter.includes(slug)) : cases;
        assert.ok(chosen.length);
        for (const item of chosen)
            await verify(browser, url, item, process.argv.includes('--phone'));
        if (
            process.argv.includes('--record') &&
            cases.slice(0, 6).every((item) => chosen.includes(item))
        )
            require('./record-highland.cjs').reel(output);
    } finally {
        await browser.close();
        server.close();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
