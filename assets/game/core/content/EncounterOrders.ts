import { Random } from '../Random';
import type { CycleStep, EncounterBook, MonsterActionPlan, MonsterTurn } from './EncounterTypes';

export type { MonsterActionPlan } from './EncounterTypes';

const three = [0, 1, 2];
const four = [0, 1, 2, 3];
const swapLast = [0, 2, 1];
export const SIGN_ORDERS = [three, swapLast, [1, 2, 0], [1, 0, 2], [2, 0, 1], [2, 1, 0]];

export function bossPhase(round: number, turns: number): number {
    return Math.min(3, 1 + Math.floor((round - 1) / turns));
}

export function remainingBones(hp: number, maxHp: number, count: number): number {
    return Math.max(0, Math.ceil((hp * (count + 1)) / maxHp) - 1);
}

export function brokeMonsterArmor(view: MonsterTurn): boolean {
    return (view.plan?.openingArmor ?? 0) > 0 && view.armor === 0;
}

export function usesRandomMonsterOrder(id: string, group?: string): boolean {
    return (
        (id === 's04' && group !== 's04+s05') ||
        id === 's07' ||
        id === 's09' ||
        id === 's15' ||
        id === 'e14'
    );
}

function chooseOrder(
    view: MonsterTurn,
    cycle: readonly CycleStep[],
    book: EncounterBook,
    prior: MonsterActionPlan
): MonsterActionPlan {
    const { id, round, group } = view;
    const lap = Math.floor((round - 1) / cycle.length);
    const odd = lap % 2 === 1;
    const phase = bossPhase(round, book.phaseTurns);
    const rng = new Random(prior.randomState);
    let order: MonsterActionPlan['order'] = cycle.length === 4 ? four : three;
    let alternate = prior.alternate;
    switch (id) {
        case 's04':
            order = group === 's04+s05' ? (odd ? swapLast : three) : SIGN_ORDERS[rng.int(0, 1)];
            break;
        case 's05':
            order = odd !== (group === 's04+s05') ? swapLast : three;
            break;
        case 's03':
            if (group === 's03+s06') order = swapLast;
            break;
        case 's06':
            if (group === 's03+s06') order = swapLast;
            alternate = false;
            break;
        case 's07':
            order = lap ? prior.order : rng.int(0, 1) ? [2, 0, 1] : three;
            break;
        case 's09':
            order = SIGN_ORDERS[rng.int(0, 1)];
            break;
        case 's10':
            if (lap && alternate) order = [2, 0, 1];
            break;
        case 's12':
            if (Math.floor((round - 2) / book.traits.s12.interval) >= book.traits.s12.squeeze)
                order = [2, 0, 1];
            break;
        case 's13':
            if (alternate) order = [1, 2, 0];
            break;
        case 's14':
            if (lap) order = [1, 2, 0];
            break;
        case 's15':
            alternate = rng.int(0, 1) === 1;
            break;
        case 'e01':
            if (odd) order = [3, 0, 1, 2];
            break;
        case 'e03':
            if (alternate) order = [2, 0, 1];
            break;
        case 'e04':
            if (lap) order = [1, 2, 3, 0];
            break;
        case 'e06':
            if (alternate) order = swapLast;
            break;
        case 'e07':
            if (lap >= book.traits.e07.heatCap) order = [1, 2, 0];
            break;
        case 'e11':
            if (alternate) order = [1, 2, 0];
            break;
        case 'e14':
            if (lap) {
                const eligible = SIGN_ORDERS.filter(([start]) => start !== prior.previousAction);
                order = eligible[rng.int(0, eligible.length - 1)];
            }
            break;
        case 'e15': {
            const throwSpec = cycle[0];
            if (odd && typeof throwSpec !== 'number' && throwSpec[1] > 1) order = [0, 2, 3, 1];
            break;
        }
        case 'b01':
            if (phase === 2 || (phase === 3 && !alternate)) order = [1, 2, 0, 3];
            break;
        case 'b05':
            order = phase === 1 ? three : phase === 2 ? [1, 0, 2] : swapLast;
            break;
        case 'b07':
            order = phase === 1 ? four : phase === 2 ? [1, 0, 2, 3] : [0, 2, 3, 1];
            break;
        case 'b10':
            order = phase === 1 ? four : phase === 2 ? [2, 3, 0, 1] : [1, 2, 3, 0];
            break;
        case 'b12':
            if (phase === 2) order = swapLast;
            if (phase === 3) order = alternate ? [2, 0, 1] : [2, 1, 0];
            alternate = false;
            break;
    }
    return { ...prior, order, randomState: rng.state, alternate };
}

export function createMonsterActionPlan(
    view: MonsterTurn,
    cycle: readonly CycleStep[],
    book: EncounterBook,
    seed: number
): MonsterActionPlan {
    return chooseOrder(view, cycle, book, {
        order: [],
        randomState: seed,
        previousAction: -1,
        alternate: false,
        openingHp: view.hp,
        openingArmor: view.armor,
    });
}

export function plannedMonsterAction(view: MonsterTurn, step: number): number {
    const plan = view.plan!;
    if (view.id === 's08' && step === 1 && brokeMonsterArmor(view)) return plan.order[2];
    return plan.order[step];
}

export function advanceMonsterActionPlan(
    view: MonsterTurn,
    cycle: readonly CycleStep[],
    book: EncounterBook,
    turn: { step: number; action: number; nextArmor: number; recoil: number; knockdown: boolean },
    hpAfter = Math.max(0, view.hp - turn.recoil)
): MonsterActionPlan {
    const { plan, id, round, hp, maxHp, armor } = view;
    const { step, action, nextArmor, knockdown } = turn;
    if (!plan) throw new Error('怪物缺少出招顺序');
    const broken = brokeMonsterArmor(view);
    let { order, alternate } = plan;
    if (id === 's08' && step === 1 && broken) order = swapLast;
    switch (id) {
        case 's06':
            if (action === 0 && view.group !== 's03+s06') alternate = hp < plan.openingHp;
            break;
        case 's10':
            if (round <= cycle.length && broken) alternate = true;
            break;
        case 's13':
            if (action === 2) alternate = armor > 0;
            break;
        case 'e03':
            if (action === 1) alternate = broken;
            break;
        case 'e06':
            if (step === 1) alternate = broken;
            break;
        case 'e11':
            if (remainingBones(hpAfter, maxHp, book.traits.e11.bones) < book.traits.e11.bones)
                alternate = true;
            break;
        case 'b01':
            if (action === 2) alternate = armor === 0;
            break;
        case 'b12':
            alternate ||= knockdown;
            break;
    }
    const next = {
        ...plan,
        order,
        alternate,
        previousAction: action,
        openingHp: hpAfter,
        openingArmor: nextArmor,
    };
    return step + 1 === cycle.length
        ? chooseOrder({ ...view, round: round + 1 }, cycle, book, next)
        : next;
}
