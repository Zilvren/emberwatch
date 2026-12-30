const assert = require('node:assert/strict');
const { dragHandCard } = require('./hand-gesture.cjs');

// Real pointer input in the unscaled desktop battle. Visibility is measured on
// the native face, not the stationary hit box or its decorative child bounds.
module.exports = async function checkBattleHand(page, url, { ready, ui, state, click }) {
    await page.goto(url + '?seed=17&save=off&preview=encounter&enemy=s01');
    await ready();
    const read = () =>
        page.evaluate(() => {
            const director = cc.director.getScene().getComponentInChildren('GameDirector');
            const hand = director.hand;
            const controls = director.scene.screens.battle.getComponent('BattleControls');
            const cards = hand.entries().map((c) => {
                const face = c.visualRoot,
                    title = c.titleLabel.node;
                const height = face.getComponent('cc.UITransform').height * face.worldScale.y;
                return {
                    id: c.cardId,
                    kind: c.kind,
                    pose: [face.worldPosition.x, face.worldPosition.y, face.worldScale.x, face.angle + c.node.angle],
                    hovered: c.inspect().hovered,
                    detail:
                        c.effectLabel.node.activeInHierarchy && c.typeLabel.node.activeInHierarchy,
                    titleX: title.worldPosition.x,
                    titleY: title.worldPosition.y,
                    titleOffset: title.position.x,
                    titleWidth: title.getComponent('cc.UITransform').width * title.scale.x,
                    top: face.worldPosition.y + height / 2,
                    bottom: face.worldPosition.y - height / 2,
                    front: c.node.getSiblingIndex() === hand.node.children.length - 1,
                };
            });
            return {
                cards,
                energy: controls.stamina.string,
                fill: controls.staminaFill.fillRange,
                counts: controls.piles.map((stack) => stack.count),
            };
        });
    const base = await state();
    const initial = await read();
    assert.equal(initial.energy, String(base.battle.stamina));
    assert.ok(Math.abs(initial.fill - Math.min(1, base.battle.stamina / base.battle.maxStamina)) < 1e-5);
    assert.deepEqual(initial.counts, [base.battle.draw.length, base.battle.discard.length]);
    for (const c of initial.cards) {
        assert.ok(c.detail && c.titleY >= 10);
        assert.equal(c.titleOffset, 0);
    }
    const hover = async (card) => {
        await page.mouse.move(card.titleX, 900 - card.titleY);
        await page.waitForFunction((id) => {
            const hand = cc.director.getScene().getComponentInChildren('GameDirector').hand;
            const c = hand.getCard(id);
            return (
                c.inspect().hovered &&
                c.visualRoot.worldPosition.y >
                    (c.visualRoot.getComponent('cc.UITransform').height *
                        c.visualRoot.worldScale.y) /
                        2 &&
                Math.abs(c.visualRoot.angle + c.node.angle) < 0.01
            );
        }, card.id);
        const active = (await read()).cards.filter((c) => c.hovered);
        assert.equal(active.length, 1);
        assert.equal(active[0].id, card.id);
        assert.ok(active[0].front && active[0].detail && active[0].bottom >= 0);
        assert.equal(active[0].titleOffset, 0);
        assert.ok(active[0].titleWidth >= card.titleWidth);
        return active[0];
    };
    await hover(initial.cards.at(-1));
    const attack = initial.cards.find((c) => c.kind === 'suit_b1');
    const raised = await hover(attack);
    await page.mouse.move(raised.titleX, 900 - raised.top + 35);
    await page.mouse.down();
    await page.mouse.move(620, 480, { steps: 4 });
    await page.waitForFunction(() => __emberUI.snapshot().targetArrow?.active);
    const fixed = (await read()).cards.find((c) => c.id === attack.id);
    const arrow = (await ui()).targetArrow;
    const target = (await ui()).hits.find((h) => h.id === 'enemy-target');
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 5 });
    const aimed = (await read()).cards.find((c) => c.id === attack.id);
    const locked = (await ui()).targetArrow;
    assert.ok(aimed.detail);
    assert.deepEqual(aimed.pose, fixed.pose);
    assert.deepEqual(locked.origin, arrow.origin);
    assert.notDeepEqual(locked.tip, arrow.tip);
    assert.equal(locked.lockedSlot, 0);
    await page.mouse.down({ button: 'right' });
    await page.mouse.up({ button: 'right' });
    await page.mouse.up();
    assert.equal((await ui()).targetArrow.active, false);
    const guard = initial.cards.find((c) => c.kind === 'suit_b2');
    const liftedGuard = await hover(guard);
    await page.mouse.click(liftedGuard.titleX, 900 - liftedGuard.titleY);
    await ready();
    assert.deepEqual(await state(), base, 'a single click on a guard must not spend stamina');
    await page.mouse.move(liftedGuard.titleX, 900 - liftedGuard.titleY);
    await page.mouse.down();
    await page.mouse.move(580, 500);
    const free = (await read()).cards.find((c) => c.id === guard.id);
    await page.mouse.move(930, 400);
    const moved = (await read()).cards.find((c) => c.id === guard.id);
    assert.ok(moved.pose[0] > free.pose[0] + 300 && moved.pose[1] > free.pose[1] + 90);
    assert.equal((await ui()).targetArrow.active, false);
    await page.mouse.move(600, 808);
    await page.mouse.up();
    await page.mouse.move(10, 80);
    await page.waitForFunction(({ id, pose }) => {
        const face = cc.director.getScene().getComponentInChildren('GameDirector').hand.getCard(id).visualRoot;
        return Math.hypot(face.worldPosition.x - pose[0], face.worldPosition.y - pose[1]) < 0.1;
    }, guard);
    assert.deepEqual(await state(), base);
    for (const pile of ['draw-pile', 'discard-pile']) {
        await click(pile);
        assert.equal((await ui()).overlay, pile);
        await click('modal-close');
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => __emberUI.snapshot().reducedMotion);
    await hover(attack);
    await page.mouse.move(10, 80);
    assert.ok((await read()).cards.every((c) => !c.hovered && c.detail));
    // Project an overlapping sample onto the real hand. Leave the session's cards untouched.
    await page.evaluate(() => {
        const d = cc.director.getScene().getComponentInChildren('GameDirector');
        const battle = d.game.battle;
        const hand = Array.from({ length: 10 }, (_, i) => ({
            ...battle.hand[i % battle.hand.length],
            id: 'preview-' + i,
        }));
        const view = Object.create(d.game, { battle: { value: { ...battle, hand } } });
        d.hand.refresh(view, '', false, true, true);
    });
    const full = (await read()).cards;
    assert.equal(full.length, 10);
    for (const card of full) {
        assert.equal(card.titleOffset, 0);
        assert.ok(card.titleWidth <= initial.cards[0].titleWidth);
        await hover(card);
    }
    assert.deepEqual(await state(), base, 'reading and cancelling must not change the battle');
    // Restore the real fan after the overlap review and release below the old pointer-only boundary.
    await page.evaluate(() => cc.director.getScene().getComponentInChildren('GameDirector').refresh(true));
    await ready();
    const x = guard.pose[0];
    await dragHandCard(page, null, [x, 800], [x, 710]);
    await ready();
    const after = await state();
    assert.ok(after.battle.block > base.battle.block);
    assert.equal(after.battle.stamina, base.battle.stamina - 1);
    assert.ok(!after.battle.hand.some(c => c.id === guard.id));
};
