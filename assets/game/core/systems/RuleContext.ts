import type { GameScenario } from '../content/ScenarioTypes';
import type { ActionResult } from '../RulesTypes';
import type { GameState } from '../state/GameState';
export type FeedbackState = Pick<GameState, 'revision'>;
export type InventoryState = { readonly scenario: Pick<GameScenario, 'id' | 'version'> } & Pick<
    GameState,
    'cards' | 'phase' | 'profession' | 'health' | 'weaponHealth' | 'synthesisRewardBoosts' | 'synthesisMaterialBoostedRecipes'
>;
export type SynthesisState = Pick<
    GameState,
    | 'cards'
    | 'profession'
    | 'health'
    | 'weaponHealth'
    | 'battle'
    | 'phase'
    | 'revision'
    | 'synthesisRewardBoosts'
    | 'synthesisBoostedRecipes'
    | 'synthesisMaterialBoostedRecipes'
>;
export type CombatState = { readonly scenario: Pick<GameScenario, 'enemies' | 'maxHealth'>; readonly maxHealth: number } & Pick<
    GameState,
    'edgeBonus' | 'health' | 'battle' | 'entryTier' | 'phase' | 'fistUnlocks' | 'campSkills' | 'carriedRelics' | 'profession' | 'extractionMap' | 'supplies'
>;
type NodeCompletionState = { readonly scenario: GameScenario } & Pick<
    GameState,
    'expeditionMap' | 'extractionMap' | 'fixedDone' | 'pathIndex' | 'phase' | 'visited'
>;
export type RewardState = Pick<
    GameState,
    'phase' | 'rewards' | 'supplies' | 'discoveryPool' | 'synthesisRewardBoosts' | 'fistUnlocks'
>;
export type ExplorationState = NodeCompletionState & { readonly cards: Readonly<GameState['cards']>; readonly maxHealth: number } &
    Pick<
        GameState,
        | 'day'
        | 'seed'
        | 'carriedRelics'
        | 'relicSlots'
        | 'storedRelics'
        | 'health'
        | 'battle'
        | 'entryTier'
        | 'returnElapsed'
        | 'rewards'
        | 'discoveryPool'
        | 'fistUnlocks'
        | 'route'
        | 'settlement'
        | 'supplies'
        | 'failureReason'
    >;
export type ShelterState = Pick<
    GameState,
    | 'health'
    | 'battle'
    | 'cards'
    | 'day'
    | 'phase'
    | 'campSkills'
    | 'relicShop'
    | 'relicSlots'
    | 'seed'
    | 'weaponHealth'
    | 'settlement'
    | 'storedSupplies'
    | 'storedFoils'
    | 'storedRelics'
    | 'carriedRelics'
    | 'mapClears'
    | 'supplies'
    | 'synthesisRewardBoosts'
    | 'synthesisBoostedRecipes'
    | 'synthesisMaterialBoostedRecipes'
    | 'fistUnlocks'
    | 'edgeBonus'
    | 'route'
    | 'entryTier'
    | 'discoveryPool'
> &
    NodeCompletionState;

export interface Feedback {
    result(ok: boolean, message: string, warning?: boolean): ActionResult;
}
export class RuleFeedback implements Feedback {
    constructor(private readonly state: FeedbackState) {}
    result(ok: boolean, message: string, warning = false): ActionResult {
        if (ok) this.state.revision++;
        return { ok, message, warning };
    }
}
