import type { GameReadModel } from '../../core/GameReadModel';
import type { OwnedCard } from '../../core/RulesTypes';
import { SAFE_BOX_ZONE } from '../../core/RulesTypes';
import { effectSummary } from '../../core/content/CardCatalog';
import { phrases } from '../../core/content/GameText';
const say = phrases('InventoryViewModel');

export type BagFilter = 'all' | 'deck' | 'overflow' | 'found' | 'supplies';
export type BagSort = 'original' | 'name' | 'cost' | 'weight';

export function supplyTransferView(card: Readonly<OwnedCard>, game: GameReadModel) {
    const secure = card.zone === 'base';
    return {
        actionId: secure ? 'secure-supply' : 'unsecure-supply',
        label: secure ? say('toSafe') : say('toBag'),
        blocked: game.supplyMoveBlocked(card, secure ? SAFE_BOX_ZONE : 'base'),
    };
}

export function packedSupplyStacks(cards: readonly Readonly<OwnedCard>[], game: GameReadModel) {
    const stacks = new Map<string, { card: Readonly<OwnedCard>; count: number }>();
    for (const card of cards) {
        const weight = card.packedWeight ?? game.content.cards[card.kind].weight;
        const key = `${card.zone}/${card.kind}/${weight}`;
        const stack = stacks.get(key);
        if (stack) stack.count++;
        else stacks.set(key, { card, count: 1 });
    }
    return Array.from(stacks.values());
}

export function visibleInventory(
    game: GameReadModel,
    filter: BagFilter,
    sort: BagSort
): Readonly<OwnedCard>[] {
    const source = filter === 'supplies' ? game.carriedCards : game.cards;
    const cards = source.filter(
        (card) =>
            filter === 'all' || filter === 'supplies' ||
            (filter === 'overflow' ? card.zone === SAFE_BOX_ZONE
                : game.content.cards[card.kind].role !== 'supply' && (filter === 'found' ? card.found : !card.found))
    );
    if (sort !== 'original')
        cards.sort((a, b) => {
            const first = game.content.cards[a.kind],
                second = game.content.cards[b.kind];
            if (sort === 'name') return first.name.localeCompare(second.name, 'zh-CN');
            if (sort === 'weight') return (b.packedWeight ?? second.weight) - (a.packedWeight ?? first.weight);
            return first.cost - second.cost;
        });
    return cards;
}
export function inventoryCardView(card: Readonly<OwnedCard>, game: GameReadModel) {
    const definition = game.content.cards[card.kind];
    if (definition.role === 'supply') {
        const canDiscard = game.phase === 'rewards' || game.phase === 'rest';
        return {
            name: definition.name,
            status: card.zone === SAFE_BOX_ZONE ? say('safe') : say('bag'),
            effect: effectSummary(definition, game.content.cards),
            canToggle: false,
            toggleLabel: '',
            toggleHint: card.zone === SAFE_BOX_ZONE
                ? say('protected')
                : say('vulnerable'),
            canDiscard,
            discardLabel: canDiscard ? say('discard') : say('readonly'),
        };
    }
    return {
        name: definition.name,
        status: card.found ? say('found') : say('starter'),
        effect: effectSummary(definition, game.content.cards),
        canToggle: false,
        toggleLabel: '',
        toggleHint: say('entersBattle'),
        canDiscard: false,
        discardLabel: say('readonly'),
    };
}
