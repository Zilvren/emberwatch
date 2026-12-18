import type {
    CombatState,
    InventoryState,
    RewardState,
    ShelterState,
    FeedbackState,
} from '../assets/game/core/systems/RuleContext';
import type { GameReadModel } from '../assets/game/core/GameReadModel';
declare const combat: CombatState,
    inventory: InventoryState,
    reward: RewardState,
    settlement: ShelterState,
    feedback: FeedbackState,
    view: GameReadModel;
combat.health = 9;
inventory.cards = [];
// @ts-expect-error The bag does not own the wallet.
inventory.supplies = 2;
// @ts-expect-error Rewards settle via ports and cannot modify the map.
reward.extractionMap = null;
// @ts-expect-error Combat reports victory but cannot grant its own drops.
combat.rewards = null;
// @ts-expect-error Combat cannot alter permanent inventory.
combat.cards = [];
// @ts-expect-error Inventory cannot advance the route.
inventory.pathIndex = 2;
// @ts-expect-error Rewards cannot repair player health.
reward.health = 10;
// @ts-expect-error Returning to camp cannot award the departure task.
settlement.taskRewards = {};
// @ts-expect-error Feedback can only change revision.
feedback.supplies = 10;
// @ts-expect-error UI state is deeply readonly.
view.battle!.hp = 0;
// @ts-expect-error UI has no mutation command.
view.play('card-1');

// @ts-expect-error A projection cannot edit the underlying enemy plan.
view.content.enemies.plans['ash-moth'].attack = 1;
// @ts-expect-error A combat module cannot mutate shared definitions.
combat.scenario.enemies['ash-moth'].title = 'override';
// @ts-expect-error Player lookups do not own map progress.
view.extractionMap!.clearedNodeIds.push('room');
