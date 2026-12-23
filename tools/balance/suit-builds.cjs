'use strict';

// These are actual deterministic encounter probes, not a player win rate.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = require('../load-ts.cjs').createGameLoader();
const core = (name) => load(path.resolve(__dirname, '../../assets/game/core', name + '.ts'));
const { SurvivalGame } = core('SurvivalGame');
const { FOUR_SUIT_SCENARIO } = core('content/GameScenario');
const { suitCard, SUIT_POOL } = core('content/SuitCards');
const { fight: playFight } = require('./four-suit.cjs');

const early = {
    starter: [],
    rotation: ['05', '22', '37', '38', '43', '49'],
    dye: ['04', '21', '40', '56', '12', '66'],
    wager: ['01', '03', '20', '59', '46', '14'],
    mixed: ['04', '21', '37', '56', '43', '49'],
};
const upgraded = (codes) => codes.map((code) => code + '_plus');
const mature = {
    rotation: upgraded([
        '05',
        '22',
        '37',
        '38',
        '57',
        '19',
        '13',
        '30',
        '42',
        '43',
        '48',
        '49',
        '54',
        '70',
    ]),
    dye: upgraded([
        '04',
        '21',
        '40',
        '56',
        '58',
        '19',
        '12',
        '26',
        '31',
        '45',
        '50',
        '66',
        '16',
        '71',
    ]),
    wager: upgraded([
        '01',
        '03',
        '20',
        '23',
        '39',
        '59',
        '10',
        '11',
        '27',
        '46',
        '60',
        '67',
        '33',
        '69',
    ]),
    stableCash: upgraded([
        '01',
        '03',
        '03',
        '20',
        '23',
        '32',
        '11',
        '67',
        '24',
        '29',
        '06',
        '47',
        '33',
        '15',
    ]),
    highOdds: upgraded([
        '01',
        '03',
        '20',
        '23',
        '39',
        '59',
        '10',
        '11',
        '27',
        '46',
        '60',
        '67',
        '53',
        '69',
    ]),
    rotationDye: upgraded([
        '37',
        '38',
        '40',
        '56',
        '05',
        '19',
        '42',
        '43',
        '49',
        '31',
        '50',
        '66',
        '54',
        '71',
    ]),
    rotationWager: upgraded([
        '01',
        '03',
        '39',
        '59',
        '37',
        '38',
        '10',
        '46',
        '42',
        '49',
        '48',
        '30',
        '54',
        '70',
    ]),
    dyeWager: upgraded([
        '01',
        '03',
        '39',
        '59',
        '40',
        '56',
        '10',
        '46',
        '31',
        '50',
        '66',
        '12',
        '16',
        '71',
    ]),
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
const average = (values) =>
    Number((values.reduce((sum, v) => sum + v, 0) / values.length).toFixed(2));

function fight(seed, encounter, codes, style = 'balanced') {
    const g = new SurvivalGame(seed, FOUR_SUIT_SCENARIO);
    assert.ok(g.start('standard').ok);
    for (const [i, code] of codes.entries()) {
        const kind = 'suit_' + code;
        const d = suitCard(kind);
        assert.ok(d && SUIT_POOL.includes(kind.replace(/_plus$/, '')));
        g.cards.push({ id: 'probe-card-' + i, kind, zone: 'base', selected: true, found: true });
    }
    const result = g.startPreviewEncounter(...encounter.split('+'));
    if (!result.ok) throw Error(result.message);
    const start = g.health;
    const outcome = playFight(g, style);
    return { ...outcome, loss: start - g.health };
}
function run(count, profile = 'live') {
    assert.ok(Number.isInteger(count) && count > 0);
    const variants =
        profile === 'early'
            ? early
            : profile === 'mature'
              ? mature
              : {
                    ...Object.fromEntries(Object.entries(early).map(([k, v]) => ['early/' + k, v])),
                    ...Object.fromEntries(
                        Object.entries(mature).map(([k, v]) => ['mature/' + k, v])
                    ),
                };
    const results = {};
    for (const [name, cards] of Object.entries(variants)) {
        const rows = {};
        for (const enemy of encounters) {
            const samples = Array.from({ length: count }, (_, i) => fight(i + 1, enemy, cards));
            rows[enemy] = {
                survived: samples.filter((x) => x.survived).length,
                loss: average(samples.map((x) => x.loss)),
                turn: average(samples.map((x) => x.turn)),
                plays: average(samples.map((x) => x.plays)),
                rounds: average(samples.map((x) => x.rounds)),
            };
        }
        results[name] = { cards, encounters: rows };
    }
    return { version: 'V2.15', samples: count, profile, results };
}
function print(result) {
    console.table(
        Object.entries(result.results).map(([name, row]) => {
            const values = Object.values(row.encounters);
            return {
                name,
                damageTaken: average(values.map((x) => x.loss)),
                turns: average(values.map((x) => x.turn)),
                survived:
                    values.reduce((sum, x) => sum + x.survived, 0) +
                    '/' +
                    values.length * result.samples,
            };
        })
    );
}
module.exports = { run, fight, builds: early, mature, encounters, print };
if (require.main === module) {
    const profile = process.argv[3]?.replace(/^--/, '') ?? 'live';
    if (!['live', 'early', 'mature'].includes(profile))
        throw Error('Use --live, --early or --mature');
    const result = run(Number(process.argv[2] ?? 64), profile);
    const out = path.resolve(__dirname, '../../output/verification/four-suit-v215');
    fs.mkdirSync(out, { recursive: true });
    const target = path.join(out, 'suit-builds-' + profile + '-' + result.samples + '.json');
    fs.writeFileSync(target, JSON.stringify(result, null, 2) + '\n');
    print(result);
    console.log(target);
}
