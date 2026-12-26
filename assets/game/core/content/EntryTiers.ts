import camp from '../../../config/gameplay/camp.json';
import { freezeData } from './ImmutableData';

export type EntryTierId = keyof typeof camp.entryTiers;
export interface EntryTier {
    id: EntryTierId;
    name: string;
    cost: number;
    stamina: number;
}
export const ENTRY_TIER_IDS = Object.freeze(Object.keys(camp.entryTiers) as EntryTierId[]);
export const ENTRY_TIERS = freezeData(
    ENTRY_TIER_IDS.reduce(
        (tiers, id) => {
            tiers[id] = { id, ...camp.entryTiers[id] };
            return tiers;
        },
        {} as Record<EntryTierId, Readonly<EntryTier>>
    )
);

export function entryTier(id: unknown): Readonly<EntryTier> | undefined {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(ENTRY_TIERS, id)
        ? ENTRY_TIERS[id as EntryTierId]
        : undefined;
}
export function affordableEntryTier(supplies: number): EntryTierId {
    return (camp.autoEntry as EntryTierId[]).find((id) => supplies >= ENTRY_TIERS[id].cost) ?? 'emergency';
}
