'use strict';
// Paired two-floor probes. No production configuration, progression, or user save is changed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { decide, reward, route } = require('./four-suit.cjs');
const { createGameLoader } = require('../load-ts.cjs');

const root = path.resolve(__dirname, '../..');
const reportDir = path.join(root, 'output/verification/four-suit-rebuild');
const load = createGameLoader();
const core = (name) => load(path.join(root, 'assets/game/core', name + '.ts'));
const { SurvivalGame } = core('SurvivalGame');
const { FOUR_SUIT_SCENARIO } = core('content/GameScenario');
const { SUIT_BALANCE } = core('content/SuitExpedition');
const { SUIT_ENEMIES, SUIT_TRAITS } = core('content/SuitEnemies');
const { suitCard, upgradedKind } = core('content/SuitCards');
const { availableSealedGates } = core('queries/ExplorationQueries');
const { blockedSquares, actionIndex, weakenedDamage } = core('queries/EncounterPlan');
const { battleEnemies } = core('queries/BattleQueries');

const sum = (values) => values.reduce((n, x) => n + x, 0);
const round = (value) => +value.toFixed(2);
const rate = (a, b) => (b ? round((100 * a) / b) : null);
function stats(values) {
    if (!values.length) return null;
    const v = values.slice().sort((a, b) => a - b);
    const q = (p) => v[Math.floor(v.length * p)];
    return {
        mean: round(sum(v) / v.length),
        min: v[0],
        p10: q(0.1),
        median: q(0.5),
        p90: q(0.9),
        max: v.at(-1),
    };
}
function checked(result) {
    if (!result.ok) throw new Error(result.message);
}

// Optional tactical pass for the two deep bosses. No lookahead into deck order, RNG or drops.
// Score a short sequence of visible cards, play only its first card, then observe and replan.
function deepDecision(g) {
    const b = g.battle,
        s = b.encounter;
    if (b.suit.choice || b.suit.turn.played > 45 || !['b10', 'b12'].includes(s.kind))
        return decide(g, 'careful');
    const candidates = b.hand
        .filter((c) => !g.cardBlocked(c))
        .map((card) => ({
            card,
            view: g.suitPreview(card, 0),
            spec: suitCard(card.kind),
        }));
    const sealed = s.kind === 'b12' ? blockedSquares(s) : [];
    const step = actionIndex(s),
        echo = SUIT_TRAITS.b10,
        board = SUIT_TRAITS.b12;
    const penalty = weakenedDamage(board.penalty, b.weak);
    const base = g.incomingDamage - (sealed.includes(s.position) ? penalty : 0);
    const hp = b.hp + (b.armor || 0);
    let best = -Infinity,
        selected;
    function visit(mask, first, depth, stamina, damage, guard, space, engine) {
        const harm = Math.max(0, base + (sealed.includes(space) ? penalty : 0) - guard);
        let delayed = 0;
        if (s.kind === 'b10' && step !== 2) {
            const tuned = step === 0 ? s.tunedLeft : s.tunedRight;
            const unit = tuned ? echo.tunedBlock : echo.blockPerEcho;
            const charges = Math.min(echo.echoCap, Math.floor(Math.min(base, guard) / unit));
            delayed = 0.7 * charges * weakenedDamage(echo.echoDamage, b.weak > 2 - step);
        }
        const score =
            damage >= hp
                ? 10000 - depth
                : damage - 1.48 * (harm + delayed) + engine - (harm >= g.health ? 1000 : 0);
        if (score > best) {
            best = score;
            selected = first;
        }
        if (depth === 4 || damage >= hp) return;
        for (let i = 0; i < candidates.length; i++) {
            const { card, view: p, spec: d } = candidates[i];
            if (mask & (1 << i) || p.cost > stamina) continue;
            const attack =
                d.type === 'attack' || (d.type === 'joker' && g.incomingDamage - b.block <= 10);
            const destination = Math.max(1, Math.min(board.size, space + (attack ? -1 : 1)));
            const draw = 2 * Math.min(3, p.draw) + 0.45 * p.nextBlock;
            const utility =
                draw +
                2 * d.weak +
                1.5 * d.vulnerable +
                (['B4', '37', '38', '42', '43', '57'].includes(d.code) ? 1.8 : 0) +
                (d.type === 'power' && hp > 25 ? 5 : 0) +
                (d.code === '18' ? b.suit.history.length * 7 : 0) +
                (d.code === '72' && b.draw.length ? 20 : 0);
            visit(
                mask | (1 << i),
                first ?? card,
                depth + 1,
                stamina - p.cost,
                damage + (attack ? p.totalDamage * (p.copies + 1) : 0),
                guard + (d.type === 'joker' && attack ? 0 : p.block),
                destination,
                engine + utility
            );
        }
    }
    visit(0, undefined, 0, b.stamina, 0, b.block, s.position ?? 1, 0);
    return selected
        ? ['play', selected.id, g.suitPreview(selected, 0).target ? 0 : undefined]
        : ['endTurn'];
}

function combat(g, style) {
    const first = g.battle;
    const result = {
        enemy: battleEnemies(first)
            .map((e) => e.enemy)
            .join('+'),
        tier: SUIT_ENEMIES[first.enemy].tier,
        start: g.health,
        peakTurn: 0,
        peakIntent: 0,
        turns: 0,
        peakTurnIndex: 0,
    };
    let actions = 0,
        previousTurn = 0,
        turnStart = g.health;
    while (g.phase === 'battle') {
        if (++actions > 1200)
            throw new Error('Decision limit reached at seed ' + g.seed + ' vs ' + result.enemy);
        const turn = g.battle.turn;
        if (turn !== previousTurn) {
            turnStart = g.health;
            previousTurn = turn;
        }
        result.turns = turn;
        const [name, ...args] = style === 'informed' ? deepDecision(g) : decide(g, style);
        if (name === 'endTurn') result.peakIntent = Math.max(result.peakIntent, g.incomingDamage);
        checked(g[name](...args));
        if (turnStart - g.health > result.peakTurn) {
            result.peakTurn = turnStart - g.health;
            result.peakTurnIndex = turn;
        }
    }
    return { ...result, loss: result.start - g.health, survived: g.phase !== 'failure' };
}

function spendFire(g, log, healPolicy) {
    const missing = g.maxHealth - g.health;
    const upgradable = g.usableCards.filter((card) => upgradedKind(card.kind));
    const value = (card) => {
        const d = suitCard(card.kind);
        return (d.type === 'attack' ? 3 : 0) + (d.rarity !== 'basic' ? 2 : 0);
    };
    const best = upgradable.sort((a, b) => value(b) - value(a))[0];
    if (missing > 0 && healPolicy !== 'never' && (missing >= 12 || !best)) {
        const before = g.health;
        checked(g.rest());
        log.healing += g.health - before;
    } else if (best) {
        checked(g.useCampfire('upgrade', best.id));
        log.upgrades++;
    }
    checked(g.finishRest());
}

// Travel can use known connectivity and the three public rift locations. Until a gate is actually
// opened, rooms inside its sector have the same generic cost. Never consult hidden enemy rolls.
function selectPath(progress, byId, goal) {
    const { map, currentNodeId, revealedSectors, clearedNodeIds } = progress;
    if (goal === 'boss') return route(map, currentNodeId, map.bossNodeId);
    const alternatives = map.nodes
        .filter((n) => n.role === 'rift')
        .map((n) => {
            const steps = route(map, currentNodeId, n.id);
            let score = steps.length * 0.01;
            for (const { next } of steps) {
                const node = byId.get(next);
                if (clearedNodeIds.includes(next) || node.role === 'rift' || node.role === 'boss')
                    continue;
                if (!revealedSectors.includes(node.sectorId)) score += 1.5;
                else if (node.role === 'monster') score += 2;
                else if (node.role === 'elite') score += 5;
            }
            return { steps, score };
        });
    return alternatives.sort((a, b) => a.score - b.score)[0].steps;
}

// Only discovered, unused fires qualify. A detour may traverse cleared ground or loot, never an
// extra combat, an unrevealed sector, or a locked gate. The next decision is made after each step.
function visibleFire(progress, byId) {
    const { map, revealedSectors, clearedNodeIds, currentNodeId } = progress;
    let best;
    for (const point of map.nodes) {
        if (
            !revealedSectors.includes(point.sectorId) ||
            point.role !== 'campfire' ||
            clearedNodeIds.includes(point.id)
        )
            continue;
        const path = route(map, currentNodeId, point.id);
        if (!path.length || (best && path.length >= best.length)) continue;
        if (
            path.every(({ next }) => {
                const n = byId.get(next);
                return (
                    revealedSectors.includes(n.sectorId) &&
                    (clearedNodeIds.includes(next) || (n.role !== 'monster' && n.role !== 'elite'))
                );
            })
        )
            best = path;
    }
    return best;
}

function explore(g, goal, style, fires, afterBoss = false) {
    const progress = g.extractionMap;
    const { map } = progress;
    const byId = new Map(map.nodes.map((n) => [n.id, n]));
    const log = {
        seed: g.seed,
        stage: progress.stage,
        mapSeed: map.seed,
        start: g.health,
        steps: 0,
        detours: 0,
        upgrades: 0,
        healing: 0,
        picks: [],
        battles: [],
        postBossSteps: 0,
        postBossHealing: 0,
    };
    while (g.phase === 'map') {
        if (log.steps > 200)
            throw new Error('Path did not settle at seed ' + g.seed + ', stage ' + progress.stage);
        const atBoss = progress.currentNodeId === map.bossNodeId;
        if (goal === 'rift' && byId.get(progress.currentNodeId).role === 'rift') break;
        if (goal === 'boss' && atBoss && progress.bossDefeated && !afterBoss) break;
        for (const edge of availableSealedGates(progress)) checked(g.breachGate(edge.id));
        const path = selectPath(progress, byId, goal);
        const seekFire = progress.bossDefeated
            ? afterBoss && (afterBoss !== 'once' || !log.postBossHealing)
            : fires === 'detour';
        const fire =
            seekFire && g.maxHealth - g.health >= 12 ? visibleFire(progress, byId) : undefined;
        if (progress.bossDefeated && atBoss && !fire) break;
        if (fire && fire[0].next !== path[0]?.next) log.detours++;
        if (!fire && !path.length) {
            assert.ok(atBoss && goal === 'boss' && g.canChallengeBoss);
            checked(g.challengeBoss());
        } else {
            checked(g.enterNode((fire || path)[0].next));
            log.steps++;
            if (progress.bossDefeated) log.postBossSteps++;
        }
        if (g.phase === 'battle') {
            assert.ok(!progress.bossDefeated, 'a post-boss detour must not enter another battle');
            const battle = combat(g, style);
            log.battles.push(battle);
            if (battle.tier === 'boss' && battle.survived) log.afterBoss = g.health;
        }
        if (g.phase === 'failure') break;
        while (g.phase === 'rewards') {
            const pick = reward(g);
            if (pick && suitCard(pick)) log.picks.push(pick);
            checked(g.discover(pick));
        }
        if (g.phase === 'rest') {
            spendFire(g, log, fires);
            if (progress.bossDefeated) log.postBossHealing = g.health - log.afterBoss;
        }
    }
    log.success = g.phase === 'map' && g.canChooseMapExit;
    if (!log.success) assert.equal(g.phase, 'failure');
    if (log.success) assert.equal(g.canDescendDeeper, goal === 'boss');
    log.end = g.health;
    log.spent = sum(log.battles.map((b) => b.loss));
    assert.equal(log.start + log.healing - log.spent, log.end, 'Unaccounted health delta');
    return log;
}

const firstPlans = {
    rush: ['rush', 'direct'],
    balanced: ['balanced', 'direct'],
    careful: ['careful', 'direct'],
    both: ['careful', 'detour'],
    post: ['careful', 'direct', true],
    postOnce: ['careful', 'direct', 'once'],
    allFires: ['careful', 'detour', true],
    guard: ['guard', 'direct'],
};
const plans = {
    rush: { from: 'rush', style: 'rush', fires: 'direct', name: '进取直达' },
    balanced: { from: 'balanced', style: 'balanced', fires: 'direct', name: '均衡直达' },
    careful: { from: 'careful', style: 'careful', fires: 'direct', name: '谨慎直达' },
    neverHeal: { from: 'careful', style: 'careful', fires: 'never', name: '二层营火只升级' },
    detour: { from: 'careful', style: 'careful', fires: 'detour', name: '只在二层绕营火' },
    both: { from: 'both', style: 'careful', fires: 'detour', name: '两层均绕营火' },
    informed: {
        from: 'careful',
        style: 'informed',
        fires: 'direct',
        name: '直达并应对二层首领机制',
    },
    guided: { from: 'careful', style: 'informed', fires: 'detour', name: '二层绕营火并应对机制' },
    guidedBoth: { from: 'both', style: 'informed', fires: 'detour', name: '两层绕营火并应对机制' },
    guard: { from: 'guard', style: 'guard', fires: 'direct', name: '优先格挡直达' },
    post: {
        from: 'post',
        style: 'informed',
        fires: 'detour',
        name: '战后折返多处营火，二层绕路并避险',
    },
    postOnce: {
        from: 'postOnce',
        style: 'informed',
        fires: 'detour',
        name: '战后折返一处营火，二层绕路并避险',
    },
    postStraight: {
        from: 'postOnce',
        style: 'informed',
        fires: 'direct',
        name: '战后折返一处营火，二层直达并避险',
    },
    allFires: {
        from: 'allFires',
        style: 'informed',
        fires: 'detour',
        name: '首层战前战后均绕路，二层绕路并避险',
    },
    min12: {
        from: 'careful',
        style: 'informed',
        fires: 'detour',
        floor: 12,
        name: '假设入层最低 12 血',
    },
    min16: {
        from: 'careful',
        style: 'informed',
        fires: 'detour',
        floor: 16,
        name: '假设入层最低 16 血',
    },
    min22: {
        from: 'careful',
        style: 'informed',
        fires: 'detour',
        floor: 22,
        name: '假设入层最低 22 血',
    },
    halfFire: {
        from: 'careful',
        style: 'informed',
        fires: 'detour',
        bonus: Math.floor(SUIT_BALANCE.recovery / 2),
        name: '假设入层回半次营火',
    },
    oneFire: {
        from: 'careful',
        style: 'informed',
        fires: 'detour',
        bonus: SUIT_BALANCE.recovery,
        name: '假设入层回一次营火',
    },
    full: {
        from: 'careful',
        style: 'informed',
        fires: 'detour',
        bonus: FOUR_SUIT_SCENARIO.maxHealth,
        name: '假设入层回满',
    },
};
const goals = ['rift', 'boss'];

function seedRun(seed) {
    const first = {},
        checkpoints = {},
        second = {};
    for (const [id, [style, fires, afterBoss]] of Object.entries(firstPlans)) {
        const g = new SurvivalGame(seed, FOUR_SUIT_SCENARIO);
        checked(g.start('standard'));
        const log = (first[id] = explore(g, 'boss', style, fires, afterBoss));
        if (afterBoss) {
            const base = first[fires === 'direct' ? 'careful' : 'both'];
            assert.deepEqual(log.battles, base.battles);
            assert.equal(log.success, base.success);
            assert.equal(log.end, base.end + log.postBossHealing);
        }
        if (!log.success) continue;
        const cards = g.exportState().cards;
        checked(g.chooseMapExit('continue'));
        assert.equal(g.extractionMap.stage, 2);
        assert.equal(g.extractionMap.battlesCompleted, 0);
        assert.equal(g.health, log.end, 'production descent changed HP');
        const save = g.exportState();
        assert.deepEqual(save.cards, cards, 'production descent changed deck');
        checkpoints[id] = save;
    }
    for (const [id, plan] of Object.entries(plans)) {
        const checkpoint = checkpoints[plan.from];
        if (!checkpoint) continue;
        second[id] = {};
        for (const goal of goals) {
            if (goal === 'rift' && id === 'informed') continue;
            if (goal === 'rift' && (id === 'guided' || id === 'guidedBoth')) continue;
            const sample = structuredClone(checkpoint);
            // Sensitivity only. This is the sole change to an isolated snapshot; it is never saved.
            if (plan.bonus)
                sample.health = Math.min(FOUR_SUIT_SCENARIO.maxHealth, sample.health + plan.bonus);
            if (plan.floor)
                sample.health = Math.min(
                    FOUR_SUIT_SCENARIO.maxHealth,
                    Math.max(plan.floor, sample.health)
                );
            const g = SurvivalGame.fromState(sample);
            assert.equal(g.health, sample.health);
            assert.equal(g.random.state, checkpoint.randomState);
            const originalDay = g.day;
            const previousClears = g.mapClears[g.scenario.id] ?? 0;
            const log = explore(g, goal, plan.style, plan.fires);
            log.assumedHealing = log.start - checkpoint.health;
            if (log.success) {
                checked(g.chooseMapExit('camp'));
                assert.equal(g.phase, 'shelter');
                assert.equal(
                    g.mapClears[g.scenario.id] ?? 0,
                    previousClears + Number(goal === 'boss')
                );
                log.bankedCards = g.settlement.returnedCards;
            }
            assert.equal(g.day, originalDay + 1);
            second[id][goal] = log;
        }
        assert.equal(first[plan.from].end, checkpoint.health, 'contaminated checkpoint');
    }
    return { seed, first, second };
}

function groupBy(values, key) {
    const out = {};
    for (const value of values) (out[key(value)] ??= []).push(value);
    return out;
}

function statsByEnemy(samples) {
    const events = samples.flatMap((f) => f.battles.map((b) => ({ ...b, seed: f.seed })));
    return Object.entries(groupBy(events, (b) => b.enemy))
        .map(([id, battles]) => {
            const worst = battles.slice().sort((a, b) => b.loss - a.loss)[0];
            const burst = battles.slice().sort((a, b) => b.peakTurn - a.peakTurn)[0];
            return {
                id,
                name: id
                    .split('+')
                    .map((x) => SUIT_ENEMIES[x].title)
                    .join('＋'),
                fights: battles.length,
                won: battles.filter((b) => b.survived).length,
                entry: stats(battles.map((b) => b.start)),
                loss: stats(battles.map((b) => b.loss)),
                turns: stats(battles.map((b) => b.turns)),
                worstSeed: worst.seed,
                turnPeak: burst.peakTurn,
                peakSeed: burst.seed,
                peakRound: burst.peakTurnIndex,
                largestIntent: Math.max(...battles.map((b) => b.peakIntent)),
            };
        })
        .sort((a, b) => b.loss.max - a.loss.max || b.loss.mean - a.loss.mean);
}
function aggregate(samples, count) {
    const won = samples.filter((r) => r.success);
    const bosses = samples.flatMap((r) => r.battles.filter((b) => b.tier === 'boss'));
    return {
        entered: samples.length,
        returned: won.length,
        rate: rate(won.length, samples.length),
        fromStart: rate(won.length, count),
        reachedBoss: bosses.length,
        onceReached: rate(bosses.filter((b) => b.survived).length, bosses.length),
        starting: stats(samples.map((s) => s.start)),
        entryBonus: stats(samples.map((s) => s.assumedHealing ?? 0)),
        bossEntry: stats(bosses.map((b) => b.start)),
        bossLoss: stats(bosses.map((b) => b.loss)),
        bossTurns: stats(bosses.map((b) => b.turns)),
        hpOnSuccess: stats(won.map((s) => s.end)),
        bankedOnSuccess: stats(won.map((s) => s.bankedCards ?? 0)),
        afterBoss: stats(won.map((s) => s.afterBoss).filter(Number.isFinite)),
        postBossHealing: stats(won.map((s) => s.postBossHealing)),
        postBossHealed: won.filter((s) => s.postBossHealing).length,
        postBossSteps: stats(won.map((s) => s.postBossSteps).filter(Boolean)),
        withinFourSteps: won.filter((s) => s.postBossHealing && s.postBossSteps <= 4).length,
        withinEightSteps: won.filter((s) => s.postBossHealing && s.postBossSteps <= 8).length,
        spent: stats(samples.map((s) => s.spent)),
        healing: stats(samples.map((s) => s.healing)),
        receivedHealing: samples.filter((s) => s.healing > 0).length,
        detoured: samples.filter((s) => s.detours > 0).length,
        steps: stats(samples.map((s) => s.steps)),
        battles: stats(samples.map((s) => s.battles.length)),
        killedBy: Object.fromEntries(
            Object.entries(
                groupBy(
                    samples.filter((s) => !s.success),
                    (s) => s.battles.at(-1).enemy
                )
            ).map(([k, v]) => [k, v.length])
        ),
        enemy: statsByEnemy(samples),
    };
}
function summarize(rows) {
    const first = {},
        second = {},
        paired = {};
    for (const id of Object.keys(firstPlans))
        first[id] = aggregate(
            rows.map((r) => r.first[id]),
            rows.length
        );
    for (const id of Object.keys(plans)) {
        second[id] = {};
        for (const goal of goals) {
            const trials = rows.map((r) => r.second[id]?.[goal]).filter(Boolean);
            if (goal === 'rift' && ['informed', 'guided', 'guidedBoth'].includes(id)) continue;
            second[id][goal] = aggregate(trials, rows.length);
        }
    }
    const comparisons = [
        ['careful', 'detour'],
        ['careful', 'informed'],
        ['informed', 'guided'],
        ['detour', 'guided'],
        ['guided', 'post'],
        ['detour', 'post'],
        ['guidedBoth', 'allFires'],
        ['both', 'allFires'],
        ['guided', 'postOnce'],
        ['detour', 'postOnce'],
        ['informed', 'postStraight'],
        ['careful', 'postStraight'],
        ['postOnce', 'post'],
    ];
    for (const [id, p] of Object.entries(plans))
        if (p.bonus || p.floor) comparisons.push(['detour', id], ['guided', id]);
    for (const [before, after] of comparisons) {
        for (const goal of goals) {
            if (
                (goal === 'boss' &&
                    ((['detour', 'both'].includes(before) && after !== 'guided') ||
                        (before === 'careful' && after === 'postStraight'))) ||
                !second[before][goal] ||
                !second[after][goal]
            )
                continue;
            const trials = rows.filter((r) => r.second[before] && r.second[after]);
            assert.equal(trials.length, second[after][goal].entered);
            assert.equal(trials.length, second[before][goal].entered);
            const improved = [],
                declined = [];
            for (const r of trials) {
                const a = r.second[before][goal],
                    b = r.second[after][goal];
                assert.equal(a.mapSeed, b.mapSeed);
                if (a.success !== b.success) (b.success ? improved : declined).push(r.seed);
            }
            paired[before + '->' + after + '/' + goal] = {
                entered: trials.length,
                improved,
                declined,
                change: rate(improved.length - declined.length, trials.length),
            };
        }
    }
    const healthBands = [];
    for (const [min, max] of [
        [1, 12],
        [13, 24],
        [25, 36],
        [37, 48],
        [49, FOUR_SUIT_SCENARIO.maxHealth],
    ]) {
        const samples = rows.filter(
            (r) => r.second.detour && r.first.careful.end >= min && r.first.careful.end <= max
        );
        healthBands.push({
            min,
            max,
            n: samples.length,
            rift: samples.filter((s) => s.second.detour.rift.success).length,
            boss: samples.filter((s) => s.second.guided.boss.success).length,
            bossReached: samples.filter((s) =>
                s.second.guided.boss.battles.some((b) => b.tier === 'boss')
            ).length,
        });
    }
    return { n: rows.length, first, second, paired, healthBands };
}
function inputDigest() {
    const inputs = [
        'tools/load-ts.cjs',
        'tools/balance/four-suit.cjs',
        'tools/balance/suit-depths.cjs',
        'assets/resources/data/cards.json',
        'assets/resources/data/enemies.json',
    ];
    const folder = 'assets/game/core';
    for (const file of fs.readdirSync(path.join(root, folder), { recursive: true }))
        if (/\.(ts|json)$/.test(file)) inputs.push(folder + '/' + file.replaceAll('\\', '/'));
    const digest = createHash('sha256');
    for (const file of inputs.sort())
        digest
            .update(file + '\n')
            .update(fs.readFileSync(path.join(root, file)))
            .update('\n');
    return digest.digest('hex');
}

function probe(count = 256) {
    if (!Number.isInteger(count) || count <= 0)
        throw new Error('Provide a positive number of seeds');
    const sourceDigest = inputDigest(),
        rows = [];
    for (let seed = 1; seed <= count; seed++) {
        try {
            rows.push(seedRun(seed));
        } catch (error) {
            throw new Error('Two-floor trial failed at seed ' + seed, { cause: error });
        }
    }
    const summary = summarize(rows);
    return {
        rows,
        report: {
            ...summary,
            seedRange: [1, count],
            tier: 'standard',
            mapGeneration: 'native',
            sourceDigest,
            unchangedSources: sourceDigest === inputDigest(),
            parameters: SUIT_BALANCE,
            roster: Object.fromEntries(
                Object.entries(SUIT_ENEMIES).map(([id, e]) => [
                    id,
                    { name: e.title, hp: e.hp, cycle: e.cycle },
                ])
            ),
            traits: SUIT_TRAITS,
            firstPlans,
            plans,
        },
    };
}

function writeup(report) {
    const { n, first, second, healthBands, paired } = report;
    const number = (v) => (v === undefined || v === null ? '—' : String(v));
    const ratio = (a, b) => (b ? a + '/' + b + '（' + rate(a, b) + '%）' : '—');
    const spread = (s) => (s ? [s.p10, s.median, s.p90].join(' / ') : '—');
    const table = (headers, rows) =>
        [
            '| ' + headers.join(' | ') + ' |',
            '| ' + headers.map(() => '---').join(' | ') + ' |',
            ...rows.map((row) => '| ' + row.map(number).join(' | ') + ' |'),
        ].join('\n');
    const order = ['rush', 'balanced', 'careful', 'guard', 'both', 'postOnce', 'post', 'allFires'];
    const firstLabels = [
        '进取直达',
        '均衡直达',
        '谨慎直达',
        '优先格挡直达',
        '战前绕路找营火',
        '谨慎直达后折返一处营火',
        '谨慎直达后尽用营火',
        '战前战后均绕路找营火',
    ];
    const outcomes = (ids) =>
        table(
            [
                '策略',
                '进入二层',
                '裂隙返营 / 入层',
                '抵达首领 / 入层',
                '首领通关 / 入层',
                '通关 / 开局',
                '首领前血量 P10 / 中位 / P90',
                '二层平均回血',
            ],
            ids.map((id) => {
                const b = second[id].boss,
                    rift =
                        second[id].rift ??
                        second[{ guided: 'detour', informed: 'careful', guidedBoth: 'both' }[id]]
                            ?.rift;
                return [
                    plans[id].name,
                    b?.entered ?? 0,
                    rift ? ratio(rift.returned, rift.entered) : '—',
                    b ? ratio(b.reachedBoss, b.entered) : '—',
                    b ? ratio(b.returned, b.entered) : '—',
                    ratio(b?.returned ?? 0, n),
                    spread(b?.bossEntry),
                    b?.healing?.mean,
                ];
            })
        );
    const bossTable = (set, who) =>
        set.enemy
            .filter((e) => e.id.startsWith('b'))
            .map((e) => [
                who,
                e.id + ' ' + e.name,
                ratio(e.won, e.fights),
                spread(e.entry),
                spread(e.loss),
                e.loss.max,
                e.worstSeed,
                e.turnPeak,
                e.peakSeed + ' / ' + e.peakRound,
                e.largestIntent,
            ]);
    const pressure = [
        '出发策略',
        '对手',
        '获胜 / 遭遇',
        '入战血量 P10 / 中位 / P90',
        '实损 P10 / 中位 / P90',
        '单战峰值',
        '对应种子',
        '单回合峰值',
        '种子 / 回合',
        '最高轮末意图',
    ];
    const comparisons = Object.entries(paired).map(([key, p]) => {
        const [path, goal] = key.split('/'),
            [from, to] = path.split('->');
        return [
            goal === 'rift' ? '裂隙' : '首领',
            plans[from].name,
            plans[to].name,
            p.entered,
            p.improved.length,
            p.declined.length,
            (p.change > 0 ? '+' : '') + p.change,
        ];
    });
    return (
        [
            '# 《The end》四面骰两层搜撤实测',
            '2026-12-20（北京时间） · 规则引擎模拟 · 供平衡评审。使用种子 1 至 ' +
                n +
                '，从标准档新局出发，初始 ' +
                SUIT_BALANCE.startingHealth +
                ' 血。每处营火可恢复 ' +
                SUIT_BALANCE.recovery +
                ' 血。结果仅描述这些脚本，不代表真人胜率。',
            '## 主要发现与建议',
            '谨慎直达组有 ' +
                first.careful.returned +
                ' 趟成功深入，入层血量中位数为 ' +
                number(first.careful.hpOnSuccess?.median) +
                '。其中 ' +
                first.postOnce.postBossHealed +
                ' 趟在击败首领后仍能沿无战斗路径使用一处营火，' +
                first.postOnce.withinFourSteps +
                ' 趟往返不超过 4 步，' +
                first.postOnce.withinEightSteps +
                ' 趟不超过 8 步。',
            '二层按相同策略绕路找营火并应对首领机制时，直接深入的首领通关率为 ' +
                number(second.guided.boss.rate) +
                '%，战后先找一处营火再深入为 ' +
                number(second.postOnce.boss.rate) +
                '%。优先在深入选项旁显示当前血量、附近未用营火和安全折返步数，再评估补血需求。额外恢复试验仅作为调参参照。',
            '## 首层能剩多少血',
            '本表的首领后血量和二层入场血量只统计成功深入者。折返步数仅统计战后实际绕路的路线，包含走回中心。首层没有击败首领的样本仍计入开局数。',
            table(
                [
                    '首层策略',
                    '实际深入 / 开局',
                    '首领前血量中位',
                    '首领后余血中位',
                    '入层血量 P10 / 中位 / P90',
                    '战后实际治疗人数',
                    '战后平均回血',
                    '折返步数中位',
                ],
                order.map((key, index) => {
                    const v = first[key];
                    return [
                        firstLabels[index],
                        ratio(v.returned, n),
                        v.bossEntry?.median,
                        v.afterBoss?.median,
                        spread(v.hpOnSuccess),
                        v.postBossHealed,
                        v.postBossHealing?.mean,
                        v.postBossSteps?.median,
                    ];
                })
            ),
            '## 第二层实际结果',
            '裂隙与首领是两个独立的目标分支，不能相加。只有实际完成返营命令才算成功，营火直接撤离不计入裂隙。二层平均回血只统计首领分支的真实营火效果。响应首领机制只改变首领战，因此同一走法的裂隙分支共用一次实测。',
            outcomes([
                'rush',
                'balanced',
                'guard',
                'careful',
                'neverHeal',
                'detour',
                'both',
                'informed',
                'guided',
                'guidedBoth',
                'postStraight',
                'postOnce',
                'post',
                'allFires',
            ]),
            '## 低血入层的危险',
            '同一组谨慎直达首层的通关档，二层绕可见安全营火，首领战按其机制选择出牌。按入层血量分组，高血组可能较小。',
            table(
                ['入层血量', '人数', '裂隙返营', '抵达首领', '击败首领并返营'],
                healthBands.map((v) => [
                    v.min + '–' + v.max,
                    v.n,
                    ratio(v.rift, v.n),
                    ratio(v.bossReached, v.n),
                    ratio(v.boss, v.n),
                ])
            ),
            '## 峰值战损',
            '单回合实损包含首牌后的插拳、地刺等提前触发伤害。轮末意图只计行动前的敌方攻击。死亡时实损以剩余生命为上限，低血开战者的实损不能直接用作敌人满血压力。峰值种子可按相应策略复现。',
            table(pressure, [
                ...bossTable(first.careful, '首层谨慎直达'),
                ...bossTable(second.detour.boss, '二层绕火'),
                ...bossTable(second.guided.boss, '二层绕路并应对机制'),
                ...bossTable(second.postOnce.boss, '战后折返一处营火，二层绕路并避险'),
            ]),
            '下列非首领战按实损峰值排序，取二层绕火并应对机制的首领分支前八名。',
            table(
                [
                    '对手',
                    '获胜 / 遭遇',
                    '实损 P10 / 中位 / P90',
                    '单战峰值',
                    '对应种子',
                    '单回合峰值',
                    '种子 / 回合',
                ],
                second.guided.boss.enemy
                    .filter((v) => !v.id.startsWith('b'))
                    .slice(0, 8)
                    .map((e) => [
                        e.id + ' ' + e.name,
                        ratio(e.won, e.fights),
                        spread(e.loss),
                        e.loss.max,
                        e.worstSeed,
                        e.turnPeak,
                        e.peakSeed + ' / ' + e.peakRound,
                    ])
            ),
            '## 假设性恢复试验',
            '以下仍从同一批首层谨慎直达的通关档出发。除首行外，入层时只改变复制档的生命值，随后再次执行正式读档校验，未改生产数据、随机数状态、卡组或地图。所有路线在二层寻找可见安全营火并按首领机制出牌。',
            table(
                [
                    '入层假设',
                    '实际平均补血',
                    '入层血量中位',
                    '裂隙返营',
                    '抵达首领',
                    '首领返营',
                    '首领分支因入层补血获救 / 反降',
                ],
                ['guided', 'min12', 'min16', 'min22', 'halfFire', 'oneFire', 'full'].map((id) => {
                    const v = second[id].boss,
                        r = second[id].rift ?? second.detour.rift,
                        pair = paired['guided->' + id + '/boss'];
                    return [
                        id === 'guided' ? '当前规则' : plans[id].name,
                        v.entryBonus?.mean,
                        v.starting?.median,
                        ratio(r.returned, r.entered),
                        ratio(v.reachedBoss, v.entered),
                        ratio(v.returned, v.entered),
                        pair ? pair.improved.length + ' / ' + pair.declined.length : '—',
                    ];
                })
            ),
            '## 同种子前后变化',
            '转胜、转败只在同批样本中比较。战后折返组额外断言首层每一场战斗完全相同，折返没有增加战斗。主动探索营火可能带来新物资、卡牌及随机数消耗，这部分收益已经包含在路线结果里。',
            table(
                ['二层目标', '原方案', '新方案', '配对数', '转胜', '转败', '变化百分点'],
                comparisons
            ),
            '## 复现与范围',
            '- 运行 `node tools/balance/suit-depths.cjs ' +
                n +
                '`。只通过真实游戏命令战斗、选牌、休整、开门、深入和结算。首层起点不携带永久技能或额外遗物。每次深入校验继续出发的生命、牌组和第二层战斗计数。',
            '- 进取、均衡、谨慎、优先格挡使用 `tools/balance/four-suit.cjs` 的出牌与奖励策略。应对二层首领机制时，只对可见手牌做最多四张牌的短程估算，考虑白骨弈者封格和井底双声的回声，执行第一张后重新规划。这个估算不会展开未来抽牌、连招和随机结果。',
            '- 直达采用最短首领路径，路上仍可用营火。脚本知道完整地图连通关系和裂隙位置，只有真正开雾后才读取普通房间类型。相邻石门均先开启。裂隙路线按已知普通战 2、精英 5、迷雾 1.5 和每步 0.01 的代价动态选路。这比完全靠画面认路更有利。',
            '- 缺血至少 12 时治疗，否则优先升级能打伤害的牌。只升级组不治疗。绕路仅限已揭晓、路径没有未清战斗的营火。战后折返从击败首领的位置出发，再回中心，不额外打怪。',
            '- [汇总数据](suit-depths.json) 含参数、每种怪物、配对差异及种子。[逐种子记录](suit-depths-runs.jsonl.gz) 按种子逐行压缩，记录每次掉血、治疗、选牌、峰值回合和返营结果。检查范围含规则源码、内容表和测试脚本，运行期间' +
                (report.unchangedSources ? '未发现变化。' : '检测到变更，需按新版本重测。'),
            '输入摘要 `' + report.sourceDigest + '`。',
        ].join('\n\n') + '\n'
    );
}

function save(report, rows) {
    fs.mkdirSync(reportDir, { recursive: true });
    const out = (suffix, data) =>
        fs.writeFileSync(path.join(reportDir, 'suit-depths' + suffix), data);
    out('.json', JSON.stringify(report, null, 2) + '\n');
    out('-runs.jsonl.gz', gzipSync(rows.map((row) => JSON.stringify(row) + '\n').join('')));
    out('.md', writeup(report));
}

module.exports = { seedRun, summarize, probe };
if (require.main === module) {
    const { rows, report } = probe(Number(process.argv[2] || 256));
    save(report, rows);
    console.log(
        JSON.stringify(
            {
                seeds: report.n,
                sourceDigest: report.sourceDigest,
                unchangedSources: report.unchangedSources,
                second: Object.fromEntries(
                    Object.entries(report.second).map(([key, out]) => [
                        key,
                        {
                            entered: out.boss?.entered,
                            rift: out.rift?.returned,
                            boss: out.boss?.returned,
                        },
                    ])
                ),
            },
            null,
            2
        )
    );
}
