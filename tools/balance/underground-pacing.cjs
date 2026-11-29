// Run the numerical design, never the player's save. No balance data is written by default.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const {
    tuning,
    formations,
    start,
    clone,
    play,
    end,
    moves,
    alive,
    knownWorth,
    starter,
    bloodErosionDamage,
} = require('./underground-combat.cjs');

// Score spending this hand and resolving just the announced enemy phase. Drawing in a
// hypothetical play gives opaque placeholders; actual draws are revealed only after committing.
function score(state, options) {
    const after = clone(state);
    if (alive(after)) end(after, false);
    const remaining = after.foes.filter((enemy) => enemy.hp > 0);
    if (!state.health || !after.health) return -10000 - remaining.reduce((n, enemy) => n + enemy.hp, 0);
    const hpWeight = options.policy === 'rush' ? 2.1 : 5;
    const health = after.health * hpWeight + Math.min(4, after.health) * 3;
    if (!remaining.length) return 10000 + health + state.stamina * 0.015;
    let value =
        health +
        after.virtualValue +
        state.stamina * 0.025 -
        (state.usedBattery ? 0.65 : 0) +
        state.calm.persistent * 0.3;
    const unknown = state.hand.filter((card) => card.kind === '?').length;
    value += 2.3 * Math.min(unknown, Math.max(0, state.stamina));
    if (state.calm.deferred === 'scheduled') value += 2;
    for (const card of after.due) value += knownWorth(card);
    for (const enemy of remaining) {
        value -= enemy.hp + enemy.armor + enemy.bristles * 0.4 + (enemy.hook ? 1.4 : 0);
        // One future hit per remaining turn values a visible debuff without looking ahead in the deck.
        if (enemy.bloodErosionTurns > 1)
            value += Math.min(2, enemy.bloodErosionTurns - 1) * bloodErosionDamage(enemy);
        if (enemy.trait === 'ember-newt' && enemy.tail) value -= 1;
        if (enemy.shellOpen) value += 2.7;
        if (enemy.wedge) value += Math.min(1.4, knownWorth(enemy.wedge));
        if (enemy.trait === 'gate-warden' && enemy.steps < 3) {
            if (enemy.red) value += enemy.blue ? tuning.effects.gateRecoil + 3 : 5;
            if (enemy.blue) value += 1.7;
        }
    }
    if (remaining.length > 1) value -= 3 + Math.min(...remaining.map((enemy) => enemy.hp)) * 0.12;
    return value;
}
function choose(state, options) {
    const stand = score(state, options);
    let rank = stand;
    let immediate = stand;
    let choice = null;
    for (const move of moves(state, options)) {
        const next = clone(state);
        play(next, move, true);
        const now = score(next, options);
        let best = now;
        if (alive(next)) {
            for (const followUp of moves(next, options)) {
                const following = clone(next);
                play(following, followUp, true);
                best = Math.max(best, score(following, options));
            }
        }
        if (best > rank + 1e-7 || (choice && Math.abs(best - rank) < 1e-7 && now > immediate + 1e-7)) {
            rank = best;
            immediate = now;
            choice = move;
        }
    }
    return choice;
}
function simulate(formation, seed, options = {}) {
    const state = start(formation, seed, options);
    while (state.turn <= 60 && state.health > 0 && alive(state)) {
        let count = 0;
        while (alive(state)) {
            const move = choose(state, options);
            if (!move) break;
            play(state, move);
            if (++count > 30) throw Error('Unbounded play sequence at ' + formation + '/' + seed);
        }
        if (alive(state)) end(state);
    }
    return {
        turn: state.turn,
        hp: state.health,
        hpLost: (options.health ?? tuning.benchmark.health) - state.health,
        won: state.health > 0 && !alive(state),
        timeout: state.turn > 60,
        peace: state.peace,
        gate: state.gateResult,
    };
}
const fraction = (n, total) => (total ? +((100 * n) / total).toFixed(1) : null);
const mean = (v) => (v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null);
function percentile(v, p) {
    return v.length ? v[Math.max(0, Math.ceil(p * v.length) - 1)] : null;
}
function summarize(formation, outcomes) {
    const [lo, hi] = formation === 'gate-warden' ? tuning.roundTarget.elite : tuning.roundTarget.ordinary;
    const wins = outcomes.filter((r) => r.won);
    const times = wins.map((r) => r.turn).sort((a, b) => a - b);
    const inTarget = times.filter((turn) => turn >= lo && turn <= hi).length;
    const histogram = {};
    for (const t of times) histogram[t] = (histogram[t] ?? 0) + 1;
    return {
        formation,
        samples: outcomes.length,
        wins: wins.length,
        knockouts: outcomes.filter((r) => r.hp <= 0).length,
        timeouts: outcomes.filter((r) => r.timeout).length,
        winPct: fraction(wins.length, outcomes.length),
        inTarget,
        inTargetPct: fraction(inTarget, outcomes.length),
        median: percentile(times, 0.5),
        p10: percentile(times, 0.1),
        p90: percentile(times, 0.9),
        mean: mean(times),
        hpLostOnWin: mean(wins.map((r) => r.hpLost)),
        peaceWins: wins.filter((r) => r.peace).length,
        openedGates: outcomes.filter((r) => r.gate === 'opened').length,
        histogram,
    };
}
function trials(formation, count, first, options) {
    return Array.from({ length: count }, (_, i) => simulate(formation, first + i, options));
}
function batch(formation, count, first, options = {}) {
    return summarize(formation, trials(formation, count, first, options));
}

// The validation seeds never enter the hand policy or the tuning search.
function verificationReport() {
    const firstSeed = 32001;
    const primarySamples = 1024;
    const comparisonSamples = 512;
    const standard = { ...tuning.benchmark, policy: 'balanced', mode: 'draft', gate: 'choice', peace: false };
    function encounterPool(count, variation, detailed = false) {
        const options = { ...standard, ...variation };
        const ordinaryResults = [];
        const ordinaryFormations = [];
        let elite;
        for (const formation of formations) {
            const fights = trials(formation, count, firstSeed, options);
            if (formation === 'gate-warden') {
                elite = summarize(formation, fights);
            } else {
                ordinaryResults.push(...fights);
                if (detailed) ordinaryFormations.push(summarize(formation, fights));
            }
        }
        const result = {
            options,
            samplesPerFormation: count,
            ordinary: summarize('ordinary', ordinaryResults),
            elite,
        };
        if (detailed) result.ordinaryFormations = ordinaryFormations;
        return result;
    }
    function special(formation, variation) {
        const options = { ...standard, ...variation };
        return { options, ...batch(formation, primarySamples, firstSeed, options) };
    }

    const sources = [
        'docs/designs/underground-enemy-balance.json',
        'assets/resources/data/cards.json',
        'assets/game/core/Random.ts',
        'assets/game/core/content/EntryTiers.ts',
        'assets/game/core/content/GameScenario.ts',
        'assets/game/core/content/LabyrinthEnemies.ts',
        'assets/game/core/systems/LabyrinthCombat.ts',
        'tools/balance/underground-combat.cjs',
        'tools/balance/underground-pacing.cjs',
    ];
    const sourceHashes = Object.fromEntries(
        sources.map((file) => {
            const source = fs.readFileSync(path.join(__dirname, '../..', file), 'utf8').replace(/\r\n/g, '\n');
            return [file, createHash('sha256').update(source).digest('hex')];
        }),
    );
    return {
        project: tuning.project,
        date: tuning.date,
        status: 'offline-design-verification',
        firstSeed,
        starterDeck: starter,
        roundTarget: tuning.roundTarget,
        sourceSha256LF: sourceHashes,
        standard: encounterPool(primarySamples, {}, true),
        variations: {
            preferDamage: encounterPool(comparisonSamples, { policy: 'rush' }),
            formerStartingHealth: encounterPool(comparisonSamples, { health: 10 }),
            threeDiscoveries: encounterPool(comparisonSamples, { profile: 'field' }),
            existingRules: encounterPool(primarySamples, { mode: 'live' }, true),
            playableRush: encounterPool(comparisonSamples, { mode: 'live', policy: 'rush' }),
            attemptPeace: special('gilded-hind', { peace: true }),
            attackBody: special('gate-warden', { gate: 'direct' }),
            injuredEliteEntry: special('gate-warden', { health: tuning.benchmark.health / 2 }),
            fullSoloHpInPairs: Object.keys(tuning.groupHp).map((formation) =>
                special(formation, { hp: formation.split('+').map((id) => tuning.enemies[id].hp) }),
            ),
        },
    };
}
function main() {
    if (process.argv[2] === '--report') {
        if (process.argv.length !== 4) throw Error('Expected --report FILE');
        fs.writeFileSync(process.argv[3], JSON.stringify(verificationReport(), null, 2) + '\n');
        return;
    }
    const config = {
        samples: 256,
        seed: 10001,
        tier: 'standard',
        profile: 'starter',
        policy: 'balanced',
        mode: 'draft',
        gate: 'choice',
        peace: false,
    };
    let only = null,
        output = null;
    for (let i = 2; i < process.argv.length; i++) {
        const arg = process.argv[i];
        if (arg === '--peace') config.peace = true;
        else if (['--samples', '--seed', '--health'].includes(arg)) {
            const n = Number(process.argv[++i]);
            if (!Number.isSafeInteger(n) || n < 1) throw Error(arg);
            config[arg.slice(2)] = n;
        } else if (arg === '--formation') only = process.argv[++i];
        else if (arg === '--output') output = process.argv[++i];
        else if (['--tier', '--profile', '--policy', '--mode', '--gate'].includes(arg))
            config[arg.slice(2)] = process.argv[++i];
        else throw Error('Unknown argument ' + arg);
    }
    for (const [key, allowed] of Object.entries({
        tier: ['emergency', 'low', 'standard', 'high'],
        profile: ['starter', 'field'],
        policy: ['balanced', 'rush'],
        mode: ['draft', 'live', 'stats-only'],
        gate: ['choice', 'direct'],
    }))
        if (!allowed.includes(config[key])) throw Error(key + ' must be one of ' + allowed.join(', '));
    const selected = only ? [only] : formations;
    if (selected.some((k) => !formations.includes(k))) throw Error('Unknown encounter ' + only);
    const rows = selected.map((k) => batch(k, config.samples, config.seed, config));
    const json = JSON.stringify({ config, rows }, null, 2) + '\n';
    if (output) fs.writeFileSync(output, json);
    else process.stdout.write(json);
}
if (require.main === module) main();
module.exports = { choose, simulate, summarize, batch };
