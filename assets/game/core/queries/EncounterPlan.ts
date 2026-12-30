import {
    PREVIOUS_ENEMIES,
    PREVIOUS_SQUARES,
    PREVIOUS_TRAITS as traits,
} from '../content/PreviousEncounters';
import { MONSTER_BOOK, attackCycle, type SuitAttack } from '../content/SuitEnemies';
import { projectMonsterTurn, type MonsterTurn } from '../content/EncounterPatterns';
import type { EnemyView } from '../state/EnemyState';
import type {
    EncounterState,
    CurrentEncounterState,
    PreviousEncounterState,
} from '../state/EncounterState';

export function monsterView(enemy: EnemyView, s: CurrentEncounterState): MonsterTurn {
    return {
        id: s.kind,
        round: s.round,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        armor: enemy.armor ?? 0,
        paired: !!s.group,
        group: s.group,
        companionAlive: s.companionAlive,
        spent: s.spent,
        relieved: s.cue?.saved ?? false,
        plan: s.plan,
    };
}

export function monsterTurn(enemy: EnemyView, s: CurrentEncounterState) {
    return projectMonsterTurn(monsterView(enemy, s), attackCycle(s.kind, s.group, s.slot), MONSTER_BOOK);
}

export function actionIndex(state: EncounterState): number {
    const cycle =
        state.version === 2
            ? attackCycle(state.kind, state.group, state.slot)
            : PREVIOUS_ENEMIES[state.kind].cycle;
    return (state.round - 1) % cycle.length;
}

export function weakenedDamage(amount: number, weak?: number): number {
    return weak ? Math.floor(amount * 0.75) : amount;
}

export function blockedSquares(state: Extract<PreviousEncounterState, { kind: 'b12' }>): number[] {
    return Array.from(new Set([...PREVIOUS_SQUARES[actionIndex(state)], ...state.occupied])).sort(
        (a, b) => a - b
    );
}

export function unsafeEnd(
    state: Extract<PreviousEncounterState, { kind: 'b01' }>,
    index: number,
    size: number
): boolean {
    if (size <= 1) return false;
    if (index === 0) return state.played === 0 && state.doors >= 1;
    if (index === size - 1) return state.played === 1 && state.doors >= 2;
    return true;
}

export function guardLoss(state: EncounterState): number {
    if (state.version === 2) return 0;
    if (state.kind === 's08' && actionIndex(state) === 1 && state.guards >= traits.s08.guards)
        return traits.s08.shave;
    if (state.kind === 'b07' && actionIndex(state) === 2 && state.learned.indexOf('H') >= 0)
        return traits.b07.shave;
    return 0;
}

export function nextArmor(state: PreviousEncounterState): number {
    switch (state.kind) {
        case 's04':
            return state.round === 2 ? state.ash : 0;
        case 's10':
            return actionIndex(state) === 0 ? state.gaps * traits.s10.armor : 0;
        case 'e07':
            return actionIndex(state) === 0 ? state.forged : 0;
        case 'b07':
            return actionIndex(state) === 0 && state.learned.indexOf('D') >= 0
                ? traits.b07.armor
                : 0;
        default:
            return 0;
    }
}

/** Ordered hits are shared by the UI, save reader and execution. Weak is applied per hit. */
export function encounterStrikes(enemy: EnemyView): SuitAttack[] {
    const s = enemy.encounter;
    if (!s || enemy.hp <= 0) return [];
    if (s.version === 2)
        return monsterTurn(enemy, s)
            .strikes.map((h) => ({ damage: weakenedDamage(h.damage, enemy.weak), hits: h.hits }))
            .filter((h) => h.damage > 0);
    const step = actionIndex(s);
    const base = PREVIOUS_ENEMIES[s.kind].cycle[step];
    let damage = base.damage;
    const before: SuitAttack[] = [];
    const after: SuitAttack[] = [];
    const extra = (amount: number, hits = 1) => {
        if (hits > 0) after.push({ damage: amount, hits });
    };
    switch (s.kind) {
        case 's02':
            if (s.round === 1 && s.unguarded) extra(traits.s02.bite);
            break;
        case 's03':
            if (s.round === 1 && s.stumbled) damage += traits.s03.bonus;
            break;
        case 's05':
            if (s.round === 2 && s.sand) extra(traits.s05.blast);
            break;
        case 's06':
            if (s.sharpened) damage += traits.s06.bonus;
            break;
        case 's09':
            if (s.heard) extra(traits.s09.pounce);
            break;
        case 's11':
            if (s.nails === traits.s11.nails) before.push({ damage: traits.s11.shot, hits: 1 });
            break;
        case 's14':
            if (s.running === traits.s14.turns) damage += traits.s14.bonus;
            break;
        case 's15':
            if (s.shadow.length) extra(traits.s15.followUp);
            break;
        case 'e01':
            if (s.interrupted) damage -= traits.e01.earlyHit;
            break;
        case 'e04':
            if (s.pair.length === traits.e04.length && s.pair === s.lastPair)
                extra(traits.e04.followUp);
            break;
        case 'e08':
            damage += s.noise;
            break;
        case 'e14':
            extra(traits.e14.followUp, s.seals.length);
            break;
        case 'e15':
            if (step === 1)
                extra(
                    traits.e15.followUp,
                    Number(s.dealt < traits.e15.damageGoal) + Number(!s.defended)
                );
            break;
        case 'b01':
            extra(traits.b01.barDamage, s.bars);
            break;
        case 'b05':
            damage +=
                s.strength +
                (step === 2 ? Math.floor(s.spent / traits.b05.cost) * traits.b05.bonus : 0);
            break;
        case 'b07':
            if (step === 1 && s.learned.indexOf('E') >= 0) extra(traits.b07.followUp);
            if (step === 2) damage += s.ringing.length * traits.b07.bonus;
            break;
        case 'b10':
            if (step === 2) extra(traits.b10.echoDamage, s.leftEcho + s.rightEcho);
            break;
        case 'b12':
            if (blockedSquares(s).indexOf(s.position) >= 0) extra(traits.b12.penalty);
            break;
    }
    return [...before, { damage, hits: base.hits }, ...after]
        .map((hit) => ({ damage: weakenedDamage(hit.damage, enemy.weak), hits: hit.hits }))
        .filter((hit) => hit.damage > 0);
}

/** Existing HUD readers use attack × hits. Unlike attacks retain their original order above. */
export function encounterAttack(enemy: EnemyView): { attack: number; hits: number } {
    const strikes = encounterStrikes(enemy);
    if (strikes.length === 1) return { attack: strikes[0].damage, hits: strikes[0].hits };
    return { attack: strikes.reduce((sum, hit) => sum + hit.damage * hit.hits, 0), hits: 1 };
}

/** Count separate strikes even when the aggregate HUD damage represents unlike hit sizes. */
export function encounterHitCount(enemy: EnemyView): number {
    if (enemy.hp <= 0 || enemy.intent !== 'attack') return 0;
    if (!enemy.encounter) return enemy.hits ?? 1;
    return encounterStrikes(enemy).reduce((count, strike) => count + strike.hits, 0);
}
