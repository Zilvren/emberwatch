import { isSuitEnemy, SUIT_TRAITS as traits, SUIT_ENEMIES } from '../content/SuitEnemies';
import config from '../../../config/gameplay/limits.json';
import { createEncounterState } from '../state/EncounterState';
import type { BattleEnemy } from '../state/EnemyState';
import { flag, integer, list, object, requireValue, text } from '../state/SaveFields';
import { encounterAttack } from './EncounterPlan';

const limits: Readonly<Record<string, number>> = {
    ash: traits.s04.armorCap,
    guards: traits.s08.guards,
    gaps: traits.s10.gaps,
    nails: traits.s11.nails,
    weakened: traits.s12.limit,
    running: traits.s14.turns,
    locks: traits.e03.locks,
    forged: traits.e07.armorCap,
    noise: traits.e08.bonusCap,
    dealt: traits.e15.damageGoal,
    bars: traits.b01.barCap,
    doors: 2,
    spent: traits.b05.cost * traits.b05.weightCap,
    furnace: traits.b05.smelt - 1,
    strength: traits.b05.strengthCap,
    strike: traits.b07.threshold,
    leftEcho: traits.b10.echoCap,
    rightEcho: traits.b10.echoCap,
    position: traits.b12.size,
    left: Math.ceil(config.combat.handLimit / 2),
    occupied: traits.b12.occupiedCap,
    shadow: traits.s15.marks,
    seals: 2,
};

/** Compare the variant shape with a newly spawned enemy. No invalid field is silently repaired. */
export function validateEncounter(enemy: BattleEnemy): void {
    const s = enemy.encounter;
    if (!s || !isSuitEnemy(enemy.enemy)) throw new Error('四面骰战斗缺少有效怪物状态');
    object(s, 'encounter');
    const expected: Record<string, unknown> = { ...createEncounterState(enemy.enemy) };
    const fields: Record<string, unknown> = { ...s };
    requireValue(
        s.kind === enemy.enemy && Object.keys(expected).length === Object.keys(fields).length,
        'encounter kind'
    );
    for (const key of Object.keys(expected)) {
        const value = fields[key];
        const label = 'encounter.' + key;
        const sample = expected[key];
        if (Array.isArray(sample)) {
            list(value, limits[key], label);
            const entries = value as unknown[];
            requireValue(new Set(entries).size === entries.length, label);
            for (const entry of entries) {
                if (key === 'occupied') integer(entry, 1, traits.b12.size, label);
                else {
                    text(entry, label, 256);
                    requireValue(entry !== '', label);
                }
            }
        } else if (typeof sample === 'boolean') flag(value, label);
        else if (typeof sample === 'string') text(value, label, 256);
        else
            integer(
                value,
                key === 'round' || key === 'position' ? 1 : 0,
                limits[key] ?? 1000000,
                label
            );
    }
    switch (s.kind) {
        case 'e04':
            for (const pair of [s.pair, s.lastPair])
                requireValue(pair.length <= traits.e04.length && /^[asp]*$/.test(pair), 'pair');
            break;
        case 'e06':
            requireValue(['', 'L', 'R'].indexOf(s.side) >= 0, 'side');
            break;
        case 'e08':
            requireValue(
                s.noise === traits.e08.bonusCap || s.noise % traits.e08.bonus === 0,
                'noise'
            );
            break;
        case 'b01':
            requireValue(
                s.doors === Math.min(2, Math.floor((s.round - 1) / SUIT_ENEMIES.b01.cycle.length)),
                'doors'
            );
            break;
        case 'b07':
            for (const bells of [s.ringing, s.learned])
                requireValue(
                    /^[DEH]{0,3}$/.test(bells) && new Set(bells.split('')).size === bells.length,
                    'bells'
                );
            break;
    }
    if (enemy.weak !== undefined) integer(enemy.weak, 0, 1000000, 'weak');
    if (enemy.vulnerable !== undefined) integer(enemy.vulnerable, 0, 1000000, 'vulnerable');
    requireValue(
        enemy.intent === 'attack' && !enemy.boosted && !enemy.enemySequence,
        'encounter intent'
    );
    if (enemy.hp > 0) {
        const plan = encounterAttack(enemy);
        requireValue(enemy.attack === plan.attack && enemy.hits === plan.hits, 'encounter damage');
    }
}
