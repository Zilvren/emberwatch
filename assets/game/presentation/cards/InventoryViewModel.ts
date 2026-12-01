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
    const source = filter === 'supplies' || (game.scenario.runDeck && filter !== 'deck')
        ? game.carriedCards : game.cards;
    const cards = source.filter(
        (card) =>
            filter === 'all' || filter === 'supplies' ||
            (filter === 'overflow' ? card.zone === SAFE_BOX_ZONE
                : game.scenario.fieldDeck
                  ? game.content.cards[card.kind].role !== 'supply' && (filter === 'found' ? card.found : !card.found)
                  : card.zone === 'base' && card.selected && card.kind !== 'cash')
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
    if (game.scenario.runDeck || definition.role === 'supply') {
        const carried = definition.role === 'supply';
        const canDiscard = carried && (game.phase === 'rewards' || game.phase === 'rest');
        return {
            name: definition.name,
            status: carried ? (card.zone === SAFE_BOX_ZONE ? '安全箱' : '背包') : '本局战斗牌',
            effect: effectSummary(definition, game.content.cards),
            canToggle: false,
            toggleLabel: '',
            toggleHint: card.zone === SAFE_BOX_ZONE ? '这张物资卡已受保护，探索失败也能带回。' : carried
                ? '成功返营可带回。放入安全箱后，探索失败也能带回。'
                : '整套本局卡组都会进入战斗。',
            canDiscard,
            discardLabel: canDiscard ? '丢弃物资卡' : '当前仅可查看',
        };
    }
    const field = !!game.scenario.fieldDeck;
    const status = field
        ? card.found
            ? '本次发现'
            : '基础牌组'
        : card.kind === 'cash'
            ? '旧物 · 不进入抽牌'
            : card.selected
              ? '已编入出战'
              : '携带 · 未编入';
    const canToggle =
        !field && game.phase === 'rest' && card.zone === 'base' && card.kind !== 'cash';
    const canDiscard =
        !field &&
        (game.phase === 'rest' || game.phase === 'rewards') &&
        card.kind !== 'attack' &&
        card.kind !== 'dodge' &&
        (card.kind !== 'cash' || game.phase === 'rest');
    return {
        name: definition.name,
        status,
        effect: effectSummary(definition, game.content.cards),
        canToggle,
        toggleLabel: card.selected ? '移出出战牌组' : '加入出战牌组',
        toggleHint:
            game.phase !== 'rest'
                ? '营地内可以整理出战牌'
                : card.kind === 'cash'
                    ? '此物品不参与战斗'
                    : '可以在营地调整出战牌组。',
        canDiscard,
        discardLabel:
            card.kind === 'attack' || card.kind === 'dodge'
                ? '基础卡牌保留'
                : card.kind === 'cash' && game.phase !== 'rest'
                  ? '仅营地可丢弃'
                  : game.phase !== 'rest' && game.phase !== 'rewards'
                    ? '当前仅可查看'
                    : '永久丢弃',
    };
}
