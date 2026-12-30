import type { NodeKind, Route } from '../content/ScenarioTypes';
import type { ExpeditionMap } from '../content/ExpeditionMap';
import type { ExtractionMap, SectorId } from '../content/ExtractionMap';
import type { EntryTierId } from '../content/EntryTiers';
import type { Profession } from '../content/Professions';
import type { CampRelicId, CampRelicStock, RelicShop } from '../content/GateCamp';
import type { FoundRelics, RelicId } from '../content/ExpeditionRelics';
import type { TaskRewards } from '../content/CampTasks';
import type { Battle, OwnedCard, Phase, Rewards, Settlement } from '../RulesTypes';

export type ReadonlyValue<T> = T extends object
    ? { readonly [Key in keyof T]: ReadonlyValue<T[Key]> }
    : T;

/** Serializable data only. Validation, command execution and disk access have separate owners. */
export const GAME_STATE_VERSION = 6;
/** Older v6 readers accept this many recent steps. The codec stores an optional earlier prefix. */
export const V6_VISIT_WINDOW = 2000;
export interface GameState {
    schemaVersion: typeof GAME_STATE_VERSION;
    scenarioId: string;
    scenarioVersion: number;
    /** Earlier saves of the current chapter have only the magician. */
    profession?: Profession;
    seed: number;
    randomState: number;
    nextId: number;
    phase: Phase;
    day: number;
    mapClears: Record<string, number>;
    taskRewards: TaskRewards;
    supplies: number;
    campSkills?: string[];
    relicShop: RelicShop;
    relicSlots: number;
    storedRelics?: CampRelicStock;
    carriedRelics: CampRelicId[];
    entryTier: EntryTierId | null;
    health: number;
    weaponHealth: number;
    cards: OwnedCard[];
    storedSupplies?: Record<string, number>;
    /** Subset of storedSupplies. A zero count preserves a past foil acquisition. */
    storedFoils?: Record<string, number>;
    route: Route | null;
    expeditionMap: ExpeditionMap | null;
    extractionMap?: ExtractionMapProgress | null;
    fixedDone: boolean;
    pathIndex: number;
    visited: NodeKind[];
    discoveryPool?: string[];
    fistUnlocks?: string[];
    edgeBonus?: number;
    synthesisRewardBoosts?: Record<string, number>;
    synthesisBoostedRecipes?: string[];
    synthesisMaterialBoostedRecipes?: string[];
    battle: Battle | null;
    rewards: Rewards | null;
    settlement: Settlement | null;
    failureReason: string;
    revision: number;
    run: number;
    returnElapsed: number;
}

export interface ExtractionMapProgress {
    readonly map: ExtractionMap;
    stage: number;
    /** Owned by this expedition only. A pending draw is persisted before the first click. */
    foundRelics?: FoundRelics;
    /** Relics brought down from earlier floors, excluding the equipped camp relic. */
    relicCountAtEntry?: number;
    relicOffer?: RelicId[];
    currentNodeId: string;
    activeNode: string | null;
    revealedSectors: SectorId[];
    exploredNodeIds: string[];
    clearedNodeIds: string[];
    /** Resolved reward rooms. Settling a rift never adds a claim. */
    claimedNormalNodeIds: string[];
    breachCount: number;
    /** Number of regular/elite battles completed in this map (drives dynamic encounter pool). */
    battlesCompleted: number;
    bossDefeated: boolean;
    /** Consumed before leaving. 'remove' is a spent fire in older saves only. */
    restAction?: 'heal' | 'upgrade' | 'remove';
}
