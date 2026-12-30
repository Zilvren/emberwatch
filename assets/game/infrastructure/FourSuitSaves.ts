import { SaveRepository, type SaveStorage, type SaveLoad } from './SaveRepository';
import { phrases } from '../core/content/GameText';

const say = phrases('SaveRepository');
export const FOUR_SUIT_SAVE_KEY = 'the-end.run.four-suit.v5';
const retiredSlots = [
    'the-end.run.v1',
    'the-end.run.four-suit.v1',
    'the-end.run.four-suit.v2',
    'the-end.run.four-suit.v3',
    'the-end.run.four-suit.v4',
];

/** Only live sessions use this adapter. Workshop trials do not touch player storage. */
export class FourSuitSaves extends SaveRepository {
    constructor(private readonly primaryStore: SaveStorage) {
        super(primaryStore, FOUR_SUIT_SAVE_KEY);
    }

    load(): SaveLoad {
        const current = super.load();
        try {
            for (const key of retiredSlots) {
                this.primaryStore.removeItem?.(key);
                this.primaryStore.removeItem?.(key + '.backup');
            }
        } catch {
            // An unavailable store must not prevent loading or backing up the current slot.
            if (!current.warning) {
                this.indicator = 'warning';
                this.warning = current.warning = say('cleanup');
            }
        }
        return current;
    }
}
