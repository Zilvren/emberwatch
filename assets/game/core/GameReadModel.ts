import type { SuitPreview } from './state/SuitState';
import type { GameState, ReadonlyValue } from './state/GameState';
import type { GameScenario } from './content/ScenarioTypes';
import type { GameContent } from './content/ContentRegistry';
import type { StartingRelic } from './content/StartingRelics';
import type { CardConditionState } from './content/CardCatalog';
import type { CombatCard, OwnedCard } from './RulesTypes';
import type { CombatEvent } from './state/CombatEvents';

type VisibleState = Pick<
    GameState,
    | 'phase'
    | 'profession'
    | 'edgeBonus'
    | 'day'
    | 'mapClears'
    | 'taskRewards'
    | 'supplies'
    | 'campSkills'
    | 'relicShop'
    | 'relicSlots'
    | 'storedRelics'
    | 'carriedRelics'
    | 'entryTier'
    | 'health'
    | 'cards'
    | 'storedSupplies'
    | 'storedFoils'
    | 'route'
    | 'expeditionMap'
    | 'extractionMap'
    | 'fixedDone'
    | 'pathIndex'
    | 'visited'
    | 'discoveryPool'
    | 'battle'
    | 'rewards'
    | 'settlement'
    | 'failureReason'
    | 'defeatLoot'
    | 'revision'
    | 'run'
>;

/** Independent of the concrete game. Views may read projections and query eligibility, never issue commands here. */
export type GameReadModel = ReadonlyValue<
    VisibleState & {
        maxHealth: number;
        lowHealth: boolean;
        carriedCards: OwnedCard[];
        supplySlots: Record<OwnedCard['zone'], (OwnedCard | undefined)[]>;
        baseWeight: number;
        overflowWeight: number;
        usableCards: OwnedCard[];
        currentNode: string;
        canChooseMapExit: boolean;
        canDescendDeeper: boolean;
        canChallengeBoss: boolean;
        canCancelSuitPlay: boolean;
        incomingDamage: number;
        strength: number;
        lastCombatEvents: readonly CombatEvent[];
        startingRelics: readonly StartingRelic[];
        scenario: GameScenario;
        content: GameContent;
    }
> & {
    /** null is a hand with no aim. Only a live slot may contribute target-side modifiers. */
    suitPreview(card: Readonly<CombatCard>, target?: number | null): SuitPreview | undefined;
    warriorPreview(card: Readonly<CombatCard>, slot?: number):
        { damage?: number; bloodErosionDamage?: number; block?: number } | undefined;
    cardBlocked(card: Readonly<CombatCard>): string;
    cardConditionState(card: Readonly<CombatCard>): CardConditionState;
    rewardCardBlocked(kind: string): string;
    rewardZone(kind: string): OwnedCard['zone'];
    supplyMoveBlocked(card: Readonly<OwnedCard>, to: OwnedCard['zone']): string;
    supplyDropBlocked(id: string, to: OwnedCard['zone'], slot: number): string;
    attackDamage(kind: string, target?: number | null, id?: string): number;
    cardCost(kind: string, id?: string): number;
};
