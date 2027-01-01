'use strict';
const openRewardOffer = require('./reward-offer.cjs');
const plateau = require('./campfire-route.cjs');
const path = require('node:path'),
    fs = require('node:fs'),
    assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { servePreview } = require('../serve-preview.cjs');
const { useHandCard } = require('./hand-gesture.cjs');
const { snapshotWeb } = require('./web-snapshot.cjs');
const root = path.resolve(__dirname, '../..');
const { magician } = require('../../assets/config/presentation/camp-presentation.json');
const output = path.resolve(
    root,
    process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright',
    'professions'
);
assert.ok(output.startsWith(path.join(root, 'output/playwright') + path.sep));
fs.mkdirSync(output, { recursive: true });
const report = { passed: false, errors: [], checks: [], shots: [] };
async function run() {
    const snapshot = snapshotWeb(path.join(root, 'build/web-desktop'));
    const server = servePreview({ directory: snapshot.directory, port: 0, label: 'Professions' });
    await once(server, 'listening');
    const origin = 'http://127.0.0.1:' + server.address().port;
    let browser, page;
    const shot = async (name) => {
        await page.waitForTimeout(270);
        await page.screenshot({ path: path.join(output, name + '.png') });
        report.shots.push(name);
    };
    const ready = () =>
        page.waitForFunction(
            () => {
                const u = globalThis.__emberUI?.snapshot();
                return u?.ready && !u.busy && !u.handMotion?.dealing;
            },
            null,
            { timeout: 46000 }
        );
    const ui = () => page.evaluate(() => __emberUI.snapshot());
    const state = () => page.evaluate(() => __survivalGame.exportState());
    const checkPicker = async (hasList) => {
        const info = await ui();
        const has = (id) => info.hits.some(h => h.enabled && h.id === id);
        assert.equal(has('victory-back'), hasList);
        assert.ok(has('supply-bag') && has('victory-hide') && has('reward-select-0'));
        const skip = info.hits.find(h => h.enabled && h.id === 'rewards-done');
        assert.ok(skip && Math.abs(skip.x + skip.width / 2 - 720) < 1);
        const surface = await page.evaluate(() => {
            const director = cc.director.getScene().getComponentInChildren('GameDirector');
            const screen = director.scene.screens.rewards;
            const button = screen.getChildByName('rewards-done');
            return {
                toast: director.toastRoot.activeInHierarchy,
                hidden: ['reward-confirm', 'RewardHeading', 'RewardSelectionHint', 'RewardCapacity']
                    .every(id => !screen.getChildByName(id).activeInHierarchy),
                framed: button.getComponent('ButtonPresentation').surface.activeInHierarchy,
                caption: button.getComponent('ButtonAction').caption.string,
            };
        });
        assert.deepEqual(surface, { toast: false, hidden: true, framed: true, caption: '略过' });
    };
    const checkClassArt = async (profession) => {
        const art = await page.evaluate(() => {
            const selection = cc.director.getScene().getComponentInChildren('CampClassSelection').node;
            const room = selection.getChildByName('Room');
            const frame = (node) => node.getComponent(cc.Sprite).spriteFrame;
            const figure = frame(room.getChildByName('Figure'));
            const avatar = frame(selection.getChildByPath('PageContent/Roster/camp-class-magician/Portrait'));
            const backdrop = room.getChildByName('Backdrop');
            return {
                figure: figure.name,
                portrait: figure.texture === avatar.texture,
                background: backdrop?.activeInHierarchy ? frame(backdrop).name : null,
                shadow: !!room.getChildByName('GroundShadow')?.activeInHierarchy,
            };
        });
        const mage = profession === 'magician';
        assert.equal(art.portrait, mage);
        assert.equal(art.figure === path.parse(magician.figure).name, mage);
        assert.equal(art.shadow, mage && !!magician.background);
        assert.equal(art.background, mage && magician.background ? path.parse(magician.background).name : null);
    };
    const noDeckPreview = async () => {
        const visible = await page.evaluate(() =>
            cc.director
                .getScene()
                .getComponentsInChildren(cc.Label)
                .filter((label) => label.node.activeInHierarchy)
                .map((label) => label.string)
                .join('\n')
        );
        assert.doesNotMatch(visible, /起手牌|打击|防御|顺风一击|起手拨骰|护住要害|投石/);
    };
    const click = async (id) => {
        await ready();
        const u = await ui();
        const h = u.hits.find((x) => x.id === id && x.enabled);
        assert.ok(h, id + ' missing from ' + u.hits.filter((x) => x.enabled).map((x) => x.id));
        const rect = await page.locator('#GameCanvas').boundingBox();
        const k = Math.min(rect.width / 1440, rect.height / 900);
        await page.mouse.click(
            rect.x + rect.width / 2 + (h.x + h.width / 2 - 720) * k,
            rect.y + rect.height / 2 + (h.y + h.height / 2 - 450) * k
        );
        await page.waitForTimeout(140);
        await ready();
    };
    const play = async (id, slot = 0) => {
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
        await useHandCard(page, id, face.x, face.y - 20);
        await page.waitForTimeout(125);
        await ready();
        if ((await ui()).selectedCard) await click(slot === 1 ? 'enemy-target-1' : 'enemy-target');
        await page.mouse.move(4, 4);
    };
    const activeFaces = () =>
        page.evaluate(() =>
            cc.director
                .getScene()
                .getComponentsInChildren('CardPresentation')
                .filter((c) => c.node.activeInHierarchy && c.cardId)
                .map((c) => ({
                    kind: c.kind, die: !!c.suitMark,
                    heart: !!(c.conditionGemNode?.activeInHierarchy && c.conditionGemSprite?.spriteFrame)
                }))
        );
    const checkCards = async (name, warrior) => {
        const views = await activeFaces();
        const starters = views.filter((v) => /^suit_b[12](_plus)?$/.test(v.kind));
        assert.ok(
            starters.length && starters.every((c) => c.die === !warrior && c.heart === warrior),
            name + ' ' + JSON.stringify(views)
        );
        await shot(name);
    };
    try {
        browser = await chromium.launch({
            headless: true,
            args: ['--enable-unsafe-swiftshader', '--mute-audio'],
            executablePath: [
                process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
                chromium.executablePath(),
                'C:/Program Files/Google/Chrome/Application/chrome.exe',
                'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
            ].find((f) => f && fs.existsSync(f)),
        });
        for (const job of ['warrior', 'magician']) {
            page = await browser.newPage({
                viewport: { width: 1440, height: 900 },
                reducedMotion: 'reduce',
            });
            page.on('pageerror', (e) => report.errors.push(e.stack));
            page.on('console', (m) => {
                if (m.type() === 'error') report.errors.push(m.text().slice(0, 370));
            });
            page.on('response', (r) => {
                if (r.status() >= 400) report.errors.push(r.url());
            });
            // A clean browser context for each profession starts with the last release's two keys.
            const retired = 'the-end.run.four-suit.v5';
            await page.addInitScript((key) => {
                if (sessionStorage.getItem('seeded-v5')) return;
                sessionStorage.setItem('seeded-v5', '1');
                localStorage.setItem(key, 'old run');
                localStorage.setItem(key + '.backup', 'old backup');
                localStorage.setItem('workshop-draft', 'keep draft');
            }, retired);
            await page.goto(origin + '/?seed=' + plateau.seed + '&save=on');
            await ready();
            assert.deepEqual(await page.evaluate((key) => [
                localStorage.getItem(key), localStorage.getItem(key + '.backup'),
                localStorage.getItem('workshop-draft'),
            ], retired), [null, null, 'keep draft']);
            const before = await state();
            await click('camp-gate');
            await shot(job + '-initial');
            await click('camp-class-warrior');
            assert.equal((await ui()).selectedProfession, 'warrior');
            await checkClassArt('warrior');
            assert.deepEqual(await state(), before);
            assert.ok((await ui()).hits.some((h) => h.enabled && h.id === 'camp-class-relic'));
            if (job === 'magician') await click('camp-class-magician');
            await page.mouse.move(1, 1);
            await shot(job + '-pick');
            await checkClassArt(job);
            await noDeckPreview();
            if (job === 'warrior') {
                for (const [width, height] of [
                    [1024, 768],
                    [896, 414],
                ]) {
                    await page.setViewportSize({ width, height });
                    await shot(job + '-pick-' + width);
                    assert.equal((await ui()).selectedProfession, job);
                    await noDeckPreview();
                }
                await page.setViewportSize({ width: 1440, height: 900 });
                await page.waitForTimeout(400);
            }
            assert.equal((await ui()).selectedProfession, job);
            await click('camp-class-confirm');
            assert.equal((await ui()).overlay, 'entry');
            assert.deepEqual(await state(), before);
            await shot(job + '-prepare');
            await checkClassArt(job);
            await noDeckPreview();
            await click('modal-close');
            assert.equal((await ui()).selectedProfession, job);
            await checkClassArt(job);
            assert.deepEqual(await state(), before);
            await click('camp-class-confirm');
            await click('entry-confirm');
            const open = await state();
            assert.equal(open.profession, job);
            assert.equal(open.scenarioVersion, 5);
            const warrior = job === 'warrior';
            const load = require('../load-ts.cjs').createLoader();
            const { SUIT_STARTER } = load(path.join(root, 'assets/game/core/content/SuitCards.ts'));
            const { isSharedCard } = load(
                path.join(root, 'assets/game/core/content/Professions.ts')
            );
            const expected = warrior
                ? { suit_b1: 5, suit_b2: 4, lab_blood_erosion: 1 }
                : SUIT_STARTER;
            const kinds = open.cards.map((c) => c.kind);
            assert.deepEqual(
                kinds,
                Object.entries(expected).flatMap(([k, n]) => Array(n).fill(k))
            );
            assert.ok(open.discoveryPool.every((k) => k.startsWith('suit_') !== warrior));
            await page.reload();
            await ready();
            assert.deepEqual(await state(), open);
            if (warrior) {
                await click('bag');
                await checkCards('warrior-starting-deck', true);
                await click('modal-close');
                await click('recipe-open');
                assert.equal((await ui()).overlay,'recipes');
                await shot('warrior-map-recipes');
                await click('modal-close');
            } else assert.ok(!(await ui()).hits.some(h=>h.enabled && h.id==='recipe-open'));
            await click('enter-' + plateau.discovery);
            const loot = await state();
            assert.equal(loot.supplies, open.supplies);
            assert.equal(loot.rewards.nextCards, undefined);
            assert.equal(loot.rewards.cards.length, 3);
            for (const key of loot.rewards.cards)
                assert.ok(key === 'lab_spare_parts' ||
                    require('../../assets/resources/data/cards.json').cards.find(c => c.id === key)?.role === 'supply', key);
            await openRewardOffer(page, click);
            await checkPicker(true);
            if (warrior) {
                await page.mouse.move(1, 1);
                await shot(job + '-find-0');
                await click('victory-hide');
                await click('victory-resume');
                assert.deepEqual((await state()).rewards, { ...loot.rewards, packOpened: true });
                await click('reward-select-0');
                const taken = (await state()).cards;
                assert.equal(taken.length, loot.cards.length + 1);
                assert.equal(taken.at(-1).kind, loot.rewards.cards[0]);
                assert.ok((await state()).rewards.cardTaken);
                await click('victory-continue');
                await click('bag');
                await checkCards('warrior-deck', true);
                await click('modal-close');
            } else {
                await click('rewards-done');
                await click('victory-continue');
            }
            assert.equal((await state()).supplies, open.supplies);
            await click('enter-' + plateau.battle);
            const battle = await state();
            assert.equal(battle.phase, 'battle');
            assert.equal(!!battle.battle.suit, !warrior);
            const faces = await page.evaluate(() => {
                const d = cc.director.getScene().getComponentInChildren('GameDirector');
                const bar = cc.director.getScene().getComponentsInChildren(cc.Sprite).find(sprite =>
                    sprite.node.activeInHierarchy && sprite.node.name === 'Icon' &&
                    sprite.node.parent?.name === 'RelicSlot0' && sprite.node.parent.parent?.name === 'BattleRelicBar');
                return {
                    relics: __survivalGame.startingRelics.map((r) => r.id),
                    hud: !!bar?.spriteFrame,
                    hand: d.hand.entries().map((c) => ({
                        kind: c.kind,
                        die: c.hasDieDivider,
                        mark: !!c.suitMark,
                        frame: c.titleDividerSprite.spriteFrame.rect.width,
                        heart: !!(c.conditionGemNode.activeInHierarchy && bar?.spriteFrame &&
                            c.conditionGemSprite.spriteFrame === bar.spriteFrame),
                    })),
                };
            });
            assert.deepEqual(faces.relics, warrior ? ['arsenal_heart'] : ['four_suit_die']);
            assert.ok(faces.hud);
            assert.equal(faces.hand.length, battle.battle.hand.length);
            assert.ok(
                faces.hand.every(
                    (c) =>
                        (warrior
                            ? isSharedCard({ id: c.kind }) || !c.kind.startsWith('suit_')
                            : c.kind.startsWith('suit_')) &&
                        c.heart === warrior && !!c.die === !warrior &&
                        c.mark === !warrior
                ),
                JSON.stringify(faces.hand)
            );
            await shot(job + '-battle');
            if (warrior) {
                await click('recipe-open');
                assert.equal((await ui()).overlay,'recipes');
                await click('modal-close');
            }
            await click('draw-pile');
            await checkCards(job + '-draw-pile', warrior);
            if (warrior) {
                await page.setViewportSize({ width: 896, height: 414 });
                await checkCards('warrior-draw-pile-896', true);
                await page.setViewportSize({ width: 1440, height: 900 });
                await page.waitForTimeout(400);
            }
            await click('modal-close');
            await page.reload();
            await ready();
            assert.deepEqual(await state(), battle);
            await click('end-turn');
            assert.equal((await state()).battle.turn, 2);
            await shot(job + '-second-turn');
            if (warrior) {
                const winFight = async () => {
                    for (let i = 0; i < 48 && (await state()).phase === 'battle'; i++) {
                        const next = await page.evaluate(() => {
                            const g = __survivalGame;
                            const available = g.battle?.hand.filter((c) => !g.cardBlocked(c));
                            return (
                                available?.find(
                                    (c) => c.kind.startsWith('suit_b1') || c.kind === 'lab_blood_erosion'
                                ) ?? available?.find((c) => c.kind.startsWith('suit_b2'))
                            )?.id;
                        });
                        if (next) await play(next);
                        else await click('end-turn');
                    }
                    assert.equal((await state()).phase, 'rewards');
                };
                await winFight();
                const rewards = await state();
                assert.equal(rewards.phase, 'rewards');
                assert.ok(rewards.rewards.cards.every((id) => rewards.discoveryPool.includes(id)));
                await shot('warrior-loot');
                await click('recipe-open');
                assert.equal((await ui()).overlay, 'recipes');
                await click('modal-close');
                assert.deepEqual((await state()).rewards, rewards.rewards);
                for(let i=0;i<2 && (await state()).rewards?.cards.length;i++) {
                    await openRewardOffer(page, click);
                    await checkPicker(true);
                    await page.mouse.move(1, 1);
                    if (!i) {
                        await shot('warrior-reward');
                        await click('reward-select-0');
                        const taken = (await state()).cards;
                        assert.equal(taken.length, rewards.cards.length + 1);
                        assert.ok(taken.some(c => !rewards.cards.some(old => old.id === c.id) &&
                            c.kind === rewards.rewards.cards[0] && open.discoveryPool.includes(c.kind)));
                    } else {
                        await shot('warrior-reward-supply');
                        await click('rewards-done');
                    }
                }
                await click('victory-continue');
                await click('enter-' + plateau.fire);
                await click('recipe-open');
                assert.equal((await ui()).overlay, 'recipes');
                await shot('warrior-fire-recipes');
                await click('modal-close');
                await click('rest-synthesis');
                await click('campfire-card');
                await shot('warrior-upgrade');
                await click('campfire-confirm');
                const saved = await state();
                assert.equal(saved.profession,'warrior');
                assert.equal(saved.extractionMap.restAction, 'upgrade');
                assert.equal(saved.cards.filter(c => /^suit_b[12]_plus$/.test(c.kind)).length, 1);
                assert.ok(saved.cards.every(c => !c.kind.startsWith('suit_') || isSharedCard({ id: c.kind })));
                await page.reload();
                await ready();
                assert.deepEqual(await state(), saved);
                await plateau.leaveViaRift({page,ui,state,click,winFight,shot: name => shot('warrior-' + name)});
                assert.equal((await state()).phase, 'shelter');
                await click('camp-gate');
                await click('camp-class-magician');
                await click('camp-class-confirm');
                await click('entry-confirm');
                const changed = await state();
                assert.equal(changed.profession, 'magician');
                assert.deepEqual(
                    changed.cards.map((c) => c.kind),
                    Object.entries(SUIT_STARTER).flatMap(([id, n]) => Array(n).fill(id))
                );
                assert.ok(changed.discoveryPool.every((id) => id.startsWith('suit_')));
                assert.equal(changed.day, 2);
            }
            report.checks.push({ job, deck: kinds, rewardCount: open.discoveryPool.length, faces });
            console.log(job, 'OK', kinds.length, open.discoveryPool.length, faces.hand.length);
            await page.close();
            page = null;
        }
        assert.deepEqual(report.errors, []);
        report.passed = true;
    } catch (e) {
        report.error = String(e.stack);
        if (page) await shot('error').catch(() => {});
        throw e;
    } finally {
        fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
        await browser?.close();
        server.closeAllConnections();
        server.close();
        snapshot.dispose();
    }
}
run().catch((e) => {
    console.error(e, report.errors.slice(0, 4));
    process.exitCode = 1;
});
