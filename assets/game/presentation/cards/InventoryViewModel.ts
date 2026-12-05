import type { GameReadModel } from '../../core/GameReadModel';
import type { OwnedCard } from '../../core/SurvivalGame';
import { SAFE_BOX_ZONE } from '../../core/RulesTypes';
import { effectSummary } from '../../core/content/CardCatalog';

export type BagFilter = 'all' | 'deck' | 'overflow' | 'found' | 'supplies';
export type BagSort = 'original' | 'name' | 'cost' | 'weight';

export function supplyTransferView(card: Readonly<OwnedCard>, game: GameReadModel) {
    const secure = card.zone === 'base';
    return {
        actionId: secure ? 'secure-supply' : 'unsecure-supply',
        label: secure ? '放入安全箱' : '移回背包',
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
            status: card.zone === SAFE_BOX_ZONE ? '安全箱' : '背包',
            effect: effectSummary(definition, game.content.cards),
            canToggle: false,
            toggleLabel: '',
            toggleHint: card.zone === SAFE_BOX_ZONE
                ? '这张物资卡已受保护，探索失败也能带回。'
                : '成功返营可带回。放入安全箱后，探索失败也能带回。',
            canDiscard,
            discardLabel: canDiscard ? '丢弃物资卡' : '当前仅可查看',
        };
    }
    return {
        name: definition.name,
        status: card.found ? '本次发现' : '基础牌组',
        effect: effectSummary(definition, game.content.cards),
        canToggle: false,
        toggleLabel: '',
        toggleHint: '整套本局卡组都会进入战斗。',
        canDiscard: false,
        discardLabel: '当前仅可查看',
    };
}
