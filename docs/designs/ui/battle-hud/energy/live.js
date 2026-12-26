// Read the shipped view only. No review sprite is attached to the game.
module.exports = function readStamina() {
    const d = cc.director.getScene().getComponentInChildren('GameDirector');
    const controls = d.scene.screens.battle.getComponent('BattleControls');
    const { stamina, maxStamina, turn, hand } = __survivalGame.exportState().battle;
    const fill = controls.staminaFill;
    const rect = fill.node.getComponent('cc.UITransform').getBoundingBoxToWorld();
    const cards = hand
        .map((c) => d.hand.getCard(c.id))
        .filter((c) => c.costBadge?.activeInHierarchy);
    return {
        amount: stamina,
        capacity: maxStamina,
        turn,
        value: controls.stamina.string,
        level: fill.fillRange,
        frame: fill.spriteFrame.uuid,
        x: rect.center.x,
        y: 900 - rect.center.y,
        visibleCosts: cards.map((c) => c.costSealSprite.spriteFrame.uuid),
        receipt: cards.map((c) => c.costLabel.string),
        override: !!window.energyStudy,
    };
};
