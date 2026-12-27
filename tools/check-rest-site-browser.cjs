const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { restCheckpoint, beforeRift } = require('../tests/fixtures/rest-site.cjs');
const { enterOfferedBattle } = require('../tests/fixtures/offered-battle.cjs');
const root = path.resolve(__dirname, '..');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || require.resolve('playwright', {
    paths: [root, path.join(process.env.USERPROFILE, '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules')],
}));
const output = process.env.REST_SITE_OUTPUT || path.join(root, 'output/playwright/rest-site');
const url = process.env.REST_SITE_PREVIEW || 'http://127.0.0.1:7457/';
const errors = [], actions = [], browserInterventions = [];
fs.mkdirSync(output, { recursive: true });

async function visit(browser, options, fixture) {
    const context = await browser.newContext({ reducedMotion: 'reduce', ...options });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    let cancellingTouch = false;
    page.on('console', msg => {
        if (msg.type() !== 'error') return;
        if (cancellingTouch && msg.text().startsWith('Ignored attempt to cancel a touchcancel event with cancelable=false'))
            browserInterventions.push(msg.text());
        else errors.push(msg.text());
    });
    await page.addInitScript(([key, save]) => {
        if (sessionStorage.getItem('rest-fixture')) return;
        localStorage.setItem(key, save);
        sessionStorage.setItem('rest-fixture', 'loaded');
    }, [fixture.key, fixture.disk.get(fixture.key)]);
    const ready = () => page.waitForFunction(() => globalThis.__emberUI?.snapshot().ready, null, { timeout: 45000 });
    const snapshot = () => page.evaluate(() => globalThis.__emberUI.snapshot());
    const state = () => page.evaluate(() => globalThis.__survivalGame.exportState());
    const image = async name => {
        await page.mouse.move(2, 2);
        await page.waitForFunction(() => !cc.director.getScene().getComponentInChildren('GameDirector').toastRoot.active);
        await page.screenshot({ path: path.join(output, name + '.png') });
    };
    async function click(id, payload) {
        const ui = await snapshot();
        const hit = ui.hits.find(btn => btn.id === id && btn.enabled && (payload === undefined || btn.payload === payload));
        assert.ok(hit, `Missing ${id} in ${ui.phase}/${ui.overlay}`);
        const rect = await page.locator('#GameCanvas').boundingBox();
        const scale = Math.min(rect.width / 1440, rect.height / 900);
        const x = rect.x + (rect.width - 1440 * scale) / 2 + (hit.x + hit.width / 2) * scale;
        const y = rect.y + (rect.height - 900 * scale) / 2 + (hit.y + hit.height / 2) * scale;
        const viewport = page.viewportSize();
        assert.ok(x >= 0 && x <= viewport.width && y >= 0 && y <= viewport.height, `Offscreen ${id}: ${x}, ${y}`);
        if (options.hasTouch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await page.evaluate(() => new Promise(requestAnimationFrame));
        actions.push({ id, phase: ui.phase, overlay: ui.overlay, viewport });
    }
    async function drag(id, zone, slot, cancel = false) {
        const coords = await page.evaluate(({id,zone,slot}) => {
            const director = cc.director.getScene().getComponentInChildren('GameDirector');
            const panel = director.node.getComponentInChildren('SupplyBagPanel');
            const slots = globalThis.__survivalGame.supplySlots;
            const from = panel.cells.find(c => slots[c.zone][c.slot]?.id === id);
            const to = panel.cells.find(c => c.zone === zone && c.slot === slot) ??
                { x: 0, y: panel.node.getComponent('cc.UITransform').height / 2 - 20 };
            const canvas = document.querySelector('#GameCanvas').getBoundingClientRect();
            const scale = Math.min(canvas.width / 1440, canvas.height / 900);
            return [from, to].map(cell => {
                const world = panel.node.getComponent('cc.UITransform').convertToWorldSpaceAR(panel.node.position.clone().set(cell.x, cell.y, 0));
                const local = director.node.getComponent('cc.UITransform').convertToNodeSpaceAR(world);
                return { x: canvas.left + canvas.width / 2 + local.x * scale, y: canvas.top + canvas.height / 2 - local.y * scale };
            });
        }, {id,zone,slot});
        const [from, to] = coords;
        if (options.hasTouch) {
            const cdp = await context.newCDPSession(page);
            const send = (type, point) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] });
            await send('touchStart', from);
            await send('touchMove', {x:(from.x + to.x) / 2, y:(from.y + to.y) / 2});
            await send('touchMove', to);
            cancellingTouch = cancel;
            await send(cancel ? 'touchCancel' : 'touchEnd');
            await cdp.detach();
        } else {
            await page.mouse.move(from.x, from.y); await page.mouse.down();
            await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up();
        }
        await page.evaluate(() => new Promise(requestAnimationFrame));
        cancellingTouch = false;
        actions.push({ id: cancel ? 'cancel-drag' : 'drag', card: id, zone, slot, viewport:page.viewportSize() });
    }
    await page.goto(url + '?seed=17&save=on');
    await ready();
    assert.deepEqual(await state(), fixture.before);
    if (fixture.node) {
        await click('enter-' + fixture.node);
        assert.equal((await snapshot()).phase, 'rest');
    }
    return { context, page, snapshot, state, image, click, drag, ready };
}

async function review(browser) {
    const fixture = restCheckpoint();
    const native = await visit(browser, {viewport:{width:1440,height:900}}, fixture);
    const { page, click, state, snapshot, image, ready } = native;
    const rest = await state();
    const choices = ['rest-heal', 'rest-synthesis', 'rest-bag', 'rest-done'];
    assert.ok(!(await snapshot()).hits.some(hit => hit.id === 'rest-extract'));
    for (const id of choices) assert.ok((await snapshot()).hits.some(hit => hit.id === id && hit.enabled));
    await image('rest-1440');
    await click('rest-heal');
    assert.equal((await state()).health, 7);
    await click('rest-synthesis');
    assert.equal((await snapshot()).overlay, 'recipes');
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => cc.director.getScene().getComponentInChildren('RecipePanel').node
        .getComponentsInChildren('ButtonPresentation').some(button => button.node.activeInHierarchy && button.focusRing?.node.active)));
    await click('recipe-pick', 'knife_and_long_wood_stick');
    const workshop = async page => page.evaluate(() => {
        const panel = cc.director.getScene().getComponentInChildren('RecipePanel');
        const labels = panel.node.getComponentsInChildren(cc.Label)
            .filter(label => label.enabledInHierarchy && label.node.activeInHierarchy && label.string);
        const tiles = panel.node.getComponentsInChildren('RecipeCardView')
            .filter(tile => tile.node.activeInHierarchy);
        return { visibleText: labels.map(label => label.string), tiles: tiles.map(tile => ({
            art: tile.artwork.spriteFrame?.name, border: tile.border.spriteFrame?.name,
            quantity: tile.counter.active ? tile.quantity.string : '',
            mark: tile.markSeal.active ? tile.mark.spriteFrame?.name : '',
            action: tile.node.getComponent('ButtonAction').actionId,
            selected: tile.selection.active,
        })) };
    });
    const pictures = await workshop(page);
    assert.deepEqual(pictures.visibleText, ['2/1','2/1']);
    assert.equal(pictures.tiles.filter(tile => tile.action === 'recipe-pick').length, 6);
    assert.deepEqual(pictures.tiles.filter(tile => tile.action === 'recipe-card').map(tile => tile.art),
        ['knife','long_wood_stick','rough_spear']);
    assert.ok(pictures.tiles.every(tile => tile.border && tile.art));
    await image('synthesis');
    await click('recipe-pick', 'steel_spear_and_metal_guard');
    const shield = await workshop(page);
    assert.ok(shield.tiles.some(tile => tile.art === 'shield_spear_charge' && tile.quantity === '2'));
    assert.ok(shield.tiles.some(tile => tile.art === 'shield_spear_guard'));
    await image('synthesis-shield');
    await click('recipe-filter', 'ready');
    assert.equal((await snapshot()).hits.filter(hit => hit.id === 'recipe-pick').length, 1);
    await click('recipe-filter', 'all');
    await click('recipe-pick', 'knife_and_long_wood_stick');
    await click('recipe-card', 'rough_spear');
    assert.ok((await snapshot()).hits.some(hit => hit.id === 'recipe-link'));
    await click('recipe-link', 'rough_spear_and_scrap_blade');
    assert.ok((await workshop(page)).tiles.some(tile => tile.art === 'scrap_blade' && tile.mark === 'ic-close'));
    await click('recipe-pick', 'knife_and_long_wood_stick');
    await click('recipe-card', 'long_wood_stick');
    await click('recipe-detail');
    await click('recipe-craft');
    assert.ok((await workshop(page)).tiles.some(tile => tile.art === 'rough_spear' && tile.mark === 'ic-check'));
    assert.ok(await page.evaluate(() => !cc.director.getScene().getComponentInChildren('GameDirector').toastRoot.active));
    await click('recipe-craft');
    assert.equal((await state()).cards.filter(c => c.kind === 'rough_spear').length, 2);
    await click('recipe-undo');
    await page.keyboard.press('Escape');
    assert.equal((await snapshot()).overlay, null);
    await click('rest-bag');
    assert.equal((await snapshot()).overlay, 'supply-bag');
    assert.equal((await snapshot()).hits.filter(hit => hit.id === 'supply-inspect').length, 9);
    await image('backpack');
    await click('bag-sort');
    assert.ok((await snapshot()).hits.find(hit => hit.id === 'bag-sort').caption.includes('重量'));
    await click('bag-sort');
    const rope = (await state()).cards.find(c => c.kind === 'salvage_rope');
    await native.drag(rope.id, 'base', 29);
    assert.equal((await state()).cards.find(c => c.id === rope.id).bagSlot, 29);
    const full = await state();
    await native.drag(rope.id, null, null);
    assert.deepEqual(await state(), full);
    await native.drag(rope.id, 'overflow', 9);
    assert.deepEqual(await state(), full);
    const swap = full.cards.find(c => c.zone === 'overflow' && c.bagSlot === 0);
    await native.drag(rope.id, 'overflow', 0);
    assert.equal((await state()).cards.find(c => c.id === swap.id).bagSlot, 29);
    await native.drag(rope.id, 'base', 29);
    await click('supply-inspect', rope.id);
    await click('supply-discard', rope.id);
    await click('modal-cancel');
    assert.equal((await snapshot()).overlay, 'supply-bag');
    await click('supply-discard', rope.id);
    await click('modal-confirm');
    const boxed = (await state()).cards.filter(c => c.zone === 'overflow');
    assert.equal(boxed.length, 2);
    await click('supply-inspect', boxed[0].id);
    await click('unsecure-supply', boxed[0].id);
    assert.equal((await state()).cards.find(card => card.id === boxed[0].id).zone, 'base');
    const base = (await state()).cards.find(c => c.kind === 'salvage_rope' && c.zone === 'base');
    await click('supply-inspect', base.id);
    await click('secure-supply', base.id);
    assert.equal((await state()).cards.find(card => card.id === base.id).zone, 'overflow');
    await click('modal-close');
    await page.setViewportSize({width:1024,height:768});
    await image('rest-1024');
    await click('rest-synthesis');
    await click('recipe-pick', 'forge_dragon_slayer');
    await image('synthesis-1024');
    await click('modal-close');
    await click('rest-heal'); await click('rest-heal'); await click('rest-heal');
    const packed = await state();
    assert.equal(packed.health, 10);
    await page.reload(); await ready();
    assert.deepEqual(await state(), packed);
    await click('rest-done');
    const afterFire = await state();
    assert.equal(afterFire.phase, 'map');
    assert.equal(afterFire.day, rest.day);
    assert.deepEqual(afterFire.cards, packed.cards);
    assert.ok(!(await snapshot()).hits.some(hit => hit.id === 'map-extract-camp'));
    const near = beforeRift(afterFire);
    fixture.withState(near.state);
    await page.evaluate(([key, body]) => localStorage.setItem(key,body), [fixture.key,fixture.disk.get(fixture.key)]);
    await page.reload(); await ready();
    await click('enter-' + near.rift);
    await click('map-extract-camp');
    const returned = await state();
    assert.equal(returned.phase, 'shelter');
    assert.equal(returned.day, rest.day + 1);
    assert.deepEqual(returned.mapClears, rest.mapClears);
    assert.deepEqual(returned.storedSupplies, {salvage_rope:10});
    assert.equal(returned.settlement.returnedCards, 8);
    assert.equal(returned.cards.length, 0);
    await page.reload(); await ready();
    assert.deepEqual(await state(), returned);
    await click('camp-warehouse');
    await click('camp-stock-inspect', 'salvage_rope');
    await image('warehouse');
    await native.context.close();

    const empty = await visit(browser, {viewport:{width:390,height:844},hasTouch:true},
        restCheckpoint({cargo:false, materials:false}));
    await empty.image('rest-portrait');
    const arrival = await empty.state();
    await empty.click('rest-bag');
    assert.equal((await empty.snapshot()).overlay, 'supply-bag');
    await empty.image('safe-box-empty-portrait');
    await empty.click('modal-close');
    await empty.click('rest-synthesis');
    assert.equal((await empty.snapshot()).hits.find(hit => hit.id === 'recipe-craft').enabled, false);
    await empty.click('recipe-pick', 'forge_dragon_slayer');
    const missing = await workshop(empty.page);
    assert.deepEqual(missing.visibleText, ['0/1','0/1','0/1']);
    assert.ok(missing.tiles.some(tile => tile.art === 'dragon_slayer' && tile.action === 'recipe-card'));
    await empty.image('synthesis-portrait');
    await empty.click('recipe-card', 'dragon_slayer');
    await empty.click('recipe-detail');
    await empty.click('recipe-filter', 'ready');
    assert.equal((await empty.snapshot()).hits.filter(hit => hit.id === 'recipe-pick').length, 0);
    await empty.click('recipe-filter', 'all');
    await empty.click('modal-close');
    assert.deepEqual(await empty.state(), arrival);
    await empty.click('rest-done');
    assert.equal((await empty.state()).phase, 'map');
    assert.equal((await empty.state()).day, arrival.day);
    await empty.context.close();
    return { retreatedDay: returned.day, deposited: returned.settlement.returnedCards,
        warehouse: returned.storedSupplies };
}

async function reviewTouchPacking(browser) {
    const fixture = restCheckpoint({ cargo: [
        ['salvage_rope','base'], ['sealed_battery','base'], ['ration_voucher','base'], ['sealed_battery','base'],
        ['salvage_rope','overflow'], ['ration_voucher','overflow'],
    ] });
    const v = await visit(browser, { viewport:{width:390,height:844},hasTouch:true }, fixture);
    await v.click('rest-bag');
    const rope = fixture.before.cards.find(c => c.kind === 'salvage_rope' && c.zone === 'base');
    const before = await v.state();
    await v.drag(rope.id, 'overflow', 9, true);
    assert.deepEqual(await v.state(), before);
    await v.drag(rope.id, 'overflow', 9);
    const moved = await v.state();
    const located = moved.cards.find(c => c.id === rope.id);
    assert.deepEqual([located.zone,located.bagSlot], ['overflow',9]);
    await v.page.reload(); await v.ready();
    assert.deepEqual(await v.state(), moved);
    await v.click('rest-bag'); await v.click('supply-inspect', rope.id);
    assert.equal(await v.page.evaluate(() => cc.director.getScene().getComponentInChildren('SupplyBagPanel')
        .illustration.spriteFrame.name), 'ui-card-rope');
    await v.image('safe-box-portrait');
    await v.page.setViewportSize({width:1440,height:900});
    await v.image('zoned-inventory');
    await v.page.setViewportSize({width:1024,height:768});
    await v.image('zoned-inventory-1024');
    await v.context.close();
    return { zone:located.zone, slot:located.bagSlot, cancelledWithoutChange:true, reloaded:true };
}

async function reviewRewardPacking(browser) {
    const fixture = restCheckpoint(), session = fixture.resume();
    for (const command of [{type:'new-game'}, {type:'start', tier:'emergency'}, {type:'enter-node', id:'threshold'}])
        assert.ok(session.execute(command).ok);
    const before = session.game.exportState(), kind = before.rewards.cards[0];
    for (const [item, zone, count] of [['sealed_battery','base',5], ['salvage_rope','overflow',2], ['ration_voucher','overflow',2]]) {
        for (let i = 0; i < count; i++) before.cards.push({id:'card-' + ++before.nextId, kind:item, zone,
            packedWeight:session.view.content.cards[item].weight, selected:false, found:true});
    }
    const v = await visit(browser, {viewport:{width:1024,height:768}}, fixture.withState(before));
    await v.click('reward-select-0');
    assert.ok(!(await v.snapshot()).hits.some(h => h.id === 'discover-confirm' && h.enabled));
    await v.click('reward-bag');
    assert.equal((await v.snapshot()).overlay, 'supply-bag');
    const id = before.cards.find(c => c.kind === 'sealed_battery').id;
    await v.click('supply-inspect', id); await v.click('supply-discard', id); await v.click('modal-confirm');
    await v.click('modal-close'); await v.click('reward-select-0'); await v.click('discover-confirm');
    const picked = (await v.state()).cards.at(-1);
    assert.equal(picked.kind, kind); assert.equal(picked.zone, 'base');
    assert.equal((await v.state()).cards.filter(c => c.zone === 'overflow').length, 4);
    await v.context.close();
    return {picked:kind, protected:4};
}

async function reviewDefeat(browser) {
    const fixture = restCheckpoint();
    const session = fixture.resume();
    const prepare = command => assert.ok(session.execute(command).ok);
    prepare({ type: 'enter-node', id: fixture.node });
    for (const card of session.view.carriedCards.slice(0, 2)) prepare({ type: 'discard-card', id: card.id });
    prepare({ type: 'finish-rest' });
    enterOfferedBattle(session);
    const battle = session.game.exportState();
    const { context, page, state, snapshot, click, drag, ready, image } = await visit(browser,
        {viewport:{width:1440,height:900}}, { ...fixture, node: null, before: battle });
    await click('bag');
    await click('bag-filter-supplies');
    assert.equal((await snapshot()).overlay, 'supply-bag');
    await click('modal-close');
    await click('supply-bag');
    const regular = battle.cards.filter(c => c.kind === 'salvage_rope' && c.zone === 'base');
    const boxed = battle.cards.filter(c => c.zone === 'overflow');
    await drag(regular[0].id, 'overflow', 0);
    assert.deepEqual(await state(), battle);
    await click('supply-inspect', regular[0].id);
    assert.equal((await snapshot()).hits.find(hit => hit.id === 'secure-supply').enabled, false);
    await click('supply-inspect', boxed[0].id);
    const release = (await snapshot()).hits.find(hit => hit.id === 'unsecure-supply');
    await image('safe-box-1440');
    await click('unsecure-supply', release.payload);
    assert.equal((await state()).cards.find(c => c.id === release.payload).zone, 'base');
    await click('supply-inspect', boxed[1].id);
    await click('unsecure-supply');
    assert.equal((await state()).cards.filter(c => c.zone === 'overflow').length, 0);
    await page.setViewportSize({width:1024,height:768});
    await click('supply-inspect', regular[0].id);
    const secure = (await snapshot()).hits.find(hit => hit.id === 'secure-supply');
    assert.ok(await page.evaluate(() => {
        const panel = cc.director.getScene().getComponentInChildren('SupplyBagPanel');
        const bounds = node => node.getComponent('cc.UITransform').getBoundingBox();
        return bounds(panel.zones[0]).xMax < bounds(panel.zones[1]).xMin &&
            bounds(panel.detail).yMax < bounds(panel.zones[1]).yMin;
    }), 'Both compartments and the action area have independent bounds');
    await image('safe-box-1024');
    await click('secure-supply', secure.payload);
    assert.equal((await state()).cards.find(c => c.id === secure.payload).zone, 'overflow');
    await click('supply-inspect', regular[1].id);
    await click('secure-supply', regular[1].id);
    const packed = await state();
    await page.reload(); await ready();
    assert.deepEqual(await state(), packed);
    for (let i = 0; i < 20 && (await state()).phase === 'battle'; i++) {
        const turn = (await state()).battle.turn;
        await page.waitForFunction(() => globalThis.__emberUI.snapshot().hits.some(hit => hit.id === 'end-turn' && hit.enabled));
        await click('end-turn');
        await page.waitForFunction(old => {
            const game = globalThis.__survivalGame;
            return game.phase === 'failure' || game.battle.turn > old;
        }, turn);
    }
    const defeat = await state();
    assert.equal(defeat.phase, 'failure');
    assert.match(defeat.failureReason, /安全箱带回 2 张物资卡/);
    assert.deepEqual(defeat.storedSupplies, {salvage_rope:4});
    await page.waitForFunction(() => {
        const transition = cc.director.getScene().getComponentInChildren('GameDirector').defeatTransition;
        return transition.active && transition.getChildByName('Caption').getComponent('cc.UIOpacity').opacity === 255;
    });
    await image('safe-box-defeat');
    await page.reload(); await ready();
    assert.deepEqual(await state(), defeat);
    await page.waitForFunction(() => globalThis.__emberUI.snapshot().hits.some(hit => hit.id === 'camp-warehouse' && hit.enabled));
    assert.equal((await state()).day, defeat.day);
    await click('camp-warehouse');
    await click('camp-stock-inspect', 'salvage_rope');
    assert.deepEqual((await state()).storedSupplies, defeat.storedSupplies);
    await image('safe-box-warehouse');
    await context.close();
    return { secured: 2, warehouse: defeat.storedSupplies, day: defeat.day };
}

(async () => {
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
        args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
    try {
        const defeatOnly = process.argv.includes('--defeat');
        const result = defeatOnly ? {} : await review(browser);
        if (!defeatOnly) {
            result.touch = await reviewTouchPacking(browser);
            result.reward = await reviewRewardPacking(browser);
        }
        result.defeat = await reviewDefeat(browser);
        assert.deepEqual(errors, []);
        const report = { result, errors, browserInterventions, actions };
        fs.writeFileSync(path.join(output, 'checks.json'), JSON.stringify(report, null, 2) + '\n');
        console.log(result, actions.length + ' native inputs');
    } finally { await browser.close(); }
})().catch(error => { console.error(error, errors); process.exitCode = 1; });
