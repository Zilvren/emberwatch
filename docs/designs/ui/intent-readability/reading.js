// This review queries a transient copy of a real game. Never run a move on the live player.
// The clone executes the game's own ordered attacks and consumes its own shield and RNG.
(function () {
    function project(game) {
        const state = game.exportState();
        const current = state.battle;
        if (!current || current.pendingEnemy !== undefined || game.phase !== 'battle') return null;
        const clone = game.constructor.fromState(state, game.content);
        const result = clone.endTurn();
        if (!result.ok) return null;
        const original = [current, ...(current.companions || [])];
        const attacks = clone.lastCombatEvents.filter((e) => e.type === 'enemy-attack');
        // Restrict the result view to complete, non-lethal resolutions in the review encounters.
        // A card choice, interrupted attack or a different damage source must not give a false total.
        if (clone.phase !== 'battle' || clone.battle?.turn !== current.turn + 1) return null;
        const loss = attacks.reduce((s, e) => s + e.hpLoss, 0);
        if (loss !== game.health - clone.health) return null;
        const enemies = original.map((enemy, slot) => {
            if (enemy.hp <= 0 || enemy.intent !== 'attack') return null;
            const segments = attacks.filter((e) => e.enemySlot === slot);
            if (!segments.length || segments.some((e) => e.hits < 1 || e.incoming % e.hits !== 0))
                return null;
            const hits = segments.map((e) => ({ count: e.hits, damage: e.incoming / e.hits }));
            const total = segments.reduce((s, e) => s + e.incoming, 0);
            const hpLoss = segments.reduce((s, e) => s + e.hpLoss, 0);
            const blocked = segments.reduce((s, e) => s + e.blocked, 0);
            return { id: enemy.enemy, slot, hits, total, hpLoss, blocked };
        });
        return {
            turn: current.turn,
            block: current.block,
            now: game.health,
            maximum: game.maxHealth,
            after: clone.health,
            loss,
            enemies,
        };
    }
    if (typeof module !== 'undefined') module.exports = project;
    else window.reviewProjection = project;
})();
