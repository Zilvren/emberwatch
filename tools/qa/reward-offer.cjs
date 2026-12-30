// A map discovery opens the chooser directly. A victory first presents a list.
// Use the same input adapter as this run (pointer, touch or gamepad).
module.exports = async function openRewardOffer(page, click) {
    const id = await page.evaluate(() => {
        const hits = __emberUI.snapshot().hits;
        return ['victory-battle', 'victory-supply'].find((key) =>
            hits.some((h) => h.enabled && h.id === key)
        );
    });
    if (!id) return;
    await click(id);
    await page.waitForFunction(() => {
        const screen = cc.director.getScene().getComponentInChildren('GameDirector').scene.screens.rewards;
        const card = screen.getComponent('RewardSelection').cardHolders.find((n) => n.activeInHierarchy);
        return card && (card.getComponent('cc.UIOpacity')?.opacity ?? 255) > 245;
    });
};
