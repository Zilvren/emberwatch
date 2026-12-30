import { isSuitEnemy, SUIT_TRAITS, attackCycle, pairBudget } from '../content/SuitEnemies';
import { PREVIOUS_ENEMIES, PREVIOUS_TRAITS as traits } from '../content/PreviousEncounters';
import config from '../../../config/gameplay/limits.json';
import { createPreviousState, type CurrentEncounterState } from '../state/EncounterState';
import type { BattleEnemy } from '../state/EnemyState';
import { flag, integer, list, object, requireValue, text } from '../state/SaveFields';
import { encounterAttack, monsterTurn } from './EncounterPlan';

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

function validateCurrent(s: CurrentEncounterState, enemy: BattleEnemy): void {
    requireValue(s.kind === enemy.enemy && isSuitEnemy(s.kind), 'encounter.kind');
    integer(s.round, 1, 1000000, 'encounter.round');
    flag(s.acted, 'encounter.acted');
    text(s.group, 'encounter.group', 64);
    integer(s.slot, 0, s.group ? 1 : 0, 'encounter.slot');
    flag(s.companionAlive, 'encounter.companionAlive');
    if (s.group)
        requireValue(
            !!pairBudget(s.group) && s.group.split('+')[s.slot] === s.kind,
            'encounter.pair'
        );
    integer(
        s.spent,
        0,
        s.kind === 'b12' ? Math.floor((enemy.maxHp - enemy.hp) / SUIT_TRAITS.b12.step) : 0,
        'encounter.spent'
    );
    requireValue(s.spent < s.round, 'encounter.pawns');
    const plan = s.plan;
    if (plan !== undefined) {
        const length = attackCycle(s.kind, s.group, s.slot).length;
        object(plan, 'encounter.plan');
        requireValue(Object.keys(plan).length === 6, 'encounter.plan fields');
        list(plan.order, length, 'encounter.plan.order');
        requireValue(plan.order.length === length && new Set(plan.order).size === length,
            'encounter.plan permutation');
        for (const action of plan.order) integer(action, 0, length - 1, 'encounter.plan.action');
        integer(plan.randomState, 1, 0xffffffff, 'encounter.plan.randomState');
        integer(plan.previousAction, s.round === 1 ? -1 : 0, s.round === 1 ? -1 : length - 1,
            'encounter.plan.previousAction');
        integer(plan.openingHp, enemy.hp, enemy.maxHp, 'encounter.plan.openingHp');
        integer(plan.openingArmor, 0, 100000, 'encounter.plan.openingArmor');
        flag(plan.alternate, 'encounter.plan.alternate');
    }
    const cue = s.cue;
    requireValue(Object.keys(s).length === 8 + Number(!!cue) + Number(!!plan), 'encounter.fields');
    if (cue !== undefined) {
        object(cue, 'encounter.cue');
        requireValue(
            !s.acted &&
                monsterTurn(enemy, s).relief > 0 &&
                Object.keys(cue).length === 6,
            'encounter.cue window'
        );
        integer(cue.index, 0, s.kind === 'e04' ? 1 : 2, 'encounter.cue.index');
        flag(cue.saved, 'encounter.cue.saved');
        flag(cue.done, 'encounter.cue.done');
        flag(cue.firstAttack, 'encounter.cue.firstAttack');
        integer(cue.before, 0, Number.MAX_SAFE_INTEGER, 'encounter.cue.before');
        text(cue.edge, 'encounter.cue.edge', 256);
        requireValue(
            (s.kind === 'e04' || cue.edge === '') &&
                (s.kind === 'e01' || cue.before === 0) &&
                (s.kind === 'b12' || !cue.firstAttack),
            'encounter.cue owner'
        );
        requireValue(
            cue.done === (cue.saved || cue.index === (s.kind === 'e04' ? 1 : 2)),
            'encounter.cue result'
        );
        if (cue.saved && s.kind !== 'e04')
            requireValue(cue.index >= (s.kind === 'b12' ? 2 : 1), 'encounter.cue sequence');
    }
}

/** Compare the variant shape with a newly spawned enemy. No invalid field is silently repaired. */
export function validateEncounter(enemy: BattleEnemy): void {
    const s = enemy.encounter;
    if (!s || !isSuitEnemy(enemy.enemy)) throw new Error('四面骰战斗缺少有效怪物状态');
    object(s, 'encounter');
    if (s.version === 2) validateCurrent(s, enemy);
    else validatePrevious(enemy);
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
function validatePrevious(enemy: BattleEnemy) {
    const s = enemy.encounter;
    if (!s || s.version === 2) throw Error('无效的旧版遭遇状态');
    const expected: Record<string, unknown> = { ...createPreviousState(enemy.enemy) };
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
                s.doors ===
                    Math.min(2, Math.floor((s.round - 1) / PREVIOUS_ENEMIES.b01.cycle.length)),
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
}
