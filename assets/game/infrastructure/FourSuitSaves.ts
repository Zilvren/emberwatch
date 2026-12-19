import { SaveRepository, type SaveStorage, type SaveLoad } from './SaveRepository';
import { FOUR_SUIT_SCENARIO } from '../core/content/GameScenario';
import { validateGameState } from '../core/state/SaveValidation';

/** A new chapter never writes to the old slot, even after an explicit restart. */
export class FourSuitSaves extends SaveRepository {
    constructor(private readonly primaryStore: SaveStorage) {
        super(primaryStore, 'the-end.run.four-suit.v1');
    }
    load(): SaveLoad {
        const current = super.load();
        if (current.state || current.warning) return current;
        const old = new SaveRepository(this.primaryStore).load().state;
        if (!old || old.scenarioId !== FOUR_SUIT_SCENARIO.id || old.scenarioVersion !== 1)
            return current;
        // An unfinished expedition keeps its precise combat state in the original slot.
        if (old.phase !== 'shelter' && old.phase !== 'failure') return current;
        const camp = validateGameState(
            {
                ...old,
                scenarioVersion: FOUR_SUIT_SCENARIO.version,
                health: old.phase === 'failure' ? 0 : FOUR_SUIT_SCENARIO.initialHealth,
                cards: [],
                battle: null,
                rewards: null,
                discoveryPool: undefined,
                entryTier: null,
                carriedRelic: undefined,
                fixedDone: false,
                visited: [],
                route: null,
                pathIndex: 0,
                expeditionMap: null,
                extractionMap: null,
                returnElapsed: 0,
                fistUnlocks: undefined,
                synthesisRewardBoosts: {},
                synthesisBoostedRecipes: [],
                synthesisMaterialBoostedRecipes: [],
                revision: old.revision + 1,
            },
            this.content.cards
        );
        this.save(camp);
        return { state: camp, recovered: false, warning: this.warning };
    }
}
