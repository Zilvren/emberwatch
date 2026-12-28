import extraction from '../../../config/gameplay/extraction.json';
import { campRelic, RELIC_POOL, type CampRelicId } from './GateCamp';
import { renderText } from './RuleText';
import { Random } from '../Random';
import { extractionNodeSeed } from './ExtractionMap';

export const RELIC_CHEST_CHOICES = 3;
export const RELIC_CHEST = extraction.relicChest;
export type FieldRelicId = keyof typeof RELIC_CHEST.items;
export type RelicId = CampRelicId | FieldRelicId;
export type FoundRelics = Partial<Record<RelicId, number>>;
type Loadout = {
    readonly carriedRelics?: readonly CampRelicId[];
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
    return (state.carriedRelics?.indexOf(id) ?? -1) >= 0 || !!state.extractionMap?.foundRelics?.[id];
}

export function relicBonus(state: Loadout, id: FieldRelicId): number {
    const carried = (state.carriedRelics?.indexOf(id) ?? -1) >= 0 ? 1 : 0;
    return (carried + (state.extractionMap?.foundRelics?.[id] ?? 0)) * RELIC_CHEST.items[id].amount;
}

/** The chest has its own deterministic draw. Opening it cannot reroll encounters or cards.
 * If fewer than three new items remain, only numeric field effects may repeat across floors. */
export function offerRelics(
    mapSeed: number,
    carried: readonly CampRelicId[] | CampRelicId = [],
    found: FoundRelics = {},
    nodeId?: string
): RelicId[] {
    // Legacy floors had one chest and used the map seed alone.
    const seed = nodeId ? Math.imul(extractionNodeSeed(mapSeed, nodeId), 0x9e3779b9) : mapSeed;
    const rng = new Random((seed ^ 0x72656c69) >>> 0 || 1);
    const equipped = typeof carried === 'string' ? [carried] : carried;
    const pool = RELIC_POOL.filter(id => equipped.indexOf(id) < 0);
    const fresh = pool.filter((id) => !found[id]);
    const repeats = pool.filter((id) => isFieldRelic(id) && !!found[id]);
    // A workshop pool can have only three stackable types, all brought from camp.
    const fallback = RELIC_POOL.filter(id => equipped.indexOf(id) >= 0 && isFieldRelic(id));
    const offer = rng.shuffle(fresh).concat(rng.shuffle(repeats), rng.shuffle(fallback)).slice(0, RELIC_CHEST_CHOICES);
    if (new Set(offer).size !== RELIC_CHEST_CHOICES) throw Error('Invalid relic chest pool');
    return offer;
}
