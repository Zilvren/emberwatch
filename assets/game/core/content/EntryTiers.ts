import camp from '../../../config/gameplay/camp.json';

export const BASE_STAMINA = camp.departure.stamina;
// Only trips already in progress can have a non-standard v6 budget.
const legacy = { emergency: 1, low: 2, standard: BASE_STAMINA, high: 4 };
export type EntryTierId = keyof typeof legacy;
export function entryTier(id: unknown): number | undefined {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(legacy, id)
        ? legacy[id as EntryTierId] : undefined;
}
