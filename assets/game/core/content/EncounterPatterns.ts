import type traits from '../../../config/gameplay/suit-traits.json';

export type EncounterBook = typeof traits;
export type MonsterId = keyof EncounterBook['traits'];
export type CycleStep = number | readonly number[];
export interface SuitAttack {
    readonly damage: number;
    readonly hits: number;
}
export interface MonsterTurn {
    id: MonsterId;
    round: number;
    hp: number;
    maxHp: number;
    armor: number;
    paired: boolean;
    companionAlive: boolean;
    spent: number;
    relieved: boolean;
}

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

export function reliefFor(id: MonsterId, round: number, book: EncounterBook): number {
    if (id === 'e01' && round % 4 === 2) return book.traits.e01.relief;
    if (id === 'e04' && round % 4 === 3) return book.traits.e04.relief;
    if (id === 'b12' && round % book.traits.b12.cuePeriod === 0) return book.traits.b12.relief;
    return 0;
}

const draws = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 2, 0],
    [1, 0, 2],
    [2, 0, 1],
    [2, 1, 0],
] as const;
const band = (phase: number, a: number, b: number, c: number) =>
    phase === 1 ? a : phase === 2 ? b : c;

/** Shared with the workshop. The monster sees its own state, never the player's hand or resources. */
export function projectMonsterTurn(
    view: MonsterTurn,
    cycle: readonly CycleStep[],
    book: EncounterBook
) {
    const { id, round, hp, maxHp, armor, paired, companionAlive, spent, relieved } = view;
    const t = book.traits,
        step = (round - 1) % cycle.length,
        lap = Math.floor((round - 1) / cycle.length);
    const phase = id[0] === 'b' ? Math.min(3, 1 + Math.floor((round - 1) / book.phaseTurns)) : 1;
    const action = id === 'e14' ? draws[lap % draws.length][step] : step;
    const base = cycleAttack(cycle[action]);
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
    switch (id) {
        case 's01':
            break;
        case 's02':
            exposed = step === 1;
            break;
        case 's03':
            if (step === 2) extra = t.s03.snap;
            break;
        case 's04':
            if (!step) nextArmor = !paired ? t.s04.cover : companionAlive ? t.s04.pairCover : 0;
            break;
        case 's05':
            if (step === 1) extra = t.s05.sand;
            break;
        case 's06':
            if (step === 1) {
                exposed = true;
                extra = !paired ? t.s06.tusk : companionAlive ? t.s06.pairTusk : 0;
            }
            break;
        case 's07':
            if (!step) nextArmor = t.s07.cover;
            break;
        case 's08':
            if (!step) nextArmor = t.s08.cover;
            exposed = step === 1;
            break;
        case 's09':
            extra = t.s09.echo;
            hits = step;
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
            if (step === 1) nextArmor = t.s13.cover;
            break;
        case 's14':
            if (step === 2) recoil = t.s14.recoil;
            break;
        case 's15':
            if (!step) recoil = t.s15.burn;
            if (step === 2) extra = t.s15.ember;
            break;
        case 'e01':
            exposed = step === 1;
            break;
        case 'e02':
            if (step === 2) {
                extra = t.e02.rune;
                hits = 2;
                recoil = t.e02.backlash;
            }
            break;
        case 'e03':
            if (!step) nextArmor = t.e03.shell;
            if (step === 1 && !armor) recoil = t.e03.backlash;
            break;
        case 'e04':
            exposed = step === 2;
            break;
        case 'e06':
            if (!step) nextArmor = t.e06.cover;
            if (step === 2) nextArmor = Math.ceil(t.e06.cover / 2);
            break;
        case 'e07': {
            const c = t.e07;
            counter = Math.min(c.heatCap, lap);
            if (!step) nextArmor = Math.max(0, c.cover - counter * c.melt);
            if (step === 2) {
                bonus = counter * c.heat;
                recoil = c.backlash;
            }
            break;
        }
        case 'e08':
            if (step === 1 || step === 2) {
                extra = t.e08.chant;
                hits = step === 1 ? 1 : t.e08.voices;
            }
            break;
        case 'e11':
            counter = Math.max(0, Math.ceil((hp * (t.e11.bones + 1)) / maxHp) - 1);
            if (step === 2) {
                extra = t.e11.boneDamage;
                hits = counter;
            }
            break;
        case 'e14':
            if (action === 0) nextArmor = t.e14.cover;
            exposed = action === 2;
            counter = draws[(lap + Number(step === 2)) % draws.length][(step + 1) % 3];
            break;
        case 'e15':
            exposed = step === 0;
            break;
        case 'b01': {
            const c = t.b01;
            if (step === 1) nextArmor = band(phase, c.gate1, c.gate2, c.gate3);
            if (step === 2) {
                exposed = true;
                if (armor > 0) extra = c.rock;
            }
            break;
        }
        case 'b05': {
            const c = t.b05,
                weight = band(phase, c.plate1, c.plate2, c.plate3);
            if (step === 0) nextArmor = weight;
            if (step === 1) nextArmor = Math.floor(weight / 2);
            if (step === 2) {
                bonus = band(phase, c.weight1, c.weight2, c.weight3);
                recoil = c.backlash;
            }
            break;
        }
        case 'b07':
            if (step === 2) {
                extra = t.b07.bell;
                hits = phase;
                exposed = true;
            }
            break;
        case 'b10': {
            const c = t.b10;
            const previous = cycleAttack(cycle[(step + cycle.length - 1) % cycle.length]);
            if (round > 1)
                extra = Math.ceil(
                    (previous.damage * previous.hits * band(phase, c.echo1, c.echo2, c.echo3)) / 100
                );
            break;
        }
        case 'b12':
            counter = Math.max(0, Math.floor((maxHp - hp) / t.b12.step) - spent);
            if (step >= 3 - phase) {
                if (counter > 0) knockdown = true;
                else extra = t.b12.piece;
            }
            break;
    }
    const offered = knockdown ? 0 : reliefFor(id, round, book);
    const saved = relieved ? offered : 0;
    const main = base.damage + bonus - (id === 'e01' || id === 'e04' ? saved : 0);
    if (id === 'b12') extra -= saved;
    const secondary = { damage: extra, hits };
    if (before && extra > 0) strikes.push(secondary);
    if (main > 0) strikes.push({ damage: main, hits: base.hits });
    if (!before && extra > 0 && hits > 0) strikes.push(secondary);
    return {
        step,
        action,
        phase,
        strikes,
        nextArmor,
        exposed,
        recoil,
        knockdown,
        counter,
        offered,
        saved,
        warning: reliefFor(id, round + 1, book),
    };
}
