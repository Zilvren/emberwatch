import { SaveRepository, type SaveStorage, type SaveLoad } from './SaveRepository';
import { phrases } from '../core/content/GameText';
import { GameSession } from '../application/GameSession';
import {
    SLOT_IDS,
    type JourneyAction,
    type JourneySlot,
    type SlotId,
} from '../application/RunPersistence';

const say = phrases('SaveRepository');
// Slot generations are independent of the campaign and serialized state versions.
export const FOUR_SUIT_SAVE_KEY = 'the-end.run.four-suit.v6';
const slotKey = (id: SlotId) => (id === 1 ? FOUR_SUIT_SAVE_KEY : FOUR_SUIT_SAVE_KEY + '.slot' + id);
const retiredSlots = [
    'the-end.run.v1',
    'the-end.run.four-suit.v1',
    'the-end.run.four-suit.v2',
    'the-end.run.four-suit.v3',
    'the-end.run.four-suit.v4',
    'the-end.run.four-suit.v5',
];

/** Only live sessions use this adapter. Workshop trials do not touch player storage. */
export class FourSuitSaves extends SaveRepository {
    constructor(
        private readonly primaryStore: SaveStorage,
        id: SlotId = 1
    ) {
        super(primaryStore, slotKey(id));
    }

    load(): SaveLoad {
        const current = super.load();
        for (const slot of retiredSlots) {
            for (const key of [slot, slot + '.backup']) {
                try {
                    this.primaryStore.removeItem?.(key);
                } catch {
                    // Keep cleaning the other keys and preserve any current-slot warning.
                    if (!current.warning) {
                        this.indicator = 'warning';
                        this.warning = current.warning = say('cleanup');
                    }
                }
            }
        }
        return current;
    }
}

/** Listing slots is strictly read-only. Even retired-key cleanup waits until actual play. */
export class JourneySlots {
    private readonly snapshots = new Map<SlotId, [string | null, string | null]>();
    constructor(private readonly storage: SaveStorage) {}

    private bytes(id: SlotId): [string | null, string | null] {
        const key = slotKey(id);
        return [this.storage.getItem(key), this.storage.getItem(key + '.backup')];
    }
    list(): JourneySlot[] {
        this.snapshots.clear();
        return SLOT_IDS.map((id) => {
            const repo = new SaveRepository(this.storage, slotKey(id));
            const { state, warning, recovered } = repo.load();
            if (state || !warning) {
                try {
                    this.snapshots.set(id, this.bytes(id));
                } catch {
                    return { id, progress: null, warning: say('unavailable') };
                }
            }
            return {
                id,
                warning,
                progress: state && {
                    day: state.day,
                    phase: state.phase,
                    profession: state.profession,
                    recovered,
                    savedAt: repo.savedAt,
                },
            };
        });
    }

    open(id: SlotId, action: JourneyAction): GameSession {
        const before = this.snapshots.get(id);
        if (!before) throw new Error(say('unavailable'));
        const current = this.bytes(id);
        if (current.some((value, i) => value !== before[i]))
            throw new Error(say('changedElsewhere'));
        const repo = new FourSuitSaves(this.storage, id);
        if (action === 'continue') {
            const session = new GameSession(undefined, repo);
            if (!session.restored) throw new Error(session.saveWarning || say('unavailable'));
            return session;
        }
        const loaded = repo.load();
        if (
            (!loaded.state && loaded.warning && repo.indicator === 'danger') ||
            !!loaded.state !== (action === 'replace')
        )
            throw new Error(say('changedElsewhere'));
        const session = new GameSession(undefined, repo, undefined, false, undefined, 'new');
        if (!session.checkpoint()) throw new Error(session.saveWarning || say('failed'));
        return session;
    }
}
