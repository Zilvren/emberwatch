import { CardDefinition, CardKind, Catalog, getCatalog, playableCard, runtimeCardDefinitions } from './CardCatalog';
import type { FistFinisher, FistMove } from './FistCards';

interface FistCardSet {
    readonly moves: Readonly<Record<FistMove, CardKind>>;
    readonly finishers: Readonly<Record<FistFinisher, CardKind>>;
}

export interface CardSet {
    readonly catalog: Catalog;
    readonly cards: Readonly<Record<CardKind, CardDefinition>>;
    readonly rewardPool: readonly CardKind[];
    readonly rewardWeights: Readonly<Record<CardKind, number>>;
    readonly supplyPool: readonly CardKind[];
    readonly initialDeck: readonly CardKind[];
    readonly fist?: FistCardSet;
}

export function createCardSet(raw: Catalog = getCatalog()): CardSet {
    const catalog: Catalog = JSON.parse(JSON.stringify(raw));
    const cards: Record<CardKind, CardDefinition> = Object.create(null),
        rewardPool: CardKind[] = [],
        rewardWeights: Record<CardKind, number> = Object.create(null),
        supplyPool: CardKind[] = [],
        initialDeck: CardKind[] = [];
    const moves = Object.create(null) as Record<FistMove, CardKind>;
    const finishers = Object.create(null) as Record<FistFinisher, CardKind>;
    for (const card of runtimeCardDefinitions(catalog)) {
        if (card.effect.labyrinth) Object.freeze(card.effect.labyrinth);
        const fist = card.fist;
        if (fist) {
            if (fist.type === 'finisher' && fist.counter) Object.freeze(fist.counter);
            Object.freeze(fist);
            if (card.role === 'normal') {
                if (fist.type === 'move') moves[fist.move] = card.id;
                else if (fist.type === 'finisher') finishers[fist.combo] = card.id;
            }
        }
        Object.freeze(card.effect);
        Object.freeze(card);
        cards[card.id] = Object.freeze(playableCard(card));
        rewardWeights[card.id] = card.rewardWeight ?? 1;
        if (card.reward) (card.role === 'supply' ? supplyPool : rewardPool).push(card.id);
        for (let n = 0; n < card.initialCount; n++) initialDeck.push(card.id);
    }
    if (catalog.labyrinth) {
        Object.freeze(catalog.labyrinth.starter);
        Object.freeze(catalog.labyrinth.discoveryPool);
        const enemyActions = catalog.labyrinth.enemyActions;
        if (enemyActions) {
            for (const id of Object.keys(enemyActions) as (keyof typeof enemyActions)[]) {
                const plan = enemyActions[id]!;
                Object.freeze(plan.actions);
                Object.freeze(plan);
            }
            Object.freeze(enemyActions);
        }
        Object.freeze(catalog.labyrinth);
    }
    Object.freeze(catalog.cards);
    for (const recipe of catalog.recipes ?? []) {
        for (const row of [...recipe.materials, ...recipe.products]) Object.freeze(row);
        Object.freeze(recipe.materials);
        Object.freeze(recipe.products);
        Object.freeze(recipe);
    }
    Object.freeze(catalog.recipes);
    Object.freeze(catalog);
    return Object.freeze({
        catalog,
        cards: Object.freeze(cards),
        rewardPool: Object.freeze(rewardPool),
        rewardWeights: Object.freeze(rewardWeights),
        supplyPool: Object.freeze(supplyPool),
        initialDeck: Object.freeze(initialDeck),
        ...(Object.keys(moves).length ? { fist: Object.freeze({
            moves: Object.freeze(moves), finishers: Object.freeze(finishers),
        }) } : {}),
    });
}
