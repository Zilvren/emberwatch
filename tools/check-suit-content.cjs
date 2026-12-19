'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createLoader } = require('./load-ts.cjs');
const base = path.resolve(__dirname, '../assets/game/core/content');
const names = ['four-suit-cards', 'suit-expedition', 'suit-enemies', 'suit-traits'];
const read = (name) => JSON.parse(fs.readFileSync(path.join(base, name + '.json'), 'utf8'));

function validateSuitData(input) {
    const errors = [];
    const requireValue = (ok, key) => {
        if (!ok) errors.push(key);
    };
    const positive = (n) => Number.isSafeInteger(n) && n > 0;
    const config = input['suit-expedition'];
    const rates = config.rareOffer;
    for (const field of [
        'startingHealth',
        'recovery',
        'initialSupplies',
        'emergencyStamina',
        'lowEntryBonus',
        'lowBonusInterval',
        'vulnerablePercent',
    ]) {
        requireValue(positive(config[field]), 'suit-expedition.' + field);
    }
    requireValue(config.recovery <= config.startingHealth, 'recovery exceeds health');
    requireValue(
        Array.isArray(rates) &&
            rates.length === 2 &&
            rates.every((n) => Number.isFinite(n) && n >= 0 && n <= 1) &&
            rates[0] <= rates[1],
        'rareOffer'
    );
    requireValue(
        Number.isFinite(config.bossRareChance) &&
            config.bossRareChance >= 0 &&
            config.bossRareChance <= 1,
        'bossRareChance'
    );
    const rows = input['four-suit-cards'];
    const stats = [
        'cost',
        'damage',
        'hits',
        'block',
        'draw',
        'boost',
        'bonus',
        'next',
        'weak',
        'vulnerable',
        'dye',
        'energy',
    ];
    const fields = new Set([
        'code',
        'name',
        'type',
        'rarity',
        'text',
        'upText',
        'starter',
        'all',
        'target',
        'exhaust',
        'rank',
        ...stats,
    ]);
    requireValue(
        rows.length === 76 && new Set(rows.map((r) => r.code)).size === 76,
        'four-suit-cards: 76 unique codes'
    );
    for (const row of rows) {
        const code = row.code;
        requireValue(['attack', 'skill', 'power', 'joker'].includes(row.type), 'type ' + code);
        requireValue(typeof row.name === 'string' && row.name.trim().length > 0, 'name ' + code);
        requireValue(typeof row.text === 'string' && row.text.trim().length > 0, 'text ' + code);
        requireValue(row.cost !== undefined, 'cost ' + code);
        for (const key of Object.keys(row))
            requireValue(fields.has(key), 'unrecognized parameter ' + code + '.' + key);
        for (const key of stats) {
            if (row[key] === undefined) continue;
            const pair = Array.isArray(row[key]),
                arr = pair ? row[key] : [row[key]];
            requireValue(
                (!pair || arr.length === 2) && arr.every((n) => Number.isSafeInteger(n) && n >= 0),
                'stat ' + code + '.' + key
            );
        }
        if (row.starter)
            requireValue(
                row.starter.length === 4 && row.starter.every((n) => Number.isInteger(n) && n >= 0),
                'starter ' + code
            );
    }
    const files = new Map(names.map((name) => [path.join(base, name + '.json'), input[name]]));
    const load = createLoader(files);
    const module = (name) => load(path.join(base, name + '.ts'));
    try {
        const { SUITS, SUIT_CARDS, SUIT_POOL, SUIT_STARTER, suitCard, upgradedKind } =
            module('SuitCards');
        requireValue(SUIT_CARDS.length === 164 && SUIT_POOL.length === 72, 'catalog count');
        for (const suit of SUITS) {
            const same = SUIT_POOL.map(suitCard).filter((c) => c.suit === suit);
            for (const [rarity, expected] of [
                ['common', 6],
                ['rare', 8],
                ['scarce', 4],
            ]) {
                requireValue(
                    same.filter((c) => c.rarity === rarity).length === expected,
                    suit + ' ' + rarity
                );
            }
            const starters = Object.keys(SUIT_STARTER).filter((k) => suitCard(k).suit === suit);
            requireValue(
                starters.reduce((n, k) => n + SUIT_STARTER[k], 0) === 3,
                'starter count ' + suit
            );
        }
        for (const kind of [...Object.keys(SUIT_STARTER), ...SUIT_POOL]) {
            const upgrade = suitCard(upgradedKind(kind));
            requireValue(
                upgrade && upgrade.upgraded && upgrade.code === suitCard(kind).code,
                'missing upgrade ' + kind
            );
        }
        const { SUIT_ENEMIES, validEncounter } = module('SuitEnemies');
        const roster = Object.values(SUIT_ENEMIES);
        for (const [tier, n] of [
            ['normal', 15],
            ['elite', 10],
            ['boss', 5],
        ]) {
            requireValue(roster.filter((e) => e.tier === tier).length === n, 'roster ' + tier);
        }
        const pools = input['suit-enemies'];
        for (const key of [
            'first',
            'early',
            'late',
            'firstElites',
            'elites',
            'firstBosses',
            'deepBosses',
        ]) {
            const entries = pools[key];
            const elite = key.toLowerCase().includes('elite'),
                boss = key.toLowerCase().includes('boss');
            requireValue(
                entries.length > 0 && entries.every((id) => validEncounter([id], elite, boss)),
                key
            );
        }
        requireValue(
            pools.pairs.every(
                (ids) =>
                    ids.length === 2 &&
                    new Set(ids).size === 2 &&
                    ids.every((id) => SUIT_ENEMIES[id]?.tier === 'normal')
            ),
            'paired enemies'
        );
        const { FOUR_SUIT_SCENARIO: chapter } = module('GameScenario');
        requireValue(
            chapter.maxHealth === config.startingHealth && chapter.version === 2,
            'chapter integration'
        );
    } catch (error) {
        errors.push(String(error));
    }
    return errors;
}
function inspect() {
    const input = Object.fromEntries(names.map((key) => [key, read(key)]));
    return {
        tables: names.length,
        cardNames: input['four-suit-cards'].length,
        rewards: input['four-suit-cards'].filter((d) => !d.starter).length,
        enemies: Object.keys(input['suit-enemies'].enemies).length,
        health: input['suit-expedition'].startingHealth,
        failures: validateSuitData(input),
    };
}
if (require.main === module) {
    const result = inspect();
    console.log(JSON.stringify(result, null, 2));
    if (result.failures.length) process.exitCode = 1;
}
module.exports = { inspect, validateSuitData, names };
