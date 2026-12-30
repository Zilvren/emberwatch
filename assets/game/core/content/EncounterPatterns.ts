import type { CycleStep, EncounterBook, MonsterId, MonsterTurn, SuitAttack } from './EncounterTypes';
import {
    SIGN_ORDERS,
    advanceMonsterActionPlan,
    bossPhase,
    plannedMonsterAction,
    remainingBones,
} from './EncounterOrders';

export type { CycleStep, EncounterBook, MonsterId, MonsterTurn, SuitAttack } from './EncounterTypes';

/** The workshop and the runtime use the same limits for all mechanism values. */
export function traitRange(id: string, key: string): { min: number; max: number; step: number } {
    if (key === 'relief') return { min: 0, max: 2, step: 1 };
    if (key === 'cuePeriod') return { min: 3, max: 999, step: 3 };
    if (key === 'bones' || key === 'voices' || key === 'heatCap')
        return { min: 1, max: 20, step: 1 };
    if (id === 'b10') return { min: 1, max: 100, step: 1 };
    return { min: key.startsWith('weight') ? 0 : 1, max: 1000, step: 1 };
}

export function isReliefHit(id: string, index: number): boolean {
    return (id === 'e01' && index === 1) || (id === 'e04' && index === 2);
}

export function cycleAttack(value: CycleStep): SuitAttack {
    return typeof value === 'number'
        ? { damage: value, hits: 1 }
        : { damage: value[0], hits: value[1] };
}

export function scaledEnemyHealth(hp: number, stage: number, id: string, percent: number): number {
    return stage < 2 || id[0] === 'b' ? hp : Math.round((hp * (100 + percent)) / 100);
}

export function openingArmor(id: MonsterId, book: EncounterBook): number {
    if (id === 's01' || id === 's10') return book.traits[id].shell;
    return 0;
}

export function reliefFor(
    id: MonsterId,
    round: number,
    book: EncounterBook,
    action = (round - 1) % 4
): number {
    if (id === 'e01' && action === 1) return book.traits.e01.relief;
    if (id === 'e04' && action === 2) return book.traits.e04.relief;
    if (id === 'b12' && round % book.traits.b12.cuePeriod === 0) return book.traits.b12.relief;
    return 0;
}

const band = (phase: number, a: number, b: number, c: number) =>
    phase === 1 ? a : phase === 2 ? b : c;

function gateArmor(round: number, book: EncounterBook): number {
    const { gate1, gate2, gate3 } = book.traits.b01;
    return band(bossPhase(round, book.phaseTurns), gate1, gate2, gate3);
}

/** Shared with the workshop. The monster sees its own state, never the player's hand or resources. */
export function projectMonsterTurn(
    view: MonsterTurn,
    cycle: readonly CycleStep[],
    book: EncounterBook
) {
    const { id, round, hp, maxHp, armor, paired, companionAlive, spent, relieved, group, plan } =
        view;
    const t = book.traits,
        step = (round - 1) % cycle.length,
        lap = Math.floor((round - 1) / cycle.length);
    const phase = id[0] === 'b' ? bossPhase(round, book.phaseTurns) : 1;
    const action = plan
        ? plannedMonsterAction(view, step)
        : id === 'e14'
          ? SIGN_ORDERS[lap % SIGN_ORDERS.length][step]
          : step;
    const splitAxes = id === 'e15' && plan?.order[1] === 2;
    const axe = splitAxes ? cycleAttack(cycle[0]) : undefined;
    const base =
        axe && (step === 0 || step === 2)
            ? { damage: axe.damage, hits: step === 0 ? Math.ceil(axe.hits / 2) : Math.floor(axe.hits / 2) }
            : cycleAttack(cycle[action]);
    const strikes: SuitAttack[] = [];
    let extra = 0,
        hits = 1,
        before = false,
        bonus = 0,
        nextArmor = 0,
        recoil = 0,
        exposed = false,
        knockdown = false;
    let counter = 0;
    let pawn = false;
    let gate: { capacity: number; damage: number } | undefined;
    switch (id) {
        case 's01':
            break;
        case 's02':
            exposed = action === 1;
            break;
        case 's03':
            if (action === (plan && group !== 's03+s06' && lap % 2 ? 1 : 2))
                extra = t.s03.snap;
            break;
        case 's04':
            if (action === 0) nextArmor = !paired ? t.s04.cover : companionAlive ? t.s04.pairCover : 0;
            break;
        case 's05':
            if (action === 1) extra = t.s05.sand;
            break;
        case 's06':
            exposed = action === 1;
            if (action === (plan?.alternate ? 2 : 1))
                extra = !paired ? t.s06.tusk : companionAlive ? t.s06.pairTusk : 0;
            break;
        case 's07':
            if (action === 0) nextArmor = t.s07.cover;
            break;
        case 's08':
            if (action === 0) nextArmor = t.s08.cover;
            exposed = action === 1;
            break;
        case 's09':
            extra = t.s09.echo;
            hits = action;
            break;
        case 's10':
            nextArmor = Math.max(0, t.s10.shell - round * t.s10.leak);
            break;
        case 's11':
            if (!(round % 2)) {
                extra = t.s11.nail;
                before = true;
            }
            break;
        case 's12':
            bonus = Math.min(t.s12.squeeze, Math.floor((round - 1) / t.s12.interval));
            break;
        case 's13':
            if (action === 1) nextArmor = t.s13.cover;
            break;
        case 's14':
            if (action === 2) recoil = t.s14.recoil;
            break;
        case 's15':
            if (action === 0) recoil = t.s15.burn;
            if (action === (plan?.alternate ? 1 : 2)) extra = t.s15.ember;
            break;
        case 'e01':
            exposed = action === 1;
            break;
        case 'e02': {
            const split = !!plan && lap % 2 === 1;
            if (split && action === 1) extra = t.e02.rune;
            if (action === 2) {
                extra = t.e02.rune;
                hits = split ? 1 : 2;
                recoil = t.e02.backlash;
            }
            break;
        }
        case 'e03':
            if (action === 0) nextArmor = t.e03.shell;
            if (action === 1 && !armor) recoil = t.e03.backlash;
            break;
        case 'e04':
            exposed = action === 2;
            break;
        case 'e06':
            if (action === 0) nextArmor = t.e06.cover;
            if (action === 2) nextArmor = Math.ceil(t.e06.cover / 2);
            break;
        case 'e07': {
            const c = t.e07;
            counter = Math.min(c.heatCap, lap);
            if (action === 0) nextArmor = Math.max(0, c.cover - counter * c.melt);
            if (action === 2) {
                bonus = counter * c.heat;
                recoil = c.backlash;
            }
            break;
        }
        case 'e08': {
            const split = Number(!!plan && lap % 2 === 1);
            if (action === 1 || action === 2) {
                extra = t.e08.chant;
                hits = action === 1 ? 1 + split : t.e08.voices - split;
            }
            break;
        }
        case 'e11':
            counter = remainingBones(hp, maxHp, t.e11.bones);
            if (action === 2) {
                extra = t.e11.boneDamage;
                hits = counter;
            }
            break;
        case 'e14':
            if (action === 0) nextArmor = t.e14.cover;
            exposed = action === 2;
            if (!plan)
                counter = SIGN_ORDERS[(lap + Number(step === 2)) % SIGN_ORDERS.length][(step + 1) % 3];
            break;
        case 'e15':
            exposed = step === (splitAxes ? 2 : 0);
            if (splitAxes && step === 3) {
                const catchAxe = cycleAttack(cycle[3]);
                extra = catchAxe.damage;
                hits = catchAxe.hits;
            }
            break;
        case 'b01': {
            if (action === 1) nextArmor = gateArmor(round, book);
            if (action === 2) {
                // The gate may have been raised in the preceding phase.
                const capacity = gateArmor(round - 1, book);
                const remaining = Math.max(0, Math.min(armor, capacity));
                extra = remaining ? Math.ceil((t.b01.rock * remaining) / capacity) : 0;
                gate = { capacity, damage: extra };
                exposed = true;
            }
            break;
        }
        case 'b05': {
            const c = t.b05,
                weight = band(phase, c.plate1, c.plate2, c.plate3);
            if (action === 0) nextArmor = weight;
            if (action === 1) nextArmor = Math.floor(weight / 2);
            if (action === 2) {
                bonus = band(phase, c.weight1, c.weight2, c.weight3);
                recoil = c.backlash;
            }
            break;
        }
        case 'b07': {
            const groupPhase = plan ? bossPhase(round - step, book.phaseTurns) : phase;
            hits = action === 2
                ? (plan ? (groupPhase === 3 ? 2 : 1) : phase)
                : Number(!!plan && groupPhase > 1 && action === 0);
            extra = t.b07.bell;
            exposed = action === 2;
            break;
        }
        case 'b10': {
            const c = t.b10;
            const previousAction = plan?.previousAction ?? (step + cycle.length - 1) % cycle.length;
            const previous = previousAction >= 0 ? cycleAttack(cycle[previousAction]) : undefined;
            if (round > 1 && previous)
                extra = Math.ceil(
                    (previous.damage * previous.hits * band(phase, c.echo1, c.echo2, c.echo3)) / 100
                );
            break;
        }
        case 'b12':
            counter = Math.max(0, Math.floor((maxHp - hp) / t.b12.step) - spent);
            pawn = step >= 3 - phase;
            if (pawn) {
                if (counter > 0) knockdown = true;
                else extra = t.b12.piece;
            }
            break;
    }
    const relief = reliefFor(id, round, book, action);
    const offered = knockdown ? 0 : relief;
    const saved = relieved ? offered : 0;
    const main = base.damage + bonus - (id === 'e01' || id === 'e04' ? saved : 0);
    if (id === 'b12') extra -= saved;
    const secondary = { damage: extra, hits };
    if (before && extra > 0) strikes.push(secondary);
    if (main > 0) strikes.push({ damage: main, hits: base.hits });
    if (!before && extra > 0 && hits > 0) strikes.push(secondary);
    const nextPlan = plan
        ? advanceMonsterActionPlan(view, cycle, book, { step, action, recoil, nextArmor, knockdown })
        : undefined;
    const nextStep = (step + 1) % cycle.length;
    const nextAction = nextPlan?.order[nextStep] ??
        (id === 'e14' ? counter : nextStep);
    const nextPawn = nextStep >= 3 - bossPhase(round + 1, book.phaseTurns);
    const warning =
        id === 'b12' && plan && (!nextPawn || counter > Number(knockdown))
            ? 0
            : reliefFor(id, round + 1, book, nextAction);
    return {
        step,
        action,
        phase,
        strikes,
        gate,
        nextArmor,
        exposed,
        recoil,
        knockdown,
        pawn,
        counter,
        relief,
        offered,
        saved,
        warning,
        nextPlan,
        nextAction,
    };
}
