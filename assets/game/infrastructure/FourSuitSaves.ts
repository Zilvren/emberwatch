import { SaveRepository, type SaveStorage, type SaveLoad } from './SaveRepository';
import { FOUR_SUIT_SCENARIO } from '../core/content/GameScenario';
import { validateGameState } from '../core/state/SaveValidation';

/** New profession rules use an independent slot, preserving any trip under the old rules. */
export class FourSuitSaves extends SaveRepository {
    constructor(private readonly primaryStore: SaveStorage) {
        super(primaryStore, 'the-end.run.four-suit.v4');
    }
    load(): SaveLoad {
        const current = super.load();
        if (current.state || current.warning) return current;
        for (const previousKey of [
            'the-end.run.four-suit.v3',
            'the-end.run.four-suit.v2',
            'the-end.run.four-suit.v1',
        ]) {
            if (
                this.primaryStore.getItem(previousKey) === null &&
                this.primaryStore.getItem(previousKey + '.backup') === null
            )
                continue;
            const previous = new SaveRepository(this.primaryStore, previousKey).load().state;
            if (
                !previous ||
                (previous.phase !== 'shelter' && previous.phase !== 'failure') ||
                previous.scenarioVersion !== FOUR_SUIT_SCENARIO.version
            )
                return current;
            this.save(previous);
            return { state: previous, recovered: false, warning: this.warning };
        }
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
