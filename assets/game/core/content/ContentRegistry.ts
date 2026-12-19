import { freezeData, snapshotData } from './ImmutableData';
import { validateEnemyCatalog, type EnemyCatalog } from './EnemyCatalog';
import {
    CardDefinition,
    CardKind,
    Catalog,
    getCatalog,
    installCatalog,
    playableCard,
    runtimeCardDefinitions,
} from './CardCatalog';
import { SUIT_CARDS, SUIT_POOL, SUIT_STARTER } from './SuitCards';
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

export interface GameContent extends CardSet {
    readonly enemies: EnemyCatalog;
}

let activeEnemies: EnemyCatalog | undefined;
let compiled: GameContent | undefined;

export function installGameContent(cards: unknown, enemies: unknown): void {
    const validated = validateEnemyCatalog(enemies);
    // installCatalog validates before replacing the card index. Publish neither table on failure.
    installCatalog(cards);
    activeEnemies = validated;
}

/** Share the immutable graph while both installed tables are unchanged. Never cache editable drafts. */
export function createGameContent(draft?: Catalog): GameContent {
    const enemies = activeEnemies;
    if (!enemies) throw new Error('怪物配置尚未加载。');
    const catalog = draft ? snapshotData(draft) : getCatalog();
    if (!draft && compiled?.catalog === catalog && compiled.enemies === enemies) return compiled;
    const content = compile(catalog, enemies);
    if (!draft) compiled = content;
    return content;
}

/** Select a run's deck once. Shared supply items remain editable in the workshop. */
export function fourSuitContent(content: GameContent, starter = SUIT_STARTER): GameContent {
    if (content.catalog.labyrinth?.discoveryPool === SUIT_POOL && starter === SUIT_STARTER) return content;
    const catalog: Catalog = {
        version: content.catalog.version,
        cards: [...SUIT_CARDS, ...content.catalog.cards.filter(card => card.role === 'supply')],
        fixedReward: SUIT_POOL[0],
        recipes: [],
        labyrinth: { starter, discoveryPool: SUIT_POOL },
    };
    const starters: string[] = [];
    for (const kind of Object.keys(starter)) {
        for (let copy = 0; copy < starter[kind]; copy++) starters.push(kind);
    }
    return freezeData({
        enemies: content.enemies, catalog, cards: content.cards,
        initialDeck: starters, rewardPool: SUIT_POOL, rewardWeights: content.rewardWeights,
        supplyPool: content.supplyPool,
    });
}

function compile(catalog: Catalog, enemies: EnemyCatalog): GameContent {
    const cards: Record<CardKind, CardDefinition> = Object.create(null),
        rewardPool: CardKind[] = [],
        rewardWeights: Record<CardKind, number> = Object.create(null),
        supplyPool: CardKind[] = [],
        initialDeck: CardKind[] = [];
    const moves = Object.create(null) as Record<FistMove, CardKind>;
    const finishers = Object.create(null) as Record<FistFinisher, CardKind>;
    for (const card of runtimeCardDefinitions(catalog)) {
        const fist = card.fist;
        if (fist) {
            if (card.role === 'normal') {
                if (fist.type === 'move') moves[fist.move] = card.id;
                else if (fist.type === 'finisher') finishers[fist.combo] = card.id;
            }
        }
        cards[card.id] = freezeData(playableCard(card));
        rewardWeights[card.id] = card.rewardWeight ?? 1;
        if (card.reward) (card.role === 'supply' ? supplyPool : rewardPool).push(card.id);
        for (let n = 0; n < card.initialCount; n++) initialDeck.push(card.id);
    }
    // Both codecs must be able to recognize a saved card before loading a chapter.
    for (const card of SUIT_CARDS) cards[card.id] = card;
    return Object.freeze({
        enemies,
        catalog,
        cards: Object.freeze(cards),
        rewardPool: Object.freeze(rewardPool),
        rewardWeights: Object.freeze(rewardWeights),
        supplyPool: Object.freeze(supplyPool),
        initialDeck: Object.freeze(initialDeck),
        ...(Object.keys(moves).length
            ? {
                  fist: Object.freeze({
                      moves: Object.freeze(moves),
                      finishers: Object.freeze(finishers),
                  }),
              }
            : {}),
    });
}
