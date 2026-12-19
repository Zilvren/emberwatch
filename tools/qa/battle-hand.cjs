const assert = require('node:assert/strict');

// Real pointer input in the unscaled desktop battle. Visibility is measured on
// the native face, not the stationary hit box or its decorative child bounds.
module.exports = async function checkBattleHand(page, url, { ready, ui, state, click }) {
    await page.goto(url + '?campaign=classic&seed=17&save=off&preview=encounter');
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
                    hovered: c.inspect().hovered,
                    detail:
                        c.effectLabel.node.activeInHierarchy && c.typeLabel.node.activeInHierarchy,
                    titleX: title.worldPosition.x,
                    titleY: title.worldPosition.y,
                    titleOffset: title.position.x,
                    titleWidth: title.getComponent('cc.UITransform').width,
                    top: face.worldPosition.y + height / 2,
                    bottom: face.worldPosition.y - height / 2,
                    front: c.node.getSiblingIndex() === hand.node.children.length - 1,
                    attack: director.game.content.cards[c.kind].effect.type === 'damage',
                };
            });
            return {
                cards,
                energy: controls.stamina.string + controls.maximum.string,
                counts: controls.piles.map((stack) => stack.count),
            };
        });
    const base = await state();
    const initial = await read();
    assert.equal(initial.energy, base.battle.stamina + '/' + base.battle.maxStamina);
    assert.deepEqual(initial.counts, [base.battle.draw.length, base.battle.discard.length]);
    for (const c of initial.cards) {
        assert.ok(!c.detail && c.titleY >= 10 && c.bottom < 0);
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
        assert.equal(active[0].titleWidth, card.titleWidth);
        return active[0];
    };
    await hover(initial.cards.at(-1));
    const attack = initial.cards.find((c) => c.attack);
    const raised = await hover(attack);
    await page.mouse.move(raised.titleX, 900 - raised.top + 35);
    await page.mouse.down();
    const target = (await ui()).hits.find((h) => h.id === 'enemy-target');
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 5 });
    await page.waitForFunction(() => __emberUI.snapshot().targetArrow?.active);
    assert.ok((await read()).cards.find((c) => c.id === attack.id).detail);
    await page.mouse.down({ button: 'right' });
    await page.mouse.up({ button: 'right' });
    await page.mouse.up();
    assert.equal((await ui()).targetArrow.active, false);
    for (const pile of ['draw-pile', 'discard-pile']) {
        await click(pile);
        assert.equal((await ui()).overlay, pile);
        await click('modal-close');
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => __emberUI.snapshot().reducedMotion);
    await hover(attack);
    await page.mouse.move(10, 80);
    assert.ok((await read()).cards.every((c) => !c.hovered && !c.detail && c.bottom < 0));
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
        assert.equal(card.titleWidth, initial.cards[0].titleWidth);
        await hover(card);
    }
    assert.deepEqual(await state(), base, 'reading and cancelling must not change the battle');
};
