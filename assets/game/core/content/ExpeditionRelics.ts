import extraction from '../../../config/gameplay/extraction.json';
import { campRelic, type CampRelicId } from './GateCamp';
import { relicActive } from './WorldText';
import { renderText } from './RuleText';
import { Random } from '../Random';
import { extractionNodeSeed } from './ExtractionMap';

export const RELIC_CHEST_CHOICES = 3;
export const RELIC_CHEST = extraction.relicChest;
export type FieldRelicId = keyof typeof RELIC_CHEST.items;
export type RelicId = CampRelicId | FieldRelicId;
export type FoundRelics = Partial<Record<RelicId, number>>;
type Loadout = {
    readonly carriedRelic?: CampRelicId;
    readonly extractionMap?: { readonly foundRelics?: Readonly<FoundRelics> } | null;
};

export function isFieldRelic(id: unknown): id is FieldRelicId {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(RELIC_CHEST.items, id);
}
export function isRelicId(id: unknown): id is RelicId {
    return isFieldRelic(id) || !!campRelic(id);
}

export function relicInfo(id: RelicId, count = 1) {
    if (!isFieldRelic(id)) return campRelic(id)!;
    const item = RELIC_CHEST.items[id];
    return {
        id,
        name: item.name,
        effect: renderText(item.effect, { amount: item.amount * count }),
    };
}

export function hasRelic(state: Loadout, id: CampRelicId): boolean {
    return state.carriedRelic === id || !!state.extractionMap?.foundRelics?.[id];
}

export function relicBonus(state: Loadout, id: FieldRelicId): number {
    return (state.extractionMap?.foundRelics?.[id] ?? 0) * RELIC_CHEST.items[id].amount;
}

/** The chest has its own deterministic draw. Opening it cannot reroll encounters or cards.
 * If fewer than three new items remain, only numeric field effects may repeat across floors. */
export function offerRelics(
    mapSeed: number,
    carried: CampRelicId | undefined,
    found: FoundRelics = {},
    nodeId?: string
): RelicId[] {
    // Legacy floors had one chest and used the map seed alone.
    const seed = nodeId ? Math.imul(extractionNodeSeed(mapSeed, nodeId), 0x9e3779b9) : mapSeed;
    const rng = new Random((seed ^ 0x72656c69) >>> 0 || 1);
    const pool = RELIC_CHEST.pool
        .filter(isRelicId)
        .filter((id) => isFieldRelic(id) || relicActive(campRelic(id)!));
    const fresh = pool.filter((id) => id !== carried && !found[id]);
    const repeats = pool.filter((id) => isFieldRelic(id) && !!found[id]);
    const offer = rng.shuffle(fresh).concat(rng.shuffle(repeats)).slice(0, RELIC_CHEST_CHOICES);
    if (new Set(offer).size !== RELIC_CHEST_CHOICES) throw Error('Invalid relic chest pool');
    return offer;
}
