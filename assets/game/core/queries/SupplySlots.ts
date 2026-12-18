import type { CardDefinition } from '../content/CardCatalog';
import { BAG_CAPACITY, SAFE_BOX_CAPACITY, SAFE_BOX_ZONE, type OwnedCard } from '../RulesTypes';

export type BagZone = OwnedCard['zone'];
export const BAG_ZONES: readonly BagZone[] = ['base', SAFE_BOX_ZONE];
export const SLOT_COUNT = { base: BAG_CAPACITY, [SAFE_BOX_ZONE]: SAFE_BOX_CAPACITY };
export type SupplySort = 'original' | 'name' | 'weight';

/** Unpositioned cards from old saves or new pickups occupy the first available cells in pickup order. */
export function supplySlots<T extends Readonly<OwnedCard>>(
    cards: readonly T[],
    definitions: Readonly<Record<string, Pick<CardDefinition, 'role'>>>
) {
    const slots: Record<BagZone, (T | undefined)[]> = {
        base: Array.from({ length: BAG_CAPACITY }),
        [SAFE_BOX_ZONE]: Array.from({ length: SAFE_BOX_CAPACITY }),
    };
    const waiting: T[] = [];
    for (const card of cards) {
        if (definitions[card.kind].role !== 'supply') continue;
        if (card.bagSlot === undefined) waiting.push(card);
        else slots[card.zone][card.bagSlot] = card;
    }
    for (const card of waiting) {
        const cells = slots[card.zone];
        cells[cells.indexOf(undefined)] = card;
    }
    return slots;
}
