'use strict';
const openRewardOffer = require('./reward-offer.cjs');
const plateau = require('./plateau-opening.cjs');
// Exercise the Pink export using only standard Gamepad samples. Read diagnostics, never trigger UI handlers.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const { snapshotWeb } = require('./web-snapshot.cjs');
const { decide, expedition } = require('../balance/four-suit.cjs');
const root = path.resolve(__dirname, '../..');
const load = require('../load-ts.cjs').createGameLoader();
const { SurvivalGame } = load(path.join(root, 'assets/game/core/SurvivalGame.ts'));
const out = path.resolve(root, process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright', 'gamepad');
assert.ok(out.startsWith(path.join(root, 'output/playwright') + path.sep));
const report = { actions: [], errors: [], screens: [] };

async function exercise(page, origin) {
    page.on('pageerror', (error) => report.errors.push(error.stack));
    page.on('console', (event) => {
        if (event.type() === 'error') report.errors.push(event.text().slice(0, 350));
    });
    await page.addInitScript(() => {
        const pad = (window.testController = {
            index: 2,
            mapping: 'standard',
            connected: true,
            id: 'QA standard controller',
            axes: [0, 0, 0, 0],
            buttons: Array.from({ length: 17 }, () => ({
                pressed: false,
                touched: false,
                value: 0,
            })),
        });
        Object.defineProperty(navigator, 'getGamepads', {
            value: () => [null, null, pad.connected ? pad : null, null],
        });
        window.framesForPad = async (count) => {
            for (let i = 0; i < count; i++)
                await new Promise((resolve) =>
                    cc.director.once(cc.Director.EVENT_AFTER_UPDATE, () => resolve())
                );
        };
    });
    const ui = () => page.evaluate(() => __emberUI.snapshot());
    const state = () => page.evaluate(() => __survivalGame.exportState());
    const ready = async () => {
        await page.waitForFunction(
            () => {
                const s = globalThis.__emberUI?.snapshot();
                return s?.ready && !s.busy && !s.handMotion?.dealing;
            },
            null,
            { timeout: 60000 }
        );
        await page.evaluate(() => framesForPad(2));
    };
    const tap = async (button, frames = 2) => {
        await page.evaluate(
            async ([index, count]) => {
                const b = testController.buttons[index];
                b.pressed = true;
                b.value = 1;
                await framesForPad(count);
                b.pressed = false;
                b.value = 0;
                await framesForPad(2);
            },
            [button, frames]
        );
        await ready();
        const s = await ui();
        const pad = s.gamepad;
        report.actions.push([button, s.phase, pad?.scope, pad?.id, pad?.payload]);
        assert.deepEqual(report.errors, []);
        return pad;
    };
    const open = async (query) => {
        await page.goto(origin + '/?' + query);
        await ready();
        assert.ok(await tap(0), 'first press should reveal focus');
    };
    const shot = async (name) => {
        const overlays = await page.evaluate(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            const focus = d.node.getChildByName('GamepadFocus');
            return {
                labels: focus.getComponentsInChildren(cc.Label).length,
                targetGuide: d.scene.screens.battle.getChildByName('TargetGuide').activeInHierarchy,
            };
        });
        assert.deepEqual(overlays, { labels: 0, targetGuide: false });
        await page.screenshot({ path: path.join(out, name + '.png') });
        report.screens.push(name);
    };
    const focus = async (id, payload) => {
        let pad = (await ui()).gamepad;
        const max = pad?.order.length ?? 0;
        for (let i = 0; i <= max; i++) {
            if (pad?.id === id && (payload === undefined || pad.payload === payload)) return;
            const idx = pad?.order.findIndex(
                (key) =>
                    key === id + '/' + (payload ?? '') ||
                    (payload === undefined && key.startsWith(id + '/'))
            );
            assert.ok(idx >= 0, 'Missing ' + id + ' ' + payload + ' in ' + JSON.stringify(pad));
            const current = pad.order.indexOf(pad.id + '/' + (pad.payload ?? ''));
            pad = await tap((idx - current + max) % max <= max / 2 ? 5 : 4);
        }
        assert.fail('Could not reach ' + id);
    };
    const click = async (id, payload) => {
        await focus(id, payload);
        return tap(0);
    };
    const answerChoice = async (choice, id) => {
        const order = (await ui()).gamepad.order;
        if (id.startsWith('colors:')) {
            for (const suit of id.slice('colors:'.length)) {
                await click('Suit-' + suit);
                assert.ok((await state()).battle.suit.choice);
            }
            return click('PlaceWager');
        }
        if (order.includes('Suit-' + id + '/')) return click('Suit-' + id);
        if (id === 'skip' && order.includes('SkipBack/')) return click('SkipBack');
        if (order.some(key=>key.startsWith('HandTarget-'))) {
            const slot = (await state()).battle.hand.findIndex(card=>card.id===id);
            assert.ok(slot>=0,id);
            return click('HandTarget-'+slot);
        }
        if (id === 'cancel' && order.includes('Cancel/')) return click('Cancel');
        return click('Answer-' + choice.options.findIndex((option) => option.id === id));
    };
    const take = async () => {
        for (let n = 0; n < 2 && (await state()).rewards?.cards.length; n++) {
            await openRewardOffer(page, click);
            const before = await state();
            await click('reward-select-0');
            const taken = (await state()).cards;
            assert.equal(taken.length, before.cards.length + 1);
            assert.equal(taken.at(-1).kind, before.rewards.cards[0]);
        }
        assert.ok((await state()).rewards.cardTaken);
        await click('victory-continue');
    };

    await open('seed=' + plateau.seed + '&save=on');
    assert.equal((await ui()).gamepad.id, 'camp-gate');
    await shot('camp');
    for (const page of ['skills', 'journal', 'keeper', 'warehouse']) {
        await click('camp-' + page);
        assert.equal((await ui()).campPage, 'camp-' + page);
        await tap(1);
        assert.equal((await ui()).campPage, null);
    }
    assert.equal((await tap(9)).scope, 'settings');
    await click('help');
    assert.equal((await tap(1)).scope, 'settings');
    assert.equal((await click('restart')).id, 'modal-cancel');
    await tap(1);
    await tap(1);
    await focus('camp-gate');
    assert.equal((await tap(0, 22)).scope, 'camp-class');
    assert.equal((await tap(15)).id, 'camp-class-warrior');
    await tap(0);
    assert.equal((await ui()).selectedProfession, 'warrior');
    await click('camp-class-magician');
    await tap(0);
    assert.equal((await ui()).overlay, 'entry');
    await tap(1);
    assert.equal((await ui()).campPage, 'camp-class');
    await click('camp-class-confirm');
    await click('entry-confirm');
    assert.equal((await state()).phase, 'map');
    await shot('map');
    const beforePan = (await ui()).routeMap.pan;
    await page.evaluate(async () => {
        testController.axes[2] = 1;
        await framesForPad(6);
        testController.axes[2] = 0;
        await framesForPad(5);
    });
    assert.notDeepEqual((await ui()).routeMap.pan, beforePan);
    await click('ZoomLocateBtn');
    await click('ZoomLegendBtn');
    assert.equal((await ui()).gamepad.scope, 'legend');
    await tap(1);
    assert.equal((await tap(2)).scope, 'supply-bag');
    await tap(1);
    await click('bag');
    await focus('inspect-card-12');
    await shot('deck-scroll');
    await tap(0);
    assert.equal((await ui()).inventoryReader, true);
    await tap(1);
    assert.equal((await ui()).inventoryReader, false);
    await tap(1);
    await click('enter-' + plateau.discovery);
    await shot('discovery');
    await take();
    await click('enter-' + plateau.battle);
    assert.equal((await state()).phase, 'battle');
    await shot('hand');
    assert.equal((await tap(2)).scope, 'draw-pile');
    await tap(1);
    await click('discard-pile');
    await tap(1);
    assert.equal((await tap(3)).id, 'end-turn');
    assert.equal((await tap(1)).id, 'card-select');
    for (let i = 0; i < 90; i++) {
        const before = await state();
        if (before.phase !== 'battle') break;
        const [move, id, slot] = decide(SurvivalGame.fromState(before), 'balanced');
        if (move === 'endTurn') {
            assert.equal((await tap(3)).id, 'end-turn');
            await tap(0);
        } else if (move === 'resolveCombatChoice') {
            const choice = before.battle.suit.choice;
            await shot('choice');
            await answerChoice(choice,id);
        } else {
            await click('card-select', id);
            if ((await ui()).selectedCard)
                await click(slot === 1 ? 'enemy-target-1' : 'enemy-target');
        }
        assert.ok((await state()).revision > before.revision, move + ' ' + id + ' failed');
    }
    assert.equal((await state()).phase, 'rewards');
    await shot('victory');
    await take();
    await click('enter-' + plateau.fire);
    assert.equal((await state()).phase, 'rest');
    assert.ok(!(await ui()).gamepad.order.some(id => id.startsWith('rest-done')));
    await click('rest-bag');
    await focus('supply-inspect');
    const supply = (await ui()).gamepad.payload;
    assert.equal((await tap(2)).scope, 'drop');
    await tap(1);
    await tap(2);
    await focus('supply-drop', 'overflow/0');
    await shot('move');
    await tap(0);
    assert.equal((await state()).cards.find((c) => c.id === supply).zone, 'overflow');
    await tap(1);
    await click('rest-synthesis');
    await click('campfire-card');
    assert.ok(!(await ui()).hits.some(h => h.id === 'campfire-remove'));
    await tap(1);
    await click('campfire-card');
    await click('campfire-confirm');
    assert.equal((await state()).extractionMap.restAction, 'upgrade');
    assert.ok(!(await ui()).gamepad.order.some(id => id.startsWith('rest-extract')));
    await click('rest-done');
    assert.equal((await state()).day, 1);
    assert.equal((await ui()).gamepad.scope, 'map');
    assert.ok(!(await ui()).gamepad.order.some(id => id.startsWith('map-extract-camp')));
    assert.equal((await state()).extractionMap.currentNodeId, plateau.fire);
    assert.equal((await state()).cards.find(c => c.id === supply).zone, 'overflow');
    const saved = await state();
    await page.reload();
    await ready();
    assert.deepEqual(await state(), saved);
    // Isolated saves place the pilot immediately before a gate and an amount decision.
    const { FourSuitSaves } = load(path.join(root, 'assets/game/infrastructure/FourSuitSaves.ts'));
    const values = new Map();
    const store = new FourSuitSaves({
        getItem: (k) => values.get(k) ?? null,
        setItem: (k, v) => values.set(k, v),
    });
    const restore = async (snapshot) => {
        store.save(snapshot);
        await page.evaluate(
            ([key, value]) => localStorage.setItem(key, value),
            [store.key, values.get(store.key)]
        );
        await open('seed=1&save=on');
    };
    let previous, gate, gateId, revealed;
    expedition(1, 'careful', 'standard', 'boss', {
        record(g, name, args) {
            if (name === 'breachGate' && !gate) {
                gate = previous;
                gateId = args[0];
                revealed = [...g.extractionMap.revealedSectors];
            }
            if (!gate) previous = g.exportState();
        },
    });
    assert.ok(gate);
    await restore(gate);
    const beforeGate = await state(),
        location = (await ui()).currentNode;
    await focus('gate-breach-' + gateId);
    assert.equal((await ui()).gamepad.scope, 'map');
    await shot('gate');
    assert.deepEqual(await state(), beforeGate);
    await tap(0);
    assert.equal((await ui()).currentNode, location);
    assert.equal((await state()).extractionMap.breachCount, beforeGate.extractionMap.breachCount + 1);
    assert.deepEqual((await state()).extractionMap.revealedSectors, revealed);
    const wager = new SurvivalGame(47);
    assert.ok(wager.start('standard').ok);
    wager.cards[0].kind = 'suit_59_plus';
    assert.ok(wager.startPreviewEncounter('s01').ok);
    const wb = wager.battle;
    const pile = [...wb.hand, ...wb.draw].sort(
        (a, b) => Number(b.kind === 'suit_59_plus') - Number(a.kind === 'suit_59_plus')
    );
    wb.hand = pile.slice(0, 6);
    wb.draw = pile.slice(6);
    wb.suit.pot = 8;
    wb.suit.face = '♠';
    wb.suit.lit = ['♠', '♦', '♥'];
    await restore(wager.exportState());
    await click('card-select', wb.hand[0].id);
    if ((await ui()).selectedCard) await click('enemy-target');
    assert.equal((await state()).battle.suit.choice, undefined);
    assert.equal((await state()).battle.suit.pot, 10);
    const staminaBeforeBet = (await state()).battle.stamina;
    await click('wager');
    assert.equal((await state()).battle.suit.choice.options.length, 11);
    await tap(1);
    assert.equal((await state()).battle.suit.pot, 10);
    assert.equal((await state()).battle.suit.choice, undefined);
    await click('wager');
    const available = (await ui()).gamepad.order;
    assert.equal(available.filter(key=>key.startsWith('Suit-')).length,4);
    assert.ok(available.includes('Cancel/') && !available.includes('PlaceWager/'));
    await shot('colors');
    await answerChoice((await state()).battle.suit.choice,'colors:♠♦');
    assert.deepEqual((await state()).battle.suit.ticket.colors,['♠','♦']);
    assert.equal((await state()).battle.suit.ticket.entries[0].amount, 10);
    assert.equal((await state()).battle.suit.pot, 0);
    assert.equal((await state()).battle.stamina, staminaBeforeBet);
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await open('seed=17&save=off&preview=encounter&enemy=s04&partner=s05');
    const battle = (await state()).battle;
    const attack = battle.hand.find((c) => c.kind.startsWith('suit_b1'));
    await click('card-select', attack.id);
    assert.equal((await ui()).targetArrow.lockedSlot, 0);
    await tap(15);
    assert.equal((await ui()).targetArrow.lockedSlot, 1);
    await shot('target');
    await tap(1);
    assert.equal((await ui()).selectedCard, '');
    assert.deepEqual((await state()).battle, battle);
    await click('card-select', attack.id);
    await click('enemy-target-1');
    assert.ok((await state()).battle.companions[0].hp < battle.companions[0].hp);
    await page.evaluate(async () => {
        testController.connected = false;
        await framesForPad(3);
    });
    assert.equal((await ui()).gamepad, null);
    await page.evaluate(async () => {
        testController.connected = true;
        await framesForPad(3);
    });
    await tap(0);
    const start = (await ui()).gamepad.payload;
    await page.evaluate(async () => {
        testController.axes[0] = 0.8;
        await framesForPad(2);
        testController.axes[0] = 0;
        await framesForPad(2);
    });
    assert.notEqual((await ui()).gamepad.payload, start);
    await page.mouse.move(5, 5);
    await ready();
    assert.equal((await ui()).gamepad, null);
    assert.deepEqual(report.errors, []);
}
async function main() {
    fs.mkdirSync(out, { recursive: true });
    const snapshot = snapshotWeb(path.join(root, 'build/web-desktop'));
    const server = servePreview({ directory: snapshot.directory, port: 0, label: 'Gamepad QA' });
    await once(server, 'listening');
    let browser, page;
    try {
        const executablePath =
            process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
            [
                chromium.executablePath(),
                'C:/Program Files/Google/Chrome/Application/chrome.exe',
                'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
            ].find((f) => fs.existsSync(f));
        browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] });
        page = await browser.newPage({
            viewport: { width: 1440, height: 900 },
            reducedMotion: 'reduce',
        });
        await exercise(page, 'http://127.0.0.1:' + server.address().port);
        report.passed = true;
    } catch (error) {
        report.passed = false;
        report.failure = error.message;
        await page?.screenshot({ path: path.join(out, 'error.png') });
        console.error(report.errors.slice(0, 2), report.actions.slice(-5));
        throw error;
    } finally {
        fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
        console.log('Gamepad QA', report.passed, report.actions.length, 'presses', report.screens);
        await browser?.close();
        await new Promise((resolve) => server.close(resolve));
        snapshot.dispose();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
