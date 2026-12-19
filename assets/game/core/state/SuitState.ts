import { SUITS, suitCard, type Suit, type SuitPlayType } from '../content/SuitCards';

export type { Suit, SuitPlayType } from '../content/SuitCards';

export interface SuitPreview {
    suit: Suit;
    original: Suit;
    dyed: boolean;
    onSuit: boolean;
    cost: number;
    /** First and subsequent hits before armor. Total excludes copies and independent powers. */
    damage: number;
    nextDamage: number;
    totalDamage: number;
    hits: number;
    block: number;
    draw: number;
    all: boolean;
    target: boolean;
    text: string;
    pairs: number;
    nextBlock: number;
    copies: number;
}

export interface SuitOption {
    id: string;
    label: string;
    kind?: string;
    detail?: string;
}

export interface SuitChoice {
    title: string;
    options: SuitOption[];
}

// Kept structural so RulesTypes can include this state without a reverse dependency.
export interface SuitEntity {
    id: string;
    kind: string;
    origin?: string;
    temporary: boolean;
}

/** Immutable reads taken before payment. Targets, dice actions and draws remain live. */
export interface SuitSnapshot {
    kind: string;
    type: SuitPlayType;
    suit: Suit;
    onSuit: boolean;
    dyed: boolean;
    partner: boolean;
    pairs: number;
    hand: number;
    matches: number;
    colors: number;
    different: boolean;
    played: number;
    dyedTurn: number;
    dyedBattle: number;
    paired: number;
    lit: number;
    rounds: number;
    turnRounds: number;
    turned: boolean;
}

export type EffectMode = 'active' | 'auto' | 'copy' | 'history';

export type SuitPlay = {
    step: 'play';
    card: SuitEntity;
    auto: boolean;
    target?: number;
    branch?: 'attack' | 'skill';
};

export type SuitEffect = {
    step: 'effect';
    shot: SuitSnapshot;
    mode: EffectMode;
    target: number;
    remaining: number;
};

export type SuitFinish = {
    step: 'finish';
    card: SuitEntity;
    shot: SuitSnapshot;
    auto: boolean;
    powers: number;
    wheels: number;
};

/** The top is the last array item. A prompt keeps its suspended action here until answered. */
export type SuitTask =
    | SuitPlay
    | SuitEffect
    | SuitFinish
    | { step: 'replay'; index: number; focus: number }
    | {
          step: 'move';
          direction: 'back' | 'forward';
          draw: number;
          energy: number;
          requireMove: boolean;
      }
    | { step: 'dye'; ids: string[]; count: number; color?: Suit; draw: number }
    | { step: 'copy'; filter: 'basic' | 'attack' | 'action'; draw: number }
    | { step: 'show'; draw: number; energy: number }
    | { step: 'extra'; count: number };

export interface SuitTurn {
    played: number;
    dyed: number;
    rounds: number;
    turned: boolean;
    activeRound: boolean;
    locked: boolean;
    freeSkill: boolean;
    colors: Suit[];
    lastColor?: Suit;
    extra: Suit[];
    dye: Record<string, Suit>;
    discounts: Record<string, number>;
    credit: number;
    wheels: number;
    attackCopies: number;
    usedMirror: number;
    usedGambit: number;
    usedPairDraw: number;
}

export interface SuitBattleState {
    face: Suit;
    lit: Suit[];
    rounds: number;
    dyed: number;
    paired: number;
    powers: string[];
    history: SuitSnapshot[];
    nextDraw: number;
    nextBlock: number;
    nextExtra: number;
    preventHits: number;
    playerWeak: number;
    playerVulnerable: number;
    turn: SuitTurn;
    stack: SuitTask[];
    choice?: SuitChoice;
}

export function newSuitTurn(): SuitTurn {
    return {
        played: 0,
        dyed: 0,
        rounds: 0,
        turned: false,
        activeRound: false,
        locked: false,
        freeSkill: false,
        colors: [],
        extra: [],
        dye: {},
        discounts: {},
        credit: 0,
        wheels: 0,
        attackCopies: 0,
        usedMirror: 0,
        usedGambit: 0,
        usedPairDraw: 0,
    };
}

export function newSuitBattleState(): SuitBattleState {
    return {
        face: '♠',
        lit: [],
        rounds: 0,
        dyed: 0,
        paired: 0,
        powers: [],
        history: [],
        nextDraw: 0,
        nextBlock: 0,
        nextExtra: 0,
        preventHits: 0,
        playerWeak: 0,
        playerVulnerable: 0,
        turn: newSuitTurn(),
        stack: [],
    };
}

const object = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const flag = (v: unknown) => typeof v === 'boolean';
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const suit = (v: unknown): v is Suit => typeof v === 'string' && SUITS.some((s) => s === v);
const unique = (list: unknown, check: (v: unknown) => boolean): boolean =>
    Array.isArray(list) && list.every(check) && new Set(list).size === list.length;
const dictionary = (v: unknown, check: (v: unknown) => boolean) =>
    object(v) &&
    Object.keys(v).every((key) => text(key) && !(key in Object.prototype) && check(v[key]));

function validCard(card: SuitEntity): boolean {
    return (
        !!card &&
        text(card.kind) &&
        !!suitCard(card.kind) &&
        flag(card.temporary) &&
        text(card.id) &&
        (card.origin === undefined || text(card.origin))
    );
}

function validSnapshot(v: SuitSnapshot): boolean {
    if (!v || !text(v.kind) || !suit(v.suit)) return false;
    const card = suitCard(v.kind);
    if (
        !card ||
        (card.type !== v.type &&
            !(card.type === 'joker' && (v.type === 'attack' || v.type === 'skill')))
    )
        return false;
    return (
        [v.onSuit, v.dyed, v.partner, v.different, v.turned].every(flag) &&
        v.dyed === (card.suit !== v.suit) &&
        [
            v.pairs,
            v.hand,
            v.matches,
            v.colors,
            v.played,
            v.dyedTurn,
            v.dyedBattle,
            v.paired,
            v.lit,
            v.rounds,
            v.turnRounds,
        ].every(count) &&
        v.pairs * 2 <= v.hand &&
        v.matches <= v.hand &&
        v.lit <= 4 &&
        v.colors <= 4
    );
}

function validTask(task: SuitTask, state: SuitBattleState): boolean {
    switch (task?.step) {
        case 'play':
            return (
                validCard(task.card) &&
                flag(task.auto) &&
                (task.target === undefined || count(task.target)) &&
                (task.branch === undefined ||
                    ((task.branch === 'attack' || task.branch === 'skill') &&
                        suitCard(task.card.kind)?.type === 'joker'))
            );
        case 'effect':
            return (
                validSnapshot(task.shot) &&
                count(task.remaining) &&
                count(task.target) &&
                ['active', 'auto', 'copy', 'history'].indexOf(task.mode) >= 0
            );
        case 'finish':
            return (
                validCard(task.card) &&
                validSnapshot(task.shot) &&
                task.card.kind === task.shot.kind &&
                flag(task.auto) &&
                count(task.powers) &&
                task.powers <= state.powers.length &&
                count(task.wheels)
            );
        case 'replay':
            return count(task.index) && task.index <= state.history.length && count(task.focus);
        case 'move':
            return (
                (task.direction === 'back' || task.direction === 'forward') &&
                count(task.draw) &&
                count(task.energy) &&
                flag(task.requireMove)
            );
        case 'dye':
            return (
                unique(task.ids, text) &&
                count(task.count) &&
                count(task.draw) &&
                (task.color === undefined || suit(task.color))
            );
        case 'copy':
            return ['attack', 'basic', 'action'].indexOf(task.filter) >= 0 && count(task.draw);
        case 'show':
            return count(task.draw) && count(task.energy);
        case 'extra':
            return count(task.count);
        default:
            return false;
    }
}

function validChoice(state: SuitBattleState): boolean {
    const { choice, stack } = state;
    if (!choice) return choice === undefined && stack.length === 0;
    const pending = stack[stack.length - 1];
    if (!pending || ['finish', 'replay', 'effect'].indexOf(pending.step) >= 0) return false;
    if (!text(choice.title) || !Array.isArray(choice.options) || !choice.options.length)
        return false;
    const ids = new Set<string>();
    for (const option of choice.options) {
        if (
            !option ||
            !text(option.id) ||
            !text(option.label) ||
            ids.has(option.id) ||
            (option.kind !== undefined && (!text(option.kind) || !suitCard(option.kind))) ||
            (option.detail !== undefined && typeof option.detail !== 'string')
        )
            return false;
        ids.add(option.id);
    }
    return true;
}

/** The enclosing save validator owns the three piles, card origins and enemy slots. */
export function validateSuitState(value: unknown): value is SuitBattleState {
    if (!object(value)) return false;
    const state = value as unknown as SuitBattleState;
    const t = state.turn;
    if (!t || !suit(state.face) || !unique(state.lit, suit) || state.lit.indexOf(state.face) < 0)
        return false;
    if (
        !unique(t.colors, suit) ||
        !unique(t.extra, suit) ||
        !dictionary(t.dye, suit) ||
        !dictionary(t.discounts, count)
    )
        return false;
    if (t.lastColor === undefined ? !!t.colors.length : t.colors.indexOf(t.lastColor) < 0)
        return false;
    if (![t.turned, t.activeRound, t.locked, t.freeSkill].every(flag)) return false;
    if (
        ![
            state.rounds,
            state.dyed,
            state.paired,
            state.nextDraw,
            state.nextBlock,
            state.nextExtra,
            state.preventHits,
            state.playerWeak,
            state.playerVulnerable,
            t.played,
            t.dyed,
            t.rounds,
            t.credit,
            t.wheels,
            t.attackCopies,
            t.usedMirror,
            t.usedGambit,
            t.usedPairDraw,
        ].every(count)
    )
        return false;
    if (
        !Array.isArray(state.powers) ||
        !state.powers.every((k) => text(k) && suitCard(k)?.type === 'power')
    )
        return false;
    if (
        !Array.isArray(state.history) ||
        !state.history.every((h) => validSnapshot(h) && h.type === 'attack' && h.onSuit)
    )
        return false;
    return (
        t.rounds <= state.rounds &&
        t.dyed <= state.dyed &&
        Array.isArray(state.stack) &&
        state.stack.every((task) => validTask(task, state)) &&
        validChoice(state)
    );
}
