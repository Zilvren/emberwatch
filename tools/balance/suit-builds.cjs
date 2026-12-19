'use strict';

// Run from the checkout with node tools/balance/suit-builds.cjs 64 [--live | --baseline | --pairs | --guard | --upgrade | --dye].
// This is an encounter probe, not a simulated campaign or human win probability.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { createLoader } = require('../load-ts.cjs');
const root = path.resolve(__dirname, '../../assets/game/core');
const tableFile = path.join(root, 'content/four-suit-cards.json');
const source = fs.readFileSync(tableFile, 'utf8');

// One isolated module graph per tuning trial. All numeric changes are made to a fresh parse;
// both the public preview and actual command resolution see the same private values.
function isolatedRules(changes = {}) {
    const table = JSON.parse(source);
    for (const [key, values] of Object.entries(changes)) {
        const [code, field = 'damage'] = key.split('.');
        table.find((row) => row.code === code)[field] = [...values];
    }
    const load = createLoader(new Map([[tableFile, table]]));
    const core = (name) => load(path.join(root, name + '.ts'));
    core('content/ContentRegistry').installGameContent(
        require('../../assets/resources/data/cards.json'),
        require('../../assets/resources/data/enemies.json')
    );
    return {
        ...core('SurvivalGame'),
        ...core('content/GameScenario'),
        ...core('content/SuitCards'),
        ...core('content/SuitEnemies'),
        ...core('systems/SuitBattleFlow'),
        ...core('Random'),
        ...core('queries/BattleQueries'),
        ...core('queries/EncounterPlan'),
        ...core('queries/EncounterQueries'),
    };
}
const original = isolatedRules();
let rules = original;
const suitCard = (id) => rules.suitCard(id);
const {
    SUIT_POOL,
    SUITS,
    SUIT_ENEMIES,
    battleEnemies,
    intentDamage,
    guardLoss,
    encounterAttack,
    encounterCardHint,
} = original;

// 4 white + 2 blue, all ordinary versions. The four main builds each add 2 attacks,
// 3 skills and 1 power. Replacements below deliberately change one slot at a time.
const builds = {
    starter: [],
    dye: ['04', '21', '40', '56', '12', '66'],
    rotation: ['05', '22', '37', '38', '43', '49'],
    pairs: ['01', '20', '23', '59', '10', '14'],
    mixed: ['04', '21', '37', '56', '43', '49'],
};
const swaps = {
    dye50: ['04', '21', '40', '56', '12', '50'],
    rotation42: ['05', '22', '37', '38', '42', '49'],
    pairs03: ['01', '20', '23', '03', '10', '14'],
    dyeEngines: ['04', '21', '40', '56', '50', '66'],
    rotationEngines: ['05', '22', '37', '38', '30', '49'],
    pairEngines: ['01', '20', '23', '59', '27', '14'],
    pairs27: ['01', '20', '23', '59', '10', '27'],
};
const encounters = [
    's03',
    's14',
    's04+s05',
    'e01',
    'e03',
    'e15',
    'b01',
    'b05',
    'b07',
    'b10',
    'b12',
];
const pilots = {
    sequence: { protect: 1.35, follow: 0.87 },
    immediate: { protect: 1.35, follow: 0 },
    race: { protect: 0.52, follow: 0.87 },
    invest: { protect: 1.35, follow: 0.87, earlyPower: true },
    position: { protect: 1.35, follow: 0.87, planPosition: true },
};
const kind = (code) => 'suit_' + code;
const def = (card) => suitCard(card.kind);
const codeOf = (card) => def(card).code;
const isActive = (b, card) => (b.suit.turn.dye[card.id] ?? def(card).suit) === b.suit.face;
const checked = (action) => {
    if (!action.ok) throw new Error(action.message);
};
const round = (n) => Number(n.toFixed(2));
const avg = (values) => round(values.reduce((sum, value) => sum + value, 0) / values.length);
const pct = (values, test) => round((values.filter(test).length * 100) / values.length);

function validateDeck(codes, main) {
    if (!codes.length) return;
    const rows = codes.map((code) => suitCard(kind(code)));
    assert(rows.every((d) => SUIT_POOL.includes(d.id) && !d.upgraded));
    assert.deepEqual(rows.map((d) => d.rarity).sort(), [
        'common',
        'common',
        'common',
        'common',
        'rare',
        'rare',
    ]);
    if (main)
        assert.deepEqual(rows.map((d) => d.type).sort(), [
            'attack',
            'attack',
            'power',
            'skill',
            'skill',
            'skill',
        ]);
}

function best(items, score) {
    let result,
        value = -Infinity;
    for (const item of items) {
        const n = score(item);
        if (n > value) {
            result = item;
            value = n;
        }
    }
    return result;
}

// Decisions only see the current hand, lamps, actual preview, public intents and monster marks.
// The options are supplied by the real suspended card. Never query the next card or actual RNG.
function choose(b) {
    const t = b.suit.turn,
        hand = b.hand;
    const cardScore = (card, dye) => {
        const d = def(card),
            code = d.code;
        if (dye && isActive(b, card)) return -4;
        const canUse = d.cost <= b.stamina;
        const priority = { B3: 10, 21: 7, 12: 6, '04': 5, 56: 5, '05': 4, 22: 4 }[code] ?? 1;
        return (canUse ? 3 : 0) + priority + (d.type === 'attack' ? 0.6 : 0);
    };
    return best(b.suit.choice.options, (option) => {
        if (option.id === 'skip' || option.id === 'cancel') return -100;
        if (SUITS.includes(option.id)) {
            return hand.reduce((n, card) => {
                if ((t.dye[card.id] ?? def(card).suit) !== option.id) return n;
                const code = codeOf(card);
                const extra =
                    { B3: 7, '05': 7, 22: 6, 56: 5, 38: 4, 42: 4, 43: 3, 37: 3 }[code] ?? 1;
                return n + extra * (def(card).cost <= b.stamina ? 1 : 0.1);
            }, 0);
        }
        const selected = hand.find((card) => card.id === option.id);
        if (!selected) return 0;
        return cardScore(selected, b.suit.stack.at(-1)?.step === 'dye');
    }).id;
}

function exposure(b) {
    const hits = battleEnemies(b).filter((e) => e.hp > 0);
    return Math.max(
        0,
        hits.reduce((n, e) => n + intentDamage(e) + guardLoss(e.encounter), 0) - b.block
    );
}

function publicFork(b, health, sample) {
    // In the one-card trial all future draws remain unknown and are omitted. Never pass the
    // real deck, discard, attack history or RNG state into a trial. None of the tested cards
    // replay attacks. Each forward roll here is sampled from an unrelated deterministic RNG.
    const copy = {
        ...b,
        draw: [],
        discard: [],
        hand: b.hand.slice(),
        encounter: { ...b.encounter },
        companions: b.companions?.map((e) => ({ ...e, encounter: { ...e.encounter } })),
        suit: {
            ...b.suit,
            powers: b.suit.powers.slice(),
            history: [],
            stack: [],
            lit: b.suit.lit.slice(),
            turn: {
                ...b.suit.turn,
                colors: b.suit.turn.colors.slice(),
                dye: { ...b.suit.turn.dye },
                discounts: { ...b.suit.turn.discounts },
            },
        },
    };
    const state = { health };
    let id = 0;
    const flow = new rules.SuitBattleFlow(
        state,
        copy,
        new rules.Random(sample),
        () => 'probe-' + ++id
    );
    return { state, copy, flow };
}

// The plan starts with the real displayed numbers. When comparing the second action we only
// score cards already visible, including a deliberately created temporary copy. No speculative
// draw ever becomes a playable card inside this evaluation.
function followUp(b, cards, weight, planPosition) {
    const living = battleEnemies(b)
        .map((e, index) => ({ e, index }))
        .filter((x) => x.e.hp > 0);
    const partnerDamage = b.suit.powers.map(suitCard).find((d) => d.code === '14')?.damage ?? 0;
    const danger = exposure(b);
    let best = 0;
    for (const card of b.hand) {
        if (cards.blocked(card)) continue;
        const d = def(card);
        const partner = b.hand.some((other) => other.id !== card.id && codeOf(other) === d.code);
        const bonus = partner ? partnerDamage : 0;
        let damage = 0,
            block = 0;
        for (const { e, index } of living) {
            const p = cards.preview(card, index);
            const hit = Math.min(p.totalDamage, e.hp + (e.armor ?? 0));
            damage = p.all ? damage + hit : Math.max(damage, hit);
            block = Math.max(block, p.block);
        }
        const lethal =
            living.length === 1 && damage + bonus >= living[0].e.hp + (living[0].e.armor ?? 0);
        let prevented = Math.min(danger, block);
        if (planPosition && b.encounter.kind === 'b12') {
            // The occupied squares and left/right rule are public. A dangerous middle step can
            // be a good move if the next visible card gets us off the sealed square before turn end.
            const next = { ...b, encounter: { ...b.encounter } };
            next.encounter.position = Math.max(
                1,
                Math.min(5, b.encounter.position + (d.type === 'attack' ? -1 : 1))
            );
            Object.assign(next, encounterAttack(next));
            prevented = danger - Math.max(0, exposure(next) - block);
        }
        const value = damage + bonus + prevented * weight + (lethal ? 40 : 0);
        best = Math.max(best, value);
    }
    return best;
}

function evaluate(b, health, card, target, pilot, sample) {
    const { copy, flow, state } = publicFork(b, health, sample);
    const initial = battleEnemies(b),
        d = def(card);
    const before = exposure(b);
    checked(flow.play(card.id, target));
    while (copy.suit.choice) checked(flow.answer(choose(copy)));
    if (state.health <= 0) return -10000;
    const enemies = battleEnemies(copy);
    const damage = enemies.reduce((sum, e, i) => sum + initial[i].hp - e.hp, 0);
    const armor = enemies.reduce((sum, e, i) => sum + (initial[i].armor || 0) - (e.armor || 0), 0);
    const loss = health - state.health;
    const cost = flow.events.find((e) => e.type === 'card-play-start').cost;
    if (flow.over) return 1000 - loss - cost * 0.1;
    const left = enemies.reduce((sum, e) => sum + e.hp, 0);
    const safe = before - exposure(copy) - loss;
    const protection = health <= before + 6 ? Math.max(2.5, pilot.protect) : pilot.protect;
    const pay = damage + armor * 0.55 + safe * protection;
    const killed = enemies.filter((e, i) => !e.hp && initial[i].hp).length;
    const draw = flow.events.reduce(
        (sum, e) => sum + (e.type === 'draw-cards' ? e.requested : 0),
        0
    );
    const extraEnergy = copy.stamina - b.stamina + cost;
    const power =
        d.type === 'power'
            ? Math.min(1, left / 46) *
              (pilot.earlyPower ? 22 : { 14: 10, 27: 8, 30: 8, 49: 11, 66: 6, 50: 11 }[d.code] || 5)
            : 0;
    const setup =
        extraEnergy * 3.6 +
        Math.min(3, draw) * (copy.stamina > 0 ? 1.6 : 0.15) +
        Math.max(0, copy.suit.turn.credit - b.suit.turn.credit) * 1.6 +
        Number(copy.suit.turn.turned && !b.suit.turn.turned) * 0.55 +
        power;
    const future = pilot.follow ? followUp(copy, flow.cards, protection, pilot.planPosition) : 0;
    const hint = encounterCardHint(b, card);
    const risk = /地刺|绊手|撞闩/.test(hint) ? 0.3 : 0;
    return (
        (pay + setup + killed * 2) / Math.max(0.72, 1 + (cost - 1) * 0.38) +
        pilot.follow * future -
        risk
    );
}

function decide(g, pilot) {
    const b = g.battle,
        slots = battleEnemies(b)
            .map((e, i) => (e.hp ? i : -1))
            .filter((i) => i >= 0);
    let bestScore = 0.1,
        result;
    for (const card of b.hand) {
        if (g.cardBlocked(card)) continue;
        const targets = g.suitPreview(card).target ? slots : [undefined];
        for (const target of targets) {
            // Cards whose next face is unknown use two independent visible-state estimates.
            const samples = ['38', '42', '43'].includes(codeOf(card)) ? [73123, 916737] : [73123];
            const score =
                samples.reduce(
                    (sum, sample) =>
                        sum + evaluate(b, g.health, card, target, pilot, sample + b.turn * 101),
                    0
                ) / samples.length;
            if (score > bestScore) {
                result = { card, target };
                bestScore = score;
            }
        }
    }
    return result;
}

function fight(seed, encounter, codes, pilot) {
    const g = new rules.SurvivalGame(seed, rules.FOUR_SUIT_SCENARIO);
    checked(g.start('standard'));
    assert.equal(g.usableCards.length, 12);
    codes.forEach((code, i) =>
        g.cards.push({
            id: 'probe-card-' + i,
            kind: kind(code),
            zone: 'base',
            selected: true,
            found: true,
        })
    );
    checked(g.startPreviewEncounter(...encounter.split('+')));
    const start = g.health;
    let turn = 1,
        actions = 0,
        attacks = 0,
        cards = 0,
        firstPower = 0,
        firstPayoff = 0;
    const triggers = {
        dye: 0,
        dyedPayoff: 0,
        rotation: 0,
        rebate: 0,
        pairs: 0,
        pairChase: 0,
        activeRound: 0,
        dyeChase: 0,
        pairGuard: 0,
        spinGuard: 0,
    };
    const played = {};
    const mark = () => {
        if (!firstPayoff) firstPayoff = turn;
    };
    while (g.phase === 'battle') {
        const b = g.battle,
            s = b.suit;
        turn = b.turn;
        if (++actions > 600) throw new Error('Unresolved probe ' + seed + ' ' + encounter);
        const move = decide(g, pilot);
        if (!move) {
            checked(g.endTurn());
            continue;
        }
        const { card, target } = move;
        const p = g.suitPreview(card, target),
            d = def(card),
            code = d.code;
        const rounds = s.rounds;
        const dyedPayoff =
            (code === '21' && p.dyed) ||
            (code === '12' && s.turn.dyed > 0) ||
            (code === '04' &&
                b.hand.some((other) => other.id !== card.id && s.turn.dye[other.id] === s.face));
        const different =
            ['05', '22'].includes(code) && p.onSuit && s.turn.colors.some((c) => c !== p.suit);
        const partner = b.hand.some((other) => other.id !== card.id && codeOf(other) === d.code);
        const chase = partner && s.powers.some((id) => suitCard(id).code === '14');
        const discount = p.onSuit && p.cost < d.cost && s.turn.credit;
        const observe = () => {
            for (const e of g.lastCombatEvents) {
                if (e.type === 'damage-enemy' && e.sourceCardKind === kind('50'))
                    triggers.dyeChase++;
                if (e.type === 'gain-block' && e.source === kind('27')) triggers.pairGuard++;
                if (e.type === 'gain-block' && e.source === kind('30')) triggers.spinGuard++;
            }
        };
        checked(g.play(card.id, target));
        observe();
        while (g.phase === 'battle' && b.suit.choice) {
            checked(g.resolveCombatChoice(choose(b)));
            observe();
        }
        cards++;
        if (d.type === 'attack') attacks++;
        if (d.type === 'power' && !firstPower) firstPower = turn;
        played[code] = (played[code] || 0) + 1;
        triggers.dye += Number(p.onSuit && p.dyed);
        triggers.dyedPayoff += Number(dyedPayoff);
        triggers.rotation += Number(different);
        triggers.rebate += Number(!!discount);
        triggers.pairs += Number(code === '10' && p.pairs > 0);
        triggers.pairChase += Number(chase);
        triggers.activeRound += s.rounds - rounds;
        if (
            dyedPayoff ||
            different ||
            chase ||
            discount ||
            (code === '10' && p.pairs > 0) ||
            (!codes.length && code === 'B3' && p.onSuit)
        )
            mark();
    }
    const won = g.phase !== 'failure';
    return {
        seed,
        turn,
        won,
        loss: start - g.health,
        cards,
        attacks,
        firstPower,
        firstPayoff,
        triggers,
        played,
    };
}

function distribution(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const p = (q) => sorted[Math.floor((sorted.length - 1) * q)];
    return { mean: avg(sorted), p10: p(0.1), median: p(0.5), p90: p(0.9) };
}

function summarize(rows) {
    const summary = {
        count: rows.length,
        survivedPct: pct(rows, (r) => r.won),
        turns: distribution(rows.map((r) => r.turn)),
        loss: distribution(rows.map((r) => r.loss)),
        cards: avg(rows.map((r) => r.cards)),
        attacks: avg(rows.map((r) => r.attacks)),
        powerBy3Pct: pct(rows, (r) => r.firstPower && r.firstPower <= 3),
        payoffBy3Pct: pct(rows, (r) => r.firstPayoff && r.firstPayoff <= 3),
        payoffEverPct: pct(rows, (r) => r.firstPayoff > 0),
        triggers: {},
    };
    for (const name of Object.keys(rows[0].triggers))
        summary.triggers[name] = avg(rows.map((r) => r.triggers[name]));
    return summary;
}

function run(
    count,
    { modes = Object.keys(pilots), fights = encounters, substitutions = true } = {}
) {
    const seeds = Array.from({ length: count }, (_, i) => Math.imul(i + 1, 0x9e3779b9) >>> 0);
    const decks = { ...builds, ...(substitutions ? swaps : {}) };
    for (const [name, codes] of Object.entries(decks)) validateDeck(codes, name in builds);
    const result = {
        count,
        seeds,
        decks,
        pilots,
        opponents: {},
        summaries: {},
        records: {},
        printedCards: Object.fromEntries(
            [...new Set(Object.values(decks).flat())].map((code) => [
                code,
                {
                    name: suitCard(kind(code)).name,
                    cost: suitCard(kind(code)).cost,
                    text: suitCard(kind(code)).text,
                },
            ])
        ),
        notes: [
            'New standard full-health run for every encounter, no upgrades, relics, camp skills or carryover. Same seeds for every deck.',
            'Each main +6 has 4 common and 2 rare, with 2 attacks, 3 skills and 1 power. Swaps are single-slot tests.',
            'Sequence estimates the next visible action, immediate uses only the current action. Race lowers defense weight. Trials cannot draw or access the live RNG.',
            'Invest raises the valuation of all early powers equally. Position only changes B12 by projecting one additional visible step. These are sensitivity checks.',
            'First payoff: dyed 21, 12 after a dyed-on-suit play, or 04 with a dyed match; enhanced 05/22 or spent 49 credit; 10 with pair or 14 chase; starter on-suit B3.',
            'Loss capped at initial health on death. Early wins shorten trigger windows. Results describe these policies and lists, not acquisition odds or human win rates.',
        ],
    };
    for (const name of fights)
        result.opponents[name] = name.split('+').map((id) => ({ id, ...SUIT_ENEMIES[id] }));
    for (const mode of modes) {
        const data = (result.records[mode] = {}),
            summary = (result.summaries[mode] = {});
        const active = mode === 'sequence' || mode === 'invest' ? decks : builds;
        const selected =
            mode === 'position'
                ? fights.filter((e) => e === 'b12')
                : mode === 'invest'
                  ? fights.filter((e) => e.startsWith('b'))
                  : fights;
        for (const encounter of selected) {
            const table = (data[encounter] = {});
            summary[encounter] = {};
            for (const [key, codes] of Object.entries(active)) {
                const rows = (table[key] = seeds.map((seed) =>
                    fight(seed, encounter, codes, pilots[mode])
                ));
                const stats = (summary[encounter][key] = summarize(rows));
                stats.pairedLossVsStarter = distribution(
                    rows.map((row, i) => row.loss - table.starter[i].loss)
                );
            }
        }
        for (const [label, prefix] of [
            ['normal', 's'],
            ['elite', 'e'],
            ['boss', 'b'],
        ]) {
            const list = selected.filter((e) => e.startsWith(prefix));
            if (!list.length) continue;
            const totals = (summary[label] = {});
            for (const key of Object.keys(active))
                totals[key] = summarize(list.flatMap((e) => data[e][key]));
        }
    }
    return result;
}

function print(result) {
    for (const [mode, tables] of Object.entries(result.summaries)) {
        console.log(mode + ' / loss means');
        console.table(
            Object.entries(tables).map(([name, stats]) => ({
                encounter: name,
                ...Object.fromEntries(Object.keys(stats).map((k) => [k, stats[k].loss.mean])),
            }))
        );
        if (!tables.boss) continue;
        console.log(mode + ' / boss');
        console.table(
            Object.entries(tables.boss).map(([deck, stats]) => ({
                deck,
                survived: stats.survivedPct,
                turns: stats.turns.mean,
                loss: stats.loss.mean,
                p90: stats.loss.p90,
                played: stats.cards,
                powerBy3: stats.powerBy3Pct,
                payoffBy3: stats.payoffBy3Pct,
                payoffEver: stats.payoffEverPct,
                ...stats.triggers,
            }))
        );
    }
}

function measureList(seeds, fights, cards, pilot) {
    const opponents = {},
        stats = {};
    for (const enemy of fights) {
        const rows = (opponents[enemy] = seeds.map((seed) => fight(seed, enemy, cards, pilot)));
        stats[enemy] = summarize(rows);
    }
    for (const [name, prefix] of [
        ['normal', 's'],
        ['elite', 'e'],
        ['boss', 'b'],
    ]) {
        const tier = fights.filter((id) => id.startsWith(prefix));
        if (tier.length) stats[name] = summarize(tier.flatMap((id) => opponents[id]));
    }
    return { opponents, stats };
}

const tuning = [
    [6, 4],
    [6, 3],
    [6, 2],
    [5, 4],
    [5, 3],
    [5, 2],
    [4, 3],
    [4, 2],
    [5, 1],
];
const controls = {
    starter: [],
    dye2: ['04', '66'],
    dye3: ['04', '56', '66'],
    dye6: builds.dye,
    dye2attack: ['04', '12'],
    dye3attack: ['04', '56', '12'],
    dyeEngines: swaps.dyeEngines,
    rotation2: ['37', '49'],
    rotation3: ['05', '37', '49'],
    rotation6: builds.rotation,
    rotation2attack: ['37', '42'],
    rotation3attack: ['05', '37', '42'],
    rotation42: swaps.rotation42,
};

/** Re-use a partial run only when none of the cards in that run changed. */
function sensitivity(count, fights = ['s04+s05', 'e01', 'e03', 'b01', 'b05', 'b07', 'b10', 'b12']) {
    const seeds = Array.from({ length: count }, (_, i) => Math.imul(i + 1, 0x9e3779b9) >>> 0);
    const report = {
        count,
        seeds,
        fights,
        tuning,
        pilots,
        records: {},
        summaries: {},
        notes: [
            'Each pair in tuning is [10 per hit, 14 per chase]. Ordinary cards only. No gold cards or permanent changes.',
            'Pairs2/3 have 01 and optional 20, plus exactly one of 10 or 14. Pairs6 has the full 4-common/2-rare list.',
            'Sequence uses the same one-step public information planner for every seed, encounter and list.',
            'Race and immediate are independent sensitivity controls on the full builds against bosses.',
        ],
    };
    function measure(label, codes, mode = 'sequence') {
        const key = mode + '/' + label;
        if (report.records[key]) return;
        const selected = mode === 'sequence' ? fights : fights.filter((id) => id.startsWith('b'));
        const { opponents, stats } = measureList(seeds, selected, codes, pilots[mode]);
        report.records[key] = { codes, opponents };
        report.summaries[key] = stats;
    }
    // Keep the original defense cards constant even if the live catalog is retuned afterwards.
    const pairRules = (damage, chase) =>
        isolatedRules({
            10: [damage, damage + 2],
            14: [chase, chase + 1],
            '23.boost': [3, 4],
            '27.block': [3, 4],
        });
    try {
        for (const [damage, chase] of tuning) {
            const label = 'pairs6-' + damage + '-' + chase;
            rules = pairRules(damage, chase);
            assert.equal(suitCard(kind('10')).damage, damage);
            assert.equal(suitCard(kind('14')).damage, chase);
            measure(label, builds.pairs);
            const stats = report.summaries['sequence/' + label].boss;
            if (stats)
                console.log(
                    label,
                    'boss loss',
                    stats.loss.mean,
                    'turns',
                    stats.turns.mean,
                    'survive',
                    stats.survivedPct,
                    'payoff by 3',
                    stats.payoffBy3Pct
                );
        }
        for (const [damage, chase] of tuning) {
            const label = 'pairs6-' + damage + '-' + chase;
            rules = pairRules(damage, chase);
            measure('pairs2-10-' + damage, ['01', '10']);
            measure('pairs3-10-' + damage, ['01', '20', '10']);
            measure('pairs2-14-' + chase, ['01', '14']);
            measure('pairs3-14-' + chase, ['01', '20', '14']);
            measure('pairEngines-14-' + chase, swaps.pairEngines);
            measure(label, builds.pairs, 'immediate');
            measure(label, builds.pairs, 'race');
        }
        rules = original;
        for (const [label, codes] of Object.entries(controls)) measure(label, codes);
        for (const label of ['starter', 'dye6', 'rotation6', 'rotation42']) {
            measure(label, controls[label], 'immediate');
            measure(label, controls[label], 'race');
        }
    } finally {
        rules = original;
    }
    for (const [name, overview] of Object.entries(report.summaries)) {
        const [mode] = name.split('/');
        for (const enemy of fights) {
            if (!overview[enemy]) continue;
            const rows = report.records[name].opponents[enemy];
            const base = report.records[mode + '/starter'].opponents[enemy];
            overview[enemy].pairedLossVsStarter = distribution(
                rows.map((row, index) => row.loss - base[index].loss)
            );
        }
    }
    return report;
}

function guardSensitivity(
    count,
    fights = ['s04+s05', 'e01', 'e03', 'b01', 'b05', 'b07', 'b10', 'b12']
) {
    const seeds = Array.from({ length: count }, (_, i) => Math.imul(i + 1, 0x9e3779b9) >>> 0);
    const result = {
        count,
        seeds,
        fights,
        pilots,
        records: {},
        summaries: {},
        notes: [
            'Sequence only. Ordinary cards. Labels after the slash list per-hit 10, per-chase 14, per-guard 27, per-pair 23.',
            'Unchanged entries use published card values. Each combination has its own in-memory rule module graph.',
            'pairs = 01 20 23 59 10 14, pairs27 replaces 14 with 27, pairEngines replaces 10 with 27.',
        ],
    };
    const measured = new Set();
    function measure(label, cards, overrides) {
        const changes = Object.entries(overrides).filter(([field]) =>
            cards.includes(field.split('.')[0])
        );
        const key =
            label + '/' + changes.map(([field, [n]]) => field.split('.')[0] + '=' + n).join(',');
        if (measured.has(key)) return;
        measured.add(key);
        const { opponents, stats } = measureList(seeds, fights, cards, pilots.sequence);
        result.records[key] = { cards, changes: Object.fromEntries(changes), opponents };
        result.summaries[key] = stats;
        if (stats.boss)
            console.log(key, 'boss', stats.boss.loss.mean, 'turns', stats.boss.turns.mean);
    }
    try {
        for (const [hit, chase, block, reward] of [
            [5, 2, 2, 3],
            [5, 2, 1, 3],
            [5, 2, 2, 2],
            [5, 2, 1, 2],
            [4, 2, 2, 2],
            [4, 2, 1, 2],
        ]) {
            const overrides = {
                10: [hit, hit + 2],
                14: [chase, chase + 1],
                '27.block': [block, block + 1],
                '23.boost': [reward, reward + 1],
            };
            rules = isolatedRules(overrides);
            assert.equal(suitCard(kind('27')).block, block);
            assert.equal(suitCard(kind('23')).boost, reward);
            measure('pairs', builds.pairs, overrides);
            measure('pairs27', swaps.pairs27, overrides);
            measure('pairEngines', swaps.pairEngines, overrides);
            measure('guard3', ['01', '20', '27'], overrides);
            measure('white3', ['01', '20', '23'], overrides);
        }
        rules = original;
        measure('dyeWhite3', ['04', '21', '56'], {});
        measure('rotationWhite3', ['05', '22', '37'], {});
    } finally {
        rules = original;
    }
    return result;
}

function dyeSensitivity(count, fights = ['b01', 'b05', 'b07', 'b10', 'b12']) {
    const seeds = Array.from({ length: count }, (_, i) => Math.imul(i + 1, 0x9e3779b9) >>> 0);
    const decks = {
        dye31: ['04', '21', '40', '56', '12', '31'],
        dyeGuard: ['04', '21', '40', '56', '31', '66'],
        dyeDouble: ['04', '04', '40', '56', '12', '66'],
        dyeLean: ['04', '04', '40', '56', '31', '66'],
        dyeMixed: ['04', '21', '37', '56', '31', '66'],
    };
    const result = {
        count,
        seeds,
        fights,
        pilots,
        decks,
        records: {},
        summaries: {},
        notes: [
            'Sequence pilot. Four common and two rare. No gold cards, upgrades or camp bonuses.',
        ],
    };
    for (const [key, codes] of Object.entries(decks)) {
        validateDeck(codes, false);
        const { opponents, stats } = measureList(seeds, fights, codes, pilots.sequence);
        result.records[key] = { codes, opponents };
        result.summaries[key] = stats;
    }
    return result;
}

function upgradeSensitivity(count, fights = ['b01', 'b05', 'b07', 'b10', 'b12']) {
    const seeds = Array.from({ length: count }, (_, i) => Math.imul(i + 1, 0x9e3779b9) >>> 0);
    const changes = { 10: [4, 5], 14: [2, 3], '23.boost': [2, 3], '27.block': [1, 2] };
    const result = {
        count,
        seeds,
        fights,
        pilots,
        changes,
        records: {},
        summaries: {},
        notes: [
            'A single upgrade per deck. Printed candidate values are isolated in memory. No gold cards.',
        ],
    };
    function measure(label, codes, mode) {
        const { opponents, stats } = measureList(seeds, fights, codes, pilots[mode]);
        result.records[label] = { codes, opponents };
        result.summaries[label] = stats;
        console.log(label, stats.boss?.loss.mean, stats.boss?.turns.mean);
    }
    try {
        rules = isolatedRules(changes);
        for (const [key, codes, upgrades] of [
            ['pairs', builds.pairs, ['10', '14', '23']],
            ['pairEngines', swaps.pairEngines, ['14', '27']],
            ['pairs27', swaps.pairs27, ['10', '27']],
            ['dye', builds.dye, ['04', '12', '66']],
            ['rotation42', swaps.rotation42, ['37', '42', '49']],
            ['rotationEngines', swaps.rotationEngines, ['30', '49']],
        ]) {
            measure(key, codes, 'sequence');
            for (const up of upgrades) {
                const deck = codes.map((code) => (code === up ? code + '_plus' : code));
                measure(key + '/' + up + '+', deck, 'sequence');
            }
        }
        for (const mode of ['immediate', 'race', 'invest', 'position']) {
            if (mode === 'position' && !fights.includes('b12')) continue;
            measure(mode + '/pairs', builds.pairs, mode);
        }
    } finally {
        rules = original;
    }
    return result;
}

function initialBalance(count) {
    try {
        rules = isolatedRules({
            10: [6, 8],
            14: [4, 6],
            '23.boost': [3, 4],
            '27.block': [3, 4],
        });
        return run(count);
    } finally {
        rules = original;
    }
}
const profiles = {
    live: run,
    baseline: initialBalance,
    pairs: sensitivity,
    guard: guardSensitivity,
    upgrade: upgradeSensitivity,
    dye: dyeSensitivity,
};
module.exports = {
    run,
    fight,
    decide,
    builds,
    swaps,
    pilots,
    encounters,
    print,
    initialBalance,
    sensitivity,
    guardSensitivity,
    upgradeSensitivity,
    dyeSensitivity,
};
if (require.main === module) {
    const count = Number(process.argv[2] || 64);
    if (!Number.isInteger(count) || count < 1) throw new Error('Use a positive seed count');
    const profile = process.argv[3]?.replace(/^--/, '');
    if (profile && !Object.hasOwn(profiles, profile))
        throw new Error('Unknown comparison ' + profile);
    const result = profile ? profiles[profile](count) : run(count);
    const out = path.resolve(__dirname, '../../output/verification/four-suit-rebuild');
    fs.mkdirSync(out, { recursive: true });
    const name = profile ? profile + '-' : '';
    const target = path.join(out, 'suit-builds-' + name + count + '.json');
    fs.writeFileSync(target, JSON.stringify(result) + '\n');
    if (profile && profile !== 'live' && profile !== 'baseline') {
        console.table(
            Object.entries(result.summaries).map(([name, t]) => ({
                name,
                normal: t.normal?.loss.mean ?? '-',
                elite: t.elite?.loss.mean ?? '-',
                boss: t.boss?.loss.mean,
                turns: t.boss?.turns.mean,
                survived: t.boss?.survivedPct,
                payoffBy3: t.boss?.payoffBy3Pct,
            }))
        );
    } else print(result);
    console.log(target);
}
