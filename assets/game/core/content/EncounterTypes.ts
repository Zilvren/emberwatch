import type traits from '../../../config/gameplay/suit-traits.json';

export interface MonsterActionPlan {
    order: readonly number[];
    randomState: number;
    previousAction: number;
    alternate: boolean;
    openingHp: number;
    openingArmor: number;
}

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
    group?: string;
    companionAlive: boolean;
    spent: number;
    relieved: boolean;
    plan?: Readonly<MonsterActionPlan>;
}
