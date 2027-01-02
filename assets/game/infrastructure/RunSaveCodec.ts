import releasedStyles from '../../config/compatibility/classic-v1.json';
import { phrases } from '../core/content/GameText';
import { savedRunContent, sourceContent, type GameContent } from '../core/content/ContentRegistry';
import { SUIT_STARTER, SUIT_CARDS, SUIT_POOL, suitCard } from '../core/content/SuitCards';
import { availableTo } from '../core/content/Professions';
import { generatedCards } from '../core/content/CardText';
import { ENCOUNTER_RULES } from '../core/content/SuitEnemies';
import { PREVIOUS_CATALOG, priorCatalog } from '../core/content/PreviousEncounters';
import { SUIT_BALANCE, SUIT_VERSION } from '../core/content/SuitExpedition';
import { FOUR_SUIT_SCENARIO, getScenario } from '../core/content/GameScenario';
import { GAME_STATE_VERSION, V6_VISIT_WINDOW, type GameState } from '../core/state/GameState';
import { newWarriorBattle } from '../core/state/WarriorState';
import { validateGameState } from '../core/state/SaveValidation';
const say = phrases('RunSaveCodec');
// Each replacement shipped with the same weight and sale value as its predecessor.
const retiredSupplies = new Map([
    ['salvage_rope', 'supply_cliff_rope'],
    ['sealed_battery', 'supply_wind_lamp'],
    ['ration_voucher', 'supply_north_pearl'],
    ['supply_1', 'supply_moon_signet'],
]);

// Pair each ten-card warrior release with the nine-card catalog for the same encounters.
// A custom catalog must still pass the normal gameplay comparison.
const nineCardPredecessors = new Map([
    [0xdba67f59, { rules: 0x5673e87c, gameplay: 0xace82aa3 }],
    [0xfa0e72b3, { rules: 0x299aaebe, gameplay: 0x0ae6a071 }],
]);

function previousSuitCamp(state: GameState): boolean {
    return (
        state?.scenarioId === 'ashen-labyrinth' &&
        (state.scenarioVersion === 2 ||
            state.scenarioVersion === 3 ||
            state.scenarioVersion === 4) &&
        (state.phase === 'shelter' || state.phase === 'failure') &&
        state.battle === null
    );
}

function hash(text: string, initial = 2166136261): string {
    let value = initial;
    for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
    return (value >>> 0).toString(16);
}

type PriorRoster = ReturnType<typeof priorCatalog>;
const printedSuitRules = SUIT_CARDS.map(({ id }) => {
    const { name, text, rank, profession, ruleFontSize, ...rules } = suitCard(id)!;
    return rules;
});
// Names, descriptions and action labels may be edited without invalidating the trip.
type PriorPrints = 'before-exchange' | 'before-hot-streak' | 'before-shield-cap' | 'before-profit-chips'
    | 'before-loss-pairs' | 'before-loss-guard' | 'before-15-39-tuning' | 'before-finishers'
    | 'before-wheel-beat' | 'before-matching-hand' | 'before-white-guards' | 'before-flywheel';
function suitIdentity(previous?: PriorRoster, edition?: PriorPrints) {
    // Project the exact fields present in each earlier v6 catalog. All other stats
    // still participate, including any authored overrides on existing cards.
    const cards = !edition ? printedSuitRules : printedSuitRules
        .filter(c => !(edition === 'before-exchange' && c.code === '73') &&
            !((edition === 'before-exchange' || edition === 'before-hot-streak') && c.code === '74'))
        .map(live => {
            // The old flywheel granted chips on every wheel. Restore only the catalog for comparison.
            const cardPrint = live.code === '48' ? { ...live, cost: 1, draw: live.upgraded ? 2 : 1, chips: 2 } : live;
            if (edition === 'before-flywheel') return cardPrint;
            // Both former diamond guards upgraded their base and conditional block.
            const guard = cardPrint.code === '21' || cardPrint.code === '22'
                ? { ...cardPrint, block: cardPrint.upgraded ? 7 : 5,
                    boost: (cardPrint.code === '21' ? 6 : 8) + (cardPrint.upgraded ? 2 : 0) }
                : cardPrint;
            if (edition === 'before-white-guards') return guard;
            const { matchThreshold, matchDiscount, ...entry } = guard;
            // Before the matching-hand change, 26 cost two and 45 refunded energy after drawing.
            const current = entry.code === '26' ? { ...entry, cost: 2, block: entry.upgraded ? 14 : 10 }
                : entry.code === '45' ? { ...entry, energy: 1 } : entry;
            if (edition === 'before-matching-hand') return current;
            // The previous upgrade of 13 increased both damage values instead of reducing cost.
            const beforeBeat = current.code === '13' && current.upgraded
                ? { ...current, cost: 2, damage: 5, boost: 8 } : current;
            if (edition === 'before-wheel-beat') return beforeBeat;
            const { onSuitPlaysPerHit, ...fields } = beforeBeat;
            // Older 16 counted each prior play. Keep the raw count in battle snapshots.
            const print = fields.code === '16' ? { ...fields, hits: 2 }
                : fields.code === '17' && fields.upgraded ? { ...fields, damage: 8 } : fields;
            if (edition === 'before-finishers') return print;
            const prior = print.code === '15' && !print.upgraded ? { ...print, damage: 12 }
                : print.code === '39' && print.upgraded ? { ...print, draw: 2 } : print;
            if (edition === 'before-15-39-tuning') return prior;
            const { lossStep, lossLimit, ...old } = prior;
            // Previous 守本 printed a deferred 3/4-chip award. Pending awards live on the turn.
            const beforeGuard = old.code === '20' ? { ...old, chips: old.upgraded ? 4 : 3 } : old;
            if (edition === 'before-loss-guard') return beforeGuard;
            const { lostChipsPerDamage, ...c } = beforeGuard;
            if (edition === 'before-loss-pairs') return c;
            // Project earlier definitions only for validation. Never replay the grant on load.
            const card = c.code === '53' ? { ...c, cost: c.upgraded ? 2 : 3, chips: 0 }
                : c.code === '23' && edition !== 'before-profit-chips' ? { ...c, cashLimit: 0 } : c;
            if (edition === 'before-profit-chips' || edition === 'before-shield-cap') return card;
            const { singleWinEnergy, dualWinEnergy, ...beforeStreak } = card;
            if (edition === 'before-hot-streak') return beforeStreak;
            const { cashLimit, chipsPerDraw, ...beforeExchange } = beforeStreak;
            return beforeExchange;
        });
    const combat = previous
        ? {
              monsters: Object.keys(previous.enemies).map((id) => {
                  const { title, actorId, rule, ...enemy } = previous.enemies[id];
                  const { rule: description, ...traits } = previous.traits[id];
                  return [id, enemy, traits];
              }),
              path: previous.board,
          }
        : { encounters: ENCOUNTER_RULES };
    return parseInt(
        hash(JSON.stringify({ starter: SUIT_STARTER, cards, ...combat, journey: SUIT_BALANCE })),
        16
    );
}
const currentSuitIdentity = suitIdentity();

/** An unsupported version or content set is not proof that the player's data is damaged. */
export class IncompatibleSave extends Error {}

function restoreEarlierVisits(state: GameState, prefix: unknown): void {
    const nodes = state.extractionMap?.map?.nodes;
    if (
        state.schemaVersion !== GAME_STATE_VERSION ||
        !Array.isArray(nodes) ||
        !Array.isArray(state.visited) ||
        state.visited.length !== V6_VISIT_WINDOW ||
        !Array.isArray(prefix) ||
        prefix.length + state.visited.length > state.revision ||
        !prefix.every((index) => Number.isInteger(index) && index >= 0 && index < nodes.length)
    )
        throw new Error('存档字段无效：earlierVisits。');
    state.visited = prefix.map((index) => nodes[index].id).concat(state.visited);
}

/** Only the wire format knows about checksums, content fingerprints and retired v6 fields. */
export class RunSaveCodec {
    private readonly gameplayPrefix: number;
    private readonly fistGameplay: string;
    private readonly rulesPrefix: number;
    private readonly renderedPrefix: number;
    private readonly publishedPrefix: number;
    private readonly fistRules: string;
    private readonly fistRendered: string;
    private readonly warriorRules: number;
    private readonly warriorGameplay: number;
    private readonly magicianRules: (state: GameState) => number;
    private readonly earlierMagicianRules: number;

    constructor(
        private readonly content: GameContent,
        useReleasedStyles = false,
        previous?: PriorRoster,
        edition?: PriorPrints
    ) {
        const suitRules = previous || edition ? suitIdentity(previous, edition) : currentSuitIdentity;
        // Cache only the immutable catalog fragments. Supplies and fist participation depend on this save.
        const { version, labyrinth, cards } = sourceContent(content).catalog;
        const rendered = cards.map(
            ({ summary, rarity, rewardWeight, artKey, profession, ruleFontSize, ...card }) => {
                const displayed = content.cards[card.id];
                // Older builds included the authored appearance in both fingerprints. Replay
                // the shipped fields in their original property order only for legacy decoding.
                const released =
                    (useReleasedStyles || card.color === undefined) &&
                    releasedStyles[card.id as keyof typeof releasedStyles];
                const result = { ...card, tag: displayed.tag, text: displayed.text };
                if (!released) return result;
                // Rules-only files omit both fields. Restore their pre-split position just before role.
                const archived: Record<string, unknown> = {};
                for (const key of Object.keys(result) as (keyof typeof result)[]) {
                    if (key === 'role')
                        Object.assign(archived, { color: released.color, art: released.art });
                    if (key !== 'color' && key !== 'art') archived[key] = result[key];
                }
                return archived as typeof result;
            }
        );
        const rules = rendered.map(({ text, tag, ...card }) => card);
        const gameplay = rules.map(({ color, art, ...fields }) => fields);
        const prefix = (entries: typeof gameplay) =>
            parseInt(
                hash(
                    JSON.stringify({
                        version,
                        starter: labyrinth?.starter,
                        // Only the pre-gameplayHash reader reconstructs the published catalog.
                        // A new workshop card did not exist when that camp was saved.
                        cards: entries.filter(
                            (card) =>
                                !card.fist &&
                                (card.role === 'normal' || card.role === 'temporary') &&
                                (!useReleasedStyles ||
                                    Object.prototype.hasOwnProperty.call(releasedStyles, card.id))
                        ),
                    }).slice(0, -1)
                ),
                16
            );
        const gameplayKey = prefix(gameplay);
        // The retired chapter can only transfer settled camp progress. Its last
        // published deck also included cards now kept outside the live catalog.
        this.gameplayPrefix = gameplayKey === 0x94c6f7e8 ? 0xc480e5a1 : gameplayKey;
        const professionCards = (profession: 'magician' | 'warrior') =>
            gameplay.filter(
                (c, i) =>
                    c.role !== 'cash' && c.role !== 'supply' && availableTo(cards[i], profession)
            );
        const additions = professionCards('magician').map(({ name, ...rules }) => rules);
        this.earlierMagicianRules = additions.length
            ? parseInt(hash(JSON.stringify(additions), suitRules), 16)
            : suitRules;
        // A running expedition has its own reward pool. Adding a new magician card to the
        // workshop must not invalidate an old trip in which that card cannot appear.
        this.magicianRules = (state) => {
            if (!additions.length) return suitRules;
            const kinds = new Set([
                ...state.cards.map((c) => c.kind),
                ...(state.discoveryPool ?? []),
                ...(state.fistUnlocks ?? []),
            ]);
            let hasFist = false;
            for (const id of Array.from(kinds)) {
                const card = content.cards[id];
                if (!card) continue;
                if (card.fist) hasFist = true;
                for (const generated of generatedCards(card.effect)) kinds.add(generated);
            }
            const active = additions.filter((card) => kinds.has(card.id) || (hasFist && card.fist));
            return active.length
                ? parseInt(hash(JSON.stringify(active), suitRules), 16)
                : suitRules;
        };
        const warrior = {
            profession: 'warrior',
            deck: labyrinth?.warriorExtras,
            sharedStarter: labyrinth?.warriorSharedStarter,
            recipes: sourceContent(content).catalog.recipes,
            rewards: labyrinth?.discoveryPool,
            shared: SUIT_CARDS.filter((c) => availableTo(c, 'warrior')).map(
                ({ id, cost, effect, oncePerBattle }) => [
                    id,
                    labyrinth?.starter[id] ?? SUIT_STARTER[id],
                    cost,
                    effect,
                    oncePerBattle,
                ]
            ),
            cards: professionCards('warrior'),
            ...(previous ?? { encounters: ENCOUNTER_RULES }),
            journey: SUIT_BALANCE,
        };
        // Retain the first warrior build's compatibility key. A cosmetic rename should
        // never invalidate a trip made with the new editor.
        this.warriorRules = parseInt(hash(JSON.stringify(warrior)), 16);
        this.warriorGameplay = parseInt(
            hash(
                JSON.stringify({
                    ...warrior,
                    cards: warrior.cards.map(({ name, ...rules }) => rules),
                })
            ),
            16
        );
        this.fistGameplay = JSON.stringify(gameplay.filter((card) => !!card.fist));
        const ruleKey = prefix(rules);
        // Classic camp saves predate both the warrior rebalance and the retired
        // card cleanup. Only the exact released catalogs may use the old identity.
        this.rulesPrefix = useReleasedStyles && (ruleKey === 0x16ad6e94 || ruleKey === 0x8756d100)
            ? 0x7f11e7ec : ruleKey;
        this.renderedPrefix = prefix(rendered);
        // v6 originally included display strings in its checksum. This mapping identifies the
        // 2026-12-18 catalog before its obsolete hand-limit wording was corrected. The payload
        // of that old card never needs to be retained as a second copy of its description.
        this.publishedPrefix = this.rulesPrefix === 0x7f11e7ec ? 0x1d251d73 : this.renderedPrefix;
        this.fistRules = JSON.stringify(rules.filter((card) => !!card.fist));
        this.fistRendered = JSON.stringify(rendered.filter((card) => !!card.fist));
    }

    private currentKind(id: string): string {
        if (this.content.cards[id]) return id;
        const replacement = retiredSupplies.get(id);
        return replacement && this.content.cards[replacement]?.role === 'supply' ? replacement : id;
    }

    private migrateSupplies(state: GameState): void {
        for (const card of state.cards) card.kind = this.currentKind(card.kind);
        if (state.defeatLoot) {
            for (const side of [state.defeatLoot.kept, state.defeatLoot.lost]) {
                for (const item of side) item.kind = this.currentKind(item.kind);
            }
        }
        for (const offer of [state.rewards, state.expeditionMap?.deferredRewards, state.extractionMap?.deferredRewards]) {
            if (!offer) continue;
            offer.cards = offer.cards.map(id => this.currentKind(id));
            if (offer.nextCards) offer.nextCards = offer.nextCards.map(id => this.currentKind(id));
        }
        for (const stored of [state.storedSupplies, state.storedFoils]) {
            if (!stored) continue;
            for (const id of Object.keys(stored)) {
                const target = this.currentKind(id);
                if (id === target) continue;
                const minimum = stored === state.storedFoils ? 0 : 1;
                if (!Number.isSafeInteger(stored[id]) || stored[id] < minimum) throw new Error('stored supply count');
                stored[target] = (stored[target] ?? 0) + stored[id];
                delete stored[id];
            }
        }
    }

    private fingerprints(state: GameState) {
        // Check the original IDs, including retired items, before migrating the decoded payload.
        const carried = new Map(
            state.cards.map((card) => [
                card.kind,
                card.packedWeight ?? this.content.cards[this.currentKind(card.kind)]?.weight,
            ])
        );
        const referenced = new Set([
            ...carried.keys(),
            ...Object.keys(state.storedSupplies ?? {}),
            ...Object.keys(state.storedFoils ?? {}),
            ...(state.rewards?.cards ?? []),
        ]);
        const supplies = [...referenced]
            .filter((id) => this.content.cards[this.currentKind(id)]?.role === 'supply')
            .sort()
            .map((id) => (carried.has(id) ? [id, carried.get(id)] : [id]));
        if (
            (state.scenarioId === 'ashen-labyrinth' && state.scenarioVersion === SUIT_VERSION) ||
            previousSuitCamp(state)
        ) {
            // Only a live trip depends on the rules selected at departure.
            const camp = state.phase === 'shelter' || state.phase === 'failure';
            const predecessor = nineCardPredecessors.get(this.warriorGameplay);
            const fingerprint = hash(
                JSON.stringify(supplies),
                camp
                    ? state.scenarioVersion
                    : state.profession === 'warrior'
                      ? this.warriorRules
                      : this.magicianRules(state)
            );
            return {
                rules: fingerprint,
                published: fingerprint,
                rendered: fingerprint,
                ...(!camp && state.profession !== 'warrior'
                    ? { earlierMagician: hash(JSON.stringify(supplies), this.earlierMagicianRules) }
                    : {}),
                ...(!camp && state.profession === 'warrior'
                    ? { gameplay: hash(JSON.stringify(supplies), this.warriorGameplay),
                        firstTestRules: predecessor && hash(JSON.stringify(supplies), predecessor.rules),
                        firstTestGameplay: predecessor && hash(JSON.stringify(supplies), predecessor.gameplay),
                        previousWarriorRules: hash(JSON.stringify(supplies),0x5cfd1055),
                        previousWarriorGameplay: hash(JSON.stringify(supplies),0xf9bfaaa1) }
                    : {}),
            };
        }
        const usesFistCards = [
            ...referenced,
            ...(state.discoveryPool ?? []),
            ...(state.fistUnlocks ?? []),
        ].some((kind) => !!this.content.cards[kind]?.fist);
        const inventory = supplies.length ? ',"supplies":' + JSON.stringify(supplies) : '';
        const suffix = (fists: string) =>
            inventory + (usesFistCards ? ',"fistCards":' + fists : '') + '}';
        const legacy = suffix(this.fistRendered);
        return {
            gameplay: hash(suffix(this.fistGameplay), this.gameplayPrefix),
            rules: hash(suffix(this.fistRules), this.rulesPrefix),
            published: hash(legacy, this.publishedPrefix),
            rendered: hash(legacy, this.renderedPrefix),
        };
    }

    encode(raw: GameState, savedAt: string): string {
        const state = validateGameState(raw, savedRunContent(this.content, raw).cards);
        const map = state.extractionMap;
        let earlierVisits: number[] | undefined;
        if (map && state.visited.length > V6_VISIT_WINDOW) {
            const indices = new Map(map.map.nodes.map((node, index) => [node.id, index] as const));
            earlierVisits = state.visited.slice(0, -V6_VISIT_WINDOW).map((id) => indices.get(id)!);
            state.visited = state.visited.slice(-V6_VISIT_WINDOW);
        }
        const fingerprints = this.fingerprints(state);
        const body = {
            format: 'the-end-save',
            version: GAME_STATE_VERSION,
            savedAt,
            // Older readers still check catalogHash. Current readers sign gameplay fields separately.
            catalogHash: fingerprints.published,
            rulesHash: fingerprints.rules,
            // Preserve rulesHash for installed readers. New readers use the visual-free identity.
            ...('gameplay' in fingerprints ? { gameplayHash: fingerprints.gameplay } : {}),
            // Keep the previous build able to resume the same current room, inventory and recent path.
            state: map
                ? {
                      ...state,
                      extractionMap: { ...map, pendingErodedBattle: false, erodedNodeIds: [] },
                  }
                : state,
            ...(earlierVisits ? { earlierVisits } : {}),
        };
        return JSON.stringify({ ...body, checksum: hash(JSON.stringify(body)) });
    }

    decode(text: string): GameState {
        const envelope = JSON.parse(text);
        if (envelope?.format !== 'the-end-save') throw new Error('存档格式无效。');
        if (envelope.version !== 5 && envelope.version !== GAME_STATE_VERSION)
            throw new IncompatibleSave(say('future'));
        const { checksum, ...body } = envelope;
        if (checksum !== hash(JSON.stringify(body))) throw new Error('存档完整性校验失败。');
        let state = body.state as GameState;
        const migrateSuitCamp = previousSuitCamp(state);
        let retiredCamp = false;
        try {
            getScenario(state?.scenarioId, migrateSuitCamp ? SUIT_VERSION : state?.scenarioVersion);
        } catch {
            // Read only settled progress from the retired chapter. Never register or resume it.
            retiredCamp =
                state?.scenarioId === FOUR_SUIT_SCENARIO.id &&
                state.scenarioVersion === 1 &&
                (state.phase === 'shelter' || state.phase === 'failure') &&
                state.battle === null;
            if (!retiredCamp) throw new IncompatibleSave(say('chapter'));
        }
        const fingerprints = this.fingerprints(state);
        const matchesLegacy = (keys: typeof fingerprints) =>
            body.rulesHash !== undefined
                ? body.rulesHash === keys.rules ||
                  ('earlierMagician' in keys && body.rulesHash === keys.earlierMagician)
                : body.catalogHash === keys.published || body.catalogHash === keys.rendered;
        // Never fall back from a mismatched gameplay identity. Legacy fallback still
        // recomputes all rules from the installed catalog, including optional fist cards.
        const matches = (keys: typeof fingerprints) =>
            body.gameplayHash !== undefined
                ? 'gameplay' in keys && body.gameplayHash === keys.gameplay
                : matchesLegacy(keys);
        let compatible =
            matches(fingerprints) ||
            (body.gameplayHash === undefined &&
                'gameplay' in fingerprints &&
                matchesLegacy(new RunSaveCodec(this.content, true).fingerprints(state)));
        // The nine-card warrior release already saved the complete battle state.
        // Only the shipped pair of catalogs can take this path, never a modified draft.
        if (!compatible && state.profession === 'warrior' && 'firstTestGameplay' in fingerprints &&
            fingerprints.firstTestGameplay !== undefined && body.gameplayHash !== undefined)
            compatible = body.rulesHash === fingerprints.firstTestRules &&
                body.gameplayHash === fingerprints.firstTestGameplay;
        // A trip can keep its old, complete offer pool without rerolling pending choices.
        const matchesPriorPrints = (previous?: PriorRoster) => {
            if (state.scenarioId !== FOUR_SUIT_SCENARIO.id || state.scenarioVersion !== SUIT_VERSION ||
                state.profession === 'warrior' || !Array.isArray(state.discoveryPool)) return false;
            const references = (code: string) => state.discoveryPool!.indexOf('suit_' + code) >= 0 ||
                state.cards.some(c => suitCard(c.kind)?.code === code);
            const check = (edition: PriorPrints) =>
                matches(new RunSaveCodec(this.content, false, previous, edition).fingerprints(state));
            return check('before-flywheel') || check('before-white-guards') ||
                check('before-matching-hand') || check('before-wheel-beat') ||
                check('before-finishers') || check('before-15-39-tuning') ||
                check('before-loss-guard') || check('before-loss-pairs') ||
                check('before-profit-chips') || check('before-shield-cap') ||
                (!references('74') && (check('before-hot-streak') || (!references('73') && check('before-exchange'))));
        };
        if (!compatible) compatible = matchesPriorPrints();
        // Only previously shipped encounter definitions are eligible. Recompute
        // the complete card, supply and profession identity for each one.
        if (
            !compatible &&
            state.scenarioId === FOUR_SUIT_SCENARIO.id &&
            state.scenarioVersion === SUIT_VERSION &&
            state.battle?.encounter?.version !== 2 &&
            state.phase !== 'shelter' &&
            state.phase !== 'failure'
        ) {
            compatible = [PREVIOUS_CATALOG, priorCatalog(true)].some((previous) =>
                matches(new RunSaveCodec(this.content, false, previous).fingerprints(state)) ||
                matchesPriorPrints(previous)
            );
        }
        // Only the last dual-profession release may bring in a pre-redesign warrior run.
        // Keep the actual deck, turn and already dealt rewards. Future drops use the new pool.
        if (!compatible && state.profession === 'warrior' && 'previousWarriorRules' in fingerprints &&
            fingerprints.previousWarriorRules === body.rulesHash &&
            fingerprints.previousWarriorGameplay === body.gameplayHash &&
            body.gameplayHash !== undefined) {
            const pool = sourceContent(this.content).catalog.labyrinth!.discoveryPool
                .filter(id => availableTo(this.content.cards[id],'warrior'));
            const previous = new Set(state.discoveryPool);
            state.discoveryPool = [...SUIT_POOL.filter(id => availableTo(this.content.cards[id], 'warrior')), ...pool];
            for (const offer of [state.rewards, state.expeditionMap?.deferredRewards, state.extractionMap?.deferredRewards]) {
                if (!offer) continue;
                const displayed = [...offer.cards, ...(offer.nextCards ?? [])];
                const prior = displayed.filter(id => previous.has(id) && state.discoveryPool!.indexOf(id) < 0);
                if (prior.length) offer.priorOffers = prior;
            }
            if (state.battle) {
                state.battle.warrior = newWarriorBattle();
                state.battle.rage = 0;
            }
            compatible = true;
        }
        // A battle saved before the on-suit counters cannot recover earlier qualifying skills.
        // Report a rules change instead of treating that save as damaged.
        const effects = state.battle?.suit ?? state.battle?.cardEffects;
        if (!compatible || (effects && effects.onSuitPlays === undefined))
            throw new IncompatibleSave(say('changed'));
        this.migrateSupplies(state);
        if (body.earlierVisits !== undefined) restoreEarlierVisits(state, body.earlierVisits);
        if (retiredCamp) state = migrateSettledCamp(state);
        if (migrateSuitCamp) {
            // Identical numeric card codes have different powers in the new profession.
            // Only the settled camp and its supplies carry over. The old trip bytes remain in their slot.
            state = {
                ...state,
                scenarioVersion: SUIT_VERSION,
                cards: state.cards.filter(
                    (card) => this.content.cards[card.kind]?.role === 'supply'
                ),
                discoveryPool: undefined,
            };
        }
        return validateGameState(state, savedRunContent(this.content, state).cards);
    }
}

function migrateSettledCamp(state: GameState): GameState {
    if (
        state.scenarioId !== FOUR_SUIT_SCENARIO.id ||
        state.scenarioVersion !== 1 ||
        (state.phase !== 'shelter' && state.phase !== 'failure') ||
        state.battle !== null
    )
        throw new IncompatibleSave(say('chapter'));
    return {
        ...state,
        scenarioVersion: FOUR_SUIT_SCENARIO.version,
        health: state.phase === 'failure' ? 0 : FOUR_SUIT_SCENARIO.initialHealth,
        cards: [],
        battle: null,
        rewards: null,
        discoveryPool: undefined,
        entryTier: null,
        fixedDone: false,
        visited: [],
        route: null,
        pathIndex: 0,
        expeditionMap: null,
        extractionMap: null,
        returnElapsed: 0,
        fistUnlocks: undefined,
        synthesisRewardBoosts: {},
        synthesisBoostedRecipes: [],
        synthesisMaterialBoostedRecipes: [],
        revision: state.revision + 1,
    };
}
