'use strict';
// Real editor changes stay in temporaryStudio. Both native runs use the saved snapshot.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { temporaryStudio } = require('./workshop-copy.cjs');
const root = path.resolve(__dirname, '../..');
const output = path.resolve(
    root,
    process.env.PLAYWRIGHT_EVIDENCE_DIR ?? 'output/playwright',
    'card-ownership'
);
const report = { passed: false, screens: [], errors: [], roles: {} };
async function run() {
    assert.ok(output.startsWith(path.join(root, 'output/playwright') + path.sep));
    fs.mkdirSync(output, { recursive: true });
    const { origin, disk, close, read } = await temporaryStudio();
    const before = disk();
    let browser, page;
    async function shot(name) {
        await page.waitForTimeout(220);
        await page.screenshot({ path: path.join(output, name + '.png') });
        report.screens.push(name);
    }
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
        page = await browser.newPage({
            viewport: { width: 1440, height: 900 },
            reducedMotion: 'reduce',
        });
        page.setDefaultTimeout(18000);
        page.on('pageerror', (e) => report.errors.push(e.stack));
        page.on('response', (r) => {
            if (r.status() >= 400) report.errors.push([r.url(), r.status()]);
        });
        const button = (what, name, key) =>
            page
                .locator(
                    '[data-' + what + '="' + name + '"]' + (key ? '[data-key="' + key + '"]' : '')
                )
                .first()
                .click();
        const action = (name, key) => button('action', name, key);
        const tab = (name, key) => button('ui', name, key);
        const ready = () => page.waitForSelector('#main[aria-busy=false]');
        const owner = () => page.locator('.owner-control select[data-bind$=".profession"]');
        const template = () => page.locator('#main-face .face').getAttribute('data-template');
        const title = () => page.locator('#inspector-title').innerText();
        const members = () =>
            page
                .locator('#card-list .card-row')
                .evaluateAll((rows) => rows.map((r) => r.dataset.key));
        const group = (key) => action('suit-group', key),
            open = (key) => action('suit-open', key);
        const update = async (key) => {
            await owner().selectOption(key);
            assert.equal(await owner().inputValue(), key);
        };
        await page.goto(origin + '/');
        await ready();
        const originalSize = (await members()).length;
        assert.deepEqual(
            await owner()
                .locator('option')
                .evaluateAll((rows) => rows.map((r) => r.value)),
            ['magician', 'warrior', 'shared']
        );
        await open('48');
        await tab('suitTab', 'numbers');
        assert.equal(await page.locator('[data-bind$=".cost.0"]').inputValue(), '1');
        assert.equal(await page.locator('[data-bind$=".cost.1"]').inputValue(), '0');
        assert.equal(await page.locator('[data-bind$=".chips"]').count(), 0);
        const wheelDraw = page.locator('[data-bind$=".draw"]');
        assert.equal(await wheelDraw.inputValue(), '1');
        await wheelDraw.fill('2');
        await wheelDraw.blur();
        for (const side of ['plus', 'base']) {
            await tab('suitPrint', side);
            const ink = (await page.locator('#main-face .printed-rule').innerText()).replace(/\s/g, '');
            assert.ok(ink.includes('每回合首次满轮时，额外抽2张牌'));
            assert.doesNotMatch(ink, /筹码|押注/);
        }
        for (const [code, block, bonus] of [['19', [8, 10], 0], ['21', [6, 8], 4], ['22', [4, 6], 8]]) {
            await open(code);
            await tab('suitTab', 'numbers');
            assert.equal(await page.locator('[data-bind$=".cost"]').inputValue(), '1');
            if (bonus) assert.equal(await page.locator('[data-bind$=".boost"]').inputValue(), String(bonus));
            for (const [index, side] of ['base', 'plus'].entries()) {
                await tab('suitPrint', side);
                const ink = (await page.locator('#main-face .printed-rule').innerText()).replace(/\s/g, '');
                assert.ok(ink.includes('获得' + block[index] + '点格挡'));
                if (bonus) assert.ok(ink.includes('额外获得' + bonus + '点格挡'));
                else assert.doesNotMatch(ink, /额外|当令/);
            }
        }
        for (const code of ['58', '66']) {
            await open(code);
            await tab('suitTab', 'numbers');
            const count = page.locator('[data-bind$=".dye.1"]');
            assert.equal(await count.inputValue(), code === '58' ? '2' : '3');
            await count.fill(code === '58' ? '3' : '4');
            await count.blur();
            for (const side of ['plus', 'base']) {
                await tab('suitPrint', side);
                const ink = (await page.locator('#main-face .printed-rule').innerText()).replace(/\s/g, '');
                if (code === '58') {
                    assert.ok(ink.startsWith(side === 'base' ? '当令：先抽1张牌' : '抽1张牌'));
                    assert.ok(ink.includes('选择1种花色，将' + (side === 'base' ? 1 : 3) + '张手牌染成该花色'));
                    assert.ok(ink.includes('消耗'));
                } else {
                    assert.ok(ink.includes((side === 'base' ? 2 : 4) + '张与骰面花色不同的手牌'));
                    assert.ok(ink.includes('优先选择无花色牌'));
                }
            }
        }
        await open('26');
        await tab('suitTab', 'numbers');
        assert.equal(await page.locator('[data-bind$=".cost"]').inputValue(), '1');
        for (const [side, base, next] of [['plus', 8, 3], ['base', 6, 2]]) {
            await tab('suitPrint', side);
            const ink = (await page.locator('#main-face .printed-rule').innerText()).replace(/\s/g, '');
            assert.ok(ink.includes('获得' + base + '点格挡'));
            assert.ok(ink.includes('每剩1张与骰面同色的手牌，下回合开始时获得' + next + '点格挡'));
        }
        await open('45');
        await tab('suitTab', 'numbers');
        assert.equal(await page.locator('[data-bind$=".energy"]').count(), 0);
        for (const [field, value, edit] of [['matchThreshold', '2', '3'], ['matchDiscount', '1', '2']]) {
            const control = page.locator('[data-bind$=".' + field + '"]');
            assert.equal(await control.inputValue(), value);
            assert.equal(await control.getAttribute('min'), '1');
            await control.fill(edit);
            await control.blur();
        }
        for (const [side, draw] of [['plus', 5], ['base', 4]]) {
            await tab('suitPrint', side);
            const ink = (await page.locator('#main-face .printed-rule').innerText()).replace(/\s/g, '');
            assert.ok(ink.includes('抽' + draw + '张牌'));
            assert.ok(ink.includes('若手中另有至少3张与骰面同色的牌，打出这张牌少花2点体力'));
            assert.doesNotMatch(ink, /抽完后|回复/);
        }
        for (const code of ['13', '50']) {
            await open(code);
            await tab('suitTab', 'numbers');
            assert.equal(await page.locator('[data-bind$=".cost.0"]').inputValue(), '2');
            assert.equal(await page.locator('[data-bind$=".cost.1"]').inputValue(), '1');
            const value = page.locator('[data-bind$=".damage"]');
            assert.equal(await value.inputValue(), '3');
            await value.fill('4');
            await value.blur();
            for (const side of ['plus', 'base']) {
                await tab('suitPrint', side);
                const ink = (await page.locator('#main-face .printed-rule').innerText()).replace(/\s/g, '');
                assert.ok(ink.includes('生命最低的敌人受到4点伤害'));
                if (code === '13') {
                    assert.ok(ink.includes('骰子每前进一步') && ink.includes('每次满轮时，所有敌人受到5点伤害'));
                    assert.doesNotMatch(ink, /上一张/);
                } else {
                    assert.ok(ink.includes('每回合首次主动打出当令技能牌时，抽1张牌'));
                }
            }
        }
        await open('16');
        await tab('suitTab', 'numbers');
        const perHit = page.locator('[data-bind$=".onSuitPlaysPerHit"]');
        assert.equal(await perHit.inputValue(), '2');
        assert.equal(await perHit.getAttribute('min'), '1');
        assert.equal(await page.locator('[data-bind$=".hits"]').inputValue(), '3');
        await perHit.fill('3');
        await perHit.blur();
        for (const [side, damage] of [['plus', 6], ['base', 4]]) {
            await tab('suitPrint', side);
            const ink = (await page.locator('#main-face .printed-rule').innerText()).replace(/\s/g, '');
            assert.ok(ink.includes('造成' + damage + '点伤害3次'));
            assert.ok(ink.includes('每3张让你额外攻击1次'));
        }
        await open('17');
        await tab('suitTab', 'numbers');
        for (const [side, damage] of [['plus', 9], ['base', 6]]) {
            await tab('suitPrint', side);
            const ink = (await page.locator('#main-face .printed-rule').innerText()).replace(/\s/g, '');
            assert.ok(ink.includes('造成' + damage + '点伤害3次'));
            assert.ok(ink.includes('本回合每满轮1次，打出这张牌所需的体力减少1点'));
        }
        await open('03');
        await tab('suitTab', 'numbers');
        const limit = page.locator('[data-bind$=".cashLimit"]');
        assert.equal(await limit.inputValue(), '8');
        await limit.fill('6');
        await limit.blur();
        assert.match(await page.locator('#main-face .printed-rule').innerText(), /最多兑现6枚筹码/);
        await open('11');
        await tab('suitTab', 'numbers');
        const lossStep = page.locator('[data-bind$=".lostChipsPerDamage"]');
        assert.equal(await lossStep.inputValue(), '2');
        await lossStep.fill('3');
        await lossStep.blur();
        for (const [side, damage] of [['plus', 16], ['base', 12]]) {
            await tab('suitPrint', side);
            const ink = await page.locator('#main-face .printed-rule').innerText();
            assert.ok(ink.includes('造成' + damage + '点伤害'));
            assert.match(ink.replace(/\s/g, ''), /每有3枚亏损筹码，伤害增加1点。打出后重置。/);
        }
        await open('15');
        await tab('suitTab', 'numbers');
        assert.equal(await page.locator('[data-bind$=".damage.0"]').inputValue(), '14');
        assert.equal(await page.locator('[data-bind$=".damage.1"]').inputValue(), '16');
        for (const [side, damage, perChip] of [['plus', 16, 2], ['base', 14, 1]]) {
            await tab('suitPrint', side);
            const ink = (await page.locator('#main-face .printed-rule').innerText()).replace(/\s/g, '');
            assert.ok(ink.includes('对所有敌人造成' + damage + '点伤害'));
            assert.ok(ink.includes('兑现全部筹码。每兑现1枚，伤害增加' + perChip + '点。'));
        }
        await open('39');
        await tab('suitTab', 'numbers');
        assert.equal(await page.locator('[data-bind$=".draw"]').inputValue(), '1');
        for (const [side, block] of [['plus', 6], ['base', 4]]) {
            await tab('suitPrint', side);
            const ink = (await page.locator('#main-face .printed-rule').innerText()).replace(/\s/g, '');
            assert.ok(ink.includes('抽1张牌，获得' + block + '点格挡'));
            assert.ok(ink.includes('下次开奖若没押中，自动补掷1次。'));
        }
        await open('20');
        await tab('suitTab', 'numbers');
        const lossGroup = page.locator('[data-bind$=".lossStep"]');
        const lossLimit = page.locator('[data-bind$=".lossLimit"]');
        assert.equal(await lossGroup.inputValue(), '2');
        assert.equal(await lossLimit.inputValue(), '16');
        assert.equal(await page.locator('[data-bind$=".chips.0"]').count(), 0);
        await shot('loss-guard');
        await lossLimit.fill('12');
        await lossLimit.blur();
        for (const [side, block] of [['plus', 8], ['base', 5]]) {
            await tab('suitPrint', side);
            const ink = await page.locator('#main-face .printed-rule').innerText();
            assert.ok(ink.includes('获得' + block + '点格挡') && ink.includes('最多消耗12枚亏损筹码'));
        }
        await open('27');
        await tab('suitTab', 'numbers');
        assert.equal(await lossGroup.inputValue(), '4');
        for (const [side, block] of [['plus', 2], ['base', 1]]) {
            await tab('suitPrint', side);
            const ink = await page.locator('#main-face .printed-rule').innerText();
            assert.ok(ink.includes('每累计产生4枚亏损筹码') && ink.includes('获得' + block + '点格挡'));
        }
        await shot('loss-insurance');
        await lossGroup.fill('3');
        await lossGroup.blur();
        for (const [side, block] of [['plus', 2], ['base', 1]]) {
            await tab('suitPrint', side);
            const ink = await page.locator('#main-face .printed-rule').innerText();
            assert.ok(ink.includes('每累计产生3枚亏损筹码') && ink.includes('获得' + block + '点格挡'));
        }
        await open('23');
        await tab('suitTab', 'numbers');
        assert.equal(await limit.inputValue(), '6');
        for (const [side, block] of [['plus', 7], ['base', 4]]) {
            await tab('suitPrint', side);
            const ink = await page.locator('#main-face .printed-rule').innerText();
            assert.ok(ink.includes('获得' + block + '点格挡') && ink.includes('最多兑现6枚筹码'));
        }
        await limit.fill('5');
        await limit.blur();
        assert.match(await page.locator('#main-face .printed-rule').innerText(), /最多兑现5枚筹码/);
        await open('73');
        await tab('suitTab', 'numbers');
        assert.equal(await limit.inputValue(), '4');
        const perDraw = page.locator('[data-bind$=".chipsPerDraw"]');
        assert.equal(await perDraw.inputValue(), '2');
        await shot('chip-exchange');
        await perDraw.fill('3');
        await perDraw.blur();
        for (const [side, count] of [['plus', 2], ['base', 1]]) {
            await tab('suitPrint', side);
            const ink = await page.locator('#main-face .printed-rule').innerText();
            assert.ok(ink.includes('抽' + count + '张牌') && ink.includes('每兑现3枚'));
        }
        await open('74');
        await tab('suitTab', 'numbers');
        const singleEnergy = page.locator('[data-bind$=".singleWinEnergy"]');
        const dualEnergy = page.locator('[data-bind$=".dualWinEnergy"]');
        assert.equal(await singleEnergy.inputValue(), '2');
        assert.equal(await dualEnergy.inputValue(), '1');
        await shot('hot-streak');
        await singleEnergy.fill('3');
        await singleEnergy.blur();
        await dualEnergy.fill('2');
        await dualEnergy.blur();
        for (const [side, count] of [['plus', 4], ['base', 2]]) {
            await tab('suitPrint', side);
            const ink = await page.locator('#main-face .printed-rule').innerText();
            assert.ok(ink.includes('获得' + count + '枚筹码'));
            assert.match(ink, /单押回复3点体力/);
            assert.match(ink, /双押回复2点体力/);
        }
        await open('59');
        await tab('suitTab', 'numbers');
        const ruleSize = page.locator('#inspector-content [data-bind$=".ruleFontSize"]');
        const plusSize = page.locator('#inspector-content [data-bind$=".upRuleFontSize"]');
        const actualSize = () => page.locator('#main-face .printed-rule').getAttribute('data-rule-size');
        await ruleSize.selectOption('10.5');
        await plusSize.selectOption('');
        await tab('suitPrint', 'plus');
        assert.equal(await actualSize(), '10.5');
        await tab('suitTab', 'copy');
        await plusSize.selectOption('12');
        assert.equal(await actualSize(), '12');
        await tab('suitPrint', 'base');
        assert.equal(await actualSize(), '10.5');
        await tab('suitTab', 'numbers');
        assert.equal(await page.locator('[data-bind$=".dualOdds"],[data-bind$=".odds"]').count(), 0);
        const stake = page.locator('[data-bind$=".chips.1"]');
        assert.match(await stake.locator('xpath=ancestor::div[contains(@class,"suit-stat")]').innerText(), /获得筹码/);
        await stake.fill('3');
        await stake.blur();
        for (const side of ['plus', 'base']) {
            await tab('suitPrint', side);
            const face = page.locator('#main-face .face');
            assert.match(await face.getAttribute('title'), /点击状态栏的筹码/);
            const ink = await face.locator('.printed-rule').innerText();
            const amount = side === 'plus' ? 3 : read('four-suit-cards').find(c => c.code === '59').chips[0];
            assert.ok(ink.includes('获得' + amount + '枚筹码'));
            assert.doesNotMatch(ink, /押注|倍本金|押[12]种/);
        }
        await open('53');
        await tab('suitTab', 'numbers');
        const profitChips = page.locator('[data-bind$=".chips"]');
        assert.equal(await profitChips.inputValue(), '6');
        await profitChips.fill('7');
        await profitChips.blur();
        for (const [side, cost] of [['plus', 1], ['base', 2]]) {
            await tab('suitPrint', side);
            assert.equal(await page.locator('#main-face .badge').innerText(), String(cost));
            const ink = await page.locator('#main-face .printed-rule').innerText();
            assert.match(ink, /获得7枚筹码/);
            assert.match(ink, /净赚筹码数/);
            assert.match(ink, /消耗/);
        }
        await open('60');
        await tab('suitTab', 'numbers');
        const wagerBonus = page.locator('[data-bind$=".returnBonusPercent.1"]');
        assert.equal(await page.locator('[data-bind$=".odds"]').count(), 0);
        await wagerBonus.fill('85');
        await wagerBonus.blur();
        await tab('suitPrint', 'plus');
        assert.match(await page.locator('#main-face .printed-rule').innerText(), /返还的筹码增加85%/);
        assert.match(await page.locator('#main-face .face').getAttribute('title'), /单押和双押/);
        await shot('wager-bonus-draft');
        await tab('suitPrint', 'base');
        assert.match(await page.locator('#main-face .printed-rule').innerText(), /返还的筹码增加50%/);
        await open('19');
        await update('warrior');
        assert.equal(await template(), 'standard');
        await tab('suitPrint', 'plus');
        assert.equal(await template(), 'standard');
        await tab('suitPrint', 'base');
        await group('warrior');
        assert.ok((await members()).includes('19'));
        await open('double_slash');
        await tab('tab', 'basic');
        await ruleSize.selectOption('11');
        await update('shared');
        await tab('profession', 'magician');
        assert.equal(await template(), 'die');
        await tab('profession', 'warrior');
        assert.equal(await template(), 'standard');
        await tab('tab', 'placement');
        const membership = page.locator('[data-bind="@membership"]');
        if (!(await membership.isChecked())) await membership.evaluate((el) => el.click());
        assert.ok(await membership.isChecked());
        await shot('reassigned');
        await group('stock');
        assert.equal((await members()).length, 72);
        await page.selectOption('[data-search="suitGrade"]', 'red');
        assert.equal((await members()).length, 8);
        await open('supply_gate_witness');
        assert.equal(await template(), 'supply');
        assert.equal(await page.locator('#preview-card').getAttribute('data-rarity'), 'red');
        assert.equal(await page.locator('.rarity-choices button').count(), 4);
        assert.equal(await page.locator('#preview-card .badge').innerText(), '1');
        const facts = page.locator('#preview-effect');
        assert.equal(await facts.locator('.supply-category').innerText(), '迷宫异物');
        assert.equal(await facts.locator('i').count(), 1);
        assert.equal(await facts.locator('b').innerText(), '168');
        assert.equal(await facts.locator('.supply-price').innerText(), '168 物资点');
        assert.ok(await facts.evaluate((line) => {
            const price = getComputedStyle(line.querySelector('b'));
            const unit = getComputedStyle(line.querySelector('.supply-price'));
            const kind = getComputedStyle(line.querySelector('.supply-category'));
            return new Set([kind.color, price.color, unit.color]).size === 3 &&
                parseFloat(price.fontSize) > parseFloat(unit.fontSize);
        }));
        assert.equal((await page.locator('#preview-card .detail-copy').innerText()).split('\n').length, 2);
        await shot('red-supply');
        await action('supply-version', 'foil');
        await page.waitForSelector('#preview-card.full-bleed supply-foil canvas');
        assert.equal(await page.locator('#preview-card .detail-copy').count(), 0);
        assert.equal(await facts.locator('b').innerText(), '168');
        await shot('red-foil');
        await action('supply-version', 'normal');
        assert.equal(await page.locator('#preview-card supply-foil').count(), 0);
        assert.equal(await page.locator('#preview-card .detail-copy').count(), 1);
        await page.selectOption('[data-search="suitGrade"]', '');
        await open('supply_cliff_rope');
        await action('supply-version', 'foil');
        await page.waitForSelector('#preview-card:not(.full-bleed) supply-foil canvas');
        assert.equal(await page.locator('#preview-card .detail-copy').count(), 1);
        await action('supply-version', 'normal');
        await update('warrior');
        assert.equal(await template(), 'supply');
        await group('all');
        const symbols = ['neutral', '♠', '♦', '♣', '♥'];
        const suitPicker = page.locator('#new-card-suit');
        const editSuit = page.locator('.owner-control [data-bind$=".suit"]');
        const die = () => page.locator('#main-face .die-divider').getAttribute('data-die-frame');
        const samples = [];
        for (const [i, key] of symbols.slice(0, 4).entries()) {
            await action('add');
            await page.selectOption('#new-card-profession', 'magician');
            assert.equal(await suitPicker.locator('input:checked').inputValue(), 'neutral');
            assert.deepEqual(
                await suitPicker.locator('input').evaluateAll((nodes) => nodes.map((n) => n.value)),
                symbols
            );
            await page.fill(
                '#new-card-name',
                ['无花色练习', '黑桃练习', '方片练习', '梅花练习'][i]
            );
            if (i) await suitPicker.locator('input[value="' + key + '"]').check();
            await action('new-kind');
            assert.equal(await editSuit.inputValue(), key);
            assert.equal(await die(), String(i));
            samples.push({
                id: await page.inputValue('input[data-bind$=".id"]'),
                suit: i ? key : null,
            });
        }
        const create = async (target, type, name, shots = false) => {
            await action('add');
            await page.fill('#new-card-name', name);
            await page.selectOption('#new-card-profession', target);
            await page.selectOption('#new-card-type', type);
            assert.equal(await suitPicker.isVisible(), target === 'magician');
            if (target === 'magician') {
                await suitPicker.locator('input[value="♥"]').check();
                await page.selectOption('#new-card-type', 'supply');
                assert.ok(!(await suitPicker.isVisible()));
                await page.selectOption('#new-card-type', type);
                await page.selectOption('#new-card-profession', 'warrior');
                assert.ok(!(await suitPicker.isVisible()));
                await page.selectOption('#new-card-profession', target);
                assert.equal(await suitPicker.locator('input:checked').inputValue(), '♥');
                await shot('magician-suit-picker');
            }
            await page.locator('label.toggle:has(#new-card-pool)').click();
            assert.ok(await page.isChecked('#new-card-pool'));
            if (shots) await shot('new-card');
            await action('new-kind');
            assert.equal(await title(), name);
            assert.equal(await owner().inputValue(), target);
            const id = await page.inputValue('input[data-bind$=".id"]');
            await tab('tab', 'placement');
            await page.fill('[data-bind="@starter"]', '3');
            await page.locator('[data-bind="@starter"]').blur();
            assert.ok(await page.isChecked('[data-bind="@membership"]'));
            return id;
        };
        const magician = await create('magician', 'damage', '戏法练习');
        assert.equal(await template(), 'die');
        samples.push({ id: magician, suit: '♥' });
        await editSuit.selectOption('neutral');
        assert.equal(await die(), '0');
        await page.keyboard.press('Control+z');
        assert.equal(await editSuit.inputValue(), '♥');
        assert.equal(await die(), '4');
        await shot('magician-suit-edit');
        const warrior = await create('warrior', 'block', '铁壁练习');
        assert.equal(await template(), 'standard');
        const shared = await create('shared', 'damage', '共用练习', true);
        await update('magician');
        await page.keyboard.press('Control+z');
        assert.equal(await owner().inputValue(), 'shared');
        await page.keyboard.press('Control+y');
        assert.equal(await owner().inputValue(), 'magician');
        await update('shared');
        await tab('profession', 'magician');
        assert.equal(await template(), 'die');
        await tab('profession', 'warrior');
        assert.equal(await template(), 'standard');
        await shot('shared');
        await page.reload();
        await ready();
        await page.waitForFunction(
            () => document.querySelector('#inspector-title')?.textContent === '共用练习'
        );
        assert.equal(await owner().inputValue(), 'shared');
        assert.equal(await template(), 'standard');
        assert.deepEqual(disk(), before);
        const saving = page.waitForResponse(
            (r) => r.url().endsWith('/api/studio') && r.request().method() === 'PUT'
        );
        await page.click('#save:enabled');
        const saved = await saving;
        assert.equal(saved.status(), 200, (await saved.text()).slice(0, 180));
        await page.waitForFunction(() =>
            document.querySelector('#save-state').innerText.includes('无待保存')
        );
        const raw = read('cards');
        for (const sample of samples)
            assert.equal(raw.cards.find((c) => c.id === sample.id).suit, sample.suit);
        for (const id of [shared, warrior])
            assert.equal(raw.cards.find((c) => c.id === id).suit, undefined);
        report.customSuits = samples;
        assert.equal(read('four-suit-cards').find((c) => c.code === '59').dualOdds, undefined);
        assert.equal(read('four-suit-cards').find((c) => c.code === '59').chips[1], 3);
        const edited = read('four-suit-cards').find((c) => c.code === '59');
        assert.equal(edited.ruleFontSize, 10.5);
        assert.equal(edited.upRuleFontSize, 12);
        assert.equal(read('four-suit-cards').find(c => c.code === '53').chips, 7);
        assert.deepEqual(read('four-suit-cards').find(c => c.code === '60').returnBonusPercent, [50, 85]);
        assert.equal(read('four-suit-cards').find(c => c.code === '03').cashLimit, 6);
        assert.equal(read('four-suit-cards').find(c => c.code === '11').lostChipsPerDamage, 3);
        const flywheel = read('four-suit-cards').find(c => c.code === '48');
        assert.deepEqual(flywheel.cost, [1, 0]);
        assert.equal(flywheel.draw, 2);
        assert.equal(flywheel.chips, undefined);
        for (const [code, block, bonus] of [['19', [8, 10], undefined], ['21', [6, 8], 4], ['22', [4, 6], 8]]) {
            const guard = read('four-suit-cards').find(c => c.code === code);
            assert.deepEqual([guard.block, guard.boost], [block, bonus]);
        }
        assert.deepEqual(read('four-suit-cards').find(c => c.code === '58').dye, [1, 3]);
        assert.deepEqual(read('four-suit-cards').find(c => c.code === '66').dye, [2, 4]);
        const wall = read('four-suit-cards').find(c => c.code === '26');
        assert.deepEqual([wall.cost, wall.block, wall.next], [1, [6,8], [2,3]]);
        const borrow = read('four-suit-cards').find(c => c.code === '45');
        assert.deepEqual([borrow.matchThreshold, borrow.matchDiscount, borrow.draw], [3, 2, [4,5]]);
        assert.equal(borrow.energy, undefined);
        for (const code of ['13', '50']) {
            const power = read('four-suit-cards').find(c => c.code === code);
            assert.equal(power.damage, 4);
            assert.deepEqual(power.cost, [2, 1]);
        }
        assert.deepEqual(read('four-suit-cards').find(c => c.code === '15').damage, [14, 16]);
        assert.equal(read('four-suit-cards').find(c => c.code === '16').onSuitPlaysPerHit, 3);
        assert.deepEqual(read('four-suit-cards').find(c => c.code === '17').damage, [6, 9]);
        assert.equal(read('four-suit-cards').find(c => c.code === '39').draw, 1);
        assert.equal(read('four-suit-cards').find(c => c.code === '20').lossLimit, 12);
        assert.equal(read('four-suit-cards').find(c => c.code === '27').lossStep, 3);
        assert.equal(read('four-suit-cards').find(c => c.code === '23').cashLimit, 5);
        assert.equal(read('four-suit-cards').find(c => c.code === '73').chipsPerDraw, 3);
        const streak = read('four-suit-cards').find(c => c.code === '74');
        assert.deepEqual([streak.singleWinEnergy, streak.dualWinEnergy], [3, 2]);
        assert.equal(raw.cards.find((c) => c.id === 'double_slash').ruleFontSize, undefined);
        assert.equal(JSON.parse(disk()['classic-card-art.json']).double_slash.ruleFontSize, 11);
        assert.equal(read('four-suit-cards').find((c) => c.code === '19').profession, 'warrior');
        for (const [id, p] of [
            [magician, 'magician'],
            [warrior, 'warrior'],
            [shared, 'shared'],
            ['supply_cliff_rope', 'warrior'],
            ['double_slash', 'shared'],
        ])
            assert.equal(raw.cards.find((c) => c.id === id).profession, p);
        assert.equal(raw.cards.filter((c) => c.id === shared).length, 1);
        assert.equal(raw.labyrinth.warriorExtras[shared], 3);
        await page.reload();
        await ready();
        await group('all');
        assert.equal((await members()).length, originalSize + 7);
        await group('magician');
        await open('59');
        await tab('suitTab', 'numbers');
        assert.equal(await ruleSize.inputValue(), '10.5');
        assert.equal(await plusSize.inputValue(), '12');
        for (const { id, suit } of samples) {
            await page.selectOption('[data-search="suitFilter"]', suit ?? 'neutral');
            const visible = await members();
            assert.deepEqual(
                visible.filter((k) => samples.some((s) => s.id === k)),
                [id]
            );
        }
        await page.selectOption('[data-search="suitFilter"]', '');
        for (const profession of ['magician', 'warrior']) {
            const mage = profession === 'magician',
                owned = mage ? magician : warrior,
                foreign = mage ? warrior : magician;
            await group(profession);
            const rows = await members();
            assert.ok(
                rows.includes(owned) &&
                    rows.includes(shared) &&
                    rows.includes('double_slash') &&
                    !rows.includes(foreign)
            );
            assert.equal(rows.includes('19'), !mage);
            await open(shared);
            assert.equal(await template(), mage ? 'die' : 'standard');
            await page.click('#play');
            const iframe = await page.waitForSelector('#game-dialog[open] #game-frame');
            const frame = await iframe.contentFrame();
            await frame.waitForFunction(() => globalThis.__emberUI?.snapshot().ready, null, {
                timeout: 55000,
            });
            const result = await frame.evaluate(
                ({ profession, shared }) => {
                    const g = __survivalGame,
                        director = cc.director.getScene().getComponentInChildren('GameDirector');
                    const start = g.start('standard', undefined, profession);
                    const state = g.exportState();
                    const custom = g.content.cards[shared];
                    const battle = g.startPreviewEncounter('s02');
                    director.refresh();
                    return {
                        start: start.ok,
                        battle: battle.ok,
                        profession: g.profession,
                        deck: state.cards.map((c) => c.kind),
                        rewards: state.discoveryPool,
                        stock: g.content.supplyPool,
                        shared: custom?.profession,
                        die: !!g.battle.suit,
                    };
                },
                { profession, shared }
            );
            assert.ok(result.start && result.battle);
            assert.equal(result.profession, profession);
            assert.equal(result.die, mage);
            assert.equal(result.shared, 'shared');
            assert.equal(result.stock.includes('supply_cliff_rope'), !mage);
            assert.equal(result.rewards.includes('suit_19'), !mage);
            assert.ok(result.rewards.includes('double_slash'));
            for (const id of [owned, shared]) {
                assert.equal(result.deck.filter((k) => k === id).length, 3);
                assert.ok(result.rewards.includes(id));
            }
            assert.ok(!result.deck.includes(foreign) && !result.rewards.includes(foreign));
            await frame.waitForFunction(
                () =>
                    !__emberUI.snapshot().handMotion?.dealing &&
                    cc.director.getScene().getComponentInChildren('GameDirector').hand.entries()
                        .length >= 5
            );
            result.hand = await frame.evaluate(() =>
                cc.director
                    .getScene()
                    .getComponentInChildren('GameDirector')
                    .hand.entries()
                    .map((c) => ({ kind: c.kind, die: !!c.suitMark, suit: c.suitMark?.current }))
            );
            assert.ok(
                result.hand.every((c) => c.die === mage),
                JSON.stringify(result.hand)
            );
            assert.ok(result.hand.some((c) => [owned, shared].includes(c.kind)));
            if (mage) assert.equal(result.hand.find((c) => c.kind === owned)?.suit, '♥');
            report.roles[profession] = result;
            await shot(profession + '-custom-run');
            const played = await frame.evaluate(
                ({ shared, owned }) => {
                    const g = __survivalGame,
                        b = g.battle;
                    const card =
                        b.hand.find((c) => c.kind === owned) ||
                        b.hand.find((c) => c.kind === shared);
                    const hp = b.hp,
                        block = b.block,
                        cost = b.stamina;
                    const result = g.play(card.id);
                    return {
                        ok: result.ok,
                        kind: card.kind,
                        damage: hp - b.hp,
                        block: b.block - block,
                        spent: cost - b.stamina,
                    };
                },
                { owned, shared }
            );
            assert.ok(played.ok);
            assert.equal(played.spent, 1);
            assert.ok(played.damage > 0 || played.block > 0);
            result.played = played;
            await page.click('#close-game');
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await page.locator('[data-ui="profession"][data-key="magician"]').click();
        assert.equal(await template(), 'die');
        await page.locator('[data-ui="profession"][data-key="warrior"]').click();
        assert.equal(await template(), 'standard');
        await shot('compact');
        assert.ok(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
        );
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.click('a[data-page="rewards"]');
        await tab('pool', 'rules');
        const odds = (field) => `[data-bind="rewards.grades.supply.${field}"]`;
        const savedOdds = read('rewards').grades.supply;
        for (const grade of ['common', 'rare', 'scarce']) await page.fill(odds(grade + '.low'), '0');
        await page.fill(odds('red.low'), '100');
        await page.fill(odds('red.foil'), '100');
        await page.fill('[data-bind="rewards.supplyChoices.field"]', '3');
        await page.click('#play:enabled');
        const game = await (await page.waitForSelector('#game-dialog[open] #game-frame')).contentFrame();
        await game.waitForFunction(() => globalThis.__emberUI?.snapshot().ready, null, { timeout: 55000 });
        const rolls = await game.evaluate(() => {
            const g = __survivalGame;
            g.start('standard', undefined, 'warrior');
            const before = g.supplies;
            const m = g.extractionMap;
            const node = m.map.nodes.find(n => n.danger === 'low' && (n.role === 'chest' || n.role === 'unknown'));
            const edge = m.map.edges.find(e => e.from === node.id || e.to === node.id);
            m.currentNodeId = edge.from === node.id ? edge.to : edge.from;
            m.revealedSectors = m.map.sectors.map(s => s.id);
            if (!g.enterNode(node.id).ok) throw Error('Could not enter a low-risk field node');
            if (g.supplies !== before || g.rewards.nextCards) throw Error('Unexpected scavenging reward');
            cc.director.getScene().getComponentInChildren('GameDirector').refresh();
            return g.rewards.cards.map((id, i) => [g.content.cards[id].rarity, g.rewards.supplyFoils?.[i]]);
        });
        assert.deepEqual(rolls, Array(3).fill(['red', true]));
        await require('./reward-offer.cjs')(game, id => game.evaluate(id => {
            const screen = cc.director.getScene().getComponentInChildren('GameDirector').scene.screens.rewards;
            screen.getComponentsInChildren('ButtonAction').find(b => b.node.activeInHierarchy && b.actionId === id).activate();
        }, id));
        await game.waitForFunction(() => cc.director.getScene().getComponentsInChildren('SupplyCardFace')
            .filter(c => c.film?.node.activeInHierarchy && !c.description.node.active).length === 3);
        assert.deepEqual(read('rewards').grades.supply, savedOdds);
        await shot('draft-triple-red-foil');
        await page.click('#close-game');
        assert.deepEqual(report.errors, []);
        report.passed = true;
        console.log(
            'Card ownership OK: existing prints, old cards, stock, all three creation options, draft reload, save and both native roles.'
        );
    } catch (e) {
        report.error = e.stack;
        if (page) await shot('failure').catch(() => {});
        throw e;
    } finally {
        fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
        await browser?.close();
        await close();
    }
}
run().catch((e) => {
    console.error(e, report.errors.slice(0, 3));
    process.exitCode = 1;
});
