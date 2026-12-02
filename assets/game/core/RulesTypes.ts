import { CardKind } from './content/CardCatalog';
import type { FistMove } from './content/FistCards';
import type { BattleEnemy } from './content/LabyrinthEnemies';
import { ASHEN_LABYRINTH_SCENARIO, NodeKind } from './content/GameScenario';
export type { CardDefinition, CardKind } from './content/CardCatalog';
export type { NodeKind, Route } from './content/GameScenario';
export type { Phase } from './state/GamePhase';
export const ROUTES = ASHEN_LABYRINTH_SCENARIO.routes;
export const MAX_SUPPLY_POINTS = 1_000_000_000;
// The safe box occupies the original inventory zone, including in existing saves.
export const SAFE_BOX_ZONE = 'overflow' as const;
export const BAG_CAPACITY = 30;
export const SAFE_BOX_CAPACITY = 10;
/** Compatibility export for tools that inspect the first chapter. Runtime views use scenario.nodes. */
export const NODE_NAMES: Record<NodeKind, string> = {};
for (const id of Object.keys(ASHEN_LABYRINTH_SCENARIO.nodes))
    NODE_NAMES[id] = ASHEN_LABYRINTH_SCENARIO.nodes[id].title;
export interface OwnedCard {
    id: string;
    kind: CardKind;
    zone: 'base' | typeof SAFE_BOX_ZONE;
    packedWeight?: number;
    bagSlot?: number;
    selected: boolean;
    found: boolean;
}
export interface CombatCard {
    id: string;
    kind: CardKind;
    origin?: string;
    temporary: boolean;
}
export type CombatCardChoice =
    | { mode: 'discard-to-top' | 'retain-hand' | 'replace-weapon'; ids: string[] }
    | { mode: 'deck-discovery' | 'fist-discovery'; ids: string[] }
    | { mode: 'switch-stance' | 'recover-stamina'; ids: string[]; sourceId: string };

export interface FistBattle {
    moves: FistMove[];
    finisherId?: string;
    lastPlayed?: Pick<CombatCard, 'kind' | 'temporary'>;
    unlockedHere: CardKind[];
    damageBonus: number;
    blockBonus: number;
    counters: (CardKind | { copied: CardKind })[];
    recoveredStamina: boolean;
}

export interface Battle extends BattleEnemy {
    stamina: number;
    maxStamina: number;
    companions?: BattleEnemy[];
    /** Next living slot when a group turn has been saved between two actions. */
    pendingEnemy?: number;
    turn: number;
    block: number;
    draw: CombatCard[];
    hand: CombatCard[];
    discard: CombatCard[];
    weapons?: CombatCard[];
    weapon: CombatCard | null;
    weaponTurns?: Record<string, number>;
    pendingEquip?: string;
    equippedTurn: number;
    gainedStrength?: number;
    rage?: number;
    lastDefenseCardKind?: CardKind;
    /** Saved candidates for an opening or a surviving elite's first exposed core. */
    discovery?: CardKind[];
    attackedThisTurn?: boolean;
    coreExposed?: boolean;
    calm?: CalmBattle;
    fist?: FistBattle;
    cardChoice?: CombatCardChoice;
}
export interface CalmBattle {
    persistent: number;
    temporary: number;
    applied: number;
    limit: number;
    deferred: 'scheduled' | 'extra-turn' | null;
    freeSkill: boolean;
    calibrated: boolean;
    spent: number;
    guardPerLayer: number;
    drawOnDefer: number;
    counter: number;
    retained: string | null;
}
export interface Rewards {
    source: NodeKind;
    supplies: number;
    cards: CardKind[];
    supplyTaken: boolean;
    cardTaken: boolean;
    discovery?: true;
    guaranteedFinisher?: CardKind;
    nextCards?: CardKind[];
}
export interface ActionResult {
    ok: boolean;
    message: string;
    warning?: boolean;
}
/** Loot and maintenance from a return; there is no daily payment. */
export interface Settlement {
    returnedSupplies: number;
    returnedCards: number;
    discoveredCards?: number;
    lostOverflow: string[];
    treatmentCost: number;
    treated: boolean;
    treatmentSpent: number;
}
