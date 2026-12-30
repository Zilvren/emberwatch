import { SaveRepository, type SaveStorage, type SaveLoad } from './SaveRepository';
import { phrases } from '../core/content/GameText';

const say = phrases('SaveRepository');
// Slot generations are independent of the campaign and serialized state versions.
export const FOUR_SUIT_SAVE_KEY = 'the-end.run.four-suit.v6';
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
    constructor(private readonly primaryStore: SaveStorage) {
        super(primaryStore, FOUR_SUIT_SAVE_KEY);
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
