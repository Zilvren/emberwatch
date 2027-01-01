'use strict';
const openRewardOffer = require('./reward-offer.cjs');
const plateau = require('./campfire-route.cjs');
// Observe the native Web Desktop game. The pilot reads diagnostic snapshots but acts only through real controls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const { useHandCard } = require('./hand-gesture.cjs');
const { decide } = require('../balance/four-suit.cjs');
const loader = require('../load-ts.cjs').createGameLoader();
const root = path.resolve(__dirname, '../..');
const { SurvivalGame } = loader(path.join(root, 'assets/game/core/SurvivalGame.ts'));
const { SUITS } = loader(path.join(root, 'assets/game/core/content/CardTypes.ts'));
const directory = path.join(root, 'build/web-desktop');
const evidence = process.env.PLAYWRIGHT_EVIDENCE_DIR;
const output = evidence ? path.resolve(root, evidence, 'four-suit') :
    path.join(root,'output/verification/four-suit-v215');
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
        assert.equal((await state()).scenarioVersion, 5);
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
        for (let n = 0; n < 2 && (await state()).rewards?.cards.length; n++) {
            await openRewardOffer(page, click);
            const st = await state();
            await shot(name + '-' + n);
            await click('reward-select-0');
            const taken = (await state()).cards;
            assert.equal(taken.length, st.cards.length + 1);
            assert.equal(taken.at(-1).kind, st.rewards.cards[0]);
        }
        assert.ok((await state()).rewards.cardTaken);
        await click('victory-continue');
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
        await useHandCard(page, id, face.x, face.y - 20);
        await ready();
        if ((await ui()).selectedCard) await click(slot === 1 ? 'enemy-target-1' : 'enemy-target');
        await page.mouse.move(4, 4);
    };
    let restoredChoice = false;
    async function answerChoice(choice,id) {
        const index=choice.options.findIndex(option=>option.id===id);
        assert.ok(index>=0,id);
        if(id==='skip'||id==='cancel')return page.keyboard.press('Escape');
        if(id.startsWith('colors:')) {
            const visible=SUITS.filter(suit=>choice.options.some(o=>o.id==='colors:'+suit));
            for (const suit of id.slice('colors:'.length)) {
                const slot=visible.indexOf(suit);
                assert.ok(slot>=0,id);
                await page.keyboard.press(String(slot+1));
                assert((await state()).battle.suit.choice,'changing suits should not commit the bet');
            }
            return page.keyboard.press('Enter');
        }
        const battle=(await state()).battle;
        const task=battle.suit.stack.at(-1);
        let slot=index;
        if(task?.step==='move'||(task?.step==='dye'&&!task.color))
            slot=SUITS.filter(s=>choice.options.some(o=>o.id===s)).indexOf(id);
        else if(task?.step==='retain'||task?.step==='dye')
            slot=battle.hand.findIndex(card=>card.id===id);
        assert.ok(slot>=0 && slot<10,id);
        await page.keyboard.press(String((slot+1)%10));
    }
    async function winFight() {
        for (let count = 0; count < 100; count++) {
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
                report.inputs.push('answer:' + id);
                await answerChoice(current.battle.suit.choice,id);
            } else if (name === 'endTurn') await click('end-turn');
            else await play(id, slot);
            await ready();
            assert.ok((await state()).revision > current.revision, name + ' did not advance');
        }
        assert.equal((await state()).phase, 'rewards');
    }

    await open('seed=' + plateau.seed + '&save=on');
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
    await shot('class-selection');
    await click('camp-class-confirm');
    await shot('depart');
    await click('entry-confirm');
    await shot('onion');
    const g = await state();
    assert.equal(g.cards.length, 12);
    assert.equal(g.cards.filter((c) => c.kind === 'suit_b1').length, 5);
    assert.equal(g.cards.filter((c) => c.kind === 'suit_b2').length, 5);
    assert.equal(g.extractionMap.map.nodes.length, 70);
    await reload();
    await click('enter-' + plateau.discovery);
    await take('find');
    await click('bag');
    await shot('run-deck');
    await click('modal-close');
    await click('enter-' + plateau.battle);
    await shot('fight');
    await reload();
    await page.mouse.click(174, 150);
    await shot('rules');
    await page.keyboard.press('Escape');
    await winFight();
    await take('reward');
    await click('enter-' + plateau.fire);
    assert.equal((await state()).phase, 'rest');
    assert.equal((await ui()).hits.some(h=>h.id==='rest-done' && h.enabled), false);
    await reload();
    assert.equal((await ui()).hits.some(h=>h.id==='rest-done' && h.enabled), false);
    await shot('campfire');
    await click('rest-synthesis');
    await shot('campfire-list');
    await click('campfire-card');
    await shot('campfire-upgrade');
    assert.ok(!(await ui()).hits.some(h=>h.id==='campfire-remove'));
    await click('campfire-cancel');
    assert.ok(!(await state()).extractionMap.restAction);
    assert.equal((await ui()).hits.some(h=>h.id==='rest-done' && h.enabled), false);
    await click('rest-synthesis');
    await click('campfire-card');
    await click('campfire-confirm');
    assert.equal((await state()).extractionMap.restAction, 'upgrade');
    assert.ok((await ui()).hits.some(h=>h.id==='rest-done' && h.enabled));
    await reload();
    await shot('campfire-spent');
    await plateau.leaveViaRift({page,ui,state,click,winFight,shot});
    await shot('homecoming');
    const returned = await state();
    assert.equal(returned.day, 2);
    assert.equal(returned.phase, 'shelter');
    assert.ok(returned.settlement.returnedCards > 0);
    await reload();
    await click('camp-gate');
    await click('camp-class-confirm');
    await click('entry-confirm');
    assert.equal((await state()).cards.length, 12);
    assert.equal((await state()).day, 2);

    await open('seed=17&save=off&preview=encounter&enemy=s04&partner=s05');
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
    if((await state()).phase==='failure')await click('defeat-camp');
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
    // Route 2 reaches a real first-floor clear with the current encounters.
    const clearSeed = 2;
    expedition(clearSeed, 'careful', 'standard', 'boss', {
        record: (g) => {
            if (g.canDescendDeeper) store.save(g.exportState());
        },
    });
    const body = values.get(store.key);
    assert.ok(body, 'The rule pilot must finish the first floor before testing descent');
    const seedSave = () =>
        page.evaluate(({ key, body }) => localStorage.setItem(key, body), { key: store.key, body });
    await seedSave();
    await open('seed=' + clearSeed + '&save=on');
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
    await open('seed=' + clearSeed + '&save=on');
    await click('map-extract-camp');
    assert.equal((await state()).mapClears['ashen-labyrinth'], 1);
    await shot('clear-return');

    // Load legal test decks, then use only the native cards and choice controls.
    const {FOUR_SUIT_SCENARIO}=loader(path.join(root,'assets/game/core/content/GameScenario.ts'));
    const {Random}=loader(path.join(root,'assets/game/core/Random.ts'));
    const dyeRun = new SurvivalGame(47, FOUR_SUIT_SCENARIO);
    assert.ok(dyeRun.start('standard').ok);
    ['56', '19', '17'].forEach((code, i) => dyeRun.cards[i].kind = 'suit_' + code);
    assert.ok(dyeRun.startPreviewEncounter('s01').ok);
    const db = dyeRun.battle;
    const dyePile = [...db.hand, ...db.draw, ...db.discard];
    const shade = dyePile.find((c) => c.kind === 'suit_56');
    const strike = dyePile.find((c) => c.kind === 'suit_b1');
    const defense = dyePile.find((c) => c.kind === 'suit_b2');
    const steady = dyePile.find((c) => c.kind === 'suit_19');
    const wheel = dyePile.find((c) => c.kind === 'suit_17');
    const opening = dyePile.find((c) => c.kind === 'suit_b3');
    db.hand = [shade, strike, defense, steady, wheel, opening];
    db.draw = dyePile.filter((c) => !db.hand.includes(c));
    db.discard = [];
    db.suit.face = '♥';
    db.suit.lit = ['♥'];
    store.save(dyeRun.exportState());
    await page.evaluate(({ key, body }) => localStorage.setItem(key, body), {
        key: store.key, body: values.get(store.key),
    });
    await open('seed=47&save=on');
    const inspectCard = (id) => page.evaluate(
        (id) => {
            const card = cc.director.getScene().getComponentInChildren('GameDirector').hand.getCard(id);
            const die = card.titleDividerSprite?.spriteFrame;
            return {
                ...card.inspect(),
                dieFrame: card.hasDieDivider && card.titleDividerNode.activeInHierarchy && die
                    ? [die.rect.x, die.rect.y] : null,
                tooltipStatus: card.tooltips.find(t => t.title === '染色')?.status,
                tooltipKinds: card.tooltips.map(t => t.kind),
            };
        },
        id
    );
    const shadeFace = await inspectCard(shade.id);
    assert.ok(shadeFace.tooltipKinds.length && shadeFace.tooltipKinds.every(kind => kind === 'keyword'));
    assert.equal(shadeFace.conditionState, 'ready');
    assert.equal(shadeFace.readyBorderGlowVisible, true);
    const neutralFrame = (await inspectCard(strike.id)).dieFrame;
    assert.deepEqual((await inspectCard(strike.id)).tooltipKinds, []);
    assert.ok(neutralFrame);
    for (const card of [strike, defense, steady]) {
        const result = await inspectCard(card.id);
        assert.equal(result.suitMark.current, null);
        assert.deepEqual(result.dieFrame, neutralFrame);
        assert.equal(result.conditionState, 'none');
        assert.equal(result.conditionGemVisible, false);
        assert.ok(result.keywords.every((label) => !/[♠♦♣♥]|当令/.test(label)));
    }
    await shot('neutral-starter-hand');
    await play(shade.id, 0);
    for (const card of [strike, defense, steady]) {
        const result = await inspectCard(card.id);
        assert.equal(result.suitMark.original, null);
        assert.equal(result.suitMark.current, '♥');
        assert.equal(result.conditionState, 'none');
        assert.equal(result.readyBorderGlowVisible, false);
        // The new suit is visible on the die divider without a separate status.
        assert.ok(result.dieFrame);
        assert.notDeepEqual(result.dieFrame, neutralFrame);
        assert.equal(result.tooltipStatus, undefined);
        assert.deepEqual(result.keywords, []);
    }
    const wheelFace = await inspectCard(wheel.id);
    assert.equal(wheelFace.suitMark.onSuit, true);
    assert.equal(wheelFace.conditionState, 'none');
    assert.equal(wheelFace.readyBorderGlowVisible, false);
    const openingFace = await inspectCard(opening.id);
    assert.equal(openingFace.suitMark.onSuit, true);
    assert.equal(openingFace.conditionState, 'ready');
    assert.equal(openingFace.readyBorderGlowVisible, true);
    await shot('dyed-starter-hand');
    await reload();

    const wagerRun=new SurvivalGame(47,FOUR_SUIT_SCENARIO);
    assert.ok(wagerRun.start('standard').ok);
    const selected=['59_plus','39_plus','10_plus','08_plus','21_plus','38_plus'];
    selected.forEach((code,i)=>wagerRun.cards[i].kind='suit_'+code);
    assert.ok(wagerRun.startPreviewEncounter('s01').ok);
    const wb=wagerRun.battle,pile=[...wb.hand,...wb.draw,...wb.discard];
    wb.hand=selected.map(code=>pile.find(c=>c.kind==='suit_'+code));
    wb.draw=pile.filter(c=>!wb.hand.includes(c));wb.discard=[];
    wb.suit.pot=8;
    wb.suit.face='♠';wb.suit.lit=['♠','♦','♥'];
    const seedFor=face=>{for(let seed=1;seed<0xffffffff;seed+=9973)if(new Random(seed).int(0,3)===face)return seed;throw Error('roll seed');};
    wb.suit.rng.roll=seedFor(2);wb.suit.rng.rescue=seedFor(0);
    store.save(wagerRun.exportState());
    await page.evaluate(({key,body})=>localStorage.setItem(key,body),{key:store.key,body:values.get(store.key)});
    await open('seed=47&save=on');
    await shot('v213-wager-hand');
    const playKind=async(code)=>play((await state()).battle.hand.find(c=>c.kind==='suit_'+code).id,0);
    const answer=async(id)=>{
        const choice=(await state()).battle.suit.choice;
        assert.ok(choice,id);
        report.inputs.push('answer:'+id);
        await answerChoice(choice,id);
        await ready();
    };
    await playKind('59_plus');
    const funded=(await state()).battle;
    assert.equal(funded.suit.pot,10);
    assert.equal(funded.suit.choice,undefined);
    await click('wager');
    assert.equal((await state()).battle.suit.choice.options.length,11);
    await page.keyboard.press('Escape');await ready();
    assert.deepEqual((await state()).battle,funded);
    await click('wager');
    await shot('manual-wager');await reload();
    await answer('colors:♠♦');
    assert.equal((await state()).battle.suit.pot,0);
    assert.equal((await state()).battle.stamina,funded.stamina);
    assert.equal((await state()).battle.suit.turn.played,funded.suit.turn.played);
    await playKind('39_plus');await playKind('10_plus');
    let ticket=(await state()).battle.suit.ticket;
    assert.equal(ticket.entries[0].amount,10);assert.equal(ticket.rescues,1);assert.equal(ticket.riders[0].damage,12);
    await shot('v213-ticket-ready');await click('end-turn');
    await ready();
    assert.equal((await state()).battle.suit.choice,undefined);
    assert.equal((await state()).battle.suit.face,'♣');
    assert.equal((await state()).battle.turn,2);
    await shot('automatic-refund');await reload();
    const settled=(await state()).battle.suit;
    assert.equal(settled.pot,10);assert.equal(settled.lastWager.outcome,'refund');assert.equal(settled.ticket,undefined);
    await shot('v213-refund');
    await seedSave();await open('seed=' + clearSeed + '&save=on');await click('map-extract-camp');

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
    const snapshot = require('./web-snapshot.cjs').snapshotWeb(directory);
    const server = servePreview({ directory:snapshot.directory, port: 0, label: 'Four-suit QA' });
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
        await new Promise(resolve=>server.close(resolve));
        snapshot.dispose();
    }
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
