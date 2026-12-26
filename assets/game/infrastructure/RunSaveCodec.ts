import releasedStyles from '../../config/compatibility/classic-v1.json';
import { phrases } from '../core/content/GameText';
import type { GameContent } from '../core/content/ContentRegistry';
import { SUIT_STARTER, SUIT_CARDS, suitCard } from '../core/content/SuitCards';
import { SUIT_ENEMIES, SUIT_TRAITS, SEALED_SQUARES } from '../core/content/SuitEnemies';
import { SUIT_BALANCE, SUIT_VERSION } from '../core/content/SuitExpedition';
import { getScenario } from '../core/content/GameScenario';
import { GAME_STATE_VERSION, V6_VISIT_WINDOW, type GameState } from '../core/state/GameState';
import { validateGameState } from '../core/state/SaveValidation';
const say = phrases('RunSaveCodec');
function previousSuitCamp(state: GameState): boolean {
    return (
        state?.scenarioId === 'ashen-labyrinth' &&
        (state.scenarioVersion === 2 || state.scenarioVersion === 3 || state.scenarioVersion === 4) &&
        (state.phase === 'shelter' || state.phase === 'failure') &&
        state.battle === null
    );
}

function hash(text: string, initial = 2166136261): string {
    let value = initial;
    for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
    return (value >>> 0).toString(16);
}

// Shipped v1 snapshots have an independent identity. Cosmetic text and atlas changes are safe.
const suitRules = parseInt(
    hash(
        JSON.stringify({
            starter: SUIT_STARTER,
            cards: SUIT_CARDS.map(({ id }) => {
                const { name, text, rank, ...rules } = suitCard(id)!;
                return rules;
            }),
            monsters: Object.keys(SUIT_ENEMIES).map((id) => {
                const { title, actorId, rule, ...enemy } = SUIT_ENEMIES[id];
                const { rule: description, ...traits } =
                    SUIT_TRAITS[id as keyof typeof SUIT_TRAITS];
                return [id, enemy, traits];
            }),
            path: SEALED_SQUARES,
            journey: SUIT_BALANCE,
        })
    ),
    16
);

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

    constructor(private readonly content: GameContent, useReleasedStyles = false) {
        // Cache only the immutable catalog fragments. Supplies and fist participation depend on this save.
        const { version, labyrinth, cards } = content.catalog;
        const rendered = cards.map(({ summary, rarity, rewardWeight, artKey, ...card }) => {
            const displayed = content.cards[card.id];
            // Older builds included the authored appearance in both fingerprints. Replay
            // the shipped fields in their original property order only for legacy decoding.
            const released = (useReleasedStyles || card.color === undefined) &&
                releasedStyles[card.id as keyof typeof releasedStyles];
            const result = { ...card, tag: displayed.tag, text: displayed.text };
            if (!released) return result;
            // Rules-only files omit both fields. Restore their pre-split position just before role.
            const archived: Record<string, unknown> = {};
            for (const key of Object.keys(result) as (keyof typeof result)[]) {
                if (key === 'role') Object.assign(archived, { color: released.color, art: released.art });
                if (key !== 'color' && key !== 'art') archived[key] = result[key];
            }
            return archived as typeof result;
        });
        const rules = rendered.map(({ text, tag, ...card }) => card);
        const gameplay = rules.map(({ color, art, ...fields }) => fields);
        const prefix = (entries: typeof gameplay) =>
            parseInt(
                hash(
                    JSON.stringify({
                        version,
                        starter: labyrinth?.starter,
                        cards: entries.filter(
                            (card) =>
                                !card.fist && (card.role === 'normal' || card.role === 'temporary')
                        ),
                    }).slice(0, -1)
                ),
                16
            );
        this.gameplayPrefix = prefix(gameplay);
        this.fistGameplay = JSON.stringify(gameplay.filter((card) => !!card.fist));
        this.rulesPrefix = prefix(rules);
        this.renderedPrefix = prefix(rendered);
        // v6 originally included display strings in its checksum. This mapping identifies the
        // 2026-12-18 catalog before its obsolete hand-limit wording was corrected. The payload
        // of that old card never needs to be retained as a second copy of its description.
        this.publishedPrefix = this.rulesPrefix === 0x7f11e7ec ? 0x1d251d73 : this.renderedPrefix;
        this.fistRules = JSON.stringify(rules.filter((card) => !!card.fist));
        this.fistRendered = JSON.stringify(rendered.filter((card) => !!card.fist));
    }

    private fingerprints(state: GameState) {
        const carried = new Map(
            state.cards.map((card) => [
                card.kind,
                card.packedWeight ?? this.content.cards[card.kind]?.weight,
            ])
        );
        const referenced = new Set([
            ...carried.keys(),
            ...Object.keys(state.storedSupplies ?? {}),
            ...(state.rewards?.cards ?? []),
        ]);
        const supplies = [...referenced]
            .filter((id) => this.content.cards[id]?.role === 'supply')
            .sort()
            .map((id) => (carried.has(id) ? [id, carried.get(id)] : [id]));
        if (
            (state.scenarioId === 'ashen-labyrinth' && state.scenarioVersion === SUIT_VERSION) ||
            previousSuitCamp(state)
        ) {
            // Only a live trip depends on the rules selected at departure.
            const camp = state.phase === 'shelter' || state.phase === 'failure';
            const fingerprint = hash(
                JSON.stringify(supplies),
                camp ? state.scenarioVersion : suitRules
            );
            return { rules: fingerprint, published: fingerprint, rendered: fingerprint };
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
        const state = validateGameState(raw, this.content.cards);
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
        try {
            getScenario(state?.scenarioId, migrateSuitCamp ? SUIT_VERSION : state?.scenarioVersion);
        } catch {
            throw new IncompatibleSave(say('chapter'));
        }
        const fingerprints = this.fingerprints(state);
        const matchesLegacy = (keys: typeof fingerprints) => body.rulesHash !== undefined
            ? body.rulesHash === keys.rules
            : body.catalogHash === keys.published || body.catalogHash === keys.rendered;
        // Never fall back from a mismatched gameplay identity. Legacy fallback still
        // recomputes all rules from the installed catalog, including optional fist cards.
        const compatible = body.gameplayHash !== undefined
            ? 'gameplay' in fingerprints && body.gameplayHash === fingerprints.gameplay
            : matchesLegacy(fingerprints) || ('gameplay' in fingerprints &&
                matchesLegacy(new RunSaveCodec(this.content, true).fingerprints(state)));
        if (!compatible) throw new IncompatibleSave(say('changed'));
        if (body.earlierVisits !== undefined) restoreEarlierVisits(state, body.earlierVisits);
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
        return validateGameState(state, this.content.cards);
    }
}
