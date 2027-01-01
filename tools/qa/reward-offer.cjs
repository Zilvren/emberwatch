// Field encounters start with the pack. Resuming a saved list skips that step.
// Use the same input adapter as this run (pointer, touch or gamepad).
module.exports = async function openRewardOffer(page, click) {
    if (await page.evaluate(() => __emberUI.snapshot().hits.some(h => h.enabled && h.id === 'victory-pack'))) {
        await click('victory-pack');
        await page.waitForFunction(() => {
            const d = cc.director.getScene().getComponentInChildren('GameDirector');
            return !d.ui.rewardOpening && __emberUI.snapshot().hits.some(h => h.enabled && h.id === 'victory-supply');
        });
    }
    const id = await page.evaluate(() => {
        const hits = __emberUI.snapshot().hits;
        return ['victory-battle', 'victory-supply'].find((key) =>
            hits.some((h) => h.enabled && h.id === key)
        );
    });
    if (id) await click(id);
    await page.waitForFunction(() => {
        const screen = cc.director.getScene().getComponentInChildren('GameDirector').scene.screens.rewards;
        const card = screen.getComponent('RewardSelection').cardHolders.find((n) => n.activeInHierarchy);
        return card && (card.getComponent('cc.UIOpacity')?.opacity ?? 255) > 245;
    });
};
