'use strict';
// Deterministic probes, not human win rates. Rules, paths, rewards and RNG come from the game.
const path = require('node:path');
const load = require('../load-ts.cjs').createGameLoader();
const core = (name) => load(path.resolve(__dirname, '../../assets/game/core', name + '.ts'));
const { SurvivalGame } = core('SurvivalGame');
const { FOUR_SUIT_SCENARIO } = core('content/GameScenario');
const { suitCard, upgradedKind } = core('content/SuitCards');
const { SUIT_ENEMIES } = core('content/SuitEnemies');
const { battleEnemies, intentDamage } = core('queries/BattleQueries');
const { monsterTurn } = core('queries/EncounterPlan');
const { adjacentEdges, otherEndpoint } = core('content/ExtractionMap');

function checked(result) {
    if (!result.ok) throw new Error(result.message);
    return result;
}

function best(items, score) {
    let result,
        winner = -Infinity;
    for (const item of items) {
        const weight = score(item);
        if (weight > winner) {
            result = item;
            winner = weight;
        }
    }
    return result;
}

function choose(g, cardInfo = suitCard) {
    const {
        suit: { choice },
        hand,
    } = g.battle;
    const b=g.battle, pending=b.suit.stack[b.suit.stack.length-1];
    return best(choice.options, (option) => {
        if (option.id === 'cancel') return -100;
        if (option.id === 'skip') return -1;
        if (option.id==='enter'||option.id==='rescue') return 12;
        if (option.id==='lose') return -2;
        if (option.id==='yes') return 4;
        if (option.id==='no') return 2;
        if (option.id==='clear') return b.suit.pot>1?8:1;
        if (option.id==='keep') return 3;
        if (option.id.startsWith('amount:')) {
            const amount=Number(option.id.slice(7));
            if(pending?.step==='wager') return -Math.abs(amount-Math.max(1,Math.ceil(b.suit.pot/2)));
            if(pending?.step==='play'&&cardInfo(pending.card.kind).code==='23') {
                const needed=Math.ceil(Math.max(0,g.incomingDamage-b.block-cardInfo(pending.card.kind).block)/2);
                return -Math.abs(amount-needed);
            }
            return amount;
        }
        if (option.id.startsWith('colors:')) return option.id.slice(7).length*2;
        if (option.id === 'attack') return 8;
        if (option.id === 'skill') return g.incomingDamage - g.battle.block > 10 ? 10 : 4;
        if (option.kind && pending?.step === 'dye') {
            const card = hand.find((c) => c.id === option.id);
            const d = cardInfo(option.kind);
            const color = pending.color ?? b.suit.face;
            return (d.suit === color ? -4 : 4) +
                (card && b.suit.turn.dye[card.id] === color ? -2 : 0) +
                (d.type === 'attack' ? 3 : 1);
        }
        if (option.kind)
            return (
                (cardInfo(option.kind).type === 'attack' ? 3 : 1) +
                hand.filter((c) => c.kind === option.kind).length
            );
        return hand.reduce(
            (s, c) =>
                s + ((b.suit.turn.dye[c.id] ?? cardInfo(c.kind).suit) === option.id
                    ? (c.kind === 'suit_b3' ? 5 : 1) : 0),
            0
        );
    }).id;
}

function decide(g, style, cardInfo = suitCard, pilotTurnBudget = 45) {
    const b = g.battle;
    if (b.suit.choice) return ['resolveCombatChoice', choose(g, cardInfo)];
    const enemies = battleEnemies(b);
    const living = enemies.map((_, i) => i).filter((i) => enemies[i].hp > 0);
    const slot = best(living, (i) => intentDamage(enemies[i]) - enemies[i].hp);
    const hp = enemies[slot].hp + (enemies[slot].armor || 0);
    const danger = Math.max(0, g.incomingDamage - b.block);
    const defense = style === 'rush' ? 0.45 : style === 'guard' ? 2.2 : 1.35;
    // A move budget is only for this greedy pilot. A player may keep chaining.
    if (b.suit.turn.played > pilotTurnBudget) return ['endTurn'];
    let score = 0.05,
        chosen;
    for (const c of b.hand) {
        if (g.cardBlocked(c)) continue;
        const d = cardInfo(c.kind);
        const p = g.suitPreview(c, slot);
        const damage = p.totalDamage * (p.copies + 1);
        const canFinish = damage >= hp;
        const attack = Math.min(hp, damage) * (p.all ? living.length : 1);
        const guard = Math.min(danger, p.block) * defense;
        const turnDie = ['B4', '37', '38', '42', '43', '57'].includes(d.code) ? 1.8 : 0;
        const power = d.type === 'power' && hp > 25 ? (b.turn < 4 ? 8 : 4) : 0;
        // The careful pilot sees the same immediate danger labels as a player. No hidden draw order.
        const s=b.encounter, cue=s?.version===2?s.cue:null;
        let benefit=0;
        if(style==='careful'&&cue&&!cue.done){
            if((s.kind==='e04'&&cue.edge!==c.id)||(s.kind==='e01'&&p.block>0)||
                (s.kind==='b12'&&cue.index===1&&d.type!=='joker'&&cue.firstAttack!==(d.type==='attack')))
                benefit=Math.min(danger,monsterTurn(b,s).offered)*defense;
        }
        const value =
            (attack +
                guard +
                Math.min(3, p.draw) * 2.3 +
                power + d.chips*1.5 + (b.suit.ticket&&['10','39','46'].includes(d.code)?4:0) +
                turnDie +
                Math.min(danger, d.weak * 2.5) +
                d.vulnerable * 2 +
                p.nextBlock * 0.45 +
                (d.code === '18' ? b.suit.history.length * 7 : 0) +
                (d.code === '72' && b.draw.length ? 20 : 0)) /
                Math.max(0.45, p.cost) +
            (canFinish ? 100 : 0) + benefit;
        if (value > score) {
            score = value;
            chosen = ['play', c.id, p.target ? slot : undefined];
        }
    }
    return chosen || ['endTurn'];
}

function fight(g, style = 'balanced', invoke = (name, ...args) => checked(g[name](...args))) {
    const ids = battleEnemies(g.battle).map((e) => e.enemy);
    const start = g.health;
    let turn = g.battle.turn,
        actions = 0,
        plays = 0,
        rounds = 0;
    while (g.phase === 'battle') {
        const b = g.battle;
        turn = b.turn;
        rounds = b.suit.rounds;
        if (++actions > 1200)
            throw new Error('Pilot stalled at seed ' + g.seed + ' against ' + ids.join('+'));
        const command = decide(g, style);
        if (command[0] === 'play') plays++;
        invoke(...command);
    }
    return {
        enemies: ids.join('+'),
        loss: start - g.health,
        turn,
        plays,
        rounds,
        survived: g.phase !== 'failure',
    };
}

function route(map, startId, endId) {
    const queue = [[startId, []]];
    const seen = new Set([startId]);
    for (const [id, path] of queue) {
        if (id === endId) return path;
        for (const edge of adjacentEdges(map, id)) {
            const next = otherEndpoint(edge, id);
            if (seen.has(next)) continue;
            seen.add(next);
            queue.push([next, path.concat({ edge, next })]);
        }
    }
    throw new Error('No path to ' + endId);
}

function reward(g) {
    const choices = g.rewards.cards;
    if (!suitCard(choices[0])) return choices.find((kind) => !g.rewardCardBlocked(kind)) ?? null;
    const pick = best(choices, (kind) => {
        const d = suitCard(kind);
        const base = d.damage * (d.hits || 1) + d.block * 0.7 + d.draw * 1.5;
        const extra = ['01','03','04','09','16','17','18','20','35','37','42','57','59','72','15'].includes(
            d.code
        )
            ? 5
            : 0;
        const passive = d.type === 'power' ? (d.cost <= 1 ? 5 : 3) : 0;
        return (
            base / Math.max(0.6, d.cost) +
            extra +
            passive +
            d.weak +
            (d.rarity === 'scarce' ? 2 : 0)
        );
    });
    return pick ?? null;
}

function expedition(
    seed,
    style = 'balanced',
    tier = 'standard',
    destination = 'boss',
    options = {}
) {
    const g = new SurvivalGame(seed, FOUR_SUIT_SCENARIO);
    if (tier === 'high') g.supplies = core('content/EntryTiers').ENTRY_TIERS.high.cost;
    const battles = [],
        picks = [];
    const invoke = (name, ...args) => {
        checked(g[name](...args));
        if (options.record) options.record(g, name, args);
    };
    invoke('start', tier);
    const start = g.health;
    const map = g.extractionMap.map;
    const paths =
        destination === 'boss'
            ? [route(map, map.startNodeId, map.bossNodeId)]
            : map.nodes
                  .filter((n) => n.role === destination)
                  .map((n) => route(map, map.startNodeId, n.id));
    const steps = best(
        paths,
        (p) =>
            -p.reduce(
                (sum, x) =>
                    sum +
                    ({ elite: 5, monster: 2 }[map.nodes.find((n) => n.id === x.next).role] || 0.01),
                0
            )
    );
    for (const { edge, next } of steps) {
        const target = map.nodes.find((n) => n.id === next);
        if (!g.extractionMap.revealedSectors.includes(target.sectorId))
            invoke('breachGate', edge.id);
        invoke('enterNode', next);
        const offer = g.extractionMap?.relicOffer;
        if (offer) invoke('chooseRelic', offer[0]);
        if (next === map.bossNodeId && destination === 'boss') invoke('challengeBoss');
        if (g.phase === 'battle') battles.push(fight(g, style, invoke));
        if (g.phase === 'failure') break;
        while (g.phase === 'rewards') {
            const pick = reward(g);
            if (suitCard(pick)) picks.push(pick);
            invoke('discover', pick);
        }
        if (g.phase === 'rest') {
            const candidate = best(
                g.usableCards.filter((c) => upgradedKind(c.kind)),
                (c) => {
                    const d = suitCard(c.kind);
                    return (d.type === 'attack' ? 3 : 0) + (d.rarity !== 'basic' ? 2 : 0);
                }
            );
            if (g.health < start - 11 || !candidate) invoke('rest');
            else invoke('useCampfire', 'upgrade', candidate.id);
            invoke('finishRest');
        }
    }
    if (g.phase === 'map' && g.canChooseMapExit) invoke('chooseMapExit', 'camp');
    if (!['shelter', 'failure'].includes(g.phase)) throw new Error('Route ended at ' + g.phase);
    return {
        seed,
        style,
        tier,
        destination,
        battles,
        picks,
        health: g.health,
        returned: g.phase === 'shelter',
        supplies: g.supplies,
    };
}

function stats(values) {
    if (!values.length) return null;
    const s = [...values].sort((a, b) => a - b);
    return {
        mean: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2),
        p10: s[Math.floor(0.1 * s.length)],
        median: s[Math.floor(0.5 * s.length)],
        p90: s[Math.floor(0.9 * s.length)],
    };
}

function probe(count = 32) {
    const probes = {};
    for (const id of Object.keys(SUIT_ENEMIES)) {
        const results = [];
        for (let seed = 1; seed <= count; seed++) {
            const g = new SurvivalGame(seed, FOUR_SUIT_SCENARIO);
            checked(g.start('standard'));
            checked(g.startPreviewEncounter(id));
            results.push(fight(g));
        }
        probes[id] = {
            name: SUIT_ENEMIES[id].title,
            hp: SUIT_ENEMIES[id].hp,
            turns: stats(results.map((r) => r.turn)),
            loss: stats(results.map((r) => r.loss)),
            survived: results.filter((r) => r.survived).length,
        };
    }
    const routes = [];
    for (const [style, tier, goal] of [
        ['rush', 'standard', 'boss'],
        ['balanced', 'standard', 'boss'],
        ['guard', 'standard', 'boss'],
        ['careful', 'standard', 'boss'],
        ['balanced', 'high', 'boss'],
        ['balanced', 'standard', 'rift'],
        ['balanced', 'emergency', 'rift'],
        ['balanced', 'low', 'boss'],
    ]) {
        const runs = Array.from({ length: count }, (_, i) => expedition(i + 1, style, tier, goal));
        routes.push({
            style,
            tier,
            goal,
            returned: runs.filter((r) => r.returned).length,
            health: stats(runs.map((r) => r.health)),
            picks: stats(runs.map((r) => r.picks.length)),
            battles: stats(runs.map((r) => r.battles.length)),
        });
    }
    const gateResults = {};
    for (const style of ['balanced', 'careful']) {
        const totals = {};
        for (let seed = 1; seed <= count; seed++) {
            const run = expedition(seed, style);
            const end = run.battles[run.battles.length - 1];
            const group = end.enemies.startsWith('b') ? end.enemies : 'beforeBoss';
            const stats = (totals[group] ??= { runs: 0, wins: 0, totalLoss: 0, turns: 0 });
            stats.runs++;
            stats.wins += Number(run.returned);
            stats.totalLoss += end.loss;
            stats.turns += end.turn;
        }
        gateResults[style] = totals;
    }
    return { seeds: count, hp: FOUR_SUIT_SCENARIO.maxHealth, probes, routes, gateResults };
}
module.exports = { fight, decide, choose, route, reward, expedition, probe };
if (require.main === module)
    console.log(JSON.stringify(probe(Number(process.argv[2] || 32)), null, 2));
