'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createLoader } = require('./load-ts.cjs');
const { gameplay: base, suitNames: names } = require('./config-paths.cjs');
const read = (name) => JSON.parse(fs.readFileSync(path.join(base, name + '.json'), 'utf8'));

function validateSuitData(input, bindings = []) {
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
        'wagerSingleOdds',
        'wagerDualOdds',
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
    const files = new Map([
        ...bindings,
        ...names.map((name) => [path.join(base, name + '.json'), input[name]]),
    ]);
    const load = createLoader(files);
    const module = (name) =>
        load(path.join(__dirname, '../assets/game/core/content', name + '.ts'));
    let prints;
    try {
        prints = module('SuitCards');
    } catch (error) {
        return [...errors, 'four-suit-cards · ' + error.message];
    }
    const stats = prints.SUIT_STATS;
    const fields = new Set([
        'code',
        'profession',
        'name',
        'type',
        'rarity',
        'text',
        'upText',
        'ruleFontSize',
        'upRuleFontSize',
        'suit',
        'starter',
        'all',
        'target',
        'exhaust',
        'rank',
        ...stats,
    ]);
    const expectedCodes = new Set(['B1', 'B2', 'B3', 'B4',
        ...Array.from({ length: 74 }, (_, i) => String(i + 1).padStart(2, '0'))]);
    requireValue(
        rows.length === expectedCodes.size && new Set(rows.map((r) => r.code)).size === rows.length,
        'four-suit-cards: expected ' + expectedCodes.size + ' unique codes'
    );
    for (const row of rows) {
        const code = row.code;
        requireValue(
            row.profession === undefined || module('Professions').isCardOwner(row.profession),
            code + ' · 所属职业无效'
        );
        const starter = /^B[1-4]$/.test(code);
        requireValue(expectedCodes.has(code), 'code ' + code);
        requireValue(
            starter ? row.rarity === 'basic' : ['common', 'rare', 'scarce'].includes(row.rarity),
            'rarity ' + code
        );
        if (!starter) requireValue(row.starter === undefined, 'starter ' + code);
        for (const flag of ['all', 'target', 'exhaust'])
            requireValue(
                row[flag] === undefined || typeof row[flag] === 'boolean',
                code + '.' + flag
            );
        for (const field of ['upText', 'rank'])
            requireValue(
                row[field] === undefined || (typeof row[field] === 'string' && row[field].trim()),
                code + '.' + field
            );
        for (const key of ['text', 'upText']) {
            if (typeof row[key] !== 'string') continue;
            for (const ref of module('RuleText').textKeys(row[key]))
                requireValue(
                    stats.includes(ref) && Object.hasOwn(row, ref),
                    'four-suit-cards.' + code + '.' + key + ' · 缺少参数 {' + ref + '}'
                );
        }
        requireValue(['attack', 'skill', 'power', 'joker'].includes(row.type), 'type ' + code);
        requireValue(typeof row.name === 'string' && row.name.trim().length > 0, 'name ' + code);
        requireValue(typeof row.text === 'string' && row.text.trim().length > 0, 'text ' + code);
        requireValue(row.cost !== undefined, 'cost ' + code);
        requireValue(
            row.suit === undefined || row.suit === null || ['♠', '♦', '♣', '♥'].includes(row.suit),
            'suit ' + code
        );
        for (const key of Object.keys(row))
            requireValue(fields.has(key), 'unrecognized parameter ' + code + '.' + key);
        for (const key of stats) {
            if (row[key] === undefined) continue;
            const pair = Array.isArray(row[key]),
                arr = pair ? row[key] : [row[key]];
            requireValue(
                (!pair || arr.length === 2) &&
                    arr.every(
                        (n) => Number.isSafeInteger(n) && n >= (key === 'hits' ? 1 : 0) && n <= 999
                    ),
                'stat ' + code + '.' + key
            );
        }
        if (starter) {
            const count = row.starter;
            if (code === 'B1' || code === 'B2') {
                requireValue(
                    positive(count) &&
                        row.type === (code === 'B1' ? 'attack' : 'skill') &&
                        !row.all &&
                        !row.target &&
                        !row.exhaust,
                    code + ' · 共用基础牌需要保留无花色和原有出牌方式'
                );
            }
            requireValue(
                row.suit === undefined &&
                    (positive(count) ||
                        (Array.isArray(count) &&
                            count.length === 4 &&
                            count.filter((n) => n > 0).length === 1 &&
                            count.every((n) => Number.isInteger(n) && n >= 0))),
                'starter ' + code
            );
        }
    }
    try {
        const { SUIT_CARDS, SUIT_POOL, SUIT_STARTER, suitCard, upgradedKind } = prints;
        if (input.cards?.labyrinth) {
            const { PROFESSIONS, availableTo, isSharedCard } = module('Professions');
            const { cards, labyrinth } = input.cards;
            for (const key of Object.keys(PROFESSIONS)) {
                const name = input['camp-presentation']?.[key]?.name || key;
                const eligible = (c) => availableTo(c, key);
                const hasStart =
                    rows.some((c) => c.starter !== undefined && eligible(c) &&
                        (key !== 'warrior' || labyrinth.warriorSharedStarter !== false || !isSharedCard(c))) ||
                    cards.some((c) => labyrinth.warriorExtras?.[c.id] && eligible(c));
                const hasReward =
                    rows.some((c) => c.starter === undefined && eligible(c)) ||
                    cards.some(
                        (c) => labyrinth.discoveryPool.includes(c.id) && !c.fist && eligible(c)
                    );
                requireValue(hasStart, name + ' · 需要至少一张初始牌。请检查所属职业或起手数量。');
                requireValue(hasReward, name + ' · 奖励池需要至少一张可在搜刮时出现的战斗牌。');
            }
        }
        requireValue(SUIT_CARDS.length === 2 * rows.length && SUIT_POOL.length === rows.length - 4, 'catalog count');
        // Balance snapshots are asserted by the campaign tests. Authoring enforces playability.
        requireValue(
            Object.keys(SUIT_STARTER).length === 4 &&
                Object.values(SUIT_STARTER).reduce((sum, n) => sum + n, 0) === 12,
            'four-suit-cards · 四种起始牌应合计 12 张'
        );
        for (const rarity of ['common', 'rare', 'scarce'])
            requireValue(
                SUIT_POOL.some((id) => suitCard(id).rarity === rarity),
                '缺少奖励稀有度 ' + rarity
            );
        for (const kind of [...Object.keys(SUIT_STARTER), ...SUIT_POOL]) {
            const upgrade = suitCard(upgradedKind(kind));
            requireValue(
                upgrade &&
                    upgrade.upgraded &&
                    upgrade.code === suitCard(kind).code &&
                    upgrade.suit === suitCard(kind).suit,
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
        for (const key of ['earlyBattles', 'earlyEliteBattles']) {
            requireValue(
                positive(pools[key]) && pools[key] <= 10000,
                'suit-enemies.' + key + ' · 需要正整数'
            );
        }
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
                    ids.length === 2 && validEncounter(ids, false, false)
            ),
            'paired enemies'
        );
        const { FOUR_SUIT_SCENARIO: chapter } = module('GameScenario');
        requireValue(
            chapter.maxHealth === config.startingHealth &&
                chapter.version === module('SuitExpedition').SUIT_VERSION,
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
