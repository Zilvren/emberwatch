// Commands only. No direct writes to the map, deck, enemy HP or RNG.
const assert = require('node:assert/strict');
const path = require('node:path');

function openEngine(root = path.resolve(__dirname, '../..')) {
    const { createGameLoader } = require('./archived-cards.cjs');
    const load = createGameLoader();
    const from = (file) => load(path.join(root, 'assets/game', file + '.ts'));
    return {
        ...from('application/GameSession'),
        ...from('infrastructure/SaveRepository'),
        ...from('core/content/LabyrinthEnemies'),
    };
}

function route(map, destination) {
    const neighbors = new Map(map.nodes.map((n) => [n.id, []]));
    for (const { from, to } of map.edges) {
        neighbors.get(from).push(to);
        neighbors.get(to).push(from);
    }
    const start = map.startNodeId;
    const queue = [[start]],
        seen = new Set([start]);
    while (queue.length) {
        const path = queue.shift(),
            id = path.at(-1);
        const node = map.nodes.find((n) => n.id === id);
        if (destination === 'boss' ? node.role === 'boss' : node.role === 'rift')
            return path.slice(1);
        for (const next of neighbors.get(id)) {
            if (seen.has(next)) continue;
            seen.add(next);
            queue.push([...path, next]);
        }
    }
    throw new Error('Destination unreachable: ' + destination);
}

function combatCommand(view, lose) {
    const b = view.battle;
    const members = [b, ...(b.companions ?? [])];
    const slot = b.pendingEnemy ?? members.findIndex((e) => e.hp > 0);
    if (b.cardChoice) return { type: 'resolve-combat-choice', id: null };
    if (!lose && b.pendingEnemy === undefined) {
        const legal = b.hand.filter((c) => !view.cardBlocked(c));
        const effect = (c) => view.content.cards[c.kind].effect;
        const attacks = legal
            .filter((c) => effect(c).type === 'damage')
            .sort((a, b) => view.attackDamage(b.kind) - view.attackDamage(a.kind));
        const kill = attacks.find((c) => view.attackDamage(c.kind) >= members[slot].hp);
        const guard =
            view.incomingDamage > b.block && legal.find((c) => effect(c).type === 'block');
        const erosion =
            !members[slot].bloodErosionTurns &&
            attacks.find((c) => effect(c).labyrinth?.rule === 'blood-erosion');
        const card = kill || guard || erosion || attacks[0];
        if (card) return { type: 'play-card', id: card.id, target: slot };
    }
    return { type: 'enemy-action', slot, turn: b.turn };
}

function recordCampaign(engine, seed, destination) {
    const session = new engine.GameSession(seed);
    const commands = [];
    const execute = (command) => {
        assert.ok(commands.length < 600, 'Replay did not finish');
        const result = session.execute(command);
        assert.equal(result.ok, true, JSON.stringify(command) + ' ' + result.message);
        commands.push(command);
    };
    execute({ type: 'start', tier: 'standard' });
    const view = session.view;
    // A starter without erosion needs an offensive upgrade on the way to the boss.
    // Pick affordable direct attacks via the same reward command as the player.
    const needsAttack = !view.cards.some(
        (card) => view.content.cards[card.kind].effect.labyrinth?.rule === 'blood-erosion'
    );
    const ext = view.extractionMap;
    const path = route(ext.map, destination === 'loss' ? 'boss' : destination);
    while (view.phase !== 'shelter' && view.phase !== 'failure') {
        if (ext.relicOffer) execute({ type: 'choose-relic', id: ext.relicOffer[0] });
        else if (view.battle) execute(combatCommand(view, destination === 'loss'));
        else if (view.phase === 'rewards') {
            const id = view.rewards.cards.find((id) => {
                const card = view.content.cards[id];
                const direct =
                    needsAttack &&
                    !card.fist &&
                    card.cost <= 1 &&
                    card.effect.type === 'damage' &&
                    card.effect.amount >= 5 &&
                    !card.effect.bonusWhen &&
                    !card.effect.rage;
                return (card.role === 'supply' || direct) && !view.rewardCardBlocked(id);
            });
            execute({ type: 'discover', kind: id ?? null });
        } else if (view.phase === 'rest') {
            execute({ type: 'rest' });
            execute({ type: 'finish-rest' });
        } else if (path.length) {
            const id = path.shift();
            const target = ext.map.nodes.find((n) => n.id === id);
            if (!ext.revealedSectors.includes(target.sectorId)) {
                const gate = ext.map.edges.find(
                    (e) => [e.from, e.to].includes(id) && [e.from, e.to].includes(ext.currentNodeId)
                );
                execute({ type: 'breach-gate', edgeId: gate.id });
            }
            execute({ type: 'enter-node', id });
        } else if (view.canChallengeBoss) execute({ type: 'challenge-boss' });
        else execute({ type: 'choose-map-exit', destination: 'camp' });
    }
    const outcome = view.phase;
    if (outcome === 'failure') execute({ type: 'retry' });
    return { commands, outcome, state: session.game.exportState() };
}

module.exports = { openEngine, recordCampaign, route, combatCommand };
