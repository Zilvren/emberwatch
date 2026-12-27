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
import { type Profession, availableTo } from './Professions';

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

// A projected view can be passed back by a save loader or encounter preview. Always bind
// the new game's profession to its own state, never to the previous game's live getter.
const sources = new WeakMap<GameContent, { base: GameContent; magician: GameContent }>();
export function sourceContent(content: GameContent): GameContent {
    return sources.get(content)?.base ?? content;
}

/** The two source formats describe effects. Ownership alone decides access to a card. */
function profileContent(
    base: GameContent,
    profession: Profession,
    preview?: Readonly<Record<string, number>>
): GameContent {
    const profile = base.catalog.labyrinth;
    if (!profile) throw new Error('缺少探索牌组配置。');
    const owns = (id: string) => availableTo(base.cards[id], profession);
    const pool = [...SUIT_POOL, ...profile.discoveryPool].filter(owns);
    const starter: Record<string, number> = {};
    const warrior = profession === 'warrior';
    const printed: Record<string, number> = {};
    for (const kind of Object.keys(SUIT_STARTER)) {
        if (warrior && profile.warriorSharedStarter === false && base.cards[kind].profession === 'shared') continue;
        printed[kind] = SUIT_STARTER[kind];
    }
    const counts = preview ?? { ...printed, ...profile.warriorExtras };
    const initialDeck: string[] = [];
    for (const id of Object.keys(counts)) {
        if (!owns(id)) continue;
        starter[id] = counts[id];
        for (let n = 0; n < counts[id]; n++) initialDeck.push(id);
    }
    const cards = [...SUIT_CARDS, ...base.catalog.cards].filter((card) =>
        availableTo(card, profession)
    );
    return freezeData({
        cards: base.cards,
        enemies: base.enemies,
        catalog: {
            version: base.catalog.version,
            cards,
            fixedReward: pool.find((id) => !base.cards[id].fist) ?? pool[0],
            recipes: warrior ? base.catalog.recipes.filter(recipe =>
                [...recipe.materials, ...recipe.products].every(row => owns(row.card))
            ) : [],
            labyrinth: { starter, discoveryPool: pool },
        },
        initialDeck,
        rewardPool: pool,
        rewardWeights: base.rewardWeights,
        supplyPool: base.supplyPool.filter(owns),
        ...(cards.some((card) => card.fist) ? { fist: base.fist } : {}),
    });
}

export function fourSuitContent(
    content: GameContent,
    starter?: Readonly<Record<string, number>>
): GameContent {
    const existing = sources.get(content);
    if (existing && starter === undefined) return existing.magician;
    const base = sourceContent(content);
    const view = profileContent(base, 'magician', starter);
    sources.set(view, { base, magician: view });
    return view;
}

/** Every system sees the same selection, while both professions refer to the same definitions. */
export function professionContent(content: GameContent, selected: () => Profession): GameContent {
    const base = sourceContent(content);
    const magician = fourSuitContent(content);
    const profiles = { magician, warrior: profileContent(base, 'warrior') };
    const active = () => profiles[selected()];
    const view = Object.freeze({
        cards: base.cards,
        enemies: base.enemies,
        get supplyPool() {
            return active().supplyPool;
        },
        rewardWeights: base.rewardWeights,
        get catalog() {
            return active().catalog;
        },
        get initialDeck() {
            return active().initialDeck;
        },
        get rewardPool() {
            return active().rewardPool;
        },
        get fist() {
            return active().fist;
        },
    });
    sources.set(view, { base, magician });
    return view;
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
