import type { MonsterId } from '../content/EncounterPatterns';
import type { MonsterActionPlan } from '../content/EncounterOrders';
import { PREVIOUS_TRAITS as traits } from '../content/PreviousEncounters';

export interface ReliefState {
    index: number;
    saved: boolean;
    done: boolean;
    edge: string;
    before: number;
    firstAttack: boolean;
}

export interface CurrentEncounterState {
    version: 2;
    kind: MonsterId;
    round: number;
    acted: boolean;
    group: string;
    slot: number;
    companionAlive: boolean;
    spent: number;
    plan?: MonsterActionPlan;
    cue?: ReliefState;
}
export type EncounterState = CurrentEncounterState | PreviousEncounterState;

export function createEncounterState(id: string, group = '', slot = 0): CurrentEncounterState {
    return {
        version: 2,
        kind: id as MonsterId,
        round: 1,
        acted: false,
        group,
        slot,
        companionAlive: !!group,
        spent: 0,
    };
}

/** Only the selected monster's counters enter the save, including any in-progress card reaction. */
function trait<K extends string, T extends object>(kind: K, fields: T) {
    return { kind, ...fields };
}

function initialTrait(id: string) {
    switch (id) {
        case 's01':
            return trait(id, { shell: true });
        case 's02':
            return trait(id, { unguarded: true });
        case 's03':
            return trait(id, { bitten: '', stumbled: false });
        case 's04':
            return trait(id, { ash: 0 });
        case 's05':
            return trait(id, { sand: true });
        case 's06':
            return trait(id, { sharpened: false });
        case 's07':
            return trait(id, { previousAttack: '', reduced: false });
        case 's08':
            return trait(id, { guards: 0 });
        case 's09':
            return trait(id, { heard: false });
        case 's10':
            return trait(id, { gaps: traits.s10.gaps });
        case 's11':
            return trait(id, { nails: 0, collected: false });
        case 's12':
            return trait(id, { wrapped: '', weakened: 0 });
        case 's13':
            return trait(id, {});
        case 's14':
            return trait(id, { running: 0, struck: false });
        case 's15':
            return trait(id, { shadow: [] as readonly string[] });
        case 'e01':
            return trait(id, { interrupted: false });
        case 'e02':
            return trait(id, { stamp: '', nextStamp: '' });
        case 'e03':
            return trait(id, { locks: 0, broken: false });
        case 'e04':
            return trait(id, { lastPair: '', pair: '' });
        case 'e06':
            return trait(id, { left: [] as readonly string[], side: '', crossed: false });
        case 'e07':
            return trait(id, { forged: 0 });
        case 'e08':
            return trait(id, { named: '', noise: 0 });
        case 'e11':
            return trait(id, { leftSpike: '', rightSpike: '' });
        case 'e14':
            return trait(id, { seals: [] as readonly string[], surcharge: false });
        case 'e15':
            return trait(id, { dealt: 0, defended: false });
        case 'b01':
            return trait(id, { bars: 0, doors: 0, pendingBar: false });
        case 'b05':
            return trait(id, { spent: 0, furnace: 0, strength: 0 });
        case 'b07':
            return trait(id, { ringing: '', learned: '', strike: 0 });
        case 'b10':
            return trait(id, { leftEcho: 0, rightEcho: 0, tunedLeft: false, tunedRight: false });
        case 'b12':
            return trait(id, { position: traits.b12.start, occupied: [] as readonly number[] });
        default:
            throw new Error('没有对应的四面骰怪物机制 ' + id);
    }
}

export type PreviousEncounterState = ReturnType<typeof initialTrait> & {
    version?: never;
    /** Number of the next enemy action. Independent of a player's extra turns. */
    round: number;
    acted: boolean;
    played: number;
    activeAttack: string;
};

export function createPreviousState(id: string): PreviousEncounterState {
    return { ...initialTrait(id), round: 1, acted: false, played: 0, activeAttack: '' };
}
