import limits from '../../config/gameplay/limits.json';
import { CardKind } from './content/CardTypes';
import type { WarriorRule, FistMove } from './content/CardTypes';
import type { SuitBattleState } from './state/SuitState';
import type { BattleEnemy } from './state/EnemyState';
import type { NodeKind } from './content/ScenarioTypes';
export type { CardDefinition, CardKind } from './content/CardTypes';
export type { NodeKind, Route } from './content/ScenarioTypes';
export type { Phase } from './state/GamePhase';
export const MAX_SUPPLY_POINTS = limits.inventory.supplies;
// The safe box occupies the original inventory zone, including in existing saves.
export const SAFE_BOX_ZONE = 'overflow' as const;
export const BAG_CAPACITY = limits.inventory.bagCapacity;
export const SAFE_BOX_CAPACITY = limits.inventory.safeBoxCapacity;
export interface OwnedCard {
    /** Base move submitted for this specific gauntlet. */
    boundMove?: CardKind;
    id: string;
    kind: CardKind;
    zone: 'base' | typeof SAFE_BOX_ZONE;
    packedWeight?: number;
    foil?: true;
    bagSlot?: number;
    selected: boolean;
    found: boolean;
}
export interface CombatCard {
    boundMove?: CardKind;
    comboEligible?: true;
    free?: true;
    damageBonus?: number;
    id: string;
    kind: CardKind;
    origin?: string;
    temporary: boolean;
}
export type WarriorSelection = 'adapt' | 'adapt-more' | 'trade' | 'fetchWeapon' | 'copyAttack'
    | 'surprise' | 'lastRetrieve' | 'retrieve' | 'continue-combo' | 'switch-result';
export interface WarriorBattle {
    powers: Partial<Record<WarriorRule, number>>;
    armor: number;
    pendingArmor: number;
    chargeProgress: number;
    charges: number;
    freeWeapons: number;
    temporaryPlays: number;
    wrathBonus: number;
    nextDraw: number;
    nextStamina: number;
    generated: number;
    turnStrength: number;
    attacks: number;
    firstAttack?: CombatCard;
    playedMove?: boolean;
    playedPair?: boolean;
    freeCards?: string[];
    shocks?: number[];
}
export type CombatCardChoice =
    | { mode: 'warrior'; action: WarriorSelection; ids: string[]; sourceId?: string; amount?: number }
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
    warrior?: WarriorBattle;
    /** Origins consumed by crafting after this battle was dealt. */
    spentMaterials?: Pick<OwnedCard, 'id' | 'kind' | 'boundMove'>[];
    suit?: SuitBattleState;
    /** Pending printed-card effects on a deck without the magician's innate die. */
    cardEffects?: SuitBattleState;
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
    attackedThisTurn?: boolean;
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
    /** Extra player turns already taken while current opponents kept their intent. */
    skippedEnemyTurns?: number;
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
    /** The pack was opened. Restore its list instead of replaying the scene or rerolling. */
    packOpened?: true;
    discovery?: true;
    guaranteedFinisher?: CardKind;
    nextCards?: CardKind[];
    /** Indexed by the supply row, even while the battle row is in front. */
    supplyFoils?: boolean[];
    /** Already rolled before a pool change. Valid only on this reward screen. */
    priorOffers?: CardKind[];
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
