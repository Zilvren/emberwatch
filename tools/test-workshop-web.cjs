// Exercise the authoring surface with the real Pink export, using disposable copies of every table.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { createEditorServer } = require('./card-editor-server.cjs');
const { files, validateTables } = require('./check-content.cjs');

const root = path.resolve(__dirname, '..');
const output = path.resolve(
    root,
    process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright',
    'workshop'
);
const executablePath =
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ||
    [
        chromium.executablePath(),
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find((file) => fs.existsSync(file));
const report = {
    started: new Date().toISOString(),
    passed: false,
    checks: [],
    errors: [],
    captures: [],
};
const check = (message) => {
    report.checks.push(message);
    console.log('✓ ' + message);
};
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

async function run() {
    assert.ok(output.startsWith(path.join(root, 'output/playwright') + path.sep));
    fs.mkdirSync(output, { recursive: true });
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'the-end-studio-'));
    const backupDirectory = path.join(temp, 'backups');
    const tables = Object.fromEntries(
        Object.entries(files).map(([key, file]) => {
            const dest = path.join(temp, key + '.json');
            fs.copyFileSync(file, dest);
            return [key, dest];
        })
    );
    const disk = () =>
        Object.fromEntries(Object.entries(tables).map(([key, file]) => [key, read(file)]));
    const before = disk();
    const server = createEditorServer({ files: tables, backupDirectory });
    let browser, page;
    async function shot(name, keepPointer = false) {
        if (!keepPointer) await page.mouse.move(4, 4);
        await page.evaluate(async () => {
            await document.fonts.ready;
            await Promise.all(
                [...document.images]
                    .filter((img) => img.loading !== 'lazy' || img.complete)
                    .map((img) => img.decode().catch(() => {}))
            );
        });
        await page.waitForTimeout(180);
        await page.screenshot({ path: path.join(output, name + '.png') });
        report.captures.push(name);
    }
    try {
        server.listen(0, '127.0.0.1');
        await once(server, 'listening');
        const origin = 'http://127.0.0.1:' + server.address().port;
        browser = await chromium.launch({
            executablePath,
            headless: true,
            args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
        });
        report.browser = browser.version();
        page = await browser.newPage({
            viewport: { width: 1440, height: 900 },
            reducedMotion: 'reduce',
        });
        page.setDefaultTimeout(9000);
        page.on('pageerror', (err) => report.errors.push(String(err.stack)));
        page.on('response', (response) => {
            if (response.status() < 400) return;
            const url = new URL(response.url());
            if (url.pathname === '/api/validate' && [422, 409].includes(response.status())) return;
            report.errors.push(response.status() + ' ' + url.pathname);
        });
        const loc = (s) => page.locator(s);
        const click = (s) => loc(s).first().click();
        const field = (key) => '[data-field="' + key + '"]';
        const input = (key) => loc(field(key));
        const fill = (key, v) => input(key).fill(String(v));
        const select = (key, v) => input(key).selectOption(String(v));
        const action = (a, key) =>
            click(
                '[data-action="' + a + '"]' + (key === undefined ? '' : '[data-key="' + key + '"]')
            );
        const tab = (key, value) => click('[data-ui="' + key + '"][data-key="' + value + '"]');
        const go = async (name) => {
            await click('.workshop-nav [data-page="' + name + '"]');
            await page.waitForSelector('#main[data-page="' + name + '"]');
        };
        const ready = () => page.waitForSelector('#main[aria-busy="false"]');
        const open = async (id) => {
            await page.goto(origin + (id === 'cards' ? '/' : '/' + id));
            await ready();
        };
        const clean = () =>
            page.waitForFunction(
                () =>
                    document.querySelector('#save')?.disabled &&
                    document.querySelector('#save-state')?.textContent.includes('已同步')
            );
        const save = async (key = 'workshop') => {
            await page.waitForSelector('#save:enabled');
            const done = page.waitForResponse(
                (r) => r.request().method() === 'PUT' && r.url() === origin + '/api/' + key
            );
            await page.keyboard.press('Control+s');
            const response = await done;
            assert.equal(
                response.status(),
                200,
                JSON.stringify(await response.json()).slice(0, 300)
            );
            await clean();
        };
        const reload = async () => {
            await page.reload();
            await ready();
        };
        const fail = async (message) => {
            await page.waitForSelector('#warning:not([hidden])');
            assert.ok(
                (await loc('#warning').innerText()).includes(message),
                await loc('#warning').innerText()
            );
            assert.ok(await loc('#save').isDisabled());
        };
        const preview = async (selector = '#play') => {
            await click(selector);
            await page.waitForSelector('#game-dialog[open]');
            const frame = page.frames().find((f) => f.parentFrame());
            await frame.waitForFunction(() => window.__emberUI?.snapshot().ready, null, {
                timeout: 50000,
            });
            return frame;
        };
        const previewHit = async (frame, id) => {
            const rect = await frame.locator('#GameCanvas').boundingBox();
            const hit = await frame.evaluate(
                (id) => __emberUI.snapshot().hits.find((h) => h.id === id && h.enabled),
                id
            );
            assert.ok(hit, id);
            const scale = Math.min(rect.width / 1440, rect.height / 900);
            return [
                rect.x + rect.width / 2 + (hit.x + hit.width / 2 - 720) * scale,
                rect.y + rect.height / 2 + (hit.y + hit.height / 2 - 450) * scale,
            ];
        };
        const close = async () => {
            await click('#close-game');
            await page.waitForSelector('#game-dialog[open]', { state: 'hidden' });
        };
        const mobile = async () => page.setViewportSize({ width: 390, height: 844 });
        const desktop = async () => page.setViewportSize({ width: 1440, height: 900 });
        await open('cards');
        await clean();
        assert.equal(await loc('#card-list .card-row').count(), before.cards.cards.length);
        await shot('cards');

        const findRecord = async (key) => {
            await page.keyboard.press('Control+k');
            await loc('#find').fill(key);
            await loc('#find').press('Enter');
        };
        assert.equal(before.limits.combat.drawPerTurn, 5);
        await findRecord('lab_anchor');
        await action('try-card');
        const companions = ['lab_throw_stone', 'lab_guard_vitals', 'dodge', 'follow_up'];
        assert.equal(await loc('[data-trial-card]').count(), companions.length);
        for (const [index, kind] of companions.entries()) {
            await loc('[data-trial-card]').nth(index).selectOption(kind);
        }
        const defaultTrial = await preview('[data-action="trial"]');
        await defaultTrial.waitForFunction(
            () => {
                const s = globalThis.__emberUI?.snapshot();
                return s?.phase === 'battle' && s.ready && !s.busy && !s.handMotion?.dealing;
            },
            null,
            { timeout: 30000 }
        );
        const defaultHand = await defaultTrial.evaluate(() =>
            __survivalGame.battle.hand.map((card) => card.kind)
        );
        assert.deepEqual(defaultHand.sort(), ['lab_anchor', ...companions].sort());
        assert.deepEqual(disk(), before);
        await close();
        check('Default five-card trial reaches the native battle with all five chosen cards');
        const limit = before.limits.combat.handLimit;
        const testLimit = limit + 3;
        const linked = before.cards.cards.find((c) => c.id === 'rummage');
        if (linked) {
            await click('#proofread button');
            await loc('#link-query').fill('翻找行囊');
            assert.equal(await loc('.copy-row:visible').count(), 2);
            await click('.copy-row:visible button');
            assert.equal(await input('summary').inputValue(), '手牌上限 ' + limit + ' 张');
            await click('.source-label[data-key="handLimit"]');
            assert.equal(await input('limits.combat.handLimit').inputValue(), String(limit));
            await fill('limits.combat.handLimit', testLimit);
            await findRecord('rummage');
            assert.equal(await input('summary').inputValue(), '手牌上限 ' + testLimit + ' 张');
            assert.match(
                await input('text').inputValue(),
                new RegExp('最多持有 ' + testLimit + ' 张手牌')
            );
            assert.ok(
                (await loc('#main-face').innerText()).includes('手牌上限 ' + testLimit + ' 张')
            );
            assert.ok((await loc('#save-state').textContent()).includes('1 张表'));
            await action('compare');
            const sides = await loc('#modal .compare > div').allInnerTexts();
            assert.match(sides[0], new RegExp('手牌上限 ' + limit + ' 张'));
            assert.match(sides[1], new RegExp('手牌上限 ' + testLimit + ' 张'));
            await shot('linked-limit-comparison');
            await page.keyboard.press('Escape');
            await action('try-card');
            const linkedTrial = await preview('[data-action="trial"]');
            await linkedTrial.waitForFunction(() => {
                const s = __emberUI.snapshot();
                return s.phase === 'battle' && !s.busy && !s.handMotion.dealing;
            });
            const rummageId = await linkedTrial.evaluate(() =>
                __survivalGame.battle.hand.find(c => c.kind === 'rummage').id
            );
            await page.mouse.move(...await previewHit(linkedTrial, 'card-' + rummageId));
            await linkedTrial.waitForFunction(
                (n) => {
                    const state = __emberUI.snapshot();
                    return (
                        !state.busy &&
                        !state.handMotion?.dealing &&
                        cc.director
                            .getScene()
                            .getComponentsInChildren(cc.Label)
                            .some(
                                (l) =>
                                    l.node.activeInHierarchy && l.string === '手牌上限 ' + n + ' 张'
                            )
                    );
                },
                testLimit,
                { timeout: 30000 }
            );
            report.limitPreview = await linkedTrial.evaluate(() => {
                const card = __survivalGame.content.cards.rummage;
                return {
                    summary: card.summary,
                    text: card.text,
                    visible: cc.director
                        .getScene()
                        .getComponentsInChildren(cc.Label)
                        .some((l) => l.node.activeInHierarchy && l.string === card.summary),
                };
            });
            assert.ok(report.limitPreview.visible);
            assert.equal(report.limitPreview.summary, '手牌上限 ' + testLimit + ' 张');
            assert.ok(report.limitPreview.text.includes('最多持有 ' + testLimit + ' 张手牌'));
            await shot('linked-limit-native', true);
            await close();
            await click('#undo');
            await clean();
            await findRecord('rummage');
            await fill('summary', '自定义上限 {missingValue} 张');
            await fail('不可用的数值引用');
            await fill('summary', '手牌上限 99999 张');
            await input('summary').blur();
            assert.equal(await input('summary').inputValue(), '手牌上限 ' + limit + ' 张');
            await clean();
            await input('text').focus();
            const formula = await input('text').inputValue();
            assert.ok(formula.includes('{handLimit}'));
            await input('text').evaluate((input) => input.setSelectionRange(0, input.value.length));
            await click('[data-action="values"][data-key$=".text"]');
            await loc('#value-search').fill('handLimit');
            await click('[data-action="insert-value"][data-key="handLimit"]');
            assert.equal(await input('text').inputValue(), '{handLimit}');
            await input('text').blur();
            assert.equal(await input('text').inputValue(), String(limit));
            await click('#undo');
            await clean();
            assert.deepEqual(disk(), before);
            check(
                'Hand limit changes update both lines and compare without dirtying card data. Picker, migration and invalid bindings checked.'
            );
        }

        await action('add-kind');
        await action('new-kind', 'equip');
        assert.equal(await input('effect.type').inputValue(), 'equip');
        await click('#undo');
        await clean();
        await action('add-kind');
        await action('new-kind', 'material');
        await tab('tab', 'placement');
        assert.ok(await input('canSynthesize').isChecked());
        await click('#undo');
        await clean();
        await loc('#type-search').fill('武器');
        await loc('#type-search').press('ArrowDown');
        await loc('#type-search').press('Enter');
        assert.equal(await loc('#type-search').inputValue(), '武器');
        assert.ok((await loc('.card-row').count()) > 1);
        await loc('#search').fill('盾矛');
        assert.ok(await loc('[data-id="shield_spear"]').isVisible());
        await click('[data-id="shield_spear"]');
        await tab('tab', 'effects');
        assert.equal(await loc('[data-bind^="@generated."]').count(), 4);
        await shot('weapon');
        await page.keyboard.press('Control+k');
        await loc('#find').fill('lab_anchor');
        await page.keyboard.press('Enter');
        assert.equal(
            await input('name').inputValue(),
            before.cards.cards.find((c) => c.id === 'lab_anchor').name
        );
        await action('dress');
        await action('fit', 'rare');
        await click('#modal footer [data-close]');
        await clean();
        assert.equal(await loc('#preview-card').getAttribute('data-rarity'), 'rare');
        await action('reset-preview');
        await fill('effect.amount', 19);
        assert.match(await loc('#preview-effect').innerText(), /19/);
        await page.keyboard.press('Control+z');
        await clean();
        await page.keyboard.press('Control+y');
        assert.equal(await input('effect.amount').inputValue(), '19');
        await action('compare');
        await shot('compare');
        await page.keyboard.press('Escape');
        await action('choose-art');
        await action('use-art', 'shield_spear');
        await tab('tab', 'effects');
        await fill('effect.labyrinth.amount', 4);
        await tab('tab', 'placement');
        await fill('@starter', 2);
        await input('reward').check();
        await fill('rewardWeight', '2.25');
        check(
            'Type + text filters, palette, template fitting, undo/redo, image binding, stats, starter and reward links'
        );
        await go('supplies');
        await fill('supplyValue', 28);
        await fill('weight', 3);
        await go('rewards');
        await shot('rewards');
        await tab('pool', 'starter');
        assert.equal(await input('@starter.lab_anchor').inputValue(), '2');
        await fill('@starter.lab_anchor', 3);
        assert.equal(await input('@starter.lab_anchor').inputValue(), '3');
        await tab('pool', 'rules');
        await fill('rewards.spareParts.supplyValue', 7);
        assert.match(await input('rewards.spareParts.text').inputValue(), /可兑换 7/);
        await fill('rewards.grades.battle.scarce.0', '.11');
        await loc('#reward-scroll').evaluate((node) => (node.scrollTop = 0));
        await shot('drop-rules');
        await go('recipes');
        await fill('cards.recipes.0.materials.0.count', 2);
        await shot('recipes');
        await go('enemies');
        await loc('#enemy-selector').selectOption('ash-moth');
        await fill('attack', 6);
        await fill('hp', 26);
        await fill('encounters.enemies.ash-moth.rewardSupplies', 9);
        await shot('enemies');
        await go('encounters');
        await tab('poolGroup', 'late');
        await action('pair', '0');
        const pair = before.encounters.late[0][0] + '+' + before.encounters.late[0][0];
        const paired = input('enemies.formationHealth.' + pair + '.1');
        await paired.first().fill('15');
        assert.equal(await paired.last().inputValue(), '15');
        await shot('encounters');
        await go('camp');
        await fill('camp.entryTiers.standard.stamina', 5);
        await tab('campTab', 'skills');
        await fill('camp.skills.0.openingBlock', 3);
        assert.match(await input('camp.skills.0.effect').inputValue(), /获得 3 点/);
        await tab('campTab', 'relics');
        await fill('camp.relics.salvage_magnet.bonusSupplies', 2);
        assert.match(await input('camp.relics.salvage_magnet.effect').inputValue(), /额外获得 2/);
        await shot('relics');
        await tab('campTab', 'tasks');
        await fill('camp.tasks.enter-labyrinth.rewardSupplies', 4);
        await go('chapter');
        await tab('chapterTab', 'initial');
        await fill('chapter.initialHealth', 39);
        await tab('chapterTab', 'rooms');
        await action('room', 'warmAlcove');
        await fill('chapter.nodes.warmAlcove.restoreHealth', 5);
        await go('extraction');
        await fill('extraction.config.totalNodes', 56);
        assert.equal(await loc('.map-graph [data-goto]').count(), 56);
        await shot('map-draft');
        await click('.map-graph g[data-target="warmAlcove"]');
        assert.equal(await input('chapter.nodes.warmAlcove.restoreHealth').inputValue(), '5');
        await go('limits');
        await fill('limits.combat.drawPerTurn', 12);
        await fail('上限');
        await fill('limits.combat.drawPerTurn', 3);
        await page.waitForSelector('#warning', { state: 'hidden' });
        await fill('limits.combat.bloodErosionPercent', 14);
        await fill('limits.combat.handLimit', testLimit);
        await tab('limitsTab', 'combos');
        await select('limits.fist.combos.left-hook+right-hook', 'hooks-three');
        await input('@move-pool.fetch.straight').check();
        await shot('combo-rules');
        await tab('limitsTab', 'basic');
        await go('texts');
        await action('auth-pick-text', 'groups.CardViewModel.erosionTip');
        await loc('#text-body').fill('不能丢失占位符');
        await fail('占位符');
        await loc('#text-body').fill('侵蚀目标当前生命的 {0}%');
        assert.match(await loc('#live-text').innerText(), /14%/);
        await action('auth-pick-text', 'groups.GameRenderer.endTurn');
        await loc('#text-body').fill('试验结束回合');
        await tab('wordingTab', 'labels');
        await action(
            'auth-pick-text',
            'labels.camp.CampPainting/Inscriptions/camp-journal-sign/camp-journal-caption'
        );
        await loc('#text-body').fill('试验日志');
        await go('artwork');
        await select('@room', 'hornCourt');
        await select('@room-picture.underground', 'ebb-well');
        await shot('artwork-draft');
        await tab('artworkTab', 'controls');
        await select('@control-key', 'unsaved');
        await action('auth-set-icon', 'flag');
        assert.equal(await input('artwork.controls.unsaved').inputValue(), 'flag');
        await shot('icon-draft');
        await tab('artworkTab', 'relics');
        await select('artwork.relicFrames.survey_map', 'keeper_watch');
        await go('motion');
        await fill('motion.cards.hoverLift', 41);
        await tab('motionTab', 'flight');
        await fill('motion.flight.drawTime', 0.53);
        await action('auth-motion', 'draw');
        await go('sound');
        await fill('sound.mix.battle', 0.18);
        assert.equal(await input('gain-battle').inputValue(), '0.18');
        await action('auth-listen', 'battle');
        await page.waitForSelector('#audio-meter.active');
        await action('auth-sound-stop');
        await go('theme');
        await tab('themeTab', 'layout');
        const badge = await loc('#layout-card .badge').boundingBox();
        const center = { x: badge.x + badge.width / 2, y: badge.y + badge.height / 2 };
        const badgeX = Number(await input('theme.layout.badgeX').inputValue());
        const badgeY = Number(await input('theme.layout.badgeY').inputValue());
        await page.mouse.move(center.x, center.y);
        await page.mouse.down();
        await page.mouse.move(center.x + 9, center.y + 12, { steps: 5 });
        await page.mouse.up();
        assert.ok(Number(await input('theme.layout.badgeX').inputValue()) > badgeX);
        assert.ok(Number(await input('theme.layout.badgeY').inputValue()) > badgeY);
        await click('#undo');
        assert.equal(Number(await input('theme.layout.badgeX').inputValue()), badgeX);
        assert.equal(Number(await input('theme.layout.badgeY').inputValue()), badgeY);
        await fill('theme.layout.titleY', 231);
        await shot('face-layout');
        await tab('themeTab', 'card');
        await fill('theme.card.titleSize', 21.5);
        await tab('themeTab', 'curtains');
        await fill('theme.curtains.attack.brightness', 1.24);
        await fill('theme.curtains.attack.shadowOpacity', 0.42);
        await input('artwork.curtainShapes.attack').selectOption('weapon');
        await page.waitForFunction(() => {
            const cloth = document.querySelector('.curtain-review .face[data-frame-type="attack"] .cloth');
            return cloth && getComputedStyle(cloth, '::after').filter === 'brightness(1.24)' &&
                getComputedStyle(cloth, '::before').opacity === '0.42';
        });
        await shot('curtain-settings');
        await tab('themeTab', 'layers');
        await input('theme.layers.CardPresentation.title').fill('#aafedd');
        await tab('themeTab', 'pages');
        await fill('theme.pages.recipes', 4);
        await fill('theme.pages.pile', 2);
        await tab('themeTab', 'button');
        await fill('theme.button.pressOffset', 4);
        await go('camp');
        await tab('campTab', 'dialogue');
        await fill('camp.dialogue.0.line', '第一段试验对话');
        await go('encounters');
        await fill('encounters.initialSteps.front', 2);
        await tab('poolGroup', 'early');
        await fill('encounters.weights.early.ash-moth', 4);
        await go('extraction');
        await tab('mapTab', 'placement');
        await fill('extraction.placement.highShare', 0.51);
        check(
            'Editable token checks, native text and image binding, hand motion, sound audition and independent palette controls'
        );
        await page.keyboard.press('Control+k');
        await loc('#find').fill('lab_blood_erosion');
        await page.keyboard.press('Enter');
        await action('details');
        assert.match(await loc('#modal').innerText(), /14%/);
        await page.keyboard.press('Escape');
        await page.keyboard.press('Control+k');
        await loc('#find').fill('lab_anchor');
        await page.keyboard.press('Enter');
        await click('#save-state');
        assert.equal(await loc('.diff').count(), Object.keys(tables).length);
        await shot('changes');
        await page.keyboard.press('Escape');
        assert.deepEqual(disk(), before);
        check(
            'All tables in one working draft, invalid hand limits blocked, map and cross-page references updated'
        );
        await go('cards');
        await action('try-card');
        await loc('#trial-enemy').selectOption('cyclops');
        await loc('[data-trial-card]').first().selectOption('follow_up');
        await loc('[data-trial-card]').last().selectOption('dodge');
        await shot('trial');
        const trial = await preview('[data-action="trial"]');
        const readyHand = () =>
            trial.waitForFunction(
                () => {
                    const s = globalThis.__emberUI?.snapshot();
                    return s?.ready && !s.busy && !s.handMotion?.dealing && s.phase === 'battle';
                },
                null,
                { timeout: 30000 }
            );
        await readyHand();
        const authored = await trial.evaluate(async () => {
            const director = cc.director.getScene().getComponentInChildren('GameDirector');
            const read = async (key) =>
                (await System.import('chunks:///_virtual/' + key + '.json.js')).default;
            const scene = director.scene;
            const gate = scene.screens.camp
                .getComponentsInChildren(cc.Label)
                .find((l) => l.node.name === 'camp-journal-caption');
            return {
                journal: gate?.string,
                handLimit: __survivalGame.content.cards.rummage?.summary,
                spareCopy: __survivalGame.content.cards.lab_spare_parts.text,
                unsaved: scene.hud
                    .getComponentsInChildren(cc.Sprite)
                    .find((sprite) => sprite.node.name === 'SaveGlyph')?.spriteFrame?.name,
                relic: (await read('artwork')).relicFrames.survey_map,
                pages: director.interfaceTheme.json.pages.recipes,
                cardSize: director.interfaceTheme.json.card.titleSize,
                cardY: director.interfaceTheme.json.layout.titleY,
                combo: (await read('limits')).fist.combos['left-hook+right-hook'],
                turn: scene.screens.battle
                    .getComponentsInChildren(cc.Label)
                    .some((l) => l.string === '试验结束回合'),
                lift: director.hand.hoverLift,
                motion: (await read('motion')).flight.drawTime,
                layer: director.interfaceTheme.json.layers.CardPresentation.title,
                press: director.interfaceTheme.json.button.pressOffset,
                track: (await read('sound')).mix.battle,
                room: (await read('artwork')).rooms.hornCourt.underground,
                talk: (await read('camp')).dialogue[0].line,
                step: __survivalGame.battle.enemySequence.index,
            };
        });
        report.authored = authored;
        assert.deepEqual(authored, {
            journal: '试验日志',
            handLimit: linked ? '手牌上限 ' + testLimit + ' 张' : undefined,
            spareCopy: '带回营地后可兑换 7 点物资。',
            unsaved: 'ic-flag',
            relic: 'keeper_watch',
            pages: 4,
            cardSize: 21.5,
            cardY: 231,
            combo: 'hooks-three',
            turn: true,
            lift: 41,
            motion: 0.53,
            layer: '#aafedd',
            press: 4,
            track: 0.18,
            room: 'ebb-well',
            talk: '第一段试验对话',
            step: 1,
        });
        const hand = await trial.evaluate(() => __emberUI.snapshot().hand);
        assert.deepEqual(hand.map((c) => c.kind).sort(), ['dodge', 'follow_up', 'lab_anchor']);
        const curtain = await trial.evaluate(() => {
            const card = cc.director.getScene().getComponentsInChildren('CardPresentation')
                .find(c => c.kind === 'lab_anchor' && c.node.activeInHierarchy);
            return {
                atlasRow: card.sideTabSprite.spriteFrame.rect.y,
                brightness: card.sideTabSprite.customMaterial.getProperty('brightness'),
                shadowOpacity: card.sideTabShadow.color.a,
            };
        });
        assert.equal(curtain.atlasRow, 924);
        assert.ok(Math.abs(curtain.brightness - 1.24) < 0.001);
        assert.equal(curtain.shadowOpacity, 107);
        report.curtain = curtain;
        const playHit = async (id) => {
            await readyHand();
            await page.mouse.click(...await previewHit(trial, id));
        };
        await shot('trial-hand');
        const id = hand.find((c) => c.kind === 'lab_anchor').id;
        await playHit('card-' + id);
        await trial.waitForFunction((id) => __emberUI.snapshot().selectedCard === id, id);
        await playHit('enemy-target');
        await trial.waitForFunction(() => __survivalGame.battle.hp < __survivalGame.battle.maxHp);
        const after = await trial.evaluate(() => {
            const b = __survivalGame.battle;
            return [b.enemy, b.maxHp - b.hp, b.stamina, b.calm.persistent];
        });
        assert.deepEqual(after, ['cyclops', 19, 3, 3]);
        await close();
        assert.deepEqual(disk(), before);
        check(
            'Trial hand includes the chosen three cards and native click deals 19 damage, spending 2 stamina with calm capped at 3'
        );
        await go('enemies');
        const frame = await preview('[data-action="fight"]');
        const native = await frame.evaluate(() => {
            const g = window.__survivalGame;
            return {
                hp: g.scenario.initialHealth,
                nodes: g.extractionMap?.map.nodes.length,
                enemy: g.battle?.enemy,
                enemyHealth: g.battle?.maxHp,
                attack: g.battle?.attack,
                cards: g.cards.filter((c) => c.kind === 'lab_anchor').length,
                draw: g.battle?.hand.length,
                stamina: g.battle?.maxStamina,
                damage: g.content.cards.lab_anchor.effect.amount,
                frame: g.content.cards.lab_anchor.artKey,
                reward: g.content.cards.lab_spare_parts.supplyValue,
                supplies: g.scenario.enemies['ash-moth'].rewardSupplies,
            };
        });
        report.native = native;
        assert.deepEqual(native, {
            hp: 39,
            nodes: 56,
            enemy: 'ash-moth',
            enemyHealth: 26,
            attack: 6,
            cards: 3,
            draw: 3,
            stamina: 5,
            damage: 19,
            frame: 'shield_spear',
            reward: 7,
            supplies: 9,
        });
        await shot('native-draft');
        await close();
        assert.deepEqual(disk(), before);
        assert.equal(fs.existsSync(backupDirectory), false);
        check('Native no-save battle consumes all draft tables and leaves disk untouched');
        await save();
        assert.equal(fs.readdirSync(backupDirectory).length, Object.keys(tables).length);
        const saved = disk();
        assert.deepEqual(validateTables(saved), []);
        assert.equal(saved.enemies.formationHealth[pair][1], 15);
        assert.equal(saved.cards.cards.find((c) => c.id === 'lab_anchor').rewardWeight, 2.25);
        assert.equal(saved.cards.recipes[0].materials[0].count, 2);
        await reload();
        await clean();
        assert.equal(await input('hp').inputValue(), '26');
        await go('cards');
        await tab('tab', 'placement');
        assert.equal(await input('@starter').inputValue(), '3');
        assert.equal(saved.texts.groups.GameRenderer.endTurn, '试验结束回合');
        assert.equal(saved.motion.cards.hoverLift, 41);
        assert.equal(saved.sound.mix.battle, 0.18);
        assert.equal(saved.artwork.rooms.hornCourt.underground, 'ebb-well');
        assert.equal(saved.theme.button.pressOffset, 4);
        assert.equal(saved.limits.fist.combos['left-hook+right-hook'], 'hooks-three');
        assert.ok(saved.limits.fist.fetch.includes('straight'));
        assert.equal(saved.theme.layout.titleY, 231);
        if (linked)
            assert.equal(saved.cards.cards.find((c) => c.id === 'rummage').text, linked.text);
        assert.equal(saved.camp.skills[0].effect, before.camp.skills[0].effect);
        assert.equal(saved.rewards.spareParts.text, before.rewards.spareParts.text);
        check('Complete batch persisted, one backup per table, values survived reload');
        await action('add');
        await fill('id', 'lab_anchor');
        await fail('编号重复');
        await fill('id', 'studio_test_card');
        await fill('name', '试验卡');
        await select('effect.type', 'skill');
        await select('effect.labyrinth.rule', 'gain-stamina');
        await fill('effect.labyrinth.amount', 2);
        await save('cards');
        assert.equal(
            disk().cards.cards.find((c) => c.id === 'studio_test_card').effect.labyrinth.amount,
            2
        );
        await action('delete');
        await click('#confirm-action');
        await save('cards');
        assert.ok(!disk().cards.cards.some((c) => c.id === 'studio_test_card'));
        await click('#save-state');
        await action('backups');
        await action('backup');
        await page.waitForSelector('#modal [data-action="apply-draft"]');
        assert.ok((await loc('#modal').innerText()).includes('试验卡'));
        await action('apply-draft');
        assert.equal(await loc('[data-id="studio_test_card"]').count(), 1);
        assert.ok(!disk().cards.cards.some((c) => c.id === 'studio_test_card'));
        await click('#undo');
        await clean();
        await click('#save-state');
        const [download] = await Promise.all([page.waitForEvent('download'), action('download')]);
        const exported = read(await download.path());
        exported.rewards.spareParts.supplyValue = 15;
        const [picker] = await Promise.all([page.waitForEvent('filechooser'), action('import')]);
        await picker.setFiles({
            name: 'draft.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(exported)),
        });
        await action('apply-draft');
        assert.equal(disk().rewards.spareParts.supplyValue, 7);
        await click('#undo');
        await clean();
        check(
            'Copy review, duplicate ID rejection, restoring a backup and reimporting an export only change the draft'
        );
        const old = structuredClone(exported);
        if (linked) {
            const previous = old.cards.cards.find((c) => c.id === 'rummage');
            previous.summary = '手牌上限 6 张';
            previous.text = '最多持有 6 张手牌。放不下的牌留在牌堆。';
        }
        for (const key of ['motion', 'artwork', 'texts', 'sound', 'theme']) delete old[key];
        delete old.limits.combat.weaponCapacity;
        for (const key of ['fist', 'finishers', 'returnSeconds', 'warnings'])
            delete old.limits[key];
        delete old.camp.dialogue;
        delete old.camp.autoEntry;
        delete old.camp.shelfSize;
        delete old.encounters.initialSteps;
        delete old.encounters.weights;
        delete old.extraction.placement;
        delete old.extraction.legacy;
        delete old.rewards.supplyChoices;
        delete old.rewards.battleMinimum;
        delete old.rewards.guaranteeFinisher;
        delete old.rewards.stockFallback;
        await click('#save-state');
        const [legacyPicker] = await Promise.all([
            page.waitForEvent('filechooser'),
            action('import'),
        ]);
        await legacyPicker.setFiles({
            name: 'old-draft.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(old)),
        });
        await action('apply-draft');
        if (linked) {
            await findRecord('rummage');
            assert.equal(await input('summary').inputValue(), '手牌上限 ' + testLimit + ' 张');
            await input('text').focus();
            assert.ok((await input('text').inputValue()).includes('{handLimit}'));
        }
        await go('camp');
        await tab('campTab', 'dialogue');
        assert.equal(await input('camp.dialogue.0.line').inputValue(), '第一段试验对话');
        await go('limits');
        await tab('limitsTab', 'combos');
        assert.equal(
            await input('limits.fist.combos.left-hook+right-hook').inputValue(),
            'hooks-three'
        );
        await go('theme');
        await tab('themeTab', 'pages');
        assert.equal(await input('theme.pages.recipes').inputValue(), '4');
        await click('#undo');
        await clean();
        check(
            'An eight-table import preserves new battle, presentation and camp fields without touching disk'
        );
        await go('enemies');
        await action('new-enemy');
        await loc('#species-id').fill('studio-species');
        await action('create-enemy', 'new');
        await save();
        assert.ok(disk().enemies.plans['studio-species']);
        await action('delete-enemy');
        await click('#confirm-action');
        await save();
        assert.ok(!disk().enemies.plans['studio-species']);
        await go('chapter');
        await action('new-room');
        await loc('#new-id').fill('studioRoom');
        await action('create-entry', 'new-room');
        await save('chapter');
        assert.equal(disk().chapter.nodes.studioRoom.type, 'battle');
        await action('delete-room');
        await click('#confirm-action');
        await save('chapter');
        check('Create, save, remove cards, enemy profiles with pool membership, and rooms');

        await go('camp');
        await tab('campTab', 'entryTiers');
        await fill('camp.entryTiers.low.cost', 5);
        await reload();
        assert.equal(await input('camp.entryTiers.low.cost').inputValue(), '5');
        const external = disk().camp;
        external.entryTiers.low.cost = 6;
        external.entryTiers.high.name = '另一窗口';
        fs.writeFileSync(tables.camp, JSON.stringify(external, null, 4) + '\n');
        await fill('camp.entryTiers.low.cost', 7);
        await fail('已被');
        await click('#save-state');
        // Review fetches the competing revision before rendering the merge form.
        await page.waitForSelector('#modal[open] .merge-row');
        assert.equal(await loc('.merge-row').count(), 1);
        await click('.merge-row [value="local"]');
        await action('merge');
        assert.equal(await input('camp.entryTiers.high.name').inputValue(), '另一窗口');
        await save('camp');
        assert.equal(disk().camp.entryTiers.low.cost, 7);
        assert.equal(disk().camp.entryTiers.high.name, '另一窗口');
        check(
            'Refresh recovery and field-level conflict choice preserve independent external edits'
        );

        await mobile();
        await go('cards');
        await action('open-list');
        await loc('#search').fill('lab_crust');
        await click('[data-id="lab_crust"]');
        await fill('effect.amount', 9);
        assert.match(await loc('#preview-effect').innerText(), /9/);
        await save('cards');
        assert.equal(disk().cards.cards.find((c) => c.id === 'lab_crust').effect.amount, 9);
        check('Mobile drawer, search, inline editing and save');

        await desktop();
        const pages = [
            'texts',
            'artwork',
            'sound',
            'motion',
            'theme',
            'cards',
            'supplies',
            'templates',
            'rewards',
            'recipes',
            'enemies',
            'encounters',
            'camp',
            'chapter',
            'extraction',
            'limits',
        ];
        const sizes = [
            [1440, 900],
            [1024, 768],
            [390, 844],
            [360, 760],
        ];
        for (const [width, height] of sizes) {
            await page.setViewportSize({ width, height });
            for (const name of pages) {
                await go(name);
                const result = await page.evaluate(() => {
                    const parts = [
                        ...document.querySelectorAll(
                            '#main, .scroll-page, .sheet, .inspector, .page-heading, .collection-tools, .objects, .field, .stepper, .sort-row, .fields, .recipe-line, .action-sequence'
                        ),
                    ];
                    return parts
                        .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 3)
                        .map((el) => [el.className || el.id, el.scrollWidth, el.clientWidth]);
                });
                if (result.length) report.errors.push({ name, width, result });
                if (
                    (width === 390 || width === 1440) &&
                    [
                        'texts',
                        'artwork',
                        'sound',
                        'motion',
                        'theme',
                        'cards',
                        'extraction',
                        'rewards',
                        'templates',
                        'camp',
                        'limits',
                        'enemies',
                        'supplies',
                        'chapter',
                    ].includes(name)
                )
                    await shot(name + '-' + width);
            }
        }

        // Exercise every authored numeric descriptor, swatch and wording entry through the UI.
        await page.keyboard.press('Control+k');
        assert.equal(await loc('#matches .match').count(), 16);
        assert.equal(await loc('#modal footer').count(), 0);
        await loc('#find').fill('theme.layers.CardPresentation.title');
        await loc('#find').press('Enter');
        await page.waitForSelector(field('theme.layers.CardPresentation.title'));
        await page.keyboard.press('Control+k');
        await loc('#find').fill('groups.CardViewModel.erosionTip');
        await loc('#find').press('Enter');
        await page.waitForSelector('#text-body');
        assert.match(await loc('#live-text').innerText(), /14%/);
        check('Keyboard page picker and repeated search across swatches and text fields');
        const controls = await page.evaluate(async () => {
            const { parameters } = await fetch('/api/authoring').then((r) => r.json());
            const tables = await fetch('/api/workshop').then((r) => r.json());
            const fields = new Set(),
                words = new Set(),
                paints = new Set(),
                invalid = new Set();
            const expectedColors = [];
            const colors = (obj, path) =>
                Object.entries(obj).forEach(([key, value]) => {
                    if (typeof value === 'object') colors(value, path + '.' + key);
                    else if (typeof value === 'string' && value.startsWith('#'))
                        expectedColors.push(path + '.' + key);
                });
            colors(tables.theme.catalog, 'theme');
            const expectedWords = ['groups', 'labels'].flatMap((tab) =>
                Object.entries(tables.texts.catalog[tab]).flatMap(([group, items]) =>
                    Object.keys(items).map((id) => tab + '.' + group + '.' + id)
                )
            );
            function collect() {
                for (const el of document.querySelectorAll('#main [data-bind]:enabled')) {
                    const name = el.dataset.bind;
                    if (parameters[name]) fields.add(name);
                    if (parameters[name] && !el.validity.valid) invalid.add(name);
                }
                for (const el of document.querySelectorAll('#main [data-swatch]'))
                    paints.add(el.dataset.swatch);
                for (const el of document.querySelectorAll('#main .word-row'))
                    words.add(el.dataset.key);
            }
            const show = (selector) => {
                const el = document.querySelector(selector);
                if (!el) throw Error(selector);
                el.click();
                collect();
            };
            const navigate = (name) => show('.workshop-nav [data-page="' + name + '"]');
            const tabs = (key, values) =>
                values
                    .split(' ')
                    .forEach((value) => show('[data-ui="' + key + '"][data-key="' + value + '"]'));
            navigate('texts');
            tabs('wordingTab', 'groups labels');
            navigate('artwork');
            tabs('artworkTab', 'map cards skills controls relics rooms');
            navigate('sound');
            tabs('soundTab', 'cards tones entry mix');
            navigate('motion');
            tabs('motionTab', 'cards flight resolve camera feedback');
            navigate('theme');
            tabs('themeTab', 'card layout curtains button colors paintedControls panel hud pages layers');
            for (const key of Object.keys(tables.theme.catalog.layers)) {
                const select = document.querySelector('[data-bind="@tint-group"]');
                select.value = key;
                select.dispatchEvent(new Event('input', { bubbles: true }));
                collect();
            }
            navigate('extraction');
            tabs('mapTab', 'placement');
            tabs('placementTab', 'density cycles shape legacy');
            navigate('encounters');
            navigate('limits');
            tabs('limitsTab', 'combos basic');
            navigate('camp');
            tabs('campTab', 'entryTiers dialogue relics tasks skills');
            navigate('rewards');
            tabs('pool', 'rules');
            return {
                numbers: fields.size,
                words: words.size,
                colors: paints.size,
                invalid: [...invalid],
                missing: [
                    ...Object.keys(parameters).filter((k) => !fields.has(k)),
                    ...expectedWords.filter((k) => !words.has(k)),
                    ...expectedColors.filter((k) => !paints.has(k)),
                ],
            };
        });
        report.controls = controls;
        assert.deepEqual(controls.missing, []);
        assert.deepEqual(controls.invalid, []);
        check('Every registered numeric parameter, text binding and color is reachable');

        // Real native prefabs may be nested below hosts. Default captions alone would mask a missed binding.
        const savedBeforeLabels = disk();
        const snapshot = await fetch(origin + '/api/texts').then((r) => r.json());
        const markers = {};
        let tag = 0;
        for (const [group, labels] of Object.entries(snapshot.catalog.labels)) {
            for (const key of Object.keys(labels)) {
                const value = '校' + ++tag;
                markers[value] = group + '/' + key;
                labels[key] = value;
            }
        }
        const labelResponse = await fetch(origin + '/api/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ seed: 17, changes: { texts: snapshot } }),
        });
        assert.equal(labelResponse.status, 200);
        const labelTrial = await browser.newPage({
            viewport: { width: 1440, height: 900 },
            reducedMotion: 'reduce',
        });
        try {
            labelTrial.on('pageerror', (err) => report.errors.push(String(err.stack)));
            await labelTrial.goto(origin + (await labelResponse.json()).url);
            await labelTrial.waitForFunction(() => window.__emberUI?.snapshot().ready, null, {
                timeout: 50000,
            });
            const bound = await labelTrial.evaluate(() => {
                const game = cc.director.getScene().getComponentInChildren('GameDirector');
                const scene = game.scene;
                const roots = [
                    scene.hud,
                    game.defeatTransition,
                    ...Object.values(scene.screens),
                    ...Object.values(scene.popups),
                ];
                return roots.flatMap((root) =>
                    root.getComponentsInChildren(cc.Label).map((label) => label.string)
                );
            });
            const absent = Object.keys(markers)
                .filter((id) => !bound.includes(id))
                .map((id) => markers[id]);
            report.nativeLabels = { total: tag, absent };
            assert.deepEqual(absent, []);
            assert.deepEqual(disk(), savedBeforeLabels);
            check(
                'Every static caption including nested popup hosts is bound in the exported game'
            );
        } finally {
            await labelTrial.close();
        }

        assert.deepEqual(report.errors, []);
        check(
            pages.length + ' pages fit 1440, 1024, 390 and 360 px without horizontal form overflow'
        );
        report.passed = true;
    } catch (error) {
        report.failure = error.stack;
        if (page) {
            await shot('failure').catch(() => {});
            console.error(
                'Status',
                await page
                    .locator('#warning')
                    .textContent()
                    .catch(() => '')
            );
        }
        throw error;
    } finally {
        report.finished = new Date().toISOString();
        fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify(report, null, 2) + '\n');
        await browser?.close();
        server.close();
        if (
            path.dirname(temp) === path.resolve(os.tmpdir()) &&
            path.basename(temp).startsWith('the-end-studio-')
        )
            fs.rmSync(temp, { recursive: true, force: true });
    }
}
run()
    .then(() => console.log('Report', path.relative(root, output)))
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
