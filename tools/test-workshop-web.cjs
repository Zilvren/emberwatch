// Exercise the authoring surface with the real Pink export, using disposable copies of every table.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { temporaryStudio } = require('./qa/workshop-copy.cjs');
const { chromium } = require('playwright');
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

async function run() {
    assert.ok(output.startsWith(path.join(root, 'output/playwright') + path.sep));
    fs.mkdirSync(output, { recursive: true });
    const { origin, api, disk, read, files, close } = await temporaryStudio();
    const before = disk();
    let browser, page;
    async function shot(name) {
        await page.waitForTimeout(140);
        await page.screenshot({ path: path.join(output, name + '.png') });
        report.captures.push(name);
    }
    try {
        browser = await chromium.launch({
            headless: true,
            executablePath,
            args: ['--enable-unsafe-swiftshader', '--mute-audio'],
        });
        page = await browser.newPage({
            viewport: { width: 1440, height: 900 },
            reducedMotion: 'reduce',
        });
        page.setDefaultTimeout(14000);
        page.on('pageerror', (e) => report.errors.push(e.stack));
        page.on('response', (r) => {
            if (
                r.status() >= 400 &&
                !([409, 422].includes(r.status()) && r.url().endsWith('/api/validate'))
            )
                report.errors.push([r.url(), r.status()]);
        });
        const loc = (q) => page.locator(q);
        const click = (q) => loc(q).first().click();
        const field = (key) => loc('[data-bind="' + key + '"]').first();
        const fill = (key, value) => field(key).fill(String(value));
        const action = (key, id) =>
            click(
                '[data-action="' + key + '"]' + (id === undefined ? '' : '[data-key="' + id + '"]')
            );
        const tab = (key, value) => click('[data-ui="' + key + '"][data-key="' + value + '"]');
        const go = async (name) => {
            await click('.workshop-nav [data-page="' + name + '"]');
            await page.waitForSelector('#main[data-page="' + name + '"]');
        };
        const ready = () => page.waitForSelector('#main[aria-busy="false"]');
        const clean = () =>
            page.waitForFunction(() =>
                document.querySelector('#save-state').textContent.includes('无待保存修改')
            );
        const save = async () => {
            const done = page.waitForResponse(
                (r) => r.url() === origin + '/api/studio' && r.request().method() === 'PUT'
            );
            await click('#save:enabled');
            const response = await done;
            // Chromium may evict a successful response body after the draft reload.
            if (response.status() !== 200) assert.fail(response.status() + ' ' + (await response.text()).slice(0, 200));
            await clean();
        };
        await page.goto(origin + '/');
        await ready();
        const cards = read('four-suit-cards'),
            other = read('cards').cards;
        const total = cards.length + other.length;
        assert.equal(await loc('#card-list button').count(), total);
        assert.equal(await loc('#edition').count(), 0);
        await shot('catalog');
        const prints = await page.evaluate(async () => {
            const rows = [];
            const opened = () => document.querySelector('#main-face .face-divider[data-die-frame]');
            for (const entry of [...document.querySelectorAll('#card-list [data-key]')].map(
                (x) => x.dataset.key
            )) {
                const row = Array.from(document.querySelectorAll('#card-list [data-key]')).find(
                    (e) => e.dataset.key === entry
                );
                row.click();
                await Promise.resolve();
                const normal = opened()?.dataset.dieFrame;
                const dieSource = () => opened()?.querySelector('[data-die-suit] image')?.getAttribute('href');
                const sharedFace = dieSource();
                const viewing = document.querySelector(
                    '[data-ui="profession"][aria-pressed="true"]'
                )?.dataset.key;
                if (document.querySelector('#main').dataset.page === 'profession') {
                    document.querySelector('[data-ui="suitPrint"][data-key="plus"]').click();
                    const plus = opened()?.dataset.dieFrame;
                    const art = !!document.querySelector('#main-face .suit-art i');
                    rows.push({ code: entry, normal, plus, art, viewing, sharedFace, upgradedFace:dieSource() });
                    document.querySelector('[data-ui="suitPrint"][data-key="base"]').click();
                } else rows.push({ code: entry, normal, viewing, sharedFace });
            }
            return rows;
        });
        const load = require('./load-ts.cjs').createLoader();
        const { FOUR_SUIT_SAVE_KEY } = load(path.join(root, 'assets/game/infrastructure/FourSuitSaves.ts'));
        const { printedSuit } = load(path.join(root, 'assets/game/core/content/SuitCards.ts'));
        const { cardTemplate, availableTo, isSharedCard } = load(
            path.join(root, 'assets/game/core/content/Professions.ts')
        );
        const { suitDividerIndex } = load(
            path.join(root, 'assets/game/presentation/cards/SuitFace.ts')
        );
        const dieAtlas = '/studio-art/' + encodeURIComponent(read('starting-relic-art').four_suit_die.resource);
        for (const c of cards) {
            const row = prints.find((p) => p.code === c.code);
            assert.ok(row.art, c.code);
            const die = cardTemplate(c, row.viewing) === 'die';
            assert.equal(row.sharedFace, die && printedSuit(c) ? dieAtlas : undefined, c.code);
            assert.equal(row.upgradedFace, row.sharedFace, c.code);
            assert.equal(
                row.normal,
                die ? String(suitDividerIndex(printedSuit(c), false)) : undefined,
                c.code
            );
            assert.equal(row.plus, row.normal);
        }
        for (const c of other.filter((c) => c.role === 'supply'))
            assert.equal(prints.find((p) => p.code === c.id).normal, '10');
        for (const c of other.filter((c) => c.role !== 'supply')) {
            const row = prints.find((p) => p.code === c.id);
            const die = cardTemplate(c, row.viewing) === 'die';
            assert.equal(row.sharedFace, die && c.suit ? dieAtlas : undefined, c.id);
            assert.equal(
                row.normal,
                die ? String(suitDividerIndex(c.suit ?? null, false)) : undefined,
                c.id
            );
        }
        check(
            'All ' +
                total +
                ' cards opened, every printed die and supply divider matches native frames'
        );
        await page.fill('#search', '整顿阵脚');
        await click('#card-list .card-row');
        assert.equal(await loc('#inspector-title').innerText(), '整顿阵脚');
        await shot('reserved');
        await action('suit-group', 'stock');
        assert.equal(
            await loc('#card-list .card-row').count(),
            other.filter((c) => c.role === 'supply').length
        );
        await shot('supplies');
        await action('suit-group', 'shared');
        assert.deepEqual(
            await loc('#card-list .card-row').evaluateAll((rows) => rows.map((r) => r.dataset.key)),
            [...cards, ...other].filter(isSharedCard).map((c) => c.code ?? c.id)
        );
        for (const code of ['B1', 'B2']) {
            await action('suit-open', code);
            await tab('profession', 'magician');
            const art = await loc('#main-face .suit-art').getAttribute('style');
            const effect = await loc('#main-face .face-text').innerText();
            assert.equal(await loc('#main-face .die-divider').count(), 1);
            await tab('profession', 'warrior');
            assert.equal(await loc('#main-face .suit-art').getAttribute('style'), art);
            assert.equal(await loc('#main-face .face-text').innerText(), effect);
            assert.equal(await loc('#main-face [data-template="standard"]').count(), 1);
            assert.equal(await loc('#main-face .die-divider').count(), 0);
            const emblem = loc('#main-face .warrior-relic');
            await emblem.evaluate(img => img.decode());
            const box = await emblem.boundingBox();
            const title = await loc('#main-face .face-title').boundingBox();
            assert.ok(box.width > 0 && box.y + box.height <= title.y, code + ' relic clears the title');
            if (code === 'B1') await shot('warrior-strike');
            await action('suit-compare');
            assert.equal(await loc('#modal [data-template="standard"]').count(), 2);
            assert.equal(await loc('#modal .warrior-relic').count(), 2);
            await page.keyboard.press('Escape');
        }
        await action('suit-group', 'temporary');
        assert.deepEqual(
            await loc('#card-list .card-row').evaluateAll((rows) => rows.map((r) => r.dataset.key)),
            other.filter((c) => c.role === 'temporary').map((c) => c.id)
        );
        await action('suit-group', 'warrior');
        const warriorRows = await loc('#card-list .card-row').evaluateAll((rows) => rows.map((r) => r.dataset.key));
        assert.deepEqual(warriorRows, [...cards, ...other].filter((c) =>
            !['supply', 'temporary'].includes(c.role) && availableTo(c, 'warrior')
        ).map((c) => c.code ?? c.id));
        assert.equal(warriorRows.length, 75);
        await shot('warrior-catalog');
        await tab('suitScope', 'start');
        assert.deepEqual(
            await loc('#card-list .card-row').evaluateAll((rows) => rows.map((r) => r.dataset.key)),
            [...cards, ...other]
                .filter(
                    (c) =>
                        availableTo(c, 'warrior') &&
                        ((read('cards').labyrinth.warriorSharedStarter !== false && c.starter !== undefined) ||
                            read('cards').labyrinth.warriorExtras[c.id])
                )
                .map((c) => c.code ?? c.id)
        );
        await shot('warrior-shared');
        await action('suit-open', 'B2');
        await tab('suitTab', 'attributes');
        const warriorGuard = 'cards.labyrinth.starter.suit_b2';
        assert.equal(await field(warriorGuard).inputValue(), '4');
        await fill(warriorGuard, 3);
        await tab('profession', 'magician');
        assert.equal(await field('@suit.count').inputValue(), '5');
        await tab('profession', 'warrior');
        assert.equal(await field(warriorGuard).inputValue(), '3');
        await fill(warriorGuard, 4);
        await tab('suitTab', 'numbers');
        await action('suit-group', 'magician');
        await action('suit-open', 'B3');
        await action('suit-compare');
        assert.deepEqual(
            await loc('#modal .die-divider').evaluateAll((es) => es.map((e) => e.dataset.dieFrame)),
            ['1', '1']
        );
        await shot('upgrade');
        await page.keyboard.press('Escape');
        await action('suit-open', 'B1');
        await fill('four-suit-cards.0.damage.0', 27);
        assert.match(await loc('#rule-pair').innerText(), /27/);
        await page.keyboard.press('Control+z');
        assert.equal(
            await field('four-suit-cards.0.damage.0').inputValue(),
            String(cards[0].damage[0])
        );
        await page.keyboard.press('Control+y');
        await tab('profession', 'warrior');
        assert.match(await loc('#main-face .face-text').innerText(), /27/);
        await tab('profession', 'magician');
        check(
            'Shared cards have one editable source, one illustration and distinct normal and upgraded frames'
        );
        await tab('suitTab', 'attributes');
        await fill('four-suit-cards.0.name', '纸牌练习');
        await tab('suitTab', 'copy');
        await fill('four-suit-cards.0.upText', '强化后造成 {damage} 点伤害。');
        await tab('suitTab', 'numbers');
        await go('journey');
        await fill('suit-expedition.startingHealth', 69);
        await fill('camp-presentation.magician.name', '持牌人');
        await fill('starting-relics.fourSuit.four_suit_die.name', '手中骰');
        await shot('journey');
        await go('bestiary');
        await fill('suit-enemies.enemies.s01.hp', 33);
        await fill('suit-traits.traits.s01.shell', 4);
        await fill('suit-traits.traits.s01.rule', '入场时获得 {shell} 点护甲。');
        assert.equal(await loc('#trait-readout').innerText(), '入场时获得 4 点护甲。');
        await fill('@cycle.0.1', 2);
        await fill('@cycle.0.0', 5);
        assert.match(await loc('#cycle-readout').innerText(), /5 × 2/);
        await shot('monster');
        await action('current-monster', 's03');
        await fill('suit-traits.traits.s03.ability', '追咬');
        await fill('suit-traits.traits.s03.rule', '追加追咬 {snap} 点。');
        assert.equal(await loc('#trait-title').innerText(), '追咬');
        assert.equal(await loc('#trait-readout').innerText(), '追加追咬 ' + read('suit-traits').traits.s03.snap + ' 点。');
        await action('current-monster', 's02');
        await fill('suit-traits.traits.s02.ability', '追咬');
        await fill('suit-traits.traits.s02.rule', '追咬后，下一轮喘息并易伤。');
        assert.equal(await loc('#trait-title').innerText(), '追咬');
        assert.equal(await loc('#trait-readout').innerText(), '追咬后，下一轮喘息并易伤。');
        assert.ok(await loc('[data-bind="suit-enemies.enemies.s02.soloOnly"]').isChecked());
        await action('current-monster', 's01');
        await loc('[data-bind="suit-enemies.enemies.s01.soloOnly"]').evaluate(el => el.click());
        await go('lineups');
        await tab('lineup', 'first');
        assert.ok(await loc('.current-formation option[value="s02"]').count());
        await tab('lineup', 'pairs');
        await action('current-add', 'pairs');
        assert.equal(await loc('.current-formation option:is([value="s02"], [value="s01"])').count(), 0);
        await shot('lineups');
        await go('config');
        await action('inspect-table', 'terrace');
        await fill('terrace.title', '临时高台');
        await action('inspect-table', 'motion');
        await page.fill('[data-search="configQuery"]', '非指向牌最大倾角');
        await fill('motion.cards.dragTilt', 8.5);
        await page.fill('[data-search="configQuery"]', '非指向牌出牌最小上拖距离');
        await fill('motion.cards.dragPlayRise', 62);
        await page.fill('[data-search="configQuery"]', '非指向牌急停回摆');
        await fill('motion.cards.dragRebound', 15);
        await go('motion');
        assert.equal(await field('motion.cards.dragTilt').inputValue(), '8.5');
        assert.equal(await field('motion.cards.dragPlayRise').inputValue(), '62');
        await fill('motion.cards.dragPlayRise', 54);
        assert.equal(await field('motion.cards.dragRebound').inputValue(), '15');
        await fill('motion.cards.dragInertia', 6);
        await fill('motion.cards.dragLift', 42);
        await fill('motion.cards.dragReturnTime', 0.22);
        await action('auth-motion', 'drag');
        await page.waitForFunction(() => {
            const [strike, guard] = document.querySelectorAll('.battle-hand .fan-card');
            return (
                !strike.style.transform &&
                guard.style.zIndex === '2' &&
                parseFloat(guard.style.left) > 55
            );
        });
        await shot('free-drag');
        await page.waitForFunction(
            () => !document.querySelectorAll('.battle-hand .fan-card')[1].style.zIndex
        );
        check('Search, edit and preview hand drag settings from one draft');
        await go('camp');
        await fill('camp.departure.secondSlotCost', 24);
        await tab('campTab', 'relics');
        await fill('extraction.relicChest.items.scale_shield.price', 17);
        await tab('campTab', 'departure');
        await go('rewards');
        await fill('suit-expedition.rareOffer.0', 0.12);
        await go('journey');
        assert.equal(await field('suit-expedition.rareOffer.0').inputValue(), '0.12');
        await page.reload();
        await ready();
        await page.waitForFunction(() =>
            document.querySelector('#save-state').innerText.includes('待保存')
        );
        assert.equal(await field('suit-expedition.startingHealth').inputValue(), '69');
        await go('motion');
        assert.equal(await field('motion.cards.dragLift').inputValue(), '42');
        assert.equal(await field('motion.cards.dragPlayRise').inputValue(), '54');
        assert.equal(await field('motion.cards.dragInertia').inputValue(), '6');
        assert.equal(await field('motion.cards.dragRebound').inputValue(), '15');
        await go('journey');
        assert.deepEqual(disk(), before);
        check(
            'Card rules, undo/redo, startup, camp, pools, monster, terrain and recovery share a draft'
        );
        await click('#play');
        await page.waitForSelector('#game-dialog[open]');
        const frame = await loc('#game-frame')
            .elementHandle()
            .then((e) => e.contentFrame());
        await frame.waitForFunction(() => globalThis.__emberUI?.snapshot().ready, null, {
            timeout: 55000,
        });
        const runState = await frame.evaluate((saveKey) => {
            const g = __survivalGame;
            return {
                version: g.scenario.version,
                hp: g.health,
                rule: g.content.cards.suit_b1.text,
                starter: g.content.cards.suit_b1.name,
                enemy: g.scenario.enemies.s01.hp,
                relic: g.startingRelics[0].name,
                save: localStorage.getItem(saveKey),
                backup: localStorage.getItem(saveKey + '.backup'),
            };
        }, FOUR_SUIT_SAVE_KEY);
        assert.deepEqual(runState, {
            version: 5,
            hp: 69,
            rule: read('four-suit-cards')[0].text.replace('{damage}', '27'),
            starter: '纸牌练习',
            enemy: 33,
            relic: '手中骰',
            save: null,
            backup: null,
        });
        await shot('native-home');
        const warrior = await frame.evaluate(() => {
            const g = __survivalGame;
            const source = g.content.cards.suit_b1;
            const result = g.start('standard', undefined, 'warrior');
            return {
                ok: result.ok,
                same: source === g.content.catalog.cards.find((c) => c.id === 'suit_b1'),
                damage: g.content.cards.suit_b1.effect.amount,
                name: g.content.cards.suit_b1.name,
                relics: g.startingRelics.map(r => r.id),
                basics: g.cards.filter((c) => c.kind === 'suit_b1').length,
                guards: g.cards.filter((c) => c.kind === 'suit_b2').length,
                erosion: g.cards.filter((c) => c.kind === 'lab_blood_erosion').length,
            };
        });
        assert.deepEqual(warrior, {
            ok: true,
            same: true,
            damage: 27,
            name: '纸牌练习',
            relics: ['arsenal_heart'],
            basics: 5,
            guards: 4,
            erosion: 1,
        });
        await click('#close-game');
        assert.deepEqual(disk(), before);
        check('Native game loads one unsaved snapshot without touching real files or a save');
        await click('#save-state');
        assert.ok((await loc('.diff').count()) >= 7);
        await shot('batch');
        await page.keyboard.press('Escape');
        await save();
        assert.equal(read('four-suit-cards')[0].damage[0], 27);
        assert.equal(read('camp').departure.secondSlotCost, 24);
        assert.equal(read('extraction').relicChest.items.scale_shield.price, 17);
        assert.equal(read('terrace').title, '临时高台');
        assert.equal(read('motion').cards.dragTilt, 8.5);
        assert.equal(read('motion').cards.dragPlayRise, 54);
        assert.equal(read('motion').cards.dragInertia, 6);
        assert.equal(read('motion').cards.dragRebound, 15);
        assert.equal(read('motion').cards.dragLift, 42);
        assert.equal(read('motion').cards.dragReturnTime, 0.22);
        assert.equal(read('camp-presentation').magician.name, '持牌人');
        assert.deepEqual(read('suit-enemies').enemies.s01.cycle[0], [5, 2]);
        assert.equal(read('suit-enemies').enemies.s01.soloOnly, true);
        assert.ok(read('suit-enemies').pairs.every(row => !row.includes('s02') && !row.includes('s01')));
        assert.equal(read('suit-traits').traits.s01.shell, 4);
        assert.equal(read('suit-traits').traits.s03.ability, '追咬');
        assert.equal(read('suit-traits').traits.s03.rule, '追加追咬 {snap} 点。');
        assert.equal(read('suit-traits').traits.s01.rule, '入场时获得 {shell} 点护甲。');
        assert.equal(read('suit-traits').traits.s02.ability, '追咬');
        assert.equal(read('suit-traits').traits.s02.rule, '追咬后，下一轮喘息并易伤。');
        assert.equal(
            read('suit-enemies').pairs.length,
            JSON.parse(before['suit-enemies.json']).pairs.length + 1
        );
        const keys = (await (await api('backups')).json())[0].names;
        assert.equal(keys.length, 10);
        assert.ok(keys.includes('camp') && keys.includes('extraction'));
        await click('#save-state');
        await action('backups');
        await action('backup');
        await action('apply-draft');
        await save();
        for (const key of keys) assert.deepEqual(read(key), JSON.parse(before[key + '.json']), key);
        check(
            'Cross-table save and backup restoration round trip without touching any untouched table'
        );
        await go('profession');
        await fill('four-suit-cards.0.damage.0', 24);
        const external = read('four-suit-cards');
        external[1].block[0] = 25;
        fs.writeFileSync(files['four-suit-cards'], JSON.stringify(external));
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        await page.waitForSelector('#warning:not([hidden])');
        await click('#save-state');
        await action('merge');
        await save();
        assert.equal(read('four-suit-cards')[0].damage[0], 24);
        assert.equal(read('four-suit-cards')[1].block[0], 25);
        const latest = read('four-suit-cards');
        latest[0].damage[0] = 26;
        fs.writeFileSync(files['four-suit-cards'], JSON.stringify(latest));
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        await page.waitForFunction(
            () => document.querySelector('[data-bind="four-suit-cards.0.damage.0"]').value === '26'
        );
        check(
            'Different card codes merge independently, and an external change refreshes a clean page'
        );
        await page.keyboard.press('Control+k');
        await page.fill('#find', '小注突袭');
        await page.keyboard.press('Enter');
        assert.equal(await loc('#inspector-title').innerText(), '小注突袭');
        await go('config');
        const manifest = (await (await api('status')).json()).registry;
        const labels = await page.evaluate(() =>
            Array.from(
                document.querySelectorAll('[data-action="inspect-table"]'),
                (e) => e.dataset.key
            )
        );
        const missing = Object.keys(manifest).filter(
            (k) => !manifest[k].locked && !labels.includes(k)
        );
        assert.deepEqual(missing, []);
        for (const key of labels) {
            await action('inspect-table', key);
            assert.equal(
                await loc('#main .source-paths code').first().innerText(),
                manifest[key].sources[0]
            );
        }
        await action('inspect-table', 'battle-breeze');
        await page.fill('.inspect-tools input', 'motes');
        assert.ok((await loc('#config-fields input').count()) > 0);
        await shot('field-filter');
        check('Search and every registered content table have a visible editing path');
        const pages = await loc('.workshop-nav a').evaluateAll((a) => a.map((b) => b.dataset.page));
        report.pages = pages;
        for (const width of [1440, 1024, 390, 360]) {
            await page.setViewportSize({ width, height: width === 1440 ? 900 : 820 });
            for (const key of pages) {
                await go(key);
                const errors = await page.evaluate(() => {
                    const warnings = [];
                    for (const el of document.querySelectorAll('#main .split-page>.scroll-page')) {
                        if (el.getBoundingClientRect().height < 120)
                            warnings.push(['missing panel', el.clientHeight]);
                    }
                    for (const el of document.querySelectorAll(
                        '#main input,#main select,#main textarea'
                    )) {
                        const rect = el.getBoundingClientRect();
                        if (!rect.width || el.closest('.library') || el.closest('[hidden]'))
                            continue;
                        if (rect.right > innerWidth + 3 || rect.left < -3)
                            warnings.push([el.dataset.bind, rect.left, rect.right]);
                    }
                    if (document.documentElement.scrollWidth > innerWidth + 2)
                        warnings.push(['document', document.documentElement.scrollWidth]);
                    return warnings;
                });
                assert.deepEqual(
                    errors,
                    [],
                    key + ' at ' + width + ' ' + JSON.stringify(errors.slice(0, 3))
                );
                if (width === 390 && ['profession', 'bestiary', 'journey', 'config'].includes(key))
                    await shot('mobile-' + key);
            }
        }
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
        const labelResponse = await fetch(origin + '/api/studio/run', {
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
        await close();
    }
}
run()
    .then(() => console.log('Report', path.relative(root, output)))
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
